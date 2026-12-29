/**
 * Private Android APK Distribution Test Suite (Isolated, No Real AWS / Email / Prod DB)
 *
 * Covers:
 * - Admin approval generates SHA-256 hashed invitation & sends confirmation email
 * - Email delivery failure preserves ApprovedTester approval & reports statuses separately
 * - Resend invalidates prior outstanding tokens & fails safely without losing approval
 * - Revocation invalidates outstanding invitations & preserves socket disconnection
 * - Unapproved email, expired token, revoked token, and redeemed token cannot redeem
 * - Concurrent redemption permits strictly one success
 * - S3 presigning uses configured bucket, key, and bounded expiry (default 60s, max 300s)
 * - Existing invite-only OTP authentication remains functional
 */

const assert = require("assert");
const crypto = require("crypto");
const http = require("http");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "apk-dist-isolated-test-secret";

const User = require("../src/models/User");
const ApprovedTester = require("../src/models/ApprovedTester");
const DownloadToken = require("../src/models/DownloadToken");
const OtpVerification = require("../src/models/OtpVerification");
const emailService = require("../src/utils/emailService");
const apkStorageService = require("../src/services/apkStorageService");
const apkDownloadService = require("../src/services/apkDownloadService");
const { S3Client, GetObjectCommand } = require("@aws-sdk/client-s3");
const s3Presigner = require("@aws-sdk/s3-request-presigner");
const { app } = require("../src/server");

function makeQuery(resolveFn) {
  const state = { sortSpec: null, populateSpec: null };
  return {
    select() {
      return this;
    },
    sort(spec) {
      state.sortSpec = spec;
      return this;
    },
    populate(field) {
      state.populateSpec = { field };
      return this;
    },
    lean() {
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve()
        .then(() => resolveFn(state))
        .then(resolve, reject);
    },
  };
}

function matchesFilter(doc, filter = {}) {
  return Object.entries(filter).every(([k, v]) => {
    if (v && typeof v === "object") {
      if ("$gt" in v) return new Date(doc[k]).getTime() > new Date(v.$gt).getTime();
      if ("$lt" in v) return Number(doc[k]) < Number(v.$lt);
      if ("$gte" in v) return Number(doc[k]) >= Number(v.$gte);
      if ("$in" in v) return v.$in.includes(doc[k]);
    }
    return String(doc[k]) === String(v);
  });
}

function httpRequest(port, method, urlPath, { body, token } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body !== undefined ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path: urlPath,
        method,
        headers: {
          ...(payload
            ? {
                "Content-Type": "application/json",
                "Content-Length": Buffer.byteLength(payload),
              }
            : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
      (res) => {
        let raw = "";
        res.on("data", (chunk) => (raw += chunk));
        res.on("end", () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(raw) });
          } catch {
            resolve({ status: res.statusCode, raw });
          }
        });
      }
    );
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function extractTokenFromLastEmail(recipient) {
  const sent = emailService
    .getMockEmails()
    .filter((m) => String(m.to).toLowerCase() === recipient.toLowerCase());
  assert(sent.length > 0, `Expected invitation email for ${recipient}`);
  const latest = sent[sent.length - 1];
  const match = String(latest.text || "").match(/token=([A-Za-z0-9_-]+)/);
  assert(match, "Expected ?token=<rawToken> link in invitation email");
  return { rawToken: match[1], email: latest };
}

