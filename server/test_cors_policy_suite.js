/**
 * CORS Security & Policy Regression Suite
 * Verifies environment-configurable CORS allowlisting, fail-safe production defaults,
 * malformed/unapproved origin rejection, preflight OPTIONS, native/Flutter Origin-less clients,
 * and integration with JWT authentication + assignment authorization.
 */
process.env.JWT_SECRET = process.env.JWT_SECRET || "cors-policy-test-secret";

const assert = require("assert");
const http = require("http");
const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const {
  DEFAULT_DEV_CORS_ORIGINS,
  parseStrictOrigin,
  resolveAllowedOrigins,
  buildCorsOptions,
  corsErrorHandler,
} = require("./src/config/corsConfig");

const User = require("./src/models/User");
const Progress = require("./src/models/Progress");
const Activity = require("./src/models/Activity");
const AssignmentProgress = require("./src/models/AssignmentProgress");
const { AssignmentAssistanceUnlock } = require("./src/models/AssignmentAssistanceUnlock");
const assignmentRoutes = require("./src/routes/assignmentRoutes");

function sendHttp(port, { method = "GET", path = "/api/health", headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path,
        method,
        headers,
      },
      (res) => {
        let raw = "";
        res.on("data", (chunk) => (raw += chunk));
        res.on("end", () => {
          let json = null;
          try {
            json = JSON.parse(raw);
          } catch {
            json = null;
          }
          resolve({ status: res.statusCode, headers: res.headers, raw, json });
        });
      }
    );
    req.on("error", reject);
    req.end();
  });
}

function createCorsApp(envConfig, { withAssignmentRoutes = false } = {}) {
  const app = express();
  app.use(cors(buildCorsOptions(envConfig)));
  app.use(corsErrorHandler);
  app.use(express.json());
  app.get("/api/health", (req, res) => res.status(200).json({ success: true }));
  if (withAssignmentRoutes) {
    app.use("/api/assignments", assignmentRoutes);
  }
  return app;
}

function makeQueryStub(value) {
  const q = {
    select() { return q; },
    lean() { return Promise.resolve(value); },
    exec() { return Promise.resolve(value); },
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); },
  };
  return q;
}

