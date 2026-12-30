/**
 * Phase 6 — Production Readiness & Hardening Regression Suite
 *
 * Tests:
 * 1. Token revocation on POST /api/auth/logout across REST and Socket.IO
 * 2. Express security headers, disabled X-Powered-By, no-store on /api/auth
 * 3. Body size limits (413) and malformed JSON error sanitization (400 JSON, no stack)
 * 4. /api/health degraded state (503) when DB is disconnected
 * 5. Assignment command input length/type guard & battle unexpected 500 sanitization
 */
process.env.JWT_SECRET = process.env.JWT_SECRET || "phase6-prod-readiness-test-secret";
process.env.NODE_ENV = "test";
// Isolate this test suite from any local .env AUTH_MODE=invite_only setting without altering prod behavior
process.env.AUTH_MODE = "normal";

const assert = require("assert");
const http = require("http");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("./src/models/User");
const Progress = require("./src/models/Progress");
const { Battle } = require("./src/models/Battle");
const { app } = require("./src/server");
const { getDatabaseHealth } = require("./src/config/db");
const { initSocketServer } = require("./src/socket/socketServer");
const { clearRevokedCacheForTests } = require("./src/utils/tokenRevocation");

function httpReq(port, method, urlPath, { token = null, rawBody = null, jsonBody = null } = {}) {
  return new Promise((resolve, reject) => {
    const payload =
      rawBody !== null ? rawBody : jsonBody !== null ? JSON.stringify(jsonBody) : null;
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path: urlPath,
        method,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(payload !== null ? { "Content-Length": Buffer.byteLength(payload) } : {}),
        },
      },
      (res) => {
        let raw = "";
        res.on("data", (chunk) => (raw += chunk));
        res.on("end", () => {
          let parsed = null;
          try {
            parsed = JSON.parse(raw);
          } catch {
            parsed = null;
          }
          resolve({ status: res.statusCode, headers: res.headers, raw, json: parsed });
        });
      }
    );
    req.on("error", reject);
    if (payload !== null) req.write(payload);
    req.end();
  });
}

function wrapQuery(val) {
  return {
    _v: val,
    select() {
      return this;
    },
    lean() {
      return Promise.resolve(this._v);
    },
    then(resolve, reject) {
      return Promise.resolve(this._v).then(resolve, reject);
    },
  };
}

