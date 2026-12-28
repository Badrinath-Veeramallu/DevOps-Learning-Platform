/**
 * Stateless Invite-Only & AuthMode Configuration Security Test Suite
 *
 * Covers:
 * - Fail-closed AUTH_MODE resolution on invalid values & missing production config
 * - Startup validateAuthModeConfig() validation
 * - googleLogin invite_only Android allowlist check (rejects unapproved Gmail even with valid azp)
 * - Socket.IO handshake invite revocation enforcement
 */

const assert = require("assert");
const crypto = require("crypto");
const http = require("http");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { OAuth2Client } = require("google-auth-library");

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "invite-security-stateless-test-secret";

const {
  VALID_AUTH_MODES,
  getAuthMode,
  isInviteOnlyMode,
  validateAuthModeConfig,
  verifyMobileClientAttestation,
} = require("../src/config/authMode");
const User = require("../src/models/User");
const ApprovedTester = require("../src/models/ApprovedTester");
const OtpVerification = require("../src/models/OtpVerification");
const { app } = require("../src/server");
const { initSocketServer, closeSocketServer } = require("../src/socket/socketServer");

function wrapChain(result) {
  return {
    select() {
      return this;
    },
    lean() {
      return Promise.resolve(result);
    },
    then(resolve, reject) {
      return Promise.resolve(result).then(resolve, reject);
    },
  };
}

function httpPost(port, urlPath, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path: urlPath,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(payload),
          ...headers,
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
    req.write(payload);
    req.end();
  });
}

