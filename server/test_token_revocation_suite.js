/**
 * Phase 6A — Token Revocation Reliability Verification Suite
 *
 * Tests all 9 scenarios:
 * 1. Logout invalidates the current JWT.
 * 2. Revoked JWT remains invalid after server restart (cache cleared, persisted in DB).
 * 3. REST requests reject revoked tokens.
 * 4. Socket.IO rejects revoked tokens (new handshakes & disconnects active logged-out sockets).
 * 5. Expired tokens are handled cleanly (401 expired).
 * 6. MongoDB unavailable / query error behavior fails closed (503 / socket rejection).
 * 7. In-memory cache eviction (>10,000 entries) does not restore revoked token access.
 * 8. Concurrent logout vs in-flight authentication race cannot bypass revocation.
 * 9. Revoked-token TTL index uses expiresAt (expireAfterSeconds: 0) matching exact JWT exp.
 */
process.env.JWT_SECRET = process.env.JWT_SECRET || "phase6a-token-revocation-test-secret";
process.env.NODE_ENV = "test";
process.env.AUTH_MODE = "normal";

const assert = require("assert");
const http = require("http");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("./src/models/User");
const Progress = require("./src/models/Progress");
const RevokedToken = require("./src/models/RevokedToken");
const authRoutes = require("./src/routes/authRoutes");
const progressRoutes = require("./src/routes/progressRoutes");
const assignmentRoutes = require("./src/routes/assignmentRoutes");
const {
  hashToken,
  revokeToken,
  isTokenRevoked,
  markPersistentStoreActive,
  resetRevocationStateForTests,
} = require("./src/utils/tokenRevocation");
const {
  initSocketServer,
  closeSocketServer,
} = require("./src/socket/socketServer");