async function runTests() {
  console.log("=== RUNNING CORS SECURITY & POLICY TESTS ===");

  const origUserFindById = User.findById;
  const origProgressFindOne = Progress.findOne;
  const origProgressUpdateOne = Progress.updateOne;
  const origActivityAggregate = Activity.aggregate;
  const origAsgnFindOne = AssignmentProgress.findOne;
  const origAsgnCreate = AssignmentProgress.create;
  const origAsgnUnlockFind = AssignmentAssistanceUnlock.find;

  const testUser = {
    _id: new mongoose.Types.ObjectId(),
    name: "CORS Auth User",
    email: "cors-user@example.com",
    isEmailVerified: true,
    learningPoints: { balance: 15, totalEarned: 15, totalSpent: 0 },
  };
  const validToken = jwt.sign({ id: testUser._id }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });

  User.findById = (id) =>
    makeQueryStub(String(id) === String(testUser._id) ? testUser : null);
  Progress.findOne = () => makeQueryStub(null);
  Progress.updateOne = async () => ({ matchedCount: 0, modifiedCount: 0, upsertedCount: 1 });
  Activity.aggregate = async () => [];
  AssignmentProgress.findOne = () => makeQueryStub(null);
  AssignmentAssistanceUnlock.find = () => makeQueryStub([]);
  AssignmentProgress.create = async (doc) => ({
    ...doc,
    _id: new mongoose.Types.ObjectId(),
    markModified() {},
    async save() {
      return this;
    },
  });

  const servers = [];

  try {
    // 1. Unit checks: parseStrictOrigin & resolveAllowedOrigins
    assert.strictEqual(parseStrictOrigin("https://app.example.com"), "https://app.example.com");
    assert.strictEqual(parseStrictOrigin("  http://localhost:5173  "), "http://localhost:5173");
    assert.strictEqual(parseStrictOrigin("*"), null);
    assert.strictEqual(parseStrictOrigin("https://*.example.com"), null);
    assert.strictEqual(parseStrictOrigin("javascript:alert(1)"), null);
    assert.strictEqual(parseStrictOrigin("https://app.example.com/path"), null);
    assert.strictEqual(parseStrictOrigin("https://app.example.com?q=1"), null);
    assert.strictEqual(parseStrictOrigin("https://user:pass@app.example.com"), null);
    assert.strictEqual(parseStrictOrigin("http://localhost:5173/"), null);
    assert.strictEqual(parseStrictOrigin("null"), null);
    assert.strictEqual(parseStrictOrigin("not-a-url"), null);

    // Production with missing/empty/wildcard CORS_ORIGINS fails closed ([])
    assert.deepStrictEqual(resolveAllowedOrigins({ NODE_ENV: "production" }), []);
    assert.deepStrictEqual(resolveAllowedOrigins({ NODE_ENV: "production", CORS_ORIGINS: "   " }), []);
    assert.deepStrictEqual(resolveAllowedOrigins({ NODE_ENV: "production", CORS_ORIGINS: "*,invalid" }), []);

    // CSV parsing trims whitespace & drops malformed entries
    assert.deepStrictEqual(
      resolveAllowedOrigins({
        NODE_ENV: "production",
        CORS_ORIGINS: " https://web.example.com , *, bad-origin , http://localhost:5173 ",
      }),
      ["https://web.example.com", "http://localhost:5173"]
    );

    // Development default permits ONLY explicitly listed local Vite origins
    assert.deepStrictEqual(
      resolveAllowedOrigins({ NODE_ENV: "development" }),
      DEFAULT_DEV_CORS_ORIGINS
    );

    // 2. Production explicit allowlist server + auth + assignment routes
    const prodApp = createCorsApp(
      {
        NODE_ENV: "production",
        CORS_ORIGINS: "http://localhost:5173, https://deployed-web.example.com",
      },
      { withAssignmentRoutes: true }
    );
    const prodServer = prodApp.listen(0);
    servers.push(prodServer);
    const prodPort = prodServer.address().port;

    // 2a. Approved Web origin receives exact ACAO header, no wildcard, credentials disabled
    const okOriginRes = await sendHttp(prodPort, {
      method: "GET",
      path: "/api/health",
      headers: { Origin: "https://deployed-web.example.com" },
    });
    assert.strictEqual(okOriginRes.status, 200);
    assert.strictEqual(
      okOriginRes.headers["access-control-allow-origin"],
      "https://deployed-web.example.com"
    );
    assert.notStrictEqual(okOriginRes.headers["access-control-allow-origin"], "*");
    assert.strictEqual(okOriginRes.headers["access-control-allow-credentials"], undefined);

    // 2b. Unapproved external and lookalike origins rejected with 403 and no ACAO
    for (const evil of [
      "https://evil.example.com",
      "https://deployed-web.example.com.attacker.org",
      "http://localhost:3000",
    ]) {
      const evilRes = await sendHttp(prodPort, {
        method: "GET",
        path: "/api/health",
        headers: { Origin: evil },
      });
      assert.strictEqual(evilRes.status, 403, `Expected 403 for ${evil}`);
      assert.strictEqual(evilRes.headers["access-control-allow-origin"], undefined);
      assert.strictEqual(evilRes.json?.errorCode, "CORS_ORIGIN_DENIED");
    }

    // 2c. Malformed origins rejected with 403 and no ACAO
    for (const bad of ["*", "null", "not-a-url", "https://deployed-web.example.com/evil"]) {
      const badRes = await sendHttp(prodPort, {
        method: "GET",
        path: "/api/health",
        headers: { Origin: bad },
      });
      assert.strictEqual(badRes.status, 403, `Expected 403 for malformed Origin: ${bad}`);
      assert.strictEqual(badRes.headers["access-control-allow-origin"], undefined);
    }

    // 2d. Preflight OPTIONS works for approved origins with Authorization & Content-Type headers
    const preflightOk = await sendHttp(prodPort, {
      method: "OPTIONS",
      path: "/api/assignments/git/git-assignment-01",
      headers: {
        Origin: "https://deployed-web.example.com",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "Authorization, Content-Type",
      },
    });
    assert.strictEqual(preflightOk.status, 204);
    assert.strictEqual(preflightOk.headers["access-control-max-age"], "600");
    assert.strictEqual(
      preflightOk.headers["access-control-allow-origin"],
      "https://deployed-web.example.com"
    );
    assert.ok(
      String(preflightOk.headers["access-control-allow-headers"] || "")
        .toLowerCase()
        .includes("authorization")
    );
    assert.ok(
      String(preflightOk.headers["access-control-allow-headers"] || "")
        .toLowerCase()
        .includes("content-type")
    );
    assert.strictEqual(preflightOk.headers["access-control-allow-credentials"], undefined);

    // Unapproved OPTIONS preflight is rejected with 403
    const preflightEvil = await sendHttp(prodPort, {
      method: "OPTIONS",
      path: "/api/assignments/git/git-assignment-01",
      headers: {
        Origin: "https://evil.example.com",
        "Access-Control-Request-Method": "POST",
      },
    });
    assert.strictEqual(preflightEvil.status, 403);
    assert.strictEqual(preflightEvil.headers["access-control-allow-origin"], undefined);

    // 2e. Missing Origin header (native Flutter Dio / server-to-server) works + preserves JWT & Phase 1 auth
    const flutterHealth = await sendHttp(prodPort, {
      method: "GET",
      path: "/api/health",
    });
    assert.strictEqual(flutterHealth.status, 200);
    assert.strictEqual(flutterHealth.headers["access-control-allow-origin"], undefined);

    const flutterUnauth = await sendHttp(prodPort, {
      method: "GET",
      path: "/api/assignments/git/git-assignment-01",
    });
    assert.strictEqual(flutterUnauth.status, 401);

    const flutterGitOk = await sendHttp(prodPort, {
      method: "GET",
      path: "/api/assignments/git/git-assignment-01",
      headers: { Authorization: `Bearer ${validToken}` },
    });
    assert.strictEqual(flutterGitOk.status, 200);

    const flutterTfLocked = await sendHttp(prodPort, {
      method: "GET",
      path: "/api/assignments/terraform/terraform-assignment-01",
      headers: { Authorization: `Bearer ${validToken}` },
    });
    assert.strictEqual(flutterTfLocked.status, 403);
    assert.strictEqual(flutterTfLocked.json?.isLocked, true);

    const webGitWithAuth = await sendHttp(prodPort, {
      method: "GET",
      path: "/api/assignments/git/git-assignment-01",
      headers: {
        Origin: "http://localhost:5173",
        Authorization: `Bearer ${validToken}`,
      },
    });
    assert.strictEqual(webGitWithAuth.status, 200);
    assert.strictEqual(
      webGitWithAuth.headers["access-control-allow-origin"],
      "http://localhost:5173"
    );

    // 3. Production with missing CORS_ORIGINS fails closed for browsers, keeps native Flutter working
    const prodMissingServer = createCorsApp({ NODE_ENV: "production" }).listen(0);
    servers.push(prodMissingServer);
    const prodMissingPort = prodMissingServer.address().port;

    const prodMissingBrowser = await sendHttp(prodMissingPort, {
      method: "GET",
      path: "/api/health",
      headers: { Origin: "http://localhost:5173" },
    });
    assert.strictEqual(prodMissingBrowser.status, 403);
    assert.strictEqual(prodMissingBrowser.headers["access-control-allow-origin"], undefined);

    const prodMissingFlutter = await sendHttp(prodMissingPort, {
      method: "GET",
      path: "/api/health",
    });
    assert.strictEqual(prodMissingFlutter.status, 200);

    // 4. Development default server permits local dev origins and rejects external origins
    const devServer = createCorsApp({ NODE_ENV: "development" }).listen(0);
    servers.push(devServer);
    const devPort = devServer.address().port;

    const devOk = await sendHttp(devPort, {
      method: "GET",
      path: "/api/health",
      headers: { Origin: "http://localhost:5173" },
    });
    assert.strictEqual(devOk.status, 200);
    assert.strictEqual(devOk.headers["access-control-allow-origin"], "http://localhost:5173");

    const devOtherLocalPort = await sendHttp(devPort, {
      method: "GET",
      path: "/api/health",
      headers: { Origin: "http://localhost:9999" },
    });
    assert.strictEqual(devOtherLocalPort.status, 200);
    assert.strictEqual(
      devOtherLocalPort.headers["access-control-allow-origin"],
      "http://localhost:9999"
    );

    const devRejectExternal = await sendHttp(devPort, {
      method: "GET",
      path: "/api/health",
      headers: { Origin: "https://evil.example.com" },
    });
    assert.strictEqual(devRejectExternal.status, 403);
    assert.strictEqual(devRejectExternal.headers["access-control-allow-origin"], undefined);

    // 5. Non-production preserves localhost dev origins even when CORS_ORIGINS is customized
    const devMixed = resolveAllowedOrigins({
      NODE_ENV: "development",
      CORS_ORIGINS: "https://staging-web.example.com",
    });
    assert.ok(devMixed.includes("https://staging-web.example.com"));
    for (const devOrigin of DEFAULT_DEV_CORS_ORIGINS) {
      assert.ok(devMixed.includes(devOrigin), `Missing dev origin: ${devOrigin}`);
    }

    console.log("  ✓ Approved origins, preflight OPTIONS, and Authorization headers verified");
    console.log("  ✓ Unapproved & malformed origins rejected cleanly with HTTP 403");
    console.log("  ✓ Missing CORS_ORIGINS in production fails safely without wildcard *");
    console.log("  ✓ Native Flutter (missing Origin) and Phase 1 assignment auth remain intact");
    console.log("=== ALL CORS SECURITY & POLICY TESTS PASSED! ===");
  } finally {
    User.findById = origUserFindById;
    Progress.findOne = origProgressFindOne;
    Progress.updateOne = origProgressUpdateOne;
    Activity.aggregate = origActivityAggregate;
    AssignmentProgress.findOne = origAsgnFindOne;
    AssignmentProgress.create = origAsgnCreate;
    AssignmentAssistanceUnlock.find = origAsgnUnlockFind;
    for (const srv of servers) {
      srv.close();
    }
  }
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