async function runTests() {
  console.log("=== RUNNING AUTH MODE SECURITY TEST SUITE ===");

  // 1. VALID_AUTH_MODES & fail-closed resolution
  assert(VALID_AUTH_MODES.has("normal"));
  assert(VALID_AUTH_MODES.has("invite_only"));

  assert.strictEqual(getAuthMode({ NODE_ENV: "development" }), "normal");
  assert.strictEqual(getAuthMode({ NODE_ENV: "test", AUTH_MODE: "normal" }), "normal");
  assert.strictEqual(getAuthMode({ NODE_ENV: "test", AUTH_MODE: "invite_only" }), "invite_only");
  assert.strictEqual(getAuthMode({ NODE_ENV: "test", AUTH_MODE: " INVITE_ONLY " }), "invite_only");

  // Unrecognized / typo values must NEVER silently open public registration ("normal")
  for (const badValue of ["invite-only", "invite", "strict", "true", "public", "disabled"]) {
    assert.strictEqual(
      getAuthMode({ NODE_ENV: "production", AUTH_MODE: badValue }),
      "invite_only",
      `Production must fail closed to invite_only for invalid AUTH_MODE="${badValue}"`
    );
    assert.strictEqual(
      getAuthMode({ NODE_ENV: "development", AUTH_MODE: badValue }),
      "invite_only",
      `Non-prod must also fail closed for invalid AUTH_MODE="${badValue}"`
    );
    assert.throws(
      () => validateAuthModeConfig({ NODE_ENV: "production", AUTH_MODE: badValue }),
      /Invalid AUTH_MODE/
    );
  }

  // Missing/blank AUTH_MODE in production must fail closed to invite_only
  assert.strictEqual(getAuthMode({ NODE_ENV: "production" }), "invite_only");
  assert.strictEqual(getAuthMode({ NODE_ENV: "production", AUTH_MODE: "   " }), "invite_only");
  assert.strictEqual(isInviteOnlyMode({ NODE_ENV: "production" }), true);
  assert.strictEqual(
    getAuthMode({ NODE_ENV: "production", AUTH_MODE: "normal" }),
    "normal"
  );
  assert.deepStrictEqual(
    validateAuthModeConfig({ NODE_ENV: "production", AUTH_MODE: "invite_only" }),
    { authMode: "invite_only", explicit: true }
  );
  console.log("PASS 1: Fail-closed AUTH_MODE & startup validation verified");

  // 2. Mobile HMAC verification check (used on optional /api/mobile/auth/* compatibility routes)
  const origAuthMode = process.env.AUTH_MODE;
  const origMobileSecret = process.env.MOBILE_ATTESTATION_SECRET;
  const origGoogleClientId = process.env.GOOGLE_CLIENT_ID;
  const origAndroidClientIds = process.env.GOOGLE_ANDROID_CLIENT_IDS;
  const origVerifyIdToken = OAuth2Client.prototype.verifyIdToken;
  const origUserFindOne = User.findOne;
  const origUserFindById = User.findById;
  const origUserCreate = User.create;
  const origApprovedFindOne = ApprovedTester.findOne;
  const origApprovedExists = ApprovedTester.exists;
  const origOtpFindOne = OtpVerification.findOne;

  let server;
  try {
    process.env.AUTH_MODE = "invite_only";
    process.env.MOBILE_ATTESTATION_SECRET = "unit-test-hmac-secret-32chars-xyz";
    const ts = String(Date.now());
    const sig = crypto
      .createHmac("sha256", process.env.MOBILE_ATTESTATION_SECRET)
      .update(`${ts}:POST:/api/mobile/auth/register`)
      .digest("hex");
    const okHmac = verifyMobileClientAttestation({
      method: "POST",
      originalUrl: "/api/mobile/auth/register",
      headers: { "x-mobile-timestamp": ts, "x-mobile-signature": sig },
    });
    assert.strictEqual(okHmac.valid, true);
    const replayHmac = verifyMobileClientAttestation({
      method: "POST",
      originalUrl: "/api/mobile/auth/register",
      headers: { "x-mobile-timestamp": ts, "x-mobile-signature": sig },
    });
    assert.strictEqual(replayHmac.valid, false);
    assert.strictEqual(replayHmac.reason, "REPLAYED_MOBILE_ATTESTATION");
    console.log("PASS 2: Mobile HMAC replay protection verified");

    // 3. Google Sign-In in invite_only must check ApprovedTester / admin even for verified Android azp
    process.env.GOOGLE_CLIENT_ID = "web-client.apps.googleusercontent.com";
    process.env.GOOGLE_ANDROID_CLIENT_IDS = "android-client.apps.googleusercontent.com";

    let userCreateCalled = false;
    User.create = async (doc) => {
      userCreateCalled = true;
      return { _id: new mongoose.Types.ObjectId(), ...doc };
    };

    const unapprovedEmail = "unapproved.android@example.com";
    const approvedEmail = "approved.android@example.com";

    OAuth2Client.prototype.verifyIdToken = async ({ idToken }) => {
      const email = idToken === "approved-android" ? approvedEmail : unapprovedEmail;
      return {
        getPayload: () => ({
          sub: `sub_${email}`,
          email,
          email_verified: true,
          name: "Android Tester",
          aud: process.env.GOOGLE_CLIENT_ID,
          azp: "android-client.apps.googleusercontent.com",
        }),
      };
    };

    User.findOne = (query) => {
      if (query?.email === approvedEmail) {
        return wrapChain({
          _id: new mongoose.Types.ObjectId(),
          name: "Approved Android",
          email: approvedEmail,
          role: "student",
          friendId: "DEV-ANDR01",
          googleId: `sub_${approvedEmail}`,
          isEmailVerified: true,
          authProvider: "google",
          learningPoints: { balance: 15, lifetimeEarned: 15 },
          save: async () => {},
        });
      }
      return wrapChain(null);
    };

    ApprovedTester.findOne = (query) => {
      if (query?.email === approvedEmail && query?.status === "active") {
        return wrapChain({ _id: new mongoose.Types.ObjectId() });
      }
      return wrapChain(null);
    };

    server = http.createServer(app);
    const io = initSocketServer(server);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();

    const blockedRes = await httpPost(port, "/api/auth/google", {
      idToken: "unapproved-android",
    });
    assert.strictEqual(blockedRes.status, 403);
    assert.strictEqual(blockedRes.body.code, "INVITE_ONLY_ACCESS_DENIED");
    assert.strictEqual(
      userCreateCalled,
      false,
      "Unapproved Android Google token must not create a User record"
    );

    const allowedRes = await httpPost(port, "/api/auth/google", {
      idToken: "approved-android",
    });
    assert.strictEqual(allowedRes.status, 200);
    assert(allowedRes.body.token);
    console.log("PASS 3: invite_only Android Google Sign-In rejects unapproved email & allows approved tester");

    // 4. Socket.IO handshake enforces invite_only allowlist
    const revokedUserId = new mongoose.Types.ObjectId();
    const activeUserId = new mongoose.Types.ObjectId();
    User.findById = (id) => {
      if (String(id) === String(revokedUserId)) {
        return wrapChain({
          _id: revokedUserId,
          name: "Revoked",
          email: unapprovedEmail,
          role: "student",
          isEmailVerified: true,
        });
      }
      return wrapChain({
        _id: activeUserId,
        name: "Approved",
        email: approvedEmail,
        role: "student",
        isEmailVerified: true,
      });
    };
    ApprovedTester.exists = async ({ email, status }) =>
      email === approvedEmail && status === "active" ? { _id: "ok" } : null;

    const runSocketAuth = (userId) => {
      const token = jwt.sign({ id: String(userId) }, process.env.JWT_SECRET, {
        algorithm: "HS256",
        expiresIn: "1h",
      });
      return new Promise((resolve) => {
        const fakeSocket = { handshake: { auth: { token }, headers: {} } };
        const fns = io._fns || io.of("/")._fns;
        fns[0](fakeSocket, (err) => resolve({ err, socket: fakeSocket }));
      });
    };

    const revokedSock = await runSocketAuth(revokedUserId);
    assert(revokedSock.err);
    assert(revokedSock.err.message.includes("Invite access has been revoked"));

    const approvedSock = await runSocketAuth(activeUserId);
    assert.strictEqual(approvedSock.err, undefined);
    console.log("PASS 4: Socket.IO handshake rejects revoked/unapproved user & permits approved tester");

    // 5. /api/mobile/auth/* cannot bypass invite_only even with HMAC headers; verify-email checks allowlist & purpose
    const tsMobile = String(Date.now());
    const sigMobileReg = crypto
      .createHmac("sha256", process.env.MOBILE_ATTESTATION_SECRET)
      .update(`${tsMobile}:POST:/api/mobile/auth/register`)
      .digest("hex");
    const mobileBypassReg = await httpPost(
      port,
      "/api/mobile/auth/register",
      {
        name: "Bypass Attempt",
        email: unapprovedEmail,
        password: "StrongPass!123",
      },
      {
        "X-Mobile-Timestamp": tsMobile,
        "X-Mobile-Signature": sigMobileReg,
      }
    );
    assert.strictEqual(mobileBypassReg.status, 403);
    assert.strictEqual(mobileBypassReg.body.code, "INVITE_ONLY_MODE");

    const sigMobileLogin = crypto
      .createHmac("sha256", process.env.MOBILE_ATTESTATION_SECRET)
      .update(`${tsMobile}:POST:/api/mobile/auth/login`)
      .digest("hex");
    const mobileBypassLogin = await httpPost(
      port,
      "/api/mobile/auth/login",
      { email: unapprovedEmail, password: "StrongPass!123" },
      {
        "X-Mobile-Timestamp": tsMobile,
        "X-Mobile-Signature": sigMobileLogin,
      }
    );
    assert.strictEqual(mobileBypassLogin.status, 403);
    assert.strictEqual(mobileBypassLogin.body.code, "INVITE_ONLY_ACCESS_DENIED");

    // Legacy verify-email rejects unapproved email and enforces purpose === "email_verify"
    const legacyUnapprovedVerify = await httpPost(port, "/api/auth/verify-email", {
      email: unapprovedEmail,
      otp: "123456",
    });
    assert.strictEqual(legacyUnapprovedVerify.status, 403);
    assert.strictEqual(legacyUnapprovedVerify.body.code, "INVITE_ONLY_ACCESS_DENIED");

    const seenOtpQueries = [];
    User.findOne = (query) => {
      if (query?.email === approvedEmail) {
        return wrapChain({
          _id: new mongoose.Types.ObjectId(),
          name: "Approved Unverified",
          email: approvedEmail,
          isEmailVerified: false,
        });
      }
      return wrapChain(null);
    };
    OtpVerification.findOne = (query) => {
      seenOtpQueries.push(query);
      return {
        sort() {
          return Promise.resolve(null);
        },
      };
    };
    const approvedPurposeCheck = await httpPost(port, "/api/auth/verify-email", {
      email: approvedEmail,
      otp: "123456",
    });
    assert.strictEqual(approvedPurposeCheck.status, 400);
    assert(seenOtpQueries.some((q) => q && q.purpose === "email_verify"));
    console.log("PASS 5: Mobile HMAC bypass blocked, legacy verify-email allowlist & purpose separation verified");

    console.log("\nALL AUTH MODE SECURITY TESTS PASSED.");
  } finally {
    if (origAuthMode !== undefined) process.env.AUTH_MODE = origAuthMode;
    else delete process.env.AUTH_MODE;
    if (origMobileSecret !== undefined) process.env.MOBILE_ATTESTATION_SECRET = origMobileSecret;
    else delete process.env.MOBILE_ATTESTATION_SECRET;
    if (origGoogleClientId !== undefined) process.env.GOOGLE_CLIENT_ID = origGoogleClientId;
    else delete process.env.GOOGLE_CLIENT_ID;
    if (origAndroidClientIds !== undefined) process.env.GOOGLE_ANDROID_CLIENT_IDS = origAndroidClientIds;
    else delete process.env.GOOGLE_ANDROID_CLIENT_IDS;
    OAuth2Client.prototype.verifyIdToken = origVerifyIdToken;
    User.findOne = origUserFindOne;
    User.findById = origUserFindById;
    User.create = origUserCreate;
    ApprovedTester.findOne = origApprovedFindOne;
    ApprovedTester.exists = origApprovedExists;
    OtpVerification.findOne = origOtpFindOne;
    closeSocketServer();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  }
}

runTests().catch((err) => {
  console.error("AUTH MODE SECURITY TESTS FAILED:", err);
  process.exit(1);
});
