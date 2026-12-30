/**
 * Batch 1 Deep-Dive Security, Quiz Integrity & Activity Audit Test Suite
 */
const assert = require("assert");
const fs = require("fs");
const http = require("http");
const path = require("path");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const {
  createRateLimiter,
  normalizeIp,
  defaultKeyGenerator,
} = require("./src/middleware/rateLimiter");
const User = require("./src/models/User");
const Activity = require("./src/models/Activity");
const Progress = require("./src/models/Progress");
const AssignmentProgress = require("./src/models/AssignmentProgress");
const QuizProgress = require("./src/models/QuizProgress");
const QuizAttempt = require("./src/models/QuizAttempt");
const { logActivity } = require("./src/utils/activityLogger");
const { calculateStreaks } = require("./src/utils/streakUtils");
const {
  getSigningSecret,
  createAttemptToken,
  unmapAnswers,
} = require("./src/utils/quizShuffle");
const {
  PATHWAY_PREREQUISITES,
  QUIZ_BANKS,
  END_QUIZ_BANKS,
  FAST_TRACK_BANKS,
  PASSING_SCORE,
  FAST_TRACK_PASSING_SCORE,
} = require("./src/data/quizQuestions");
const quizController = require("./src/controllers/quizController");

function createMockRes() {
  const headers = {};
  return {
    statusCode: 200,
    body: null,
    headers,
    setHeader(k, v) {
      headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

async function runTests() {
  console.log("=== RUNNING BATCH 1 SECURITY & INTEGRITY AUDIT SUITE ===");

  // ------------------------------------------------------------------
  // 1. Rate Limiter Security, Concurrency, Memory Cleanup & Proxy Config
  // ------------------------------------------------------------------
  const origNodeEnv = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = "production";
    const limiter = createRateLimiter({ windowMs: 60000, max: 3, message: "Rate limit hit" });

    const makeReq = (ip = "::ffff:203.0.113.10", extraHeaders = {}) => ({
      baseUrl: "/api/auth",
      path: "/login",
      ip,
      headers: {
        "x-test-bypass": "test-suite",
        "x-forwarded-for": "198.51.100.1, 10.0.0.1",
        ...extraHeaders,
      },
      socket: { remoteAddress: "10.0.0.1" },
    });

    // Concurrent request enforcement
    let passedCount = 0;
    const responses = await Promise.all(
      Array.from({ length: 6 }, () =>
        new Promise((resolve) => {
          const r = createMockRes();
          limiter(makeReq(), r, () => {
            passedCount += 1;
            resolve(r);
          });
          if (r.statusCode === 429) resolve(r);
        })
      )
    );
    assert.strictEqual(passedCount, 3, "Concurrent burst must permit exact max (3)");
    const blocked429 = responses.filter((r) => r.statusCode === 429);
    assert.strictEqual(blocked429.length, 3, "Excess concurrent requests must return 429 even with x-test-bypass");
    assert.ok(blocked429[0].headers["Retry-After"], "429 must set Retry-After header");

    // Memory cleanup / expired entry pruning
    const shortLimiter = createRateLimiter({ windowMs: 20, max: 2 });
    const reqA = makeReq("198.51.100.2");
    shortLimiter(reqA, createMockRes(), () => {});
    assert.strictEqual(shortLimiter._getStoreSize(), 1);
    await new Promise((r) => setTimeout(r, 35));
    shortLimiter._pruneExpired(Date.now());
    assert.strictEqual(shortLimiter._getStoreSize(), 0, "Expired rate-limit entries must prune cleanly");

    assert.strictEqual(normalizeIp("::ffff:203.0.113.10"), "203.0.113.10");
    assert.strictEqual(
      defaultKeyGenerator({ ip: "203.0.113.55", headers: { "x-forwarded-for": "1.2.3.4" } }),
      "203.0.113.55"
    );

    // NODE_ENV=test safely allows tests
    process.env.NODE_ENV = "test";
    let testEnvSkipped = false;
    limiter(makeReq(), createMockRes(), () => {
      testEnvSkipped = true;
    });
    assert.strictEqual(testEnvSkipped, true);

    const serverSrc = fs.readFileSync(path.join(__dirname, "src/server.js"), "utf8");
    assert.ok(
      serverSrc.includes('app.set("trust proxy", resolveTrustProxySetting())') &&
        serverSrc.includes("isTrustedProxyHop"),
      "Bounded trust proxy configuration must be enabled"
    );
    assert.ok(serverSrc.includes("JWT_SECRET environment variable must be configured"), "server.js must validate JWT_SECRET in production");
    const authRoutesSrc = fs.readFileSync(path.join(__dirname, "src/routes/authRoutes.js"), "utf8");
    assert.ok(authRoutesSrc.includes("googleLimiter"));
    const quizRoutesSrc = fs.readFileSync(path.join(__dirname, "src/routes/quizRoutes.js"), "utf8");
    assert.ok(quizRoutesSrc.includes("quizSubmitLimiter"));

    console.log("✓ 1. Rate limiter security, concurrency, expiry pruning & Render proxy verified");
  } finally {
    process.env.NODE_ENV = origNodeEnv;
  }

  // ------------------------------------------------------------------
  // 2. Signing Secret Policy (No Hardcoded Production Fallback)
  // ------------------------------------------------------------------
  const serverSrc = fs.readFileSync(path.join(__dirname, "src/server.js"), "utf8");
  const origJwtSecret = process.env.JWT_SECRET;
  const origEnvSecretTest = process.env.NODE_ENV;
  try {
    delete process.env.JWT_SECRET;
    process.env.NODE_ENV = "production";
    assert.throws(
      () => getSigningSecret(),
      /JWT_SECRET environment variable must be configured/,
      "Production must refuse to fall back to any hardcoded signing secret"
    );
    process.env.NODE_ENV = "test";
    const ephemeral1 = getSigningSecret();
    const ephemeral2 = getSigningSecret();
    assert.ok(ephemeral1 && ephemeral1.length >= 64 && ephemeral1 === ephemeral2);
    console.log("✓ 2. Quiz signing secret refuses missing JWT_SECRET in production (no hardcoded secret)");
  } finally {
    if (origJwtSecret !== undefined) process.env.JWT_SECRET = origJwtSecret;
    else delete process.env.JWT_SECRET;
    process.env.NODE_ENV = origEnvSecretTest;
  }

  // ------------------------------------------------------------------
  // 3. Static 80-Question Bank Structure + Activity Tracking + Migration Safety
  // ------------------------------------------------------------------
  for (const pathway of Object.keys(PATHWAY_PREREQUISITES)) {
    const eq = END_QUIZ_BANKS[pathway];
    const ft = FAST_TRACK_BANKS[pathway];
    assert.strictEqual(eq.length, 80, `${pathway} End Quiz bank must have 80 questions`);
    assert.strictEqual(ft.length, 80, `${pathway} FastTrack bank must have 80 questions`);
    const eqDiffs = eq.reduce((acc, q) => ((acc[q.difficulty] += 1), acc), { easy: 0, medium: 0, hard: 0 });
    const ftDiffs = ft.reduce((acc, q) => ((acc[q.difficulty] += 1), acc), { easy: 0, medium: 0, hard: 0 });
    assert.deepStrictEqual(eqDiffs, { easy: 20, medium: 40, hard: 20 });
    assert.deepStrictEqual(ftDiffs, { easy: 12, medium: 28, hard: 40 });
  }

  const testUserId = new mongoose.Types.ObjectId();
  const otherUserId = new mongoose.Types.ObjectId();

  // Check Activity & QuizProgress backward-compatibility with existing docs lacking new fields
  const legacyQuizProgress = new QuizProgress({ userId: testUserId, pathwayId: "git", hasPassed: true, bestScore: 18 });
  assert.strictEqual(legacyQuizProgress.lastFailedAt, null, "New QuizProgress.lastFailedAt must default safely to null");
  assert.strictEqual(new Activity({ userId: testUserId, type: "stop_completed", stopSlug: "git-01" }).validateSync(), undefined);
  assert.strictEqual(new Activity({ userId: testUserId, type: "quiz_passed", pathwayId: "git", stopSlug: "git-quiz" }).validateSync(), undefined);

  console.log("✓ 3. All 14 banks (80 each) & DB schema backward compatibility verified");

  // ------------------------------------------------------------------
  // 4. Mandatory Token Security, Shuffling, Failed Review Redaction,
  //    Retry Cooldown, Concurrency Lock & All 7 Pathways End-to-End
  // ------------------------------------------------------------------
  const origActFindOne = Activity.findOne;
  const origActSave = Activity.prototype.save;
  const origProgFindOne = Progress.findOne;
  const origProgSave = Progress.prototype.save;
  const origQuizProgFindOne = QuizProgress.findOne;
  const origQuizProgSave = QuizProgress.prototype.save;
  const origQuizAttemptFindOne = QuizAttempt.findOne;
  const origQuizAttemptCreate = QuizAttempt.create;
  const origNodeEnvQuiz = process.env.NODE_ENV;

  try {
    const progressDocs = {};
    const quizProgressDocs = {};
    const attemptDocs = [];
    const savedActivities = [];

    Progress.findOne = async ({ userId, pathwayId }) => progressDocs[`${userId}_${pathwayId}`] || null;
    Progress.prototype.save = async function () {
      progressDocs[`${this.userId}_${this.pathwayId}`] = this;
      return this;
    };
    QuizProgress.findOne = async ({ userId, pathwayId }) => quizProgressDocs[`${userId}_${pathwayId}`] || null;
    QuizProgress.prototype.save = async function () {
      quizProgressDocs[`${this.userId}_${this.pathwayId}`] = this;
      return this;
    };
    QuizAttempt.findOne = (query) => ({
      select: () => ({
        lean: async () => attemptDocs.find((a) => a.tokenJti && a.tokenJti === query.tokenJti) || null,
      }),
    });
    QuizAttempt.create = async (doc) => {
      const created = { _id: new mongoose.Types.ObjectId(), ...doc };
      attemptDocs.push(created);
      return created;
    };
    Activity.findOne = (query) => ({
      select: () => ({
        lean: async () =>
          savedActivities.find(
            (a) =>
              String(a.userId) === String(query.userId) &&
              a.type === query.type &&
              a.stopSlug === query.stopSlug
          ) || null,
      }),
    });
    Activity.prototype.save = async function () {
      const doc = {
        _id: new mongoose.Types.ObjectId(),
        userId: this.userId,
        type: this.type,
        pathwayId: this.pathwayId,
        stopSlug: this.stopSlug,
        createdAt: this.createdAt || new Date(),
      };
      savedActivities.push(doc);
      return doc;
    };

    const allPathways = Object.keys(PATHWAY_PREREQUISITES);
    for (const pId of allPathways) {
      progressDocs[`${testUserId}_${pId}`] = {
        userId: testUserId,
        pathwayId: pId,
        completedModules: [...PATHWAY_PREREQUISITES[pId]],
        save: async () => {},
      };
    }

    // A. Shuffling + Answer Mapping + activity tracking across ALL 7 pathways
    process.env.NODE_ENV = "production";
    if (!process.env.JWT_SECRET) process.env.JWT_SECRET = "audit-test-secret-key-32-chars-ok";

    let observedOrderDiff = false;
    let observedOptionDiff = false;
    for (const pId of allPathways) {
      const gRes1 = createMockRes();
      await quizController.getQuiz({ params: { pathwayId: pId }, user: { _id: testUserId } }, gRes1);
      assert.strictEqual(gRes1.statusCode, 200);
      assert.ok(gRes1.body.attemptToken);
      assert.strictEqual(gRes1.body.questions[0].correctOption, undefined);
      assert.strictEqual(gRes1.body.questions[0].explanation, undefined);

      const canonicalIds = QUIZ_BANKS[pId].map((q) => q.id).join(",");
      const shuffledIds = gRes1.body.questions.map((q) => q.id).join(",");
      if (canonicalIds !== shuffledIds) observedOrderDiff = true;

      for (const sq of gRes1.body.questions) {
        const origQ = QUIZ_BANKS[pId].find((x) => x.id === sq.id);
        if (sq.options.join("|") !== origQ.options.join("|")) observedOptionDiff = true;
      }

      // Map correct options on shuffled quiz and verify 20/20 + quiz_passed activity
      const mappedAnswers = {};
      for (const sq of gRes1.body.questions) {
        const origQ = QUIZ_BANKS[pId].find((x) => x.id === sq.id);
        mappedAnswers[sq.id] = sq.options.indexOf(origQ.options[origQ.correctOption]);
      }
      const sRes = createMockRes();
      await quizController.submitQuiz(
        {
          params: { pathwayId: pId },
          user: { _id: testUserId },
          body: { answers: mappedAnswers, attemptToken: gRes1.body.attemptToken },
        },
        sRes
      );
      assert.strictEqual(sRes.statusCode, 200, `${pId} submit failed: ${JSON.stringify(sRes.body)}`);
      assert.strictEqual(sRes.body.score, 20, `${pId} shuffled mapping must score 20/20`);
      assert.strictEqual(sRes.body.passed, true);
      assert.strictEqual(typeof sRes.body.review[0].correctOption, "number");

      // Replay with exact same attemptToken must be rejected with 409
      const replayRes = createMockRes();
      await quizController.submitQuiz(
        {
          params: { pathwayId: pId },
          user: { _id: testUserId },
          body: { answers: mappedAnswers, attemptToken: gRes1.body.attemptToken },
        },
        replayRes
      );
      assert.strictEqual(replayRes.statusCode, 409, `${pId} replayed token must be rejected`);
    }
    assert.ok(observedOrderDiff, "Question order must be shuffled");
    assert.ok(observedOptionDiff, "Option order must be shuffled");
    assert.strictEqual(
      savedActivities.filter((a) => a.type === "quiz_passed").length,
      allPathways.length,
      "Each of the 7 pathways must record exactly one quiz_passed activity"
    );

    const streak = calculateStreaks(savedActivities.map((a) => a.createdAt), "UTC");
    assert.ok(streak.currentStreak >= 1, "quiz_passed activities must count toward streak");

    // B. Strict Mandatory Attempt Token Validation Tests
    const { attemptToken: validStdAws } = createAttemptToken({
      userId: testUserId,
      pathwayId: "aws",
      isFastTrack: false,
    });
    const expiredAwsTok = jwt.sign(
      { purpose: "quiz_attempt", jti: "exp-1", uid: String(testUserId), pid: "aws", ft: false, seed: "abc" },
      getSigningSecret(),
      { algorithm: "HS256", expiresIn: "-10s" }
    );

    const invalidCases = [
      { label: "missing", body: { answers: {} } },
      { label: "empty", body: { answers: {}, attemptToken: "" } },
      { label: "malformed", body: { answers: {}, attemptToken: "not.a.jwt" } },
      { label: "tampered", body: { answers: {}, attemptToken: validStdAws.slice(0, -4) + "xxxx" } },
      { label: "expired", body: { answers: {}, attemptToken: expiredAwsTok } },
      {
        label: "wrong-pathway",
        body: {
          answers: {},
          attemptToken: createAttemptToken({ userId: testUserId, pathwayId: "git", isFastTrack: false }).attemptToken,
        },
      },
      {
        label: "wrong-user",
        body: {
          answers: {},
          attemptToken: createAttemptToken({ userId: otherUserId, pathwayId: "aws", isFastTrack: false }).attemptToken,
        },
      },
      {
        label: "wrong-mode (fast-track token used on standard)",
        body: {
          answers: {},
          attemptToken: createAttemptToken({ userId: testUserId, pathwayId: "aws", isFastTrack: true }).attemptToken,
        },
      },
    ];

    for (const c of invalidCases) {
      const r = createMockRes();
      await quizController.submitQuiz(
        { params: { pathwayId: "aws" }, user: { _id: testUserId }, body: c.body },
        r
      );
      assert.strictEqual(r.statusCode, 400, `Expected 400 for ${c.label} token on submitQuiz, got ${r.statusCode}`);
    }

    // Wrong-mode standard token used on fast-track submitFastTrackQuiz
    const ftWrongModeRes = createMockRes();
    await quizController.submitFastTrackQuiz(
      { params: { pathwayId: "aws" }, user: { _id: testUserId }, body: { answers: {}, attemptToken: validStdAws } },
      ftWrongModeRes
    );
    assert.strictEqual(ftWrongModeRes.statusCode, 400, "Standard token must be rejected on fast-track");

    // C. End Quiz Complete Review on Failed Retake + Retry Cooldown + Joint Standard/Fast-Track Cooldown
    // User already passed AWS (score 20) above. Now retake and FAIL!
    const failTokRes = createMockRes();
    await quizController.getQuiz({ params: { pathwayId: "aws" }, user: { _id: testUserId } }, failTokRes);
    const failRetakeRes = createMockRes();
    await quizController.submitQuiz(
      {
        params: { pathwayId: "aws" },
        user: { _id: testUserId },
        body: { answers: {}, attemptToken: failTokRes.body.attemptToken },
      },
      failRetakeRes
    );
    assert.strictEqual(failRetakeRes.statusCode, 200);
    assert.strictEqual(failRetakeRes.body.passed, false);
    assert.strictEqual(failRetakeRes.body.hasPassedEver, true, "Previous pass status must remain preserved");
    assert.strictEqual(failRetakeRes.body.bestScore, 20, "Best score must never decrease after failed retake");
    assert.strictEqual(failRetakeRes.body.review.length, 20, "Failed End Quiz must return all 20 review items");
    assert.strictEqual(
      typeof failRetakeRes.body.review[0].correctOption,
      "number",
      "Failed End Quiz review must include correctOption for learning"
    );
    assert.strictEqual(failRetakeRes.body.review[0].answerHidden, false);
    assert.ok(failRetakeRes.body.review[0].explanation, "Explanation remains available");

    // Immediate retry on EITHER standard OR fast-track must be blocked with 429 cooldown
    // (And 429 must NOT burn the newly fetched fast-track attemptToken!)
    const ftCooldownGet = createMockRes();
    await quizController.getFastTrackQuiz({ params: { pathwayId: "aws" }, user: { _id: testUserId } }, ftCooldownGet);
    const ftAnswers14 = {};
    ftCooldownGet.body.questions.forEach((sq, idx) => {
      const origQ = FAST_TRACK_BANKS.aws.find((x) => x.id === sq.id);
      const corrIdx = sq.options.indexOf(origQ.options[origQ.correctOption]);
      ftAnswers14[sq.id] = idx < 14 ? corrIdx : (corrIdx + 1) % 4;
    });

    const immediateFtRetry = createMockRes();
    await quizController.submitFastTrackQuiz(
      {
        params: { pathwayId: "aws" },
        user: { _id: testUserId },
        body: { answers: ftAnswers14, attemptToken: ftCooldownGet.body.attemptToken },
      },
      immediateFtRetry
    );
    assert.strictEqual(immediateFtRetry.statusCode, 429, "Joint cooldown must block immediate cross-mode retry after failure");

    // Simulate 60s elapsed -> SAME unconsumed token succeeds cleanly with 14/20!
    quizProgressDocs[`${testUserId}_aws`].lastFailedAt = new Date(Date.now() - 65000);
    const afterCooldownRes = createMockRes();
    await quizController.submitFastTrackQuiz(
      {
        params: { pathwayId: "aws" },
        user: { _id: testUserId },
        body: { answers: ftAnswers14, attemptToken: ftCooldownGet.body.attemptToken },
      },
      afterCooldownRes
    );
    assert.strictEqual(afterCooldownRes.statusCode, 200);
    assert.strictEqual(afterCooldownRes.body.passed, true);
    assert.strictEqual(afterCooldownRes.body.passingScore, FAST_TRACK_PASSING_SCORE);

    // D. Fast-Track 10/20 fails (70% = 14/20 required) for fresh user on otherUserId
    progressDocs[`${otherUserId}_git`] = {
      userId: otherUserId,
      pathwayId: "git",
      completedModules: [],
      save: async () => {},
    };
    const otherFtGet = createMockRes();
    await quizController.getFastTrackQuiz({ params: { pathwayId: "git" }, user: { _id: otherUserId } }, otherFtGet);
    const tenCorrect = {};
    otherFtGet.body.questions.forEach((sq, idx) => {
      const origQ = FAST_TRACK_BANKS.git.find((x) => x.id === sq.id);
      const corrIdx = sq.options.indexOf(origQ.options[origQ.correctOption]);
      tenCorrect[sq.id] = idx < 10 ? corrIdx : (corrIdx + 1) % 4;
    });
    const otherFtFail = createMockRes();
    await quizController.submitFastTrackQuiz(
      {
        params: { pathwayId: "git" },
        user: { _id: otherUserId },
        body: { answers: tenCorrect, attemptToken: otherFtGet.body.attemptToken },
      },
      otherFtFail
    );
    assert.strictEqual(otherFtFail.statusCode, 200);
    assert.strictEqual(otherFtFail.body.passed, false, "10/20 must fail Fast-Track (requires 14/20)");
    assert.deepStrictEqual(otherFtFail.body.completedModules, [], "Failed Fast-Track must never mark modules complete");
    assert.strictEqual(otherFtFail.body.review[0].correctOption, null);

    // E. Concurrent Simultaneous Submission Race Test
    const raceGet = createMockRes();
    await quizController.getQuiz({ params: { pathwayId: "docker" }, user: { _id: testUserId } }, raceGet);
    const raceR1 = createMockRes();
    const raceR2 = createMockRes();
    // Force slow QuizAttempt.findOne inside R1 so R2 collides while R1 is in-flight
    const savedFindOne = QuizAttempt.findOne;
    QuizAttempt.findOne = () => ({
      select: () => ({
        lean: () => new Promise((resolve) => setTimeout(() => resolve(null), 40)),
      }),
    });
    await Promise.all([
      quizController.submitQuiz(
        { params: { pathwayId: "docker" }, user: { _id: testUserId }, body: { answers: {}, attemptToken: raceGet.body.attemptToken } },
        raceR1
      ),
      quizController.submitQuiz(
        { params: { pathwayId: "docker" }, user: { _id: testUserId }, body: { answers: {}, attemptToken: raceGet.body.attemptToken } },
        raceR2
      ),
    ]);
    QuizAttempt.findOne = savedFindOne;
    const raceStatuses = [raceR1.statusCode, raceR2.statusCode].sort();
    assert.deepStrictEqual(raceStatuses, [200, 409], "Concurrent double-submission must reject second request with 409");

    // Verify duplicate quiz_passed prevention on retake pass
    const dupCountBefore = savedActivities.filter((a) => a.pathwayId === "aws" && a.type === "quiz_passed").length;
    assert.strictEqual(dupCountBefore, 1, "Multiple passes must never duplicate quiz_passed activity");

    // F. Strict Answer Validation (HTTP 400 + standalone unmapAnswers)
    const valGet = createMockRes();
    await quizController.getQuiz({ params: { pathwayId: "linux" }, user: { _id: testUserId } }, valGet);
    const dealtLinuxId = valGet.body.questions[0].id;
    const unassignedLinuxQ = QUIZ_BANKS.linux.find(
      (q) => !valGet.body.questions.some((dq) => dq.id === q.id)
    );
    const invalidPayloads = [
      { label: "unknown question ID", answers: { "unknown-q99": 0 } },
      { label: "unassigned bank question ID", answers: { [unassignedLinuxQ.id]: 0 } },
      { label: "cross-pathway question ID", answers: { "git-eq-001": 0 } },
      { label: "negative option index", answers: { [dealtLinuxId]: -1 } },
      { label: "out-of-range option index", answers: { [dealtLinuxId]: 4 } },
      { label: "non-integer float", answers: { [dealtLinuxId]: 1.5 } },
      { label: "string option", answers: { [dealtLinuxId]: "1" } },
      { label: "boolean option", answers: { [dealtLinuxId]: true } },
      { label: "null option", answers: { [dealtLinuxId]: null } },
    ];
    for (const inv of invalidPayloads) {
      const invRes = createMockRes();
      await quizController.submitQuiz(
        {
          params: { pathwayId: "linux" },
          user: { _id: testUserId },
          body: { answers: inv.answers, attemptToken: valGet.body.attemptToken },
        },
        invRes
      );
      assert.strictEqual(
        invRes.statusCode,
        400,
        `Must reject ${inv.label} with HTTP 400 (got ${invRes.statusCode})`
      );
      assert.strictEqual(invRes.body.code, "INVALID_QUIZ_ANSWERS");
    }

    // Verify standalone unmapAnswers throws instead of silently preserving malformed values
    assert.throws(
      () => unmapAnswers(QUIZ_BANKS.linux, { "git-eq-001": 1 }, "seed-123"),
      /unknown question ID/
    );
    assert.throws(
      () => unmapAnswers(QUIZ_BANKS.linux, { [QUIZ_BANKS.linux[0].id]: "2" }, "seed-123"),
      /Invalid option index/
    );
    // Validation errors did NOT burn the token -> submitting empty/missing answers still succeeds (200)
    const afterInvalidRes = createMockRes();
    await quizController.submitQuiz(
      {
        params: { pathwayId: "linux" },
        user: { _id: testUserId },
        body: { answers: {}, attemptToken: valGet.body.attemptToken },
      },
      afterInvalidRes
    );
    assert.strictEqual(afterInvalidRes.statusCode, 200, "Omitted answers must still evaluate cleanly after 400 rejection");

    // G. MongoDB Replay Protection: Sparse Unique Index, Legacy Compatibility & E11000 Handling
    const qAttemptIndexes = QuizAttempt.schema.indexes();
    const tokenJtiIdx = qAttemptIndexes.find(([spec]) => spec.tokenJti === 1);
    assert.ok(tokenJtiIdx, "QuizAttempt schema must define tokenJti index");
    assert.strictEqual(tokenJtiIdx[1].unique, true, "tokenJti index must be unique");
    assert.strictEqual(tokenJtiIdx[1].sparse, true, "tokenJti index must be sparse for legacy records");

    // Legacy QuizAttempt without tokenJti stays compatible and omits tokenJti field
    const legacyAttempt = new QuizAttempt({
      userId: testUserId,
      pathwayId: "git",
      score: 15,
      totalQuestions: 20,
      percentage: 75,
      passed: true,
    });
    assert.strictEqual(legacyAttempt.tokenJti, undefined);
    assert.strictEqual(legacyAttempt.validateSync(), undefined);

    assert.ok(serverSrc.includes("QuizAttempt.createIndexes()"), "server.js must initialize QuizAttempt indexes on boot");

    // Simulate MongoDB duplicate-key E11000 error escaping in-memory cache -> must return HTTP 409 cleanly
    quizProgressDocs[`${testUserId}_linux`].lastFailedAt = new Date(Date.now() - 65000);
    const dupGet = createMockRes();
    await quizController.getQuiz({ params: { pathwayId: "linux" }, user: { _id: testUserId } }, dupGet);
    QuizAttempt.create = async () => {
      const err = new Error("E11000 duplicate key error collection: quizattempts index: tokenJti_1");
      err.code = 11000;
      throw err;
    };
    const e11000Res = createMockRes();
    await quizController.submitQuiz(
      {
        params: { pathwayId: "linux" },
        user: { _id: testUserId },
        body: { answers: {}, attemptToken: dupGet.body.attemptToken },
      },
      e11000Res
    );
    assert.strictEqual(e11000Res.statusCode, 409, "MongoDB E11000 duplicate tokenJti must return HTTP 409");
    assert.strictEqual(e11000Res.body.code, "QUIZ_SESSION_REPLAYED");

    console.log("✓ 4. Mandatory tokens, strict answer validation, replay/E11000 lock, shuffle & cooldown verified");

    // ------------------------------------------------------------------
    // 5. Real Local Express HTTP Server End-to-End Integration Tests
    //    (Real Express app, trust proxy=1, rateLimiter, protect JWT,
    //     quizRoutes & activityRoutes over TCP 127.0.0.1)
    // ------------------------------------------------------------------
    const origJwt = process.env.JWT_SECRET;
    const origAuthModeHttp = process.env.AUTH_MODE;
    process.env.NODE_ENV = "production";
    process.env.AUTH_MODE = "normal";
    process.env.JWT_SECRET = origJwt || "local-express-integration-secret-32c";

    // Reset clean isolated in-process store for HTTP server test
    const httpUserId = new mongoose.Types.ObjectId();
    const httpProgressDocs = {
      [`${httpUserId}_git`]: {
        userId: httpUserId,
        pathwayId: "git",
        completedModules: [...PATHWAY_PREREQUISITES.git],
        lastUpdated: new Date("2026-12-01T10:00:00.000Z"),
        save: async () => {},
      },
      [`${httpUserId}_linux`]: {
        userId: httpUserId,
        pathwayId: "linux",
        completedModules: [...PATHWAY_PREREQUISITES.linux],
        lastUpdated: new Date("2026-12-02T10:00:00.000Z"),
        save: async () => {},
      },
    };
    const httpQuizProgressDocs = {};
    const httpAttemptDocs = [];
    const httpActivities = [];

    const origUserFindById = User.findById;
    const origUserFindOne = User.findOne;
    const origActFind = Activity.find;
    const origAsgnFind = AssignmentProgress.find;
    const origQuizProgFind = QuizProgress.find;

    User.findById = (id) => ({
      select: async () =>
        String(id) === String(httpUserId)
          ? { _id: httpUserId, name: "Audit HTTP User", email: "audit@test.local", isEmailVerified: true }
          : null,
    });
    User.findOne = () => ({ select: async () => null });

    Progress.findOne = async ({ userId, pathwayId }) => httpProgressDocs[`${userId}_${pathwayId}`] || null;
    Progress.prototype.save = async function () {
      httpProgressDocs[`${this.userId}_${this.pathwayId}`] = this;
      return this;
    };
    QuizProgress.findOne = async ({ userId, pathwayId }) => httpQuizProgressDocs[`${userId}_${pathwayId}`] || null;
    QuizProgress.find = () => ({
      select: () => ({
        lean: async () => Object.values(httpQuizProgressDocs).filter((q) => q.hasPassed && q.firstPassedAt),
      }),
    });
    AssignmentProgress.find = () => ({
      select: () => ({ lean: async () => [] }),
    });
    QuizProgress.prototype.save = async function () {
      httpQuizProgressDocs[`${this.userId}_${this.pathwayId}`] = this;
      return this;
    };
    QuizAttempt.findOne = (query) => ({
      select: () => ({
        lean: async () => httpAttemptDocs.find((a) => a.tokenJti && a.tokenJti === query.tokenJti) || null,
      }),
    });
    QuizAttempt.create = async (doc) => {
      if (doc.tokenJti && httpAttemptDocs.some((a) => a.tokenJti === doc.tokenJti)) {
        const err = new Error("E11000 duplicate tokenJti");
        err.code = 11000;
        throw err;
      }
      const created = { _id: new mongoose.Types.ObjectId(), ...doc };
      httpAttemptDocs.push(created);
      return created;
    };
    Activity.findOne = (query) => ({
      select: () => ({
        lean: async () =>
          httpActivities.find(
            (a) =>
              String(a.userId) === String(query.userId) &&
              a.type === query.type &&
              a.stopSlug === query.stopSlug
          ) || null,
      }),
    });
    Activity.prototype.save = async function () {
      const doc = {
        _id: new mongoose.Types.ObjectId(),
        userId: this.userId,
        type: this.type,
        pathwayId: this.pathwayId,
        stopSlug: this.stopSlug,
        createdAt: this.createdAt || new Date(),
      };
      httpActivities.push(doc);
      return doc;
    };
    Activity.find = (query) => {
      const matched = httpActivities.filter((a) => String(a.userId) === String(query.userId));
      return {
        sort: async () => matched,
        select: () => ({ lean: async () => matched }),
      };
    };

    const { app } = require("./src/server");
    const httpServer = http.createServer(app);
    await new Promise((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
    const { port } = httpServer.address();
    const baseUrl = `http://127.0.0.1:${port}/api`;
    const authToken = jwt.sign({ id: String(httpUserId) }, process.env.JWT_SECRET, { expiresIn: "1h" });

    async function httpJson(p, { method = "GET", body = null, headers = {} } = {}) {
      const r = await fetch(`${baseUrl}${p}`, {
        method,
        headers: {
          "Content-Type": "application/json",
          ...headers,
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = await r.json().catch(() => ({}));
      return { status: r.status, body: json };
    }

    try {
      const health = await httpJson("/health");
      assert.strictEqual(health.status, 200);
      assert.strictEqual(health.body.success, true);

      // Verify HTTP rate limiter + trust proxy=1 strips spoofed leftmost X-Forwarded-For & ignores x-test-bypass
      let hit429 = false;
      for (let i = 0; i < 17; i += 1) {
        const lr = await httpJson("/auth/login", {
          method: "POST",
          headers: {
            "x-test-bypass": "test-suite",
            "X-Forwarded-For": `198.51.100.${i + 1}, 203.0.113.77`,
          },
          body: { email: "nobody@test.local", password: "wrong" },
        });
        if (lr.status === 429) {
          hit429 = true;
          break;
        }
      }
      assert.strictEqual(hit429, true, "HTTP /auth/login must enforce 429 across spoofed X-Forwarded-For & x-test-bypass");

      // Fast-Track GET /api/quiz/docker/fast-track
      const ftGet = await httpJson("/quiz/docker/fast-track", {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      assert.strictEqual(ftGet.status, 200);
      assert.strictEqual(ftGet.body.isFastTrack, true);
      assert.strictEqual(ftGet.body.passingScore, 14);
      assert.strictEqual(ftGet.body.questions.length, 20);
      assert.ok(ftGet.body.attemptToken);

      // Invalid answer rejection (HTTP 400)
      const invalidHttp = await httpJson("/quiz/docker/fast-track", {
        method: "POST",
        headers: { Authorization: `Bearer ${authToken}` },
        body: { answers: { "git-q01": 0 }, attemptToken: ftGet.body.attemptToken },
      });
      assert.strictEqual(invalidHttp.status, 400);
      assert.strictEqual(invalidHttp.body.code, "INVALID_QUIZ_ANSWERS");

      // Failed attempt -> HTTP 200, hidden answers
      const ftFail = await httpJson("/quiz/docker/fast-track", {
        method: "POST",
        headers: { Authorization: `Bearer ${authToken}` },
        body: { answers: {}, attemptToken: ftGet.body.attemptToken },
      });
      assert.strictEqual(ftFail.status, 200);
      assert.strictEqual(ftFail.body.passed, false);
      assert.strictEqual(ftFail.body.review[0].correctOption, null);
      assert.strictEqual(ftFail.body.review[0].answerHidden, true);

      // Replay same attemptToken -> HTTP 409
      const ftReplay = await httpJson("/quiz/docker/fast-track", {
        method: "POST",
        headers: { Authorization: `Bearer ${authToken}` },
        body: { answers: {}, attemptToken: ftGet.body.attemptToken },
      });
      assert.strictEqual(ftReplay.status, 409);
      assert.strictEqual(ftReplay.body.code, "QUIZ_SESSION_REPLAYED");

      // Fresh attempt -> immediate retry triggers HTTP 429 cooldown
      const ftGet2 = await httpJson("/quiz/docker/fast-track", {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const ans15 = {};
      ftGet2.body.questions.forEach((sq, idx) => {
        const origQ = FAST_TRACK_BANKS.docker.find((x) => x.id === sq.id);
        const corr = sq.options.indexOf(origQ.options[origQ.correctOption]);
        ans15[sq.id] = idx < 15 ? corr : (corr + 1) % 4;
      });
      const ftCooldown = await httpJson("/quiz/docker/fast-track", {
        method: "POST",
        headers: { Authorization: `Bearer ${authToken}` },
        body: { answers: ans15, attemptToken: ftGet2.body.attemptToken },
      });
      assert.strictEqual(ftCooldown.status, 429);

      // Expire cooldown -> SAME session succeeds cleanly (15/20 PASS) & updates progress/activity
      httpQuizProgressDocs[`${httpUserId}_docker`].lastFailedAt = new Date(Date.now() - 65000);
      const ftPass = await httpJson("/quiz/docker/fast-track", {
        method: "POST",
        headers: { Authorization: `Bearer ${authToken}` },
        body: { answers: ans15, attemptToken: ftGet2.body.attemptToken },
      });
      assert.strictEqual(ftPass.status, 200);
      assert.strictEqual(ftPass.body.passed, true);
      assert.strictEqual(ftPass.body.score, 15);
      assert.strictEqual(ftPass.body.completedModules.length, 7);

      const actRes = await httpJson("/activity?tz=UTC", {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      assert.strictEqual(actRes.status, 200);
      assert.ok(actRes.body.total >= 1, "GET /api/activity must reflect Fast-Track + quiz_passed activity");

      const streakRes = await httpJson("/activity/streak?tz=UTC", {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      assert.strictEqual(streakRes.status, 200);
      assert.ok(streakRes.body.streak.currentStreak >= 1);

      console.log("✓ 5. Local Express HTTP server integration tests passed end-to-end");
    } finally {
      await new Promise((resolve) => httpServer.close(resolve));
      User.findById = origUserFindById;
      User.findOne = origUserFindOne;
      Activity.find = origActFind;
      AssignmentProgress.find = origAsgnFind;
      QuizProgress.find = origQuizProgFind;
      if (origJwt !== undefined) process.env.JWT_SECRET = origJwt;
      else delete process.env.JWT_SECRET;
      if (origAuthModeHttp !== undefined) process.env.AUTH_MODE = origAuthModeHttp;
      else delete process.env.AUTH_MODE;
    }

    console.log("=== ALL BATCH 1 AUDIT TESTS PASSED ===");
  } finally {
    process.env.NODE_ENV = origNodeEnvQuiz;
    Activity.findOne = origActFindOne;
    Activity.prototype.save = origActSave;
    Progress.findOne = origProgFindOne;
    Progress.prototype.save = origProgSave;
    QuizProgress.findOne = origQuizProgFindOne;
    QuizProgress.prototype.save = origQuizProgSave;
    QuizAttempt.findOne = origQuizAttemptFindOne;
    QuizAttempt.create = origQuizAttemptCreate;
  }
}

runTests().catch((err) => {
  console.error("Test suite failed:", err);
  process.exit(1);
});
