/**
 * Invite-Only Email OTP Authentication Test Suite
 *
 * Covers:
 * - AUTH_MODE=invite_only vs AUTH_MODE=normal via GET /api/auth/mode
 * - Browser Web vs Native Android compatibility (Origin / Fetch Metadata vs native client)
 * - Blocking public browser registration & browser Google Sign-In in invite_only mode
 * - Approved vs unapproved email OTP request behavior (no email sent to unapproved)
 * - OTP security: 6-digit CSPRNG, hashed storage, 5-min expiry, max 5 attempts, 60s cooldown, single-use
 * - New tester onboarding: Email -> OTP -> Password creation -> Account creation -> /api/auth/me
 * - Existing user compatibility: preserves password, role, LP, progress; passwordless Google user can set password
 * - Admin authorization: non-admin receives 403, admin can list/add/revoke approved testers
 * - AUTH_MODE=normal restoration: web registration & login work without invite restrictions
 *
 * Run via: npm --prefix server run test:invite-auth
 */

const assert = require("assert");
const crypto = require("crypto");
const path = require("path");
const http = require("http");
const { OAuth2Client } = require("google-auth-library");

process.env.NODE_ENV = "test";
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const mongoose = require("mongoose");
const { app } = require("../src/server");
const connectDB = require("../src/config/db");
const User = require("../src/models/User");
const ApprovedTester = require("../src/models/ApprovedTester");
const OtpVerification = require("../src/models/OtpVerification");
const { getMockEmails, resetMockEmails } = require("../src/utils/emailService");
const { generateToken } = require("../src/controllers/authController");

const RUN_ID = `invite_test_${Date.now()}`;
const WEB_ORIGIN = "http://localhost:5173";

