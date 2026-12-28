/**
 * Isolated Admin Dashboard & Approved Testers Backend Test Suite
 *
 * Uses an in-memory store for User / ApprovedTester / OtpVerification models
 * over the real Express HTTP application on 127.0.0.1:0 so NO production database
 * is ever touched or mutated.
 *
 * Covers:
 * - Admin-only access enforcement (401 unauth, 403 non-admin, 200/201 admin)
 * - Preventing regular users from adding themselves to allowlist
 * - Single tester creation, email normalization, invalid email rejection
 * - Duplicate email handling without overwriting existing records
 * - 550+ email bulk import via bulkWrite, deduplication, invalid rejection, CSV header handling
 * - Revoking a tester and blocking subsequent OTP requests & authenticated API calls
 * - Restoring a revoked tester while preserving existing notes
 * - Ensuring seedApprovedTestersFromEnv() never reactivates revoked testers
 */

const assert = require("assert");
const http = require("http");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "admin-testers-isolated-test-secret";

const User = require("../src/models/User");
const ApprovedTester = require("../src/models/ApprovedTester");
const OtpVerification = require("../src/models/OtpVerification");
const { seedApprovedTestersFromEnv } = require("../src/utils/seedApprovedTesters");
const { resetMockEmails, getMockEmails } = require("../src/utils/emailService");
const { app } = require("../src/server");