async function runTests() {
  console.log("=== RUNNING PHASE 6 PRODUCTION READINESS TESTS ===");
  clearRevokedCacheForTests();

  const userId = new mongoose.Types.ObjectId();
  const mockUser = {
    _id: userId,
    name: "Prod Audit User",
    email: "prod.audit@example.com",
    role: "student",
    isEmailVerified: true,
    authProvider: "local",
    friendId: "DEV-PROD01",
    privacy: {
      showLearningProgress: true,
      showStreaksAndAchievements: true,
      showArenaActivity: true,
    },
    arena: { totalXp: 0, level: 1, league: "Bronze" },
  };

  const origUserFindById = User.findById;
  const origProgressFindOne = Progress.findOne;
  const origBattleFindById = Battle.findById;
  const origBattleUpdateMany = Battle.updateMany;

  let server;
  try {
    User.findById = (id) =>
      wrapQuery(String(id) === String(userId) ? mockUser : null);
    Progress.findOne = async () => ({
      userId,
      pathwayId: "git",
      completedModules: ["git-01"],
      lastUpdated: new Date(),
    });
    Battle.findById = () => {
      throw new Error("INTERNAL_DB_SECRET_LEAK_TEST");
    };
    Battle.updateMany = async () => {
      throw new Error("INTERNAL_DB_SECRET_LEAK_TEST");
    };

    server = http.createServer(app);
    const io = initSocketServer(server);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = server.address().port;

    // Issue two distinct tokens representing two active client sessions
    const tokenSession1 = jwt.sign(
      { id: String(userId), sid: "s1" },
      process.env.JWT_SECRET,
      { algorithm: "HS256", expiresIn: "1h" }
    );
    const tokenSession2 = jwt.sign(
      { id: String(userId), sid: "s2" },
      process.env.JWT_SECRET,
      { algorithm: "HS256", expiresIn: "1h" }
    );

    // 1. Security headers + health degraded check when DB disconnected
    const dbHealth = getDatabaseHealth();
    assert.strictEqual(typeof dbHealth.status, "string");

    const healthRes = await httpReq(port, "GET", "/api/health");
    assert.strictEqual(healthRes.status, 200);
    assert.strictEqual(healthRes.json.success, true);
    assert.strictEqual(healthRes.headers["x-powered-by"], undefined);
    assert.strictEqual(healthRes.headers["x-content-type-options"], "nosniff");
    assert.strictEqual(healthRes.headers["x-frame-options"], "DENY");
    assert.strictEqual(healthRes.headers["referrer-policy"], "no-referrer");
    assert(healthRes.headers["permissions-policy"]);

    const readyRes = await httpReq(port, "GET", "/api/health/ready");
    if (!dbHealth.connected) {
      assert.strictEqual(readyRes.status, 503);
      assert.strictEqual(readyRes.json.status, "degraded");
    } else {
      assert.strictEqual(readyRes.status, 200);
      assert.strictEqual(readyRes.json.status, "ok");
    }

    // 2. Cache-Control: no-store on /api/auth/* + token works prior to logout
    const meBefore = await httpReq(port, "GET", "/api/auth/me", { token: tokenSession1 });
    assert.strictEqual(meBefore.status, 200);
    assert.strictEqual(meBefore.headers["cache-control"], "no-store");

    // 3. Logout revokes session1 across both REST and Socket.IO, preserving session2
    const logoutRes = await httpReq(port, "POST", "/api/auth/logout", {
      token: tokenSession1,
    });
    assert.strictEqual(logoutRes.status, 200);
    assert.strictEqual(logoutRes.json.success, true);

    const meAfterLogout = await httpReq(port, "GET", "/api/auth/me", {
      token: tokenSession1,
    });
    assert.strictEqual(meAfterLogout.status, 401);
    const progAfterLogout = await httpReq(port, "GET", "/api/progress/git", {
      token: tokenSession1,
    });
    assert.strictEqual(progAfterLogout.status, 401);

    const runSocketMiddleware = (rawToken) =>
      new Promise((resolve) => {
        const fakeSocket = {
          handshake: { auth: rawToken ? { token: rawToken } : {}, headers: {} },
        };
        const fns = io._fns || io.of("/")._fns;
        fns[0](fakeSocket, (err) => resolve({ err, socket: fakeSocket }));
      });
    const revokedSock = await runSocketMiddleware(tokenSession1);
    assert(revokedSock.err, "Revoked token must be rejected during Socket.IO handshake");

    // Session2 continues working without interruption
    const meSession2 = await httpReq(port, "GET", "/api/auth/me", {
      token: tokenSession2,
    });
    assert.strictEqual(meSession2.status, 200);
    const okSock = await runSocketMiddleware(tokenSession2);
    assert.strictEqual(okSock.err, undefined);

    // 4. Malformed JSON and oversized payload handling (safe JSON, no stack traces)
    const badJsonRes = await httpReq(port, "POST", "/api/auth/login", {
      rawBody: '{"email": bad_json',
    });
    assert.strictEqual(badJsonRes.status, 400);
    assert.strictEqual(badJsonRes.json.success, false);
    assert.strictEqual(badJsonRes.json.message, "Invalid JSON request body.");
    assert(!badJsonRes.raw.includes("SyntaxError"));

    const hugePayload = JSON.stringify({ data: "x".repeat(300 * 1024) });
    const tooLargeRes = await httpReq(port, "POST", "/api/auth/login", {
      rawBody: hugePayload,
    });
    assert.strictEqual(tooLargeRes.status, 413);
    assert.strictEqual(tooLargeRes.json.success, false);

    // 5. Assignment command length/type validation
    const hugeCmd = await httpReq(
      port,
      "POST",
      "/api/assignments/git/git-assignment-01/command",
      {
        token: tokenSession2,
        jsonBody: { command: "git " + "a".repeat(2500) },
      }
    );
    assert.strictEqual(hugeCmd.status, 400);

    // 6. Unexpected 500 error sanitization in battleController
    const battleErrRes = await httpReq(
      port,
      "GET",
      `/api/battles/${new mongoose.Types.ObjectId()}`,
      { token: tokenSession2 }
    );
    assert.strictEqual(battleErrRes.status, 500);
    assert.strictEqual(battleErrRes.json.success, false);
    assert(
      !String(battleErrRes.json.message).includes("INTERNAL_DB_SECRET_LEAK_TEST"),
      "Unexpected 500 error must not expose raw internal error message"
    );

    // 7. Express trust proxy resolves AWS EB ALB -> NGINX -> Express without XFF spoofing
    const proxyAddr = require("proxy-addr");
    const trustFn = app.get("trust proxy fn");
    assert.strictEqual(
      proxyAddr(
        {
          headers: { "x-forwarded-for": "198.51.100.99, 203.0.113.50, 10.0.1.42" },
          socket: { remoteAddress: "172.17.0.2" },
        },
        trustFn
      ),
      "203.0.113.50",
      "Two trusted hops (NGINX + VPC ALB) must extract real client IP and reject spoofed left XFF"
    );
    assert.strictEqual(
      proxyAddr(
        {
          headers: { "x-forwarded-for": "198.51.100.1, 203.0.113.77" },
          socket: { remoteAddress: "127.0.0.1" },
        },
        trustFn
      ),
      "203.0.113.77",
      "Single trusted loopback hop must stop at public client IP and reject spoofed left XFF"
    );

    console.log("ALL PHASE 6 PRODUCTION READINESS TESTS PASSED");
  } finally {
    clearRevokedCacheForTests();
    if (server) await new Promise((resolve) => server.close(resolve));
    User.findById = origUserFindById;
    Progress.findOne = origProgressFindOne;
    Battle.findById = origBattleFindById;
    Battle.updateMany = origBattleUpdateMany;
  }
}

runTests().catch((err) => {
  console.error("PHASE 6 TEST SUITE FAILED:", err);
  process.exit(1);
});