async function run() {
  console.log("=== RUNNING PRIVATE APK DISTRIBUTION TEST SUITE ===");

  const origAuthMode = process.env.AUTH_MODE;
  const origBucket = process.env.APK_S3_BUCKET;
  const origKey = process.env.APK_S3_KEY;
  const origInviteTtl = process.env.APK_INVITATION_TTL_HOURS;
  const origUrlTtl = process.env.APK_DOWNLOAD_URL_TTL_SECONDS;
  const origBaseUrl = process.env.APK_INVITATION_BASE_URL;
  const origRegion = process.env.AWS_REGION;

  process.env.AUTH_MODE = "invite_only";
  process.env.APK_S3_BUCKET = "learnops-private-apk-releases-190170293161";
  process.env.APK_S3_KEY = "releases/1.0.0/learnops-1.0.0.apk";
  process.env.APK_INVITATION_TTL_HOURS = "72";
  process.env.APK_DOWNLOAD_URL_TTL_SECONDS = "60";
  process.env.APK_INVITATION_BASE_URL = "https://learnops.co.in/apk-invitation";
  process.env.AWS_REGION = "ap-south-1";
  emailService.resetMockEmails();

  const adminId = new mongoose.Types.ObjectId();
  const userId = new mongoose.Types.ObjectId();

  const usersStore = [
    {
      _id: adminId,
      name: "Admin",
      email: "admin@learnops.test",
      role: "admin",
      isEmailVerified: true,
    },
    {
      _id: userId,
      name: "Regular User",
      email: "user@learnops.test",
      role: "user",
      isEmailVerified: true,
    },
  ];
  const testersStore = [];
  const tokensStore = [];
  const otpsStore = [];

  const origUserFindById = User.findById;
  const origUserFindOne = User.findOne;
  const origTesterFindOne = ApprovedTester.findOne;
  const origTesterFindOneAndUpdate = ApprovedTester.findOneAndUpdate;
  const origTokenCreate = DownloadToken.create;
  const origTokenFindOne = DownloadToken.findOne;
  const origTokenUpdateMany = DownloadToken.updateMany;
  const origTokenFindOneAndUpdate = DownloadToken.findOneAndUpdate;
  const origOtpFindOne = OtpVerification.findOne;
  const origOtpUpdateMany = OtpVerification.updateMany;
  const origOtpCreate = OtpVerification.create;
  const origCreatePresignedApkUrl = apkStorageService.createPresignedApkUrl;
  const origVerifyApkObject = apkStorageService.verifyApkObject;
  const origSendApkEmail = emailService.sendApkInvitationEmail;
  const origGetSignedUrl = s3Presigner.getSignedUrl;

  User.findById = (id) =>
    makeQuery(() => usersStore.find((u) => String(u._id) === String(id)) || null);
  User.findOne = (filter = {}) =>
    makeQuery(() => usersStore.find((u) => matchesFilter(u, filter)) || null);

  ApprovedTester.findOne = (filter = {}) =>
    makeQuery(() => testersStore.find((d) => matchesFilter(d, filter)) || null);
  ApprovedTester.findOneAndUpdate = async (filter, update, opts = {}) => {
    let doc = testersStore.find((d) => matchesFilter(d, filter));
    if (!doc && opts.upsert) {
      doc = {
        _id: new mongoose.Types.ObjectId(),
        email: filter.email,
        status: "active",
        notes: "",
        createdAt: new Date(),
      };
      testersStore.push(doc);
    }
    if (!doc) return null;
    if (update?.$set) Object.assign(doc, update.$set);
    return { ...doc };
  };

  DownloadToken.create = async (doc) => {
    if (
      doc.status === "active" &&
      tokensStore.some((d) => d.email === doc.email && d.status === "active")
    ) {
      const dupErr = new Error(
        "E11000 duplicate key error collection: downloadtokens index: unique_active_download_token_per_email"
      );
      dupErr.code = 11000;
      throw dupErr;
    }
    const rec = {
      _id: new mongoose.Types.ObjectId(),
      createdAt: new Date(),
      redeemedAt: null,
      revokedAt: null,
      revokeReason: null,
      ...doc,
    };
    tokensStore.push(rec);
    return { ...rec };
  };
  DownloadToken.findOne = (filter = {}) =>
    makeQuery(() => tokensStore.find((d) => matchesFilter(d, filter)) || null);
  DownloadToken.updateMany = async (filter = {}, update = {}) => {
    let modifiedCount = 0;
    for (const d of tokensStore) {
      if (matchesFilter(d, filter)) {
        if (update.$set) Object.assign(d, update.$set);
        modifiedCount += 1;
      }
    }
    return { modifiedCount };
  };
  DownloadToken.findOneAndUpdate = async (filter = {}, update = {}) => {
    const doc = tokensStore.find((d) => matchesFilter(d, filter));
    if (!doc) return null;
    if (update.$set) Object.assign(doc, update.$set);
    return { ...doc };
  };

  OtpVerification.findOne = (filter = {}) =>
    makeQuery((state) => {
      const list = otpsStore.filter((d) => matchesFilter(d, filter));
      if (state.sortSpec?.createdAt === -1) list.sort((a, b) => b.createdAt - a.createdAt);
      return list[0] || null;
    });
  OtpVerification.updateMany = async (filter = {}, update = {}) => {
    for (const d of otpsStore) {
      if (matchesFilter(d, filter) && update.$set) Object.assign(d, update.$set);
    }
  };
  OtpVerification.create = async (doc) => {
    const rec = { _id: new mongoose.Types.ObjectId(), createdAt: new Date(), ...doc };
    otpsStore.push(rec);
    return rec;
  };

  let presignCallCount = 0;
  let preflightCallCount = 0;
  apkStorageService.verifyApkObject = async () => {
    preflightCallCount += 1;
    return {
      bucket: process.env.APK_S3_BUCKET,
      key: process.env.APK_S3_KEY,
      exists: true,
    };
  };
  apkStorageService.createPresignedApkUrl = async () => {
    presignCallCount += 1;
    return {
      url: `https://learnops-private-apk-releases-190170293161.s3.ap-south-1.amazonaws.com/releases/1.0.0/learnops-1.0.0.apk?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Expires=60&X-Amz-Signature=mock${presignCallCount}`,
      expiresIn: 60,
    };
  };

  const adminToken = jwt.sign({ id: String(adminId) }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "1h",
  });
  const nonAdminToken = jwt.sign({ id: String(userId) }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "1h",
  });

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();

  try {
    // 1. S3 presigner unit verification: uses configured bucket, key, region, bounded expiry (60..300)
    const freshStoragePath = require.resolve("../src/services/apkStorageService");
    delete require.cache[freshStoragePath];
    let capturedCommandInput = null;
    let capturedSignOpts = null;
    s3Presigner.getSignedUrl = async (_client, command, opts) => {
      assert(command instanceof GetObjectCommand);
      capturedCommandInput = command.input;
      capturedSignOpts = opts;
      return "https://learnops-private-apk-releases-190170293161.s3.ap-south-1.amazonaws.com/releases/1.0.0/learnops-1.0.0.apk?X-Amz-Signature=verified";
    };
    const realStorageModule = require("../src/services/apkStorageService");
    const signedRes = await realStorageModule.createPresignedApkUrl();
    assert.strictEqual(capturedCommandInput.Bucket, "learnops-private-apk-releases-190170293161");
    assert.strictEqual(capturedCommandInput.Key, "releases/1.0.0/learnops-1.0.0.apk");
    assert.strictEqual(
      capturedCommandInput.ResponseContentDisposition,
      'attachment; filename="learnops-1.0.0.apk"'
    );
    assert.strictEqual(capturedSignOpts.expiresIn, 60);
    assert(signedRes.url.includes("X-Amz-Signature="));

    process.env.APK_S3_KEY = "releases/1.2.3/learnops-1.2.3.apk";
    assert.strictEqual(realStorageModule.resolveApkVersion(), "1.2.3");
    await realStorageModule.createPresignedApkUrl();
    assert.strictEqual(
      capturedCommandInput.ResponseContentDisposition,
      'attachment; filename="learnops-1.2.3.apk"'
    );
    process.env.APK_S3_KEY = "releases/1.0.0/learnops-1.0.0.apk";

    process.env.APK_DOWNLOAD_URL_TTL_SECONDS = "301";
    await assert.rejects(
      () => realStorageModule.createPresignedApkUrl(),
      /between 1 and 300/
    );
    process.env.APK_DOWNLOAD_URL_TTL_SECONDS = "60";
    delete require.cache[freshStoragePath];
    assert(S3Client);
    console.log("PASS 1: S3 presigner uses private bucket, exact key, 60s default, and enforces <=300s max");

    // 2. Non-admin gets 403 on resend-invitation
    const unauthResend = await httpRequest(
      port,
      "POST",
      "/api/auth/approved-testers/badriveeramallu27%40gmail.com/resend-invitation",
      { token: nonAdminToken }
    );
    assert.strictEqual(unauthResend.status, 403);

    // 3. Admin approval creates hashed token (never plaintext in DB) & sends invitation email with confirmation URL
    const testerEmail = "tester.apk@example.com";
    const approveRes = await httpRequest(port, "POST", "/api/auth/approved-testers", {
      token: adminToken,
      body: { email: testerEmail, notes: "Private APK beta" },
    });
    assert.strictEqual(approveRes.status, 201);
    assert.strictEqual(approveRes.body.tester.status, "active");
    assert.strictEqual(approveRes.body.invitation.sent, true);
    assert.strictEqual(approveRes.body.invitation.apkVersion, "1.0.0");

    const { rawToken: firstToken, email: sentFirst } = extractTokenFromLastEmail(testerEmail);
    assert(sentFirst.text.includes("https://learnops.co.in/apk-invitation?token="));
    assert(!sentFirst.text.includes("X-Amz-Signature"));
    assert.strictEqual(tokensStore.length, 1);
    assert.notStrictEqual(tokensStore[0].tokenHash, firstToken, "Raw token must never be stored in DB");
    assert.strictEqual(
      tokensStore[0].tokenHash,
      crypto.createHash("sha256").update(firstToken).digest("hex")
    );
    console.log("PASS 2: Admin approval hashes token, sends confirmation link, and separates statuses");

    // 4. Email delivery failure preserves approval and revokes undelivered token
    emailService.sendApkInvitationEmail = async () => {
      const err = new Error("Simulated Brevo SMTP outage");
      err.code = "ECONNECTION";
      throw err;
    };
    const failEmailTester = "mailfail.tester@example.com";
    const failApproveRes = await httpRequest(port, "POST", "/api/auth/approved-testers", {
      token: adminToken,
      body: { email: failEmailTester, notes: "SMTP down test" },
    });
    assert.strictEqual(failApproveRes.status, 201);
    assert.strictEqual(failApproveRes.body.tester.status, "active");
    assert.strictEqual(failApproveRes.body.invitation.sent, false);
    assert(
      testersStore.some((t) => t.email === failEmailTester && t.status === "active"),
      "ApprovedTester must stay active when email fails"
    );
    const unsentTokenDoc = tokensStore.find((t) => t.email === failEmailTester);
    assert.strictEqual(unsentTokenDoc.status, "revoked");

    // Restore mailer and verify resend-invitation failure reports failure cleanly without losing approval
    const failResendRes = await httpRequest(
      port,
      "POST",
      `/api/auth/approved-testers/${encodeURIComponent(failEmailTester)}/resend-invitation`,
      { token: adminToken }
    );
    assert.strictEqual(failResendRes.status, 502);
    assert.strictEqual(failResendRes.body.approvalPreserved, true);
    assert.strictEqual(failResendRes.body.invitation.sent, false);
    emailService.sendApkInvitationEmail = origSendApkEmail;
    console.log("PASS 3: Email failure does not undo approval on approve or resend");

    // 5. Resend invalidates previous active token and sends a fresh valid token
    const resendOkRes = await httpRequest(
      port,
      "POST",
      `/api/auth/approved-testers/${encodeURIComponent(testerEmail)}/resend-invitation`,
      { token: adminToken }
    );
    assert.strictEqual(resendOkRes.status, 200);
    assert.strictEqual(resendOkRes.body.invitation.sent, true);

    const { rawToken: secondToken } = extractTokenFromLastEmail(testerEmail);
    assert.notStrictEqual(secondToken, firstToken);

    const oldTokenRedeem = await httpRequest(port, "POST", "/api/auth/apk-invitations/redeem", {
      body: { token: firstToken },
    });
    assert.strictEqual(oldTokenRedeem.status, 403);
    assert.strictEqual(oldTokenRedeem.body.code, "INVITATION_REVOKED");
    console.log("PASS 4: Resend invalidates previous active invitation cleanly");

    // 6. Concurrent redemption allows strictly ONE success; replay after redeem fails
    presignCallCount = 0;
    const concurrentRedeems = await Promise.all(
      Array.from({ length: 6 }, () =>
        httpRequest(port, "POST", "/api/auth/apk-invitations/redeem", {
          body: { token: secondToken },
        })
      )
    );
    const successes = concurrentRedeems.filter((r) => r.status === 200);
    assert.strictEqual(successes.length, 1, "Only one concurrent redemption may succeed");
    assert.strictEqual(presignCallCount, 1, "Presigned URL may only be generated once");
    assert(successes[0].body.downloadUrl.includes("X-Amz-Signature="));
    assert.strictEqual(successes[0].body.expiresInSeconds, 60);

    for (const loser of concurrentRedeems.filter((r) => r.status !== 200)) {
      assert.strictEqual(loser.status, 409);
      assert.strictEqual(loser.body.code, "INVITATION_ALREADY_USED");
    }

    const replayRedeem = await httpRequest(port, "POST", "/api/auth/apk-invitations/redeem", {
      body: { token: secondToken },
    });
    assert.strictEqual(replayRedeem.status, 409);
    assert.strictEqual(replayRedeem.body.code, "INVITATION_ALREADY_USED");
    console.log("PASS 5: Concurrent redemption strictly single-use; reuse rejected");

    // 7. Revoking tester invalidates outstanding invitations; unapproved email cannot redeem
    const freshInvite = await apkDownloadService.createDownloadInvitation({
      email: testerEmail,
      apkVersion: "1.0.0",
      createdBy: adminId,
    });
    const revokeRes = await httpRequest(
      port,
      "DELETE",
      `/api/auth/approved-testers/${encodeURIComponent(testerEmail)}`,
      { token: adminToken }
    );
    assert.strictEqual(revokeRes.status, 200);
    assert.strictEqual(revokeRes.body.tester.status, "revoked");
    assert(revokeRes.body.revokedInvitationsCount >= 1);

    const revokedRedeem = await httpRequest(port, "POST", "/api/auth/apk-invitations/redeem", {
      body: { token: freshInvite.token },
    });
    assert.strictEqual(revokedRedeem.status, 403);
    assert.strictEqual(revokedRedeem.body.code, "INVITATION_REVOKED");

    // Stale active token belonging to an unapproved email must also be blocked
    const unapprovedRawToken = crypto.randomBytes(32).toString("base64url");
    await DownloadToken.create({
      email: "not.approved@example.com",
      tokenHash: apkDownloadService.hashToken(unapprovedRawToken),
      status: "active",
      apkVersion: "1.0.0",
      expiresAt: new Date(Date.now() + 3600 * 1000),
    });
    const unapprovedRedeem = await httpRequest(port, "POST", "/api/auth/apk-invitations/redeem", {
      body: { token: unapprovedRawToken },
    });
    assert.strictEqual(unapprovedRedeem.status, 403);
    assert.strictEqual(unapprovedRedeem.body.code, "INVITATION_REVOKED");

    // Expired token cannot redeem
    await ApprovedTester.findOneAndUpdate(
      { email: testerEmail },
      { $set: { status: "active" } },
      { upsert: true }
    );
    const expiredRawToken = crypto.randomBytes(32).toString("base64url");
    await DownloadToken.create({
      email: testerEmail,
      tokenHash: apkDownloadService.hashToken(expiredRawToken),
      status: "active",
      apkVersion: "1.0.0",
      expiresAt: new Date(Date.now() - 5000),
    });
    const expiredRedeem = await httpRequest(port, "POST", "/api/auth/apk-invitations/redeem", {
      body: { token: expiredRawToken },
    });
    assert.strictEqual(expiredRedeem.status, 410);
    assert.strictEqual(expiredRedeem.body.code, "INVITATION_EXPIRED");
    console.log("PASS 6: Revoked, unapproved, and expired invitation tokens rejected");

    // 8. Existing invite OTP flow remains functional for approved tester
    emailService.resetMockEmails();
    const otpReq = await httpRequest(port, "POST", "/api/auth/invite/request-otp", {
      body: { email: testerEmail },
    });
    assert.strictEqual(otpReq.status, 200);
    assert.strictEqual(emailService.getMockEmails().length, 1);
    console.log("PASS 7: Existing invite-only OTP flow remains intact");

    // 9. S3 preflight failure does not consume the token and does not leak internal AWS errors
    const workingPreflight = apkStorageService.verifyApkObject;
    const preflightInvite = await apkDownloadService.createDownloadInvitation({
      email: testerEmail,
      apkVersion: "1.0.0",
      createdBy: adminId,
    });
    const preflightHash = apkDownloadService.hashToken(preflightInvite.token);
    apkStorageService.verifyApkObject = async () => {
      const err = new Error("NoSuchKey: arn:aws:s3:::secret-internal-trace SecretAccessKey");
      err.name = "NoSuchKey";
      err.code = "NoSuchKey";
      throw err;
    };
    const preflightFailRes = await httpRequest(port, "POST", "/api/auth/apk-invitations/redeem", {
      body: { token: preflightInvite.token },
    });
    assert.strictEqual(preflightFailRes.status, 503);
    assert.strictEqual(preflightFailRes.body.code, "APK_DOWNLOAD_UNAVAILABLE");
    assert(!JSON.stringify(preflightFailRes.body).includes("SecretAccessKey"));
    assert(!JSON.stringify(preflightFailRes.body).includes("NoSuchKey"));
    const preflightTokenDoc = tokensStore.find((t) => t.tokenHash === preflightHash);
    assert.strictEqual(preflightTokenDoc.status, "active");
    assert.strictEqual(preflightTokenDoc.redeemedAt, null);

    apkStorageService.verifyApkObject = workingPreflight;
    const recoveredRedeem = await httpRequest(port, "POST", "/api/auth/apk-invitations/redeem", {
      body: { token: preflightInvite.token },
    });
    assert.strictEqual(recoveredRedeem.status, 200);
    assert(recoveredRedeem.body.downloadUrl.includes("X-Amz-Signature="));
    console.log("PASS 8: S3 preflight failure preserves token and sanitizes errors");

    // 10. S3 presigning failure cannot restore a concurrently revoked token to active
    const workingPresign = apkStorageService.createPresignedApkUrl;
    const presignFailInvite = await apkDownloadService.createDownloadInvitation({
      email: testerEmail,
      apkVersion: "1.0.0",
      createdBy: adminId,
    });
    const presignFailHash = apkDownloadService.hashToken(presignFailInvite.token);
    apkStorageService.createPresignedApkUrl = async () => {
      const testerRec = testersStore.find((t) => t.email === testerEmail);
      testerRec.status = "revoked";
      throw new Error("Simulated EC2 IAM presigning outage");
    };
    const presignFailRes = await httpRequest(port, "POST", "/api/auth/apk-invitations/redeem", {
      body: { token: presignFailInvite.token },
    });
    assert.strictEqual(presignFailRes.status, 503);
    assert.strictEqual(presignFailRes.body.code, "APK_DOWNLOAD_UNAVAILABLE");
    assert.strictEqual(presignFailRes.body.downloadUrl, undefined);

    const presignFailDoc = tokensStore.find((t) => t.tokenHash === presignFailHash);
    assert.notStrictEqual(presignFailDoc.status, "active");
    assert.strictEqual(presignFailDoc.status, "redeemed");

    // Even if tester is reactivated later without a new invite, failed token cannot redeem
    testersStore.find((t) => t.email === testerEmail).status = "active";
    const postPresignFailRedeem = await httpRequest(
      port,
      "POST",
      "/api/auth/apk-invitations/redeem",
      { body: { token: presignFailInvite.token } }
    );
    assert.strictEqual(postPresignFailRedeem.status, 409);
    assert.strictEqual(postPresignFailRedeem.body.code, "INVITATION_ALREADY_USED");
    apkStorageService.createPresignedApkUrl = workingPresign;
    console.log("PASS 9: S3 presigning failure never reactivates revoked or consumed tokens");

    // 11. SMTP failure revokes ONLY its own invitation and leaves newer active invitations intact
    const smtpRaceEmail = "smtp.race@example.com";
    let releaseFirstMailReject;
    let notifyFirstMailStarted;
    const firstMailStarted = new Promise((resolve) => {
      notifyFirstMailStarted = resolve;
    });
    let smtpAttempt = 0;
    emailService.sendApkInvitationEmail = async (to, token, expiresAt, apkVersion) => {
      smtpAttempt += 1;
      if (smtpAttempt === 1) {
        notifyFirstMailStarted();
        return new Promise((_resolve, reject) => {
          releaseFirstMailReject = () => reject(new Error("Slow SMTP #1 timed out"));
        });
      }
      return origSendApkEmail(to, token, expiresAt, apkVersion);
    };

    const firstApprovePromise = httpRequest(port, "POST", "/api/auth/approved-testers", {
      token: adminToken,
      body: { email: smtpRaceEmail, notes: "SMTP race test" },
    });
    await firstMailStarted;

    const secondResendRes = await httpRequest(
      port,
      "POST",
      `/api/auth/approved-testers/${encodeURIComponent(smtpRaceEmail)}/resend-invitation`,
      { token: adminToken }
    );
    assert.strictEqual(secondResendRes.status, 200);
    assert.strictEqual(secondResendRes.body.invitation.sent, true);
    const { rawToken: newerValidToken } = extractTokenFromLastEmail(smtpRaceEmail);

    releaseFirstMailReject();
    const firstApproveRes = await firstApprovePromise;
    assert.strictEqual(firstApproveRes.status, 201);
    assert.strictEqual(firstApproveRes.body.invitation.sent, false);

    const activeForSmtpRace = tokensStore.filter(
      (t) => t.email === smtpRaceEmail && t.status === "active"
    );
    assert.strictEqual(activeForSmtpRace.length, 1);
    assert.strictEqual(
      activeForSmtpRace[0].tokenHash,
      apkDownloadService.hashToken(newerValidToken)
    );
    const newerRedeemRes = await httpRequest(port, "POST", "/api/auth/apk-invitations/redeem", {
      body: { token: newerValidToken },
    });
    assert.strictEqual(newerRedeemRes.status, 200);
    emailService.sendApkInvitationEmail = origSendApkEmail;
    console.log("PASS 10: Failed SMTP delivery revokes only its own invitation");

    // 12. Concurrent resends/approvals keep at most one active invitation & recover from E11000
    const concurrentEmail = "concurrent.invites@example.com";
    await httpRequest(port, "POST", "/api/auth/approved-testers", {
      token: adminToken,
      body: { email: concurrentEmail },
    });
    emailService.resetMockEmails();

    const parallelResends = await Promise.all(
      Array.from({ length: 5 }, () =>
        httpRequest(
          port,
          "POST",
          `/api/auth/approved-testers/${encodeURIComponent(concurrentEmail)}/resend-invitation`,
          { token: adminToken }
        )
      )
    );
    assert(parallelResends.every((r) => r.status === 200 && r.body.invitation.sent === true));

    const activeConcurrentTokens = tokensStore.filter(
      (t) => t.email === concurrentEmail && t.status === "active"
    );
    assert.strictEqual(
      activeConcurrentTokens.length,
      1,
      "Only one active DownloadToken may exist for an email after concurrent resends"
    );

    // Simulate E11000 duplicate-key race on createDownloadInvitation and verify clean retry recovery
    const currentMockCreate = DownloadToken.create;
    let injectDupOnce = true;
    DownloadToken.create = async (doc) => {
      if (injectDupOnce) {
        injectDupOnce = false;
        const dupErr = new Error("E11000 duplicate key");
        dupErr.code = 11000;
        throw dupErr;
      }
      return currentMockCreate(doc);
    };
    const recoveredInvite = await apkDownloadService.createDownloadInvitation({
      email: concurrentEmail,
      apkVersion: "1.0.0",
      createdBy: adminId,
    });
    assert(recoveredInvite.token);
    assert.strictEqual(
      tokensStore.filter((t) => t.email === concurrentEmail && t.status === "active").length,
      1
    );

    // Persistent E11000 conflict returns clean 409 approvalPreserved on resend
    DownloadToken.create = async () => {
      const dupErr = new Error("E11000 duplicate key");
      dupErr.code = 11000;
      throw dupErr;
    };
    const conflictResend = await httpRequest(
      port,
      "POST",
      `/api/auth/approved-testers/${encodeURIComponent(concurrentEmail)}/resend-invitation`,
      { token: adminToken }
    );
    assert.strictEqual(conflictResend.status, 409);
    assert.strictEqual(conflictResend.body.code, "INVITATION_CONFLICT");
    assert.strictEqual(conflictResend.body.approvalPreserved, true);
    DownloadToken.create = currentMockCreate;
    console.log("PASS 11: Concurrent invites enforce single active token & handle E11000 gracefully");

    // 13. Concurrent tester revocation during redemption marks token revoked cleanly
    const toctouEmail = "toctou.revoke@example.com";
    await httpRequest(port, "POST", "/api/auth/approved-testers", {
      token: adminToken,
      body: { email: toctouEmail },
    });
    const toctouInvite = await apkDownloadService.createDownloadInvitation({
      email: toctouEmail,
      apkVersion: "1.0.0",
      createdBy: adminId,
    });
    const toctouHash = apkDownloadService.hashToken(toctouInvite.token);

    const workingTesterFindOne = ApprovedTester.findOne;
    let testerLookupCount = 0;
    ApprovedTester.findOne = (filter = {}) => {
      if (filter.email === toctouEmail && filter.status === "active") {
        testerLookupCount += 1;
        if (testerLookupCount === 2) {
          // Simulate admin revoking tester right after redeemDownloadInvitation and before stillActive check
          const rec = testersStore.find((t) => t.email === toctouEmail);
          if (rec) rec.status = "revoked";
        }
      }
      return workingTesterFindOne(filter);
    };

    const toctouRes = await httpRequest(port, "POST", "/api/auth/apk-invitations/redeem", {
      body: { token: toctouInvite.token },
    });
    ApprovedTester.findOne = workingTesterFindOne;

    assert.strictEqual(toctouRes.status, 403);
    assert.strictEqual(toctouRes.body.code, "INVITATION_REVOKED");
    assert.strictEqual(toctouRes.body.downloadUrl, undefined);

    const toctouDoc = tokensStore.find((t) => t.tokenHash === toctouHash);
    assert.strictEqual(toctouDoc.status, "revoked");
    assert(toctouDoc.revokedAt instanceof Date);
    assert.strictEqual(toctouDoc.revokeReason, "tester_revoked");
    console.log("PASS 12: Concurrent revocation sets token status=revoked, revokedAt, and revokeReason=tester_revoked");

    console.log("\nALL PRIVATE APK DISTRIBUTION TESTS PASSED.");
  } finally {
    if (origAuthMode !== undefined) process.env.AUTH_MODE = origAuthMode;
    else delete process.env.AUTH_MODE;
    if (origBucket !== undefined) process.env.APK_S3_BUCKET = origBucket;
    else delete process.env.APK_S3_BUCKET;
    if (origKey !== undefined) process.env.APK_S3_KEY = origKey;
    else delete process.env.APK_S3_KEY;
    if (origInviteTtl !== undefined) process.env.APK_INVITATION_TTL_HOURS = origInviteTtl;
    else delete process.env.APK_INVITATION_TTL_HOURS;
    if (origUrlTtl !== undefined) process.env.APK_DOWNLOAD_URL_TTL_SECONDS = origUrlTtl;
    else delete process.env.APK_DOWNLOAD_URL_TTL_SECONDS;
    if (origBaseUrl !== undefined) process.env.APK_INVITATION_BASE_URL = origBaseUrl;
    else delete process.env.APK_INVITATION_BASE_URL;
    if (origRegion !== undefined) process.env.AWS_REGION = origRegion;
    else delete process.env.AWS_REGION;

    User.findById = origUserFindById;
    User.findOne = origUserFindOne;
    ApprovedTester.findOne = origTesterFindOne;
    ApprovedTester.findOneAndUpdate = origTesterFindOneAndUpdate;
    DownloadToken.create = origTokenCreate;
    DownloadToken.findOne = origTokenFindOne;
    DownloadToken.updateMany = origTokenUpdateMany;
    DownloadToken.findOneAndUpdate = origTokenFindOneAndUpdate;
    OtpVerification.findOne = origOtpFindOne;
    OtpVerification.updateMany = origOtpUpdateMany;
    OtpVerification.create = origOtpCreate;
    apkStorageService.verifyApkObject = origVerifyApkObject;
    apkStorageService.createPresignedApkUrl = origCreatePresignedApkUrl;
    emailService.sendApkInvitationEmail = origSendApkEmail;
    s3Presigner.getSignedUrl = origGetSignedUrl;
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((err) => {
  console.error("APK DISTRIBUTION TEST SUITE FAILED:", err);
  process.exit(1);
});