function makeQuery(resolveFn) {
  const state = { sortSpec: null, populateSpec: null, leanMode: false };
  return {
    select() {
      return this;
    },
    sort(spec) {
      state.sortSpec = spec;
      return this;
    },
    populate(field, selectFields) {
      state.populateSpec = { field, selectFields };
      return this;
    },
    lean() {
      state.leanMode = true;
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve()
        .then(() => resolveFn(state))
        .then(resolve, reject);
    },
  };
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
        res.on("data", (c) => (raw += c));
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

async function run() {
  console.log("=== RUNNING ISOLATED ADMIN APPROVED TESTERS TEST SUITE ===");

  const origAuthMode = process.env.AUTH_MODE;
  process.env.AUTH_MODE = "invite_only";
  resetMockEmails();

  const adminId = new mongoose.Types.ObjectId();
  const regularUserId = new mongoose.Types.ObjectId();
  const activeTesterUserId = new mongoose.Types.ObjectId();

  const usersStore = [
    {
      _id: adminId,
      name: "Platform Admin",
      email: "admin@learnops.test",
      role: "admin",
      isEmailVerified: true,
      friendId: "DEV-ADM001",
      learningPoints: { balance: 0, totalEarned: 0, totalSpent: 0 },
      save: async () => {},
    },
    {
      _id: regularUserId,
      name: "Regular User",
      email: "regular@learnops.test",
      role: "user",
      isEmailVerified: true,
      friendId: "DEV-REG001",
      learningPoints: { balance: 15, totalEarned: 15, totalSpent: 0 },
      save: async () => {},
    },
    {
      _id: activeTesterUserId,
      name: "Beta Tester",
      email: "existing.tester@example.com",
      role: "user",
      isEmailVerified: true,
      friendId: "DEV-TST001",
      learningPoints: { balance: 15, totalEarned: 15, totalSpent: 0 },
      save: async () => {},
    },
  ];

  const testersStore = [
    {
      _id: new mongoose.Types.ObjectId(),
      email: "existing.tester@example.com",
      status: "active",
      notes: "Original protected note",
      addedBy: adminId,
      lastVerifiedAt: new Date("2026-12-20T00:00:00Z"),
      createdAt: new Date("2026-12-20T00:00:00Z"),
    },
  ];
  const otpStore = [];

  // Save originals to restore cleanly
  const origUserFindById = User.findById;
  const origUserFindOne = User.findOne;
  const origApprovedFind = ApprovedTester.find;
  const origApprovedFindOne = ApprovedTester.findOne;
  const origApprovedCreate = ApprovedTester.create;
  const origApprovedFindOneAndUpdate = ApprovedTester.findOneAndUpdate;
  const origApprovedUpdateOne = ApprovedTester.updateOne;
  const origApprovedBulkWrite = ApprovedTester.bulkWrite;
  const origOtpFindOne = OtpVerification.findOne;
  const origOtpUpdateMany = OtpVerification.updateMany;
  const origOtpCreate = OtpVerification.create;

  function matchesFilter(doc, filter = {}) {
    return Object.entries(filter).every(([k, v]) => {
      if (v && typeof v === "object" && "$in" in v) {
        return v.$in.includes(doc[k]);
      }
      return String(doc[k]) === String(v);
    });
  }

  User.findById = (id) =>
    makeQuery(() => usersStore.find((u) => String(u._id) === String(id)) || null);
  User.findOne = (filter = {}) =>
    makeQuery(() => usersStore.find((u) => matchesFilter(u, filter)) || null);

  ApprovedTester.find = (filter = {}) =>
    makeQuery((state) => {
      let res = testersStore.filter((d) => matchesFilter(d, filter)).map((d) => ({ ...d }));
      if (state.sortSpec?.createdAt === -1) {
        res.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      }
      if (state.populateSpec?.field === "addedBy") {
        res = res.map((d) => {
          const owner = usersStore.find((u) => String(u._id) === String(d.addedBy));
          return {
            ...d,
            addedBy: owner ? { _id: owner._id, name: owner.name, email: owner.email } : null,
          };
        });
      }
      return res;
    });

  ApprovedTester.findOne = (filter = {}) =>
    makeQuery(() => testersStore.find((d) => matchesFilter(d, filter)) || null);

  ApprovedTester.create = async (doc) => {
    const email = String(doc.email).toLowerCase().trim();
    if (testersStore.some((d) => d.email === email)) {
      const err = new Error("Duplicate key");
      err.code = 11000;
      throw err;
    }
    const created = {
      _id: new mongoose.Types.ObjectId(),
      email,
      status: doc.status || "active",
      notes: doc.notes || "",
      addedBy: doc.addedBy || null,
      lastVerifiedAt: null,
      createdAt: new Date(),
    };
    testersStore.push(created);
    return { ...created };
  };

  ApprovedTester.findOneAndUpdate = async (filter, update) => {
    const doc = testersStore.find((d) => matchesFilter(d, filter));
    if (!doc) return null;
    if (update?.$set) Object.assign(doc, update.$set);
    return { ...doc };
  };

  ApprovedTester.updateOne = async (filter, update, opts = {}) => {
    const existing = testersStore.find((d) => matchesFilter(d, filter));
    if (existing) {
      if (update?.$set) Object.assign(existing, update.$set);
      return { matchedCount: 1, modifiedCount: 1, upsertedCount: 0 };
    }
    if (opts.upsert && update?.$setOnInsert) {
      testersStore.push({
        _id: new mongoose.Types.ObjectId(),
        lastVerifiedAt: null,
        createdAt: new Date(),
        ...update.$setOnInsert,
      });
      return { matchedCount: 0, modifiedCount: 0, upsertedCount: 1 };
    }
    return { matchedCount: 0, modifiedCount: 0, upsertedCount: 0 };
  };

  ApprovedTester.bulkWrite = async (ops) => {
    let upsertedCount = 0;
    let modifiedCount = 0;
    for (const op of ops) {
      if (op.updateOne) {
        const res = await ApprovedTester.updateOne(
          op.updateOne.filter,
          op.updateOne.update,
          { upsert: Boolean(op.updateOne.upsert) }
        );
        upsertedCount += res.upsertedCount || 0;
        modifiedCount += res.modifiedCount || 0;
      }
    }
    return { upsertedCount, modifiedCount };
  };

  OtpVerification.findOne = (filter = {}) =>
    makeQuery((state) => {
      let list = otpStore.filter((o) => matchesFilter(o, filter));
      if (state.sortSpec?.createdAt === -1) {
        list.sort((a, b) => b.createdAt - a.createdAt);
      }
      return list[0] || null;
    });
  OtpVerification.updateMany = async (filter, update) => {
    for (const o of otpStore) {
      if (matchesFilter(o, filter) && update?.$set) {
        Object.assign(o, update.$set);
      }
    }
  };
  OtpVerification.create = async (doc) => {
    const rec = { _id: new mongoose.Types.ObjectId(), createdAt: new Date(), ...doc };
    otpStore.push(rec);
    return rec;
  };

  const adminToken = jwt.sign({ id: String(adminId) }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "1h",
  });
  const regularToken = jwt.sign({ id: String(regularUserId) }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "1h",
  });
  const testerToken = jwt.sign({ id: String(activeTesterUserId) }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "1h",
  });

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();

  try {
    // 1. Unauthenticated access rejected with 401
    const unauthList = await httpRequest(port, "GET", "/api/auth/approved-testers");
    assert.strictEqual(unauthList.status, 401);

    // 2. Non-admin access rejected with 403 across all admin routes (incl. self-add attempt)
    const nonAdminGet = await httpRequest(port, "GET", "/api/auth/approved-testers", {
      token: regularToken,
    });
    assert.strictEqual(nonAdminGet.status, 403);

    const nonAdminSelfAdd = await httpRequest(port, "POST", "/api/auth/approved-testers", {
      token: regularToken,
      body: { email: "regular@learnops.test", notes: "Self escalate" },
    });
    assert.strictEqual(nonAdminSelfAdd.status, 403);
    assert.strictEqual(
      testersStore.some((d) => d.email === "regular@learnops.test"),
      false,
      "Non-admin must not be able to add themselves to allowlist"
    );

    const nonAdminBulk = await httpRequest(port, "POST", "/api/auth/approved-testers/bulk", {
      token: regularToken,
      body: { emails: ["attacker@example.com"] },
    });
    assert.strictEqual(nonAdminBulk.status, 403);

    const nonAdminRestore = await httpRequest(
      port,
      "PATCH",
      "/api/auth/approved-testers/existing.tester@example.com/restore",
      { token: regularToken }
    );
    assert.strictEqual(nonAdminRestore.status, 403);

    const nonAdminDelete = await httpRequest(
      port,
      "DELETE",
      "/api/auth/approved-testers/existing.tester@example.com",
      { token: regularToken }
    );
    assert.strictEqual(nonAdminDelete.status, 403);
    console.log("PASS 1: Admin authorization enforced (401 unauth, 403 non-admin on all endpoints)");

    // 3. Admin lists approved testers & stats
    const listRes = await httpRequest(port, "GET", "/api/auth/approved-testers", {
      token: adminToken,
    });
    assert.strictEqual(listRes.status, 200);
    assert.strictEqual(listRes.body.stats.total, 1);
    assert.strictEqual(listRes.body.stats.active, 1);
    assert.strictEqual(listRes.body.stats.revoked, 0);

    // 4. Add single tester + reject invalid + reject duplicate active without overwriting notes
    const invalidSingle = await httpRequest(port, "POST", "/api/auth/approved-testers", {
      token: adminToken,
      body: { email: "not-an-email" },
    });
    assert.strictEqual(invalidSingle.status, 400);

    const addSingle = await httpRequest(port, "POST", "/api/auth/approved-testers", {
      token: adminToken,
      body: { email: "  New.Tester@Example.com ", notes: "QA cohort 1" },
    });
    assert.strictEqual(addSingle.status, 201);
    assert.strictEqual(addSingle.body.tester.email, "new.tester@example.com");

    const dupAdd = await httpRequest(port, "POST", "/api/auth/approved-testers", {
      token: adminToken,
      body: { email: "EXISTING.TESTER@example.com", notes: "Overwrite attempt" },
    });
    assert.strictEqual(dupAdd.status, 409);
    assert.strictEqual(dupAdd.body.code, "TESTER_ALREADY_APPROVED");
    const protectedDoc = testersStore.find((d) => d.email === "existing.tester@example.com");
    assert.strictEqual(
      protectedDoc.notes,
      "Original protected note",
      "Duplicate add must never overwrite existing record notes"
    );
    console.log("PASS 2: Single add normalization, invalid rejection, and non-overwriting duplicate check passed");

    // 5. Revoke tester -> blocks OTP request + blocks authenticated APIs, and env seed cannot reactivate
    const revokeRes = await httpRequest(
      port,
      "DELETE",
      "/api/auth/approved-testers/existing.tester%40example.com",
      { token: adminToken }
    );
    assert.strictEqual(revokeRes.status, 200);
    assert.strictEqual(revokeRes.body.tester.status, "revoked");

    resetMockEmails();
    const revokedOtpReq = await httpRequest(port, "POST", "/api/auth/invite/request-otp", {
      body: { email: "existing.tester@example.com" },
    });
    assert.strictEqual(revokedOtpReq.status, 403);
    assert.strictEqual(revokedOtpReq.body.code, "INVITE_ONLY_ACCESS_DENIED");
    assert.strictEqual(getMockEmails().length, 0);

    const revokedApiCall = await httpRequest(port, "GET", "/api/auth/me", {
      token: testerToken,
    });
    assert.strictEqual(revokedApiCall.status, 403);
    assert.strictEqual(revokedApiCall.body.code, "INVITE_ACCESS_REVOKED");

    await seedApprovedTestersFromEnv({ APPROVED_TESTERS: "existing.tester@example.com" });
    assert.strictEqual(
      testersStore.find((d) => d.email === "existing.tester@example.com").status,
      "revoked",
      "Env seeding must never reactivate a revoked tester"
    );
    console.log("PASS 3: Revocation blocks OTP/API immediately and seedApprovedTesters preserves revoked status");

    // 6. Bulk import 550+ emails with CSV header, duplicates, invalid emails, existing active & revoked skipped
    const bulkBatch = ["email"];
    for (let i = 1; i <= 550; i += 1) {
      bulkBatch.push(`BulkTester${i}@example.com`);
    }
    bulkBatch.push("bulktester1@example.com"); // duplicate
    bulkBatch.push("new.tester@example.com"); // already active
    bulkBatch.push("existing.tester@example.com"); // currently revoked
    bulkBatch.push("invalid@@domain"); // invalid

    const bulkRes = await httpRequest(port, "POST", "/api/auth/approved-testers/bulk", {
      token: adminToken,
      body: { emails: bulkBatch, notes: "550 batch", reactivateRevoked: false },
    });
    assert.strictEqual(bulkRes.status, 201);
    assert.strictEqual(bulkRes.body.summary.insertedCount, 550);
    assert.strictEqual(bulkRes.body.summary.duplicatesRemoved, 1);
    assert.strictEqual(bulkRes.body.summary.invalidCount, 1);
    assert.strictEqual(bulkRes.body.summary.skippedActiveCount, 1);
    assert.strictEqual(bulkRes.body.summary.skippedRevokedCount, 1);
    assert.strictEqual(
      testersStore.find((d) => d.email === "existing.tester@example.com").status,
      "revoked",
      "Bulk import must not restore revoked tester unless reactivateRevoked is true"
    );
    console.log("PASS 4: 550+ email bulk import, deduplication, invalid rejection, and safe skip verified");

    // 7. Restore revoked tester preserving existing notes -> OTP + API access work again
    const restoreRes = await httpRequest(
      port,
      "PATCH",
      "/api/auth/approved-testers/existing.tester%40example.com/restore",
      { token: adminToken }
    );
    assert.strictEqual(restoreRes.status, 200);
    assert.strictEqual(restoreRes.body.tester.status, "active");
    assert.strictEqual(restoreRes.body.tester.notes, "Original protected note");

    const restoredOtpReq = await httpRequest(port, "POST", "/api/auth/invite/request-otp", {
      body: { email: "existing.tester@example.com" },
    });
    assert.strictEqual(restoredOtpReq.status, 200);
    assert.strictEqual(getMockEmails().length, 1);

    const restoredApiCall = await httpRequest(port, "GET", "/api/auth/me", {
      token: testerToken,
    });
    assert.strictEqual(restoredApiCall.status, 200);
    console.log("PASS 5: Restoring tester preserves notes and immediately restores OTP & API access");

    // 8. Partial unordered bulkWrite failure maps failed indices to emails while preserving successful writes
    testersStore.push(
      {
        _id: new mongoose.Types.ObjectId(),
        email: "revoked.ok@example.com",
        status: "revoked",
        notes: "Revoked A",
        addedBy: adminId,
        createdAt: new Date(),
      },
      {
        _id: new mongoose.Types.ObjectId(),
        email: "revoked.fail@example.com",
        status: "revoked",
        notes: "Revoked B",
        addedBy: adminId,
        createdAt: new Date(),
      }
    );

    const savedMockBulkWrite = ApprovedTester.bulkWrite;
    ApprovedTester.bulkWrite = async (ops) => {
      // Persist only non-failing indices (0 and 2); simulate failures at indices 1 and 3
      const failSet = new Set([1, 3]);
      for (let i = 0; i < ops.length; i += 1) {
        if (failSet.has(i)) continue;
        await ApprovedTester.updateOne(ops[i].updateOne.filter, ops[i].updateOne.update, {
          upsert: Boolean(ops[i].updateOne.upsert),
        });
      }
      const err = new Error("MongoBulkWriteError: partial failure");
      err.writeErrors = [
        {
          index: 1,
          code: 11000,
          errmsg: "SECRET_INTERNAL_COLLECTION_INDEX_STACK",
        },
        {
          err: {
            index: 3,
            code: 121,
            errmsg: "SECRET_INTERNAL_DOCUMENT_VALIDATION_DETAILS",
          },
        },
      ];
      throw err;
    };

    const partialRes = await httpRequest(port, "POST", "/api/auth/approved-testers/bulk", {
      token: adminToken,
      body: {
        emails: [
          "partial.ok@example.com",
          "partial.fail.insert@example.com",
          "revoked.ok@example.com",
          "revoked.fail@example.com",
          "new.tester@example.com",
          "partial.ok@example.com",
          "bad-email",
        ],
        reactivateRevoked: true,
      },
    });
    assert.strictEqual(partialRes.status, 207);
    assert.strictEqual(partialRes.body.success, true);
    assert.strictEqual(partialRes.body.summary.insertedCount, 1);
    assert.strictEqual(partialRes.body.summary.restoredCount, 1);
    assert.strictEqual(partialRes.body.summary.skippedActiveCount, 1);
    assert.strictEqual(partialRes.body.summary.duplicatesRemoved, 1);
    assert.strictEqual(partialRes.body.summary.invalidCount, 1);
    assert.strictEqual(partialRes.body.summary.failedCount, 2);
    assert.deepStrictEqual(partialRes.body.added, ["partial.ok@example.com"]);
    assert.deepStrictEqual(partialRes.body.restored, ["revoked.ok@example.com"]);
    assert.deepStrictEqual(
      partialRes.body.failed.map((f) => ({ email: f.email, action: f.action })),
      [
        { email: "partial.fail.insert@example.com", action: "insert" },
        { email: "revoked.fail@example.com", action: "restore" },
      ]
    );
    const serializedPartial = JSON.stringify(partialRes.body);
    assert.strictEqual(
      serializedPartial.includes("SECRET_INTERNAL_"),
      false,
      "Internal MongoDB error strings must never leak to clients"
    );
    assert(
      testersStore.some((d) => d.email === "partial.ok@example.com" && d.status === "active"),
      "Successful bulk insert must be persisted despite partial errors"
    );
    assert.strictEqual(
      testersStore.find((d) => d.email === "revoked.ok@example.com").status,
      "active",
      "Successful bulk restore must be persisted despite partial errors"
    );
    assert.strictEqual(
      testersStore.find((d) => d.email === "revoked.fail@example.com").status,
      "revoked",
      "Failed restore must stay revoked"
    );

    // Non-partial fatal DB failure returns sanitized 500 without leaking raw DB error
    ApprovedTester.bulkWrite = async () => {
      throw new Error("SECRET_ATLAS_CONNECTION_STRING_LEAK");
    };
    const fatalBulkRes = await httpRequest(port, "POST", "/api/auth/approved-testers/bulk", {
      token: adminToken,
      body: { emails: ["fatal.case@example.com"] },
    });
    assert.strictEqual(fatalBulkRes.status, 500);
    assert.strictEqual(fatalBulkRes.body.message, "Failed to bulk import approved testers.");
    assert.strictEqual(
      JSON.stringify(fatalBulkRes.body).includes("SECRET_ATLAS_"),
      false,
      "Fatal DB errors must never expose internal messages"
    );
    ApprovedTester.bulkWrite = savedMockBulkWrite;
    console.log("PASS 6: Partial unordered bulkWrite failures & sanitized fatal error handling verified");

    console.log("\nALL ISOLATED ADMIN APPROVED TESTERS TESTS PASSED.");
  } finally {
    if (origAuthMode !== undefined) process.env.AUTH_MODE = origAuthMode;
    else delete process.env.AUTH_MODE;
    User.findById = origUserFindById;
    User.findOne = origUserFindOne;
    ApprovedTester.find = origApprovedFind;
    ApprovedTester.findOne = origApprovedFindOne;
    ApprovedTester.create = origApprovedCreate;
    ApprovedTester.findOneAndUpdate = origApprovedFindOneAndUpdate;
    ApprovedTester.updateOne = origApprovedUpdateOne;
    ApprovedTester.bulkWrite = origApprovedBulkWrite;
    OtpVerification.findOne = origOtpFindOne;
    OtpVerification.updateMany = origOtpUpdateMany;
    OtpVerification.create = origOtpCreate;
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((err) => {
  console.error("ADMIN TESTERS TEST SUITE FAILED:", err);
  process.exit(1);
});