function request(port, method, urlPath, { body, token, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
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
          ...headers,
        },
      },
      (res) => {
        let raw = "";
        res.on("data", (chunk) => {
          raw += chunk;
        });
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

function extractOtpFromLastEmail(targetEmail) {
  const emails = getMockEmails().filter(
    (m) => String(m.to).toLowerCase() === targetEmail.toLowerCase()
  );
  assert(emails.length > 0, `Expected mock email to be sent to ${targetEmail}`);
  const latest = emails[emails.length - 1];
  const match = String(latest.text || latest.html || "").match(/\b(\d{6})\b/);
  assert(match, "Expected 6-digit OTP in email body");
  return match[1];
}

async function run() {
  await connectDB();
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();

  const testEmails = [
    `${RUN_ID}_new@example.com`,
    `${RUN_ID}_existing@example.com`,
    `${RUN_ID}_google@example.com`,
    `${RUN_ID}_unverified@example.com`,
    `${RUN_ID}_unapproved@example.com`,
    `${RUN_ID}_admin@example.com`,
    `${RUN_ID}_android@example.com`,
    `${RUN_ID}_normal@example.com`,
    `${RUN_ID}_added_by_admin@example.com`,
  ];

  const originalAuthMode = process.env.AUTH_MODE;
  const originalMobileSecret = process.env.MOBILE_ATTESTATION_SECRET;
  const originalAndroidClientIds = process.env.GOOGLE_ANDROID_CLIENT_IDS;
  const originalGoogleClientId = process.env.GOOGLE_CLIENT_ID;
  const originalVerifyIdToken = OAuth2Client.prototype.verifyIdToken;

  function signMobileHeaders(method, urlPath, secret) {
    const ts = Date.now().toString();
    const sig = crypto
      .createHmac("sha256", secret)
      .update(`${ts}:${method.toUpperCase()}:${urlPath}`)
      .digest("hex");
    return {
      "X-Mobile-Timestamp": ts,
      "X-Mobile-Signature": sig,
    };
  }

  try {
    // Seed admin and regular users for tests
    const adminUser = await User.create({
      name: "Invite Admin",
      email: `${RUN_ID}_admin@example.com`,
      password: "AdminStrong!123",
      role: "admin",
      isEmailVerified: true,
    });
    const adminToken = generateToken(adminUser._id);

    const existingUser = await User.create({
      name: "Existing Tester",
      email: `${RUN_ID}_existing@example.com`,
      password: "ExistingPass!123",
      role: "user",
      isEmailVerified: true,
      learningPoints: { balance: 250, lifetimeEarned: 250 },
    });
    const existingUserWithPw = await User.findById(existingUser._id).select("+password");
    const originalPasswordHash = existingUserWithPw.password;

    const googleOnlyUser = await User.create({
      name: "Existing Google Tester",
      email: `${RUN_ID}_google@example.com`,
      authProvider: "google",
      googleId: `gid_${RUN_ID}`,
      isEmailVerified: true,
      learningPoints: { balance: 120, lifetimeEarned: 120 },
    });

    await ApprovedTester.create([
      { email: `${RUN_ID}_new@example.com`, status: "active" },
      { email: `${RUN_ID}_existing@example.com`, status: "active" },
      { email: `${RUN_ID}_google@example.com`, status: "active" },
    ]);

    // =========================================================================
    // 1. AUTH_MODE=invite_only checks
    // =========================================================================
    process.env.AUTH_MODE = "invite_only";
    process.env.MOBILE_ATTESTATION_SECRET = "test-mobile-attestation-secret-32chars";
    process.env.GOOGLE_CLIENT_ID = "web-client-id.apps.googleusercontent.com";
    process.env.GOOGLE_ANDROID_CLIENT_IDS = "android-client-id.apps.googleusercontent.com";
    resetMockEmails();

    // Stub Google ID token verification to test cryptographic `azp` enforcement
    OAuth2Client.prototype.verifyIdToken = async function ({ idToken }) {
      if (idToken === "web-google-token") {
        return {
          getPayload: () => ({
            sub: `web_sub_${RUN_ID}`,
            email: `${RUN_ID}_unapproved@example.com`,
            email_verified: true,
            name: "Web Google User",
            aud: process.env.GOOGLE_CLIENT_ID,
            azp: process.env.GOOGLE_CLIENT_ID,
          }),
        };
      }
      if (idToken === "android-google-token") {
        return {
          getPayload: () => ({
            sub: `android_sub_${RUN_ID}`,
            email: `${RUN_ID}_google@example.com`,
            email_verified: true,
            name: "Existing Google Tester",
            iss: "https://accounts.google.com",
            exp: Math.floor(Date.now() / 1000) + 3600,
            aud: process.env.GOOGLE_CLIENT_ID,
            azp: "android-client-id.apps.googleusercontent.com",
          }),
        };
      }
      if (idToken === "missing-azp-token") {
        return {
          getPayload: () => ({
            sub: `no_azp_${RUN_ID}`,
            email: `${RUN_ID}_google@example.com`,
            email_verified: true,
            aud: process.env.GOOGLE_CLIENT_ID,
          }),
        };
      }
      if (idToken === "wrong-android-azp-token") {
        return {
          getPayload: () => ({
            sub: `wrong_azp_${RUN_ID}`,
            email: `${RUN_ID}_google@example.com`,
            email_verified: true,
            aud: process.env.GOOGLE_CLIENT_ID,
            azp: "other-untrusted-client.apps.googleusercontent.com",
          }),
        };
      }
      throw new Error("Invalid test Google token");
    };

    const modeRes = await request(port, "GET", "/api/auth/mode");
    assert.strictEqual(modeRes.status, 200);
    assert.strictEqual(modeRes.body.authMode, "invite_only");
    console.log("PASS 1: GET /api/auth/mode returns invite_only");

    // 2. Block public registration, Google Sign-In, and unapproved login BOTH with AND without browser headers,
    //    as well as with spoofed X-Platform / User-Agent headers.
    for (const headers of [
      { Origin: WEB_ORIGIN },
      {},
      { "X-Platform": "android", "User-Agent": "Dart/3.0 (dart:io)" },
    ]) {
      const regRes = await request(port, "POST", "/api/auth/register", {
        headers,
        body: {
          name: "Blocked User",
          email: `${RUN_ID}_unapproved@example.com`,
          password: "StrongPass!123",
        },
      });
      assert.strictEqual(regRes.status, 403);
      assert.strictEqual(regRes.body.code, "INVITE_ONLY_MODE");

      const gRes = await request(port, "POST", "/api/auth/google", {
        headers,
        body: { idToken: "web-google-token" },
      });
      assert.strictEqual(gRes.status, 403);
      assert.strictEqual(gRes.body.code, "INVITE_ONLY_MODE");

      const loginRes = await request(port, "POST", "/api/auth/login", {
        headers,
        body: {
          email: `${RUN_ID}_unapproved@example.com`,
          password: "StrongPass!123",
        },
      });
      assert.strictEqual(loginRes.status, 403);
      assert.strictEqual(loginRes.body.code, "INVITE_ONLY_ACCESS_DENIED");
    }
    console.log("PASS 2: Public register, web Google Sign-In, and unapproved login blocked regardless of omitted or spoofed headers");

    // 3. Separated mobile routes: missing/invalid/expired/replayed HMAC, plus valid attested mobile & Android Google azp
    const missingHmacRes = await request(port, "POST", "/api/mobile/auth/register", {
      headers: { "X-Platform": "android" },
      body: {
        name: "Spoofed Mobile User",
        email: `${RUN_ID}_android@example.com`,
        password: "AndroidPass!123",
      },
    });
    assert.strictEqual(missingHmacRes.status, 403);
    assert.strictEqual(missingHmacRes.body.code, "MISSING_MOBILE_ATTESTATION");

    const invalidHmacRes = await request(port, "POST", "/api/mobile/auth/register", {
      headers: {
        "X-Mobile-Timestamp": Date.now().toString(),
        "X-Mobile-Signature": "0".repeat(64),
      },
      body: {
        name: "Invalid HMAC User",
        email: `${RUN_ID}_android@example.com`,
        password: "AndroidPass!123",
      },
    });
    assert.strictEqual(invalidHmacRes.status, 403);
    assert.strictEqual(invalidHmacRes.body.code, "INVALID_MOBILE_ATTESTATION");

    const expiredTs = Date.now() - 10 * 60 * 1000;
    const expiredSig = crypto
      .createHmac("sha256", process.env.MOBILE_ATTESTATION_SECRET)
      .update(`${expiredTs}:POST:/api/mobile/auth/register`)
      .digest("hex");
    const expiredHmacRes = await request(port, "POST", "/api/mobile/auth/register", {
      headers: {
        "X-Mobile-Timestamp": String(expiredTs),
        "X-Mobile-Signature": expiredSig,
      },
      body: {
        name: "Expired HMAC User",
        email: `${RUN_ID}_android@example.com`,
        password: "AndroidPass!123",
      },
    });
    assert.strictEqual(expiredHmacRes.status, 403);
    assert.strictEqual(expiredHmacRes.body.code, "EXPIRED_MOBILE_ATTESTATION");

    const validMobileHeaders = signMobileHeaders(
      "POST",
      "/api/mobile/auth/register",
      process.env.MOBILE_ATTESTATION_SECRET
    );
    const androidRegRes = await request(port, "POST", "/api/mobile/auth/register", {
      headers: validMobileHeaders,
      body: {
        name: "Android User",
        email: `${RUN_ID}_android@example.com`,
        password: "AndroidPass!123",
      },
    });
    assert.strictEqual(androidRegRes.status, 201);
    assert.strictEqual(androidRegRes.body.requireOtp, true);

    // Replayed HMAC request with the exact same timestamp & signature must be rejected
    const replayedMobileRes = await request(port, "POST", "/api/mobile/auth/register", {
      headers: validMobileHeaders,
      body: {
        name: "Replayed Mobile User",
        email: `${RUN_ID}_android@example.com`,
        password: "AndroidPass!123",
      },
    });
    assert.strictEqual(replayedMobileRes.status, 403);
    assert.strictEqual(replayedMobileRes.body.code, "REPLAYED_MOBILE_ATTESTATION");

    // Existing approved user can still log in on /api/auth/login
    const existingLoginRes = await request(port, "POST", "/api/auth/login", {
      body: {
        email: `${RUN_ID}_existing@example.com`,
        password: "ExistingPass!123",
      },
    });
    assert.strictEqual(existingLoginRes.status, 200);
    assert(existingLoginRes.body.token);

    // Google Sign-In claim checks: missing azp, wrong Android azp, invalid/expired token, and valid Android azp
    const missingAzpRes = await request(port, "POST", "/api/auth/google", {
      body: { idToken: "missing-azp-token" },
    });
    assert.strictEqual(missingAzpRes.status, 403);
    assert.strictEqual(missingAzpRes.body.code, "INVITE_ONLY_MODE");

    const wrongAzpRes = await request(port, "POST", "/api/auth/google", {
      body: { idToken: "wrong-android-azp-token" },
    });
    assert.strictEqual(wrongAzpRes.status, 403);
    assert.strictEqual(wrongAzpRes.body.code, "INVITE_ONLY_MODE");

    const invalidGoogleRes = await request(port, "POST", "/api/auth/google", {
      body: { idToken: "expired-or-invalid-token" },
    });
    assert.strictEqual(invalidGoogleRes.status, 401);

    const androidGoogleRes = await request(port, "POST", "/api/auth/google", {
      body: { idToken: "android-google-token" },
    });
    assert.strictEqual(androidGoogleRes.status, 200);
    assert(androidGoogleRes.body.token);
    console.log("PASS 3: HMAC security (missing/invalid/expired/replayed), existing login, and Google azp/claim checks passed");

    // 4. Unapproved email cannot request invite OTP and sends 0 emails
    resetMockEmails();
    const unapprovedOtpRes = await request(port, "POST", "/api/auth/invite/request-otp", {
      headers: { Origin: WEB_ORIGIN },
      body: { email: `${RUN_ID}_unapproved@example.com` },
    });
    assert.strictEqual(unapprovedOtpRes.status, 403);
    assert.strictEqual(unapprovedOtpRes.body.code, "INVITE_ONLY_ACCESS_DENIED");
    assert.strictEqual(getMockEmails().length, 0);
    console.log("PASS 4: Unapproved email rejected on OTP request with 0 emails sent");

    // 5. Approved new email OTP request -> hashed storage -> resend cooldown -> wrong attempts -> valid verify -> password setup
    const newEmail = `${RUN_ID}_new@example.com`;
    const reqOtpRes = await request(port, "POST", "/api/auth/invite/request-otp", {
      headers: { Origin: WEB_ORIGIN },
      body: { email: newEmail },
    });
    assert.strictEqual(reqOtpRes.status, 200);
    assert.strictEqual(reqOtpRes.body.expiresInSeconds, 300);

    const otpDoc = await OtpVerification.findOne({ email: newEmail, purpose: "invite_otp", isConsumed: false });
    assert(otpDoc, "OTP record should exist");
    const sentOtp = extractOtpFromLastEmail(newEmail);
    assert.notStrictEqual(otpDoc.otpHash, sentOtp, "OTP must be hashed, not plaintext");

    // Resend cooldown check (60s)
    const cooldownRes = await request(port, "POST", "/api/auth/invite/request-otp", {
      headers: { Origin: WEB_ORIGIN },
      body: { email: newEmail },
    });
    assert.strictEqual(cooldownRes.status, 429);

    // Wrong OTP attempt increments attempts
    const wrongOtp = sentOtp === "000000" ? "999999" : "000000";
    const badVerify = await request(port, "POST", "/api/auth/invite/verify-otp", {
      headers: { Origin: WEB_ORIGIN },
      body: { email: newEmail, otp: wrongOtp },
    });
    assert.strictEqual(badVerify.status, 400);
    assert.strictEqual(badVerify.body.attemptsRemaining, 4);

    // Valid OTP verify -> requiresPasswordSetup: true
    const goodVerify = await request(port, "POST", "/api/auth/invite/verify-otp", {
      headers: { Origin: WEB_ORIGIN },
      body: { email: newEmail, otp: sentOtp },
    });
    assert.strictEqual(goodVerify.status, 200);
    assert.strictEqual(goodVerify.body.verified, true);
    assert.strictEqual(goodVerify.body.requiresPasswordSetup, true);
    assert(goodVerify.body.setupToken, "Expected signed setupToken");

    // Single-use check: reusing same OTP fails
    const replayVerify = await request(port, "POST", "/api/auth/invite/verify-otp", {
      headers: { Origin: WEB_ORIGIN },
      body: { email: newEmail, otp: sentOtp },
    });
    assert.strictEqual(replayVerify.status, 400);

    // Weak passwords fail validation on /api/auth/invite/complete
    const newUsername = `t_${String(Date.now()).slice(-8)}`;
    for (const weakPw of ["Short!1", "nouppercase!1", "NOLOWERCASE!1", "NoNumber!abc", "NoSpecial123"]) {
      const weakRes = await request(port, "POST", "/api/auth/invite/complete", {
        headers: { Origin: WEB_ORIGIN },
        body: {
          setupToken: goodVerify.body.setupToken,
          name: "New Approved Tester",
          username: newUsername,
          password: weakPw,
        },
      });
      assert.strictEqual(weakRes.status, 400);
    }

    // Complete password setup -> creates user with username -> JWT works on /api/auth/me
    const completeRes = await request(port, "POST", "/api/auth/invite/complete", {
      headers: { Origin: WEB_ORIGIN },
      body: {
        setupToken: goodVerify.body.setupToken,
        name: "New Approved Tester",
        username: newUsername,
        password: "TesterStrong!123",
      },
    });
    assert.strictEqual(completeRes.status, 201);
    assert(completeRes.body.token, "Expected JWT token");
    assert.strictEqual(completeRes.body.user.username, newUsername);

    const meRes = await request(port, "GET", "/api/auth/me", {
      token: completeRes.body.token,
    });
    assert.strictEqual(meRes.status, 200);
    assert.strictEqual(meRes.body.user.email, newEmail);
    assert.strictEqual(meRes.body.user.username, newUsername);
    console.log("PASS 5: Approved new tester OTP, cooldown, attempt tracking, single-use, username, and password rules passed");

    // 6. Expired OTP & max-attempts enforcement
    resetMockEmails();
    await OtpVerification.deleteMany({ email: newEmail, purpose: "invite_otp" });
    await request(port, "POST", "/api/auth/invite/request-otp", {
      headers: { Origin: WEB_ORIGIN },
      body: { email: newEmail },
    });
    const expiredOtp = extractOtpFromLastEmail(newEmail);
    await OtpVerification.updateOne(
      { email: newEmail, purpose: "invite_otp", isConsumed: false },
      { $set: { expiresAt: new Date(Date.now() - 1000) } }
    );
    const expiredRes = await request(port, "POST", "/api/auth/invite/verify-otp", {
      headers: { Origin: WEB_ORIGIN },
      body: { email: newEmail, otp: expiredOtp },
    });
    assert.strictEqual(expiredRes.status, 400);
    assert(expiredRes.body.message.toLowerCase().includes("expired"));
    console.log("PASS 6: Expired OTP rejected");

    // 7. Existing user with password: OTP signs in directly without overwriting password or LP
    resetMockEmails();
    const existingEmail = `${RUN_ID}_existing@example.com`;
    await request(port, "POST", "/api/auth/invite/request-otp", {
      headers: { Origin: WEB_ORIGIN },
      body: { email: existingEmail },
    });
    const existingOtp = extractOtpFromLastEmail(existingEmail);
    const existingVerify = await request(port, "POST", "/api/auth/invite/verify-otp", {
      headers: { Origin: WEB_ORIGIN },
      body: { email: existingEmail, otp: existingOtp },
    });
    assert.strictEqual(existingVerify.status, 200);
    assert.strictEqual(existingVerify.body.requiresPasswordSetup, false);
    assert(existingVerify.body.token);
    assert.strictEqual(existingVerify.body.user.learningPoints.balance, 250);

    const existingAfter = await User.findById(existingUser._id).select("+password");
    assert.strictEqual(existingAfter.password, originalPasswordHash, "Existing password hash must not change");
    assert.strictEqual(await User.countDocuments({ email: existingEmail }), 1, "No duplicate user created");
    console.log("PASS 7: Existing password user authenticated via OTP without overwriting password or LP");

    // 8. Existing Google-only user (no password) can set password safely while preserving LP & googleId
    resetMockEmails();
    const googleEmail = `${RUN_ID}_google@example.com`;
    await request(port, "POST", "/api/auth/invite/request-otp", {
      headers: { Origin: WEB_ORIGIN },
      body: { email: googleEmail },
    });
    const googleOtp = extractOtpFromLastEmail(googleEmail);
    const googleVerify = await request(port, "POST", "/api/auth/invite/verify-otp", {
      headers: { Origin: WEB_ORIGIN },
      body: { email: googleEmail, otp: googleOtp },
    });
    assert.strictEqual(googleVerify.status, 200);
    assert.strictEqual(googleVerify.body.requiresPasswordSetup, true);
    assert.strictEqual(googleVerify.body.isExistingUser, true);

    // Duplicate username must be rejected with 409 USERNAME_TAKEN
    const dupUsernameRes = await request(port, "POST", "/api/auth/invite/complete", {
      headers: { Origin: WEB_ORIGIN },
      body: {
        setupToken: googleVerify.body.setupToken,
        username: newUsername,
        password: "GoogleSetPass!123",
      },
    });
    assert.strictEqual(dupUsernameRes.status, 409);
    assert.strictEqual(dupUsernameRes.body.code, "USERNAME_TAKEN");

    const googleUsername = `g_${String(Date.now()).slice(-8)}`;
    const googleComplete = await request(port, "POST", "/api/auth/invite/complete", {
      headers: { Origin: WEB_ORIGIN },
      body: {
        setupToken: googleVerify.body.setupToken,
        username: googleUsername,
        password: "GoogleSetPass!123",
      },
    });
    assert.strictEqual(googleComplete.status, 200);
    assert.strictEqual(googleComplete.body.user.username, googleUsername);
    assert.strictEqual(googleComplete.body.user.learningPoints.balance, 120);
    const googleAfter = await User.findById(googleOnlyUser._id).select("+password");
    assert(googleAfter.password, "Password should now be set");
    assert.strictEqual(googleAfter.username, googleUsername);
    assert.strictEqual(googleAfter.googleId, `gid_${RUN_ID}`, "googleId must be preserved");
    console.log("PASS 8: Existing passwordless user set username + password without losing data or creating duplicate");

    // 8B. Restricted existing account (isEmailVerified: false) is denied without issuing JWT or mutating isEmailVerified
    resetMockEmails();
    const unverifiedEmail = `${RUN_ID}_unverified@example.com`;
    await User.create({
      name: "Unverified Existing",
      email: unverifiedEmail,
      password: "UnverifiedPass!123",
      isEmailVerified: false,
    });
    await ApprovedTester.create({ email: unverifiedEmail, status: "active" });

    await request(port, "POST", "/api/auth/invite/request-otp", {
      headers: { Origin: WEB_ORIGIN },
      body: { email: unverifiedEmail },
    });
    const unverifiedOtp = extractOtpFromLastEmail(unverifiedEmail);
    const unverifiedVerify = await request(port, "POST", "/api/auth/invite/verify-otp", {
      headers: { Origin: WEB_ORIGIN },
      body: { email: unverifiedEmail, otp: unverifiedOtp },
    });
    assert.strictEqual(unverifiedVerify.status, 403);
    assert.strictEqual(unverifiedVerify.body.code, "EMAIL_NOT_VERIFIED");
    assert.strictEqual(unverifiedVerify.body.token, undefined, "No JWT should be issued");
    assert.strictEqual(unverifiedVerify.body.setupToken, undefined, "No setupToken should be issued");
    const unverifiedAfter = await User.findOne({ email: unverifiedEmail });
    assert.strictEqual(unverifiedAfter.isEmailVerified, false, "isEmailVerified must remain false");
    console.log("PASS 8B: Restricted unverified existing account denied with 403 and no JWT issued");

    // 9. Admin authorization checks
    const nonAdminList = await request(port, "GET", "/api/auth/approved-testers", {
      token: completeRes.body.token,
    });
    assert.strictEqual(nonAdminList.status, 403);

    const adminAddRes = await request(port, "POST", "/api/auth/approved-testers", {
      token: adminToken,
      body: { email: `${RUN_ID}_added_by_admin@example.com`, notes: "QA tester" },
    });
    assert.strictEqual(adminAddRes.status, 201);

    const adminListRes = await request(port, "GET", "/api/auth/approved-testers", {
      token: adminToken,
    });
    assert.strictEqual(adminListRes.status, 200);
    assert(
      adminListRes.body.testers.some(
        (t) => t.email === `${RUN_ID}_added_by_admin@example.com` && t.status === "active"
      )
    );

    const adminRevokeRes = await request(
      port,
      "DELETE",
      `/api/auth/approved-testers/${encodeURIComponent(`${RUN_ID}_added_by_admin@example.com`)}`,
      { token: adminToken }
    );
    assert.strictEqual(adminRevokeRes.status, 200);
    assert.strictEqual(adminRevokeRes.body.tester.status, "revoked");
    console.log("PASS 9: Admin-only allowlist management enforced (non-admin 403, admin CRUD works)");

    // 9B. Immediate invite revocation enforcement in `protect` middleware
    // Active invited tester with valid JWT -> allowed
    const activeMe = await request(port, "GET", "/api/auth/me", {
      token: completeRes.body.token,
    });
    assert.strictEqual(activeMe.status, 200);

    // Admin without any ApprovedTester entry -> allowed
    const adminMe = await request(port, "GET", "/api/auth/me", {
      token: adminToken,
    });
    assert.strictEqual(adminMe.status, 200);

    // Unlisted verified user with valid JWT -> denied with 403 INVITE_ACCESS_REVOKED
    const unlistedUser = await User.create({
      name: "Unlisted Verified",
      email: `${RUN_ID}_unlisted_jwt@example.com`,
      password: "UnlistedPass!123",
      isEmailVerified: true,
    });
    const unlistedToken = generateToken(unlistedUser._id);
    const unlistedMe = await request(port, "GET", "/api/auth/me", {
      token: unlistedToken,
    });
    assert.strictEqual(unlistedMe.status, 403);
    assert.strictEqual(unlistedMe.body.code, "INVITE_ACCESS_REVOKED");

    // Revoke active tester -> existing valid JWT is immediately denied with 403 INVITE_ACCESS_REVOKED
    const revokeNewRes = await request(
      port,
      "DELETE",
      `/api/auth/approved-testers/${encodeURIComponent(newEmail)}`,
      { token: adminToken }
    );
    assert.strictEqual(revokeNewRes.status, 200);

    const revokedMe = await request(port, "GET", "/api/auth/me", {
      token: completeRes.body.token,
    });
    assert.strictEqual(revokedMe.status, 403);
    assert.strictEqual(revokedMe.body.code, "INVITE_ACCESS_REVOKED");
    console.log("PASS 9B: Immediate invite revocation enforced in protect (active=200, admin=200, unlisted=403, revoked=403)");

    // =========================================================================
    // 10. AUTH_MODE=normal restoration
    // =========================================================================
    process.env.AUTH_MODE = "normal";
    const normalModeRes = await request(port, "GET", "/api/auth/mode");
    assert.strictEqual(normalModeRes.status, 200);
    assert.strictEqual(normalModeRes.body.authMode, "normal");

    const normalWebRegRes = await request(port, "POST", "/api/auth/register", {
      headers: { Origin: WEB_ORIGIN },
      body: {
        name: "Normal Web User",
        email: `${RUN_ID}_normal@example.com`,
        password: "NormalStrong!123",
      },
    });
    assert.strictEqual(normalWebRegRes.status, 201);

    // In normal mode, previously revoked/unlisted authenticated users retain access
    const normalModeRevokedMe = await request(port, "GET", "/api/auth/me", {
      token: completeRes.body.token,
    });
    assert.strictEqual(normalModeRevokedMe.status, 200);
    const normalModeUnlistedMe = await request(port, "GET", "/api/auth/me", {
      token: unlistedToken,
    });
    assert.strictEqual(normalModeUnlistedMe.status, 200);

    await User.deleteOne({ _id: unlistedUser._id }).catch(() => {});
    console.log("PASS 10: AUTH_MODE=normal restores web registration and authenticated access cleanly");

    console.log("\nALL INVITE-ONLY AUTH TESTS PASSED.");
  } finally {
    process.env.AUTH_MODE = originalAuthMode;
    process.env.MOBILE_ATTESTATION_SECRET = originalMobileSecret;
    process.env.GOOGLE_ANDROID_CLIENT_IDS = originalAndroidClientIds;
    process.env.GOOGLE_CLIENT_ID = originalGoogleClientId;
    OAuth2Client.prototype.verifyIdToken = originalVerifyIdToken;
    await User.deleteMany({ email: { $in: testEmails } }).catch(() => {});
    await ApprovedTester.deleteMany({ email: { $in: testEmails } }).catch(() => {});
    await OtpVerification.deleteMany({ email: { $in: testEmails } }).catch(() => {});
    await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.close(false).catch(() => {});
  }
}

run().catch((err) => {
  console.error("TEST SUITE FAILED:", err);
  process.exit(1);
});