function httpReq(port, method, urlPath, token = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path: urlPath,
        method,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
      (res) => {
        let raw = "";
        res.on("data", (c) => (raw += c));
        res.on("end", () => {
          let json = null;
          try {
            json = JSON.parse(raw);
          } catch {
            json = null;
          }
          resolve({ status: res.statusCode, json, raw });
        });
      }
    );
    req.on("error", reject);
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
  console.log("=== RUNNING PHASE 6A TOKEN REVOCATION RELIABILITY TESTS ===");
  resetRevocationStateForTests({ resetDbObserved: true });
  closeSocketServer();

  const userId = new mongoose.Types.ObjectId();
  const mockUser = {
    _id: userId,
    name: "Revoke Test User",
    email: "revoke@example.com",
    role: "student",
    isEmailVerified: true,
    authProvider: "local",
    friendId: "DEV-REVOK1",
    privacy: {
      showLearningProgress: true,
      showStreaksAndAchievements: true,
      showArenaActivity: true,
    },
    arena: { totalXp: 0, level: 1, league: "Bronze" },
  };

  // In-memory simulated RevokedToken Mongo collection
  const revokedCollection = new Map();
  let simulateDbFailure = false;
  let delayUserLookupMs = 0;

  const origUserFindById = User.findById;
  const origProgressFindOne = Progress.findOne;
  const origRevokedUpsert = RevokedToken.findOneAndUpdate;
  const origRevokedFindOne = RevokedToken.findOne;
  const origConnDesc = Object.getOwnPropertyDescriptor(mongoose.connection, "readyState");
  const origProtoConnDesc = Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(mongoose.connection),
    "readyState"
  );
  const origNodeEnv = process.env.NODE_ENV;

  let simulatedReadyState = 1;
  const setMockReadyState = (state) => {
    simulatedReadyState = state;
  };

  let server;
  try {
    Object.defineProperty(mongoose.connection, "readyState", {
      configurable: true,
      get: () => simulatedReadyState,
    });

    User.findById = (id) => ({
      select() {
        return this;
      },
      lean() {
        return this;
      },
      async then(resolve, reject) {
        try {
          const waitMs = delayUserLookupMs;
          delayUserLookupMs = 0;
          if (waitMs > 0) {
            await new Promise((r) => setTimeout(r, waitMs));
          }
          resolve(String(id) === String(userId) ? mockUser : null);
        } catch (e) {
          reject(e);
        }
      },
    });

    Progress.findOne = async () => ({
      userId,
      pathwayId: "git",
      completedModules: ["git-01"],
      lastUpdated: new Date(),
    });

    RevokedToken.findOneAndUpdate = async (filter, update) => {
      if (simulateDbFailure) {
        throw new Error("Simulated MongoDB write failure");
      }
      if (!revokedCollection.has(filter.tokenHash)) {
        revokedCollection.set(filter.tokenHash, { ...update.$setOnInsert });
      }
      return revokedCollection.get(filter.tokenHash);
    };

    RevokedToken.findOne = (query) => ({
      _q: query,
      select() {
        return this;
      },
      lean() {
        return this.exec();
      },
      async exec() {
        if (simulateDbFailure) {
          throw new Error("Simulated MongoDB read failure");
        }
        const rec = revokedCollection.get(this._q.tokenHash);
        if (!rec) return null;
        // Respect TTL query expiresAt > $gt
        const gtDate = this._q.expiresAt?.$gt;
        if (gtDate && new Date(rec.expiresAt) <= new Date(gtDate)) {
          return null;
        }
        return rec;
      },
      then(resolve, reject) {
        return this.exec().then(resolve, reject);
      },
    });

    const app = express();
    app.use(express.json());
    app.use("/api/auth", authRoutes);
    app.use("/api/progress", progressRoutes);
    app.use("/api/assignments", assignmentRoutes);

    server = http.createServer(app);
    const io = initSocketServer(server);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = server.address().port;

    const runSocketMiddleware = (rawToken) =>
      new Promise((resolve) => {
        const fakeSocket = {
          handshake: { auth: rawToken ? { token: rawToken } : {}, headers: {} },
        };
        const fns = io._fns || io.of("/")._fns;
        fns[0](fakeSocket, (err) => resolve({ err, socket: fakeSocket }));
      });

    // Tokens
    const tok1 = jwt.sign({ id: String(userId), sid: "s1" }, process.env.JWT_SECRET, {
      algorithm: "HS256",
      expiresIn: "2h",
    });
    const tok2 = jwt.sign({ id: String(userId), sid: "s2" }, process.env.JWT_SECRET, {
      algorithm: "HS256",
      expiresIn: "2h",
    });
    const tokLong = jwt.sign({ id: String(userId), sid: "long" }, process.env.JWT_SECRET, {
      algorithm: "HS256",
      expiresIn: "30d",
    });
    const tokExpired = jwt.sign({ id: String(userId), sid: "exp" }, process.env.JWT_SECRET, {
      algorithm: "HS256",
      expiresIn: -5,
    });

    // Attach simulated already-connected sockets on io.sockets.sockets for Scenario 4
    let sock1Disconnected = false;
    let sock2Disconnected = false;
    const tok1Check = await runSocketMiddleware(tok1);
    const tok2Check = await runSocketMiddleware(tok2);
    assert.strictEqual(tok1Check.err, undefined);
    assert.strictEqual(tok2Check.err, undefined);
    io.sockets.sockets.set("sock-1", {
      data: tok1Check.socket.data,
      disconnect: () => {
        sock1Disconnected = true;
      },
    });
    io.sockets.sockets.set("sock-2", {
      data: tok2Check.socket.data,
      disconnect: () => {
        sock2Disconnected = true;
      },
    });

    // Scenario 1 & 3 & 4: Logout invalidates JWT; REST & Socket.IO reject; live socket disconnected
    const beforeMe = await httpReq(port, "GET", "/api/auth/me", tok1);
    assert.strictEqual(beforeMe.status, 200);

    const logoutRes = await httpReq(port, "POST", "/api/auth/logout", tok1);
    assert.strictEqual(logoutRes.status, 200);
    assert.strictEqual(sock1Disconnected, true, "Active socket using revoked token must disconnect");
    assert.strictEqual(sock2Disconnected, false, "Other session socket must remain connected");

    const tok1Hash = hashToken(tok1);
    assert(revokedCollection.has(tok1Hash), "Hashed token must be persisted in RevokedToken");
    assert.strictEqual(revokedCollection.get(tok1Hash).tokenHash, tok1Hash);

    for (const p of ["/api/auth/me", "/api/progress/git", "/api/assignments/git/git-assignment-01"]) {
      const r = await httpReq(port, "GET", p, tok1);
      assert.strictEqual(r.status, 401, `${p} must reject revoked token with 401`);
    }
    const s1After = await runSocketMiddleware(tok1);
    assert.strictEqual(s1After.err?.message, "Authentication token has been revoked");

    // Non-revoked session still works
    assert.strictEqual((await httpReq(port, "GET", "/api/progress/git", tok2)).status, 200);
    assert.strictEqual((await runSocketMiddleware(tok2)).err, undefined);

    // Scenario 2: Server restart (in-memory cache wiped) -> revoked token stays rejected from DB
    resetRevocationStateForTests({ resetDbObserved: false });
    assert.strictEqual((await httpReq(port, "GET", "/api/auth/me", tok1)).status, 401);
    assert.strictEqual(
      (await runSocketMiddleware(tok1)).err?.message,
      "Authentication token has been revoked"
    );

    // Scenario 5: Expired token rejected cleanly on REST & Socket.IO
    const expLogout = await httpReq(port, "POST", "/api/auth/logout", tokExpired);
    assert.strictEqual(expLogout.status, 401);
    assert.strictEqual(expLogout.json.message, "Token has expired, please log in again");
    const expSock = await runSocketMiddleware(tokExpired);
    assert(expSock.err);

    // Scenario 6: MongoDB unavailable / read failure is FAIL-CLOSED (503 / socket rejection)
    resetRevocationStateForTests({ resetDbObserved: false }); // Ensure DB query runs for uncached tok2
    simulateDbFailure = true;
    const dbErrRest = await httpReq(port, "GET", "/api/progress/git", tok2);
    assert.strictEqual(dbErrRest.status, 503, "DB revocation query error must fail closed (503)");
    const dbErrSock = await runSocketMiddleware(tok2);
    assert(dbErrSock.err, "DB revocation query error must reject Socket.IO connection");

    // Cached revoked tok1 still rejected cleanly even while DB throws!
    revokedCollection.set(tok1Hash, { tokenHash: tok1Hash, expiresAt: new Date(Date.now() + 600000) });
    simulateDbFailure = false;
    await isTokenRevoked(tok1); // warm cache
    simulateDbFailure = true;
    assert.strictEqual((await httpReq(port, "GET", "/api/auth/me", tok1)).status, 401);
    simulateDbFailure = false;

    // Dropped connection after previously connected (readyState -> 0) MUST also fail closed
    resetRevocationStateForTests({ resetDbObserved: true });
    markPersistentStoreActive();
    setMockReadyState(0);
    const droppedRest = await httpReq(port, "GET", "/api/progress/git", tok2);
    assert.strictEqual(droppedRest.status, 503, "Mid-run DB disconnect must fail closed");
    const droppedLogout = await httpReq(port, "POST", "/api/auth/logout", tok2);
    assert.strictEqual(droppedLogout.status, 503, "Logout must not silently report 200 when DB is down");
    setMockReadyState(1);

    // Scenario 7: In-memory cache eviction (>10,000 entries) does not restore access to revoked tok1
    for (let i = 0; i < 10050; i += 1) {
      await revokeToken(`dummy.evict.token.${i}`, {
        expEpochSec: Math.floor(Date.now() / 1000) + 3600,
      });
    }
    const postEvictMe = await httpReq(port, "GET", "/api/auth/me", tok1);
    assert.strictEqual(
      postEvictMe.status,
      401,
      "Evicting in-memory cache must fall back to MongoDB and keep revoked token rejected"
    );

    // Scenario 8: Concurrent in-flight authentication vs logout race cannot bypass revocation
    resetRevocationStateForTests({ resetDbObserved: false });
    const tokConcurrent = jwt.sign({ id: String(userId), sid: "race" }, process.env.JWT_SECRET, {
      algorithm: "HS256",
      expiresIn: "1h",
    });
    delayUserLookupMs = 60;
    const inflightAuthPromise = httpReq(port, "GET", "/api/progress/git", tokConcurrent);
    // Wait 15ms so inflightAuth passed initial isTokenRevoked and is awaiting User.findById, then logout
    await new Promise((r) => setTimeout(r, 15));
    const concurrentLogoutPromise = httpReq(port, "POST", "/api/auth/logout", tokConcurrent);
    const [inflightRes, raceLogoutRes] = await Promise.all([
      inflightAuthPromise,
      concurrentLogoutPromise,
    ]);
    delayUserLookupMs = 0;
    assert.strictEqual(raceLogoutRes.status, 200);
    assert.strictEqual(
      inflightRes.status,
      401,
      "In-flight auth racing with logout must be rejected by post-lookup revocation check"
    );

    // Scenario 9: TTL index & expiresAt accuracy (records not pruned before token exp)
    const indexes = RevokedToken.schema.indexes();
    const ttlIdx = indexes.find(([fields, opts]) => fields.expiresAt === 1 && opts.expireAfterSeconds === 0);
    assert(ttlIdx, "RevokedToken must define TTL index { expiresAt: 1 } with expireAfterSeconds: 0");

    await revokeToken(tokLong, { userId }); // omit explicit expEpochSec to verify auto-decode
    const longRec = revokedCollection.get(hashToken(tokLong));
    const decodedLong = jwt.decode(tokLong);
    assert.strictEqual(
      new Date(longRec.expiresAt).getTime(),
      decodedLong.exp * 1000,
      "RevokedToken.expiresAt must match exact JWT exp timestamp (30d), not shorter 7d fallback"
    );
    assert(new Date(longRec.expiresAt).getTime() > Date.now() + 29 * 24 * 60 * 60 * 1000);

    console.log("ALL PHASE 6A TOKEN REVOCATION RELIABILITY TESTS PASSED");
  } finally {
    process.env.NODE_ENV = origNodeEnv;
    resetRevocationStateForTests({ resetDbObserved: true });
    closeSocketServer();
    if (server) await new Promise((resolve) => server.close(resolve));
    if (origConnDesc) {
      Object.defineProperty(mongoose.connection, "readyState", origConnDesc);
    } else if (origProtoConnDesc) {
      delete mongoose.connection.readyState;
    }
    User.findById = origUserFindById;
    Progress.findOne = origProgressFindOne;
    RevokedToken.findOneAndUpdate = origRevokedUpsert;
    RevokedToken.findOne = origRevokedFindOne;
  }
}

runTests().catch((err) => {
  console.error("PHASE 6A TOKEN REVOCATION SUITE FAILED:", err);
  process.exit(1);
});
