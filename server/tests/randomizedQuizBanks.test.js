/**
 * Comprehensive Automated Verification Suite for Randomized 80-Question Quiz Banks,
 * Stratified Difficulty Selection, Attempt-Token Question Binding, Security,
 * Complete 20-Question End Quiz Review, and Fast-Track Review Parity.
 */
const assert = require("assert");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const {
  PATHWAY_PREREQUISITES,
  SUPPORTED_PATHWAYS,
  PASSING_SCORE,
  FAST_TRACK_PASSING_SCORE,
  TOTAL_QUESTIONS_PER_QUIZ,
  BANK_QUESTION_COUNT,
  QUIZ_BANK_VERSION,
  END_QUIZ_BANKS,
  FAST_TRACK_BANKS,
  END_QUIZ_DIFFICULTY_QUOTAS,
  FAST_TRACK_DIFFICULTY_QUOTAS,
  validateQuizBank,
  getQuestionBank,
} = require("../src/data/quizQuestions");
const {
  getSigningSecret,
  createAttemptToken,
} = require("../src/utils/quizShuffle");
const quizController = require("../src/controllers/quizController");
const Progress = require("../src/models/Progress");
const QuizProgress = require("../src/models/QuizProgress");
const QuizAttempt = require("../src/models/QuizAttempt");
const Activity = require("../src/models/Activity");

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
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
  console.log("=== RUNNING RANDOMIZED 80-TO-20 QUIZ BANK TEST SUITE ===");

  // ------------------------------------------------------------------
  // 1. Bank Validation Across All 14 JSON Files
  // ------------------------------------------------------------------
  assert.strictEqual(SUPPORTED_PATHWAYS.length, 7);
  const globalIds = new Set();

  for (const pathway of SUPPORTED_PATHWAYS) {
    const eqBank = END_QUIZ_BANKS[pathway];
    const ftBank = FAST_TRACK_BANKS[pathway];

    assert.strictEqual(eqBank.length, BANK_QUESTION_COUNT);
    assert.strictEqual(ftBank.length, BANK_QUESTION_COUNT);

    validateQuizBank(pathway, "end-quiz", eqBank);
    validateQuizBank(pathway, "fast-track", ftBank);

    for (const q of eqBank) {
      assert.ok(!globalIds.has(q.id), `Duplicate ID across banks: ${q.id}`);
      globalIds.add(q.id);
      assert.ok(q.explanation && q.explanation.trim().length > 0);
    }
    for (const q of ftBank) {
      assert.ok(!globalIds.has(q.id), `Duplicate ID across banks: ${q.id}`);
      globalIds.add(q.id);
      assert.strictEqual(q.explanation, undefined);
    }
  }
  assert.strictEqual(globalIds.size, 1120);

  // Confirm validator rejects bad banks cleanly
  assert.throws(() => validateQuizBank("git", "end-quiz", END_QUIZ_BANKS.git.slice(0, 79)), /exactly 80/);
  const brokenDiffBank = END_QUIZ_BANKS.git.map((q, idx) =>
    idx === 0 ? { ...q, difficulty: "hard" } : q
  );
  assert.throws(() => validateQuizBank("git", "end-quiz", brokenDiffBank), /expected 20 "easy"/);
  const missingExplBank = END_QUIZ_BANKS.git.map((q, idx) =>
    idx === 0 ? { ...q, explanation: "   " } : q
  );
  assert.throws(() => validateQuizBank("git", "end-quiz", missingExplBank), /non-empty explanation/);
  console.log("✓ 1. All 14 banks validated (80 unique Qs each, exact diffs, End Quiz explanations)");

  // ------------------------------------------------------------------
  // 2. Controller Setup with In-Memory Models
  // ------------------------------------------------------------------
  const origProgressFindOne = Progress.findOne;
  const origProgressSave = Progress.prototype.save;
  const origQuizProgFindOne = QuizProgress.findOne;
  const origQuizProgSave = QuizProgress.prototype.save;
  const origQuizAttemptFindOne = QuizAttempt.findOne;
  const origQuizAttemptCreate = QuizAttempt.create;
  const origActFindOne = Activity.findOne;
  const origActAggregate = Activity.aggregate;
  const origActSave = Activity.prototype.save;
  const origNodeEnv = process.env.NODE_ENV;
  const origJwtSecret = process.env.JWT_SECRET;

  const progressDocs = {};
  const quizProgressDocs = {};
  const attemptDocs = [];
  const savedActivities = [];

  Progress.findOne = async ({ userId, pathwayId }) =>
    progressDocs[`${userId}_${pathwayId}`] || null;
  Progress.prototype.save = async function () {
    progressDocs[`${this.userId}_${this.pathwayId}`] = this;
    return this;
  };
  QuizProgress.findOne = async ({ userId, pathwayId }) =>
    quizProgressDocs[`${userId}_${pathwayId}`] || null;
  QuizProgress.prototype.save = async function () {
    quizProgressDocs[`${this.userId}_${this.pathwayId}`] = this;
    return this;
  };
  QuizAttempt.findOne = (query) => ({
    select: () => ({
      lean: async () =>
        attemptDocs.find((a) => a.tokenJti && a.tokenJti === query.tokenJti) || null,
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
  Activity.aggregate = async () => [];
  Activity.prototype.save = async function () {
    const doc = { _id: new mongoose.Types.ObjectId(), ...this };
    savedActivities.push(doc);
    return doc;
  };

  try {
    process.env.NODE_ENV = "production";
    process.env.JWT_SECRET = process.env.JWT_SECRET || "randomized-quiz-audit-secret-32c";

    const testUserId = new mongoose.Types.ObjectId();
    for (const pId of SUPPORTED_PATHWAYS) {
      progressDocs[`${testUserId}_${pId}`] = {
        userId: testUserId,
        pathwayId: pId,
        completedModules: [...PATHWAY_PREREQUISITES[pId]],
        save: async () => {},
      };
    }

    // ------------------------------------------------------------------
    // 3. Random Selection + Exact Difficulty Quotas + Variation
    // ------------------------------------------------------------------
    for (const pId of SUPPORTED_PATHWAYS) {
      const seenCombinations = new Set();
      for (let attemptIdx = 0; attemptIdx < 5; attemptIdx += 1) {
        const res = createMockRes();
        await quizController.getQuiz({ params: { pathwayId: pId }, user: { _id: testUserId } }, res);
        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(res.body.questions.length, TOTAL_QUESTIONS_PER_QUIZ);
        assert.strictEqual(res.body.passingScore, PASSING_SCORE);

        const diffCounts = { easy: 0, medium: 0, hard: 0 };
        const ids = new Set();
        const eqById = new Map(END_QUIZ_BANKS[pId].map((q) => [q.id, q]));

        for (const sq of res.body.questions) {
          assert.strictEqual(sq.correctOption, undefined);
          assert.strictEqual(sq.explanation, undefined);
          assert.strictEqual(sq.difficulty, undefined);
          assert.ok(!ids.has(sq.id), "No duplicate question within one attempt");
          ids.add(sq.id);
          const orig = eqById.get(sq.id);
          assert.ok(orig, `Question ${sq.id} must come from ${pId} End Quiz bank`);
          diffCounts[orig.difficulty] += 1;
        }
        assert.deepStrictEqual(diffCounts, END_QUIZ_DIFFICULTY_QUOTAS);
        seenCombinations.add([...ids].sort().join(","));
      }
      assert.ok(seenCombinations.size >= 2, `${pId} End Quiz must vary question subsets across attempts`);

      const ftCombinations = new Set();
      for (let attemptIdx = 0; attemptIdx < 5; attemptIdx += 1) {
        const res = createMockRes();
        await quizController.getFastTrackQuiz({ params: { pathwayId: pId }, user: { _id: testUserId } }, res);
        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(res.body.questions.length, TOTAL_QUESTIONS_PER_QUIZ);
        assert.strictEqual(res.body.passingScore, FAST_TRACK_PASSING_SCORE);

        const diffCounts = { easy: 0, medium: 0, hard: 0 };
        const ids = new Set();
        const ftById = new Map(FAST_TRACK_BANKS[pId].map((q) => [q.id, q]));

        for (const sq of res.body.questions) {
          assert.strictEqual(sq.correctOption, undefined);
          assert.strictEqual(sq.explanation, undefined);
          assert.ok(!ids.has(sq.id), "No duplicate FastTrack question within one attempt");
          ids.add(sq.id);
          const orig = ftById.get(sq.id);
          assert.ok(orig, `Question ${sq.id} must come from ${pId} FastTrack bank`);
          diffCounts[orig.difficulty] += 1;
        }
        assert.deepStrictEqual(diffCounts, FAST_TRACK_DIFFICULTY_QUOTAS);
        ftCombinations.add([...ids].sort().join(","));
      }
      assert.ok(ftCombinations.size >= 2, `${pId} FastTrack must vary question subsets across attempts`);
    }
    console.log("✓ 2. Exact 5/10/5 End Quiz & 3/7/10 FastTrack difficulty distributions verified across all 7 pathways");

    // ------------------------------------------------------------------
    // 4. Security: Unassigned 60 Questions, Tampered/Expired/Cross-Mode/Replay
    // ------------------------------------------------------------------
    const secGet = createMockRes();
    await quizController.getQuiz({ params: { pathwayId: "git" }, user: { _id: testUserId } }, secGet);
    const assignedSet = new Set(secGet.body.questions.map((q) => q.id));
    const unassigned60 = END_QUIZ_BANKS.git.filter((q) => !assignedSet.has(q.id));
    assert.strictEqual(unassigned60.length, 60);

    // Reject answer belonging to the remaining 60 unassigned questions
    const unassignedRes = createMockRes();
    await quizController.submitQuiz(
      {
        params: { pathwayId: "git" },
        user: { _id: testUserId },
        body: { answers: { [unassigned60[0].id]: 0 }, attemptToken: secGet.body.attemptToken },
      },
      unassignedRes
    );
    assert.strictEqual(unassignedRes.statusCode, 400);
    assert.strictEqual(unassignedRes.body.code, "INVALID_QUIZ_ANSWERS");

    // Reject FastTrack question ID on End Quiz
    const ftIdRes = createMockRes();
    await quizController.submitQuiz(
      {
        params: { pathwayId: "git" },
        user: { _id: testUserId },
        body: { answers: { [FAST_TRACK_BANKS.git[0].id]: 0 }, attemptToken: secGet.body.attemptToken },
      },
      ftIdRes
    );
    assert.strictEqual(ftIdRes.statusCode, 400);

    // Reject array / duplicate-style answers payload & invalid option indexes
    for (const badAnswers of [
      [{ id: secGet.body.questions[0].id, option: 0 }],
      { [secGet.body.questions[0].id]: 4 },
      { [secGet.body.questions[0].id]: -1 },
      { [` ${secGet.body.questions[0].id}`]: 0 },
    ]) {
      const badRes = createMockRes();
      await quizController.submitQuiz(
        {
          params: { pathwayId: "git" },
          user: { _id: testUserId },
          body: { answers: badAnswers, attemptToken: secGet.body.attemptToken },
        },
        badRes
      );
      assert.strictEqual(badRes.statusCode, 400);
    }

    // Reject expired, tampered, wrong-mode, and legacy-token-missing-qIds
    const ftTokenForGit = createAttemptToken({
      userId: testUserId,
      pathwayId: "git",
      isFastTrack: true,
      questionIds: FAST_TRACK_BANKS.git.slice(0, 20).map((q) => q.id),
      bankVersion: QUIZ_BANK_VERSION,
    }).attemptToken;
    const missingQIdsToken = createAttemptToken({
      userId: testUserId,
      pathwayId: "git",
      isFastTrack: false,
    }).attemptToken;
    const expiredTok = jwt.sign(
      {
        purpose: "quiz_attempt",
        jti: "exp-rand-1",
        uid: String(testUserId),
        pid: "git",
        ft: false,
        seed: "abc",
        qIds: [...assignedSet],
      },
      getSigningSecret(),
      { algorithm: "HS256", expiresIn: "-5s" }
    );

    for (const badTok of [
      secGet.body.attemptToken.slice(0, -4) + "zzzz",
      expiredTok,
      ftTokenForGit,
      missingQIdsToken,
    ]) {
      const tokRes = createMockRes();
      await quizController.submitQuiz(
        {
          params: { pathwayId: "git" },
          user: { _id: testUserId },
          body: { answers: {}, attemptToken: badTok },
        },
        tokRes
      );
      assert.strictEqual(tokRes.statusCode, 400);
      assert.strictEqual(tokRes.body.code, "QUIZ_SESSION_EXPIRED");
    }

    // Note secGet token was NOT consumed by validation errors -> submit failing attempt cleanly (5 correct, 5 wrong, 10 skipped)
    const gitEqById = new Map(END_QUIZ_BANKS.git.map((q) => [q.id, q]));
    const failAnswers = {};
    secGet.body.questions.forEach((sq, idx) => {
      const orig = gitEqById.get(sq.id);
      const corrIdx = sq.options.indexOf(orig.options[orig.correctOption]);
      if (idx < 5) failAnswers[sq.id] = corrIdx;
      else if (idx < 10) failAnswers[sq.id] = (corrIdx + 1) % 4;
      // idx 10..19 omitted (skipped)
    });

    const failSubmit = createMockRes();
    await quizController.submitQuiz(
      {
        params: { pathwayId: "git" },
        user: { _id: testUserId },
        body: { answers: failAnswers, attemptToken: secGet.body.attemptToken },
      },
      failSubmit
    );
    assert.strictEqual(failSubmit.statusCode, 200);
    assert.strictEqual(failSubmit.body.passed, false);
    assert.strictEqual(failSubmit.body.score, 5);
    assert.strictEqual(failSubmit.body.retryCooldownSeconds, 60);
    assert.strictEqual(failSubmit.body.review.length, 20);

    // Every single item (correct, incorrect, AND skipped) on FAILED End Quiz includes correctOption + explanation
    for (const item of failSubmit.body.review) {
      assert.strictEqual(item.answerHidden, false);
      assert.strictEqual(typeof item.correctOption, "number");
      assert.ok(item.correctOption >= 0 && item.correctOption < 4);
      assert.ok(item.explanation && item.explanation.trim().length > 0);
    }
    const skippedItems = failSubmit.body.review.filter((r) => !r.isAttempted);
    assert.strictEqual(skippedItems.length, 10);
    assert.ok(skippedItems.every((r) => r.selectedOption === null && typeof r.correctOption === "number" && r.explanation));

    // Replay same token -> 409
    const replayRes = createMockRes();
    await quizController.submitQuiz(
      {
        params: { pathwayId: "git" },
        user: { _id: testUserId },
        body: { answers: failAnswers, attemptToken: secGet.body.attemptToken },
      },
      replayRes
    );
    assert.strictEqual(replayRes.statusCode, 409);
    assert.strictEqual(replayRes.body.code, "QUIZ_SESSION_REPLAYED");

    // Cooldown blocks immediate retake, then clearing cooldown allows PASS -> complete 20-item review
    const passGet = createMockRes();
    await quizController.getQuiz({ params: { pathwayId: "git" }, user: { _id: testUserId } }, passGet);
    const passAnswers = {};
    passGet.body.questions.forEach((sq, idx) => {
      const orig = gitEqById.get(sq.id);
      const corrIdx = sq.options.indexOf(orig.options[orig.correctOption]);
      if (idx < 10) passAnswers[sq.id] = corrIdx;
    });

    const cooldownBlocked = createMockRes();
    await quizController.submitQuiz(
      {
        params: { pathwayId: "git" },
        user: { _id: testUserId },
        body: { answers: passAnswers, attemptToken: passGet.body.attemptToken },
      },
      cooldownBlocked
    );
    assert.strictEqual(cooldownBlocked.statusCode, 429);

    quizProgressDocs[`${testUserId}_git`].lastFailedAt = new Date(Date.now() - 65000);
    const passSubmit = createMockRes();
    await quizController.submitQuiz(
      {
        params: { pathwayId: "git" },
        user: { _id: testUserId },
        body: { answers: passAnswers, attemptToken: passGet.body.attemptToken },
      },
      passSubmit
    );
    assert.strictEqual(passSubmit.statusCode, 200);
    assert.strictEqual(passSubmit.body.passed, true);
    assert.strictEqual(passSubmit.body.score, 10);
    assert.strictEqual(passSubmit.body.review.length, 20);
    assert.ok(passSubmit.body.review.every((r) => !r.answerHidden && typeof r.correctOption === "number" && r.explanation));

    // ------------------------------------------------------------------
    // 5. Fast-Track Answer Review (No Fabricated Explanations, Fail Hides Answers)
    // ------------------------------------------------------------------
    const ftGet = createMockRes();
    await quizController.getFastTrackQuiz({ params: { pathwayId: "docker" }, user: { _id: testUserId } }, ftGet);
    const ftFailSubmit = createMockRes();
    await quizController.submitFastTrackQuiz(
      {
        params: { pathwayId: "docker" },
        user: { _id: testUserId },
        body: { answers: {}, attemptToken: ftGet.body.attemptToken },
      },
      ftFailSubmit
    );
    assert.strictEqual(ftFailSubmit.statusCode, 200);
    assert.strictEqual(ftFailSubmit.body.passed, false);
    assert.strictEqual(ftFailSubmit.body.review.length, 20);
    for (const item of ftFailSubmit.body.review) {
      assert.strictEqual(item.answerHidden, true);
      assert.strictEqual(item.correctOption, null);
      assert.strictEqual(item.explanation, undefined);
    }

    // Legacy QuizAttempt compatibility check
    const legacyAttempt = new QuizAttempt({
      userId: testUserId,
      pathwayId: "git",
      score: 12,
      totalQuestions: 20,
      percentage: 60,
      passed: true,
      answers: { "git-q01": 1 },
    });
    assert.strictEqual(legacyAttempt.validateSync(), undefined);
    assert.strictEqual(getQuestionBank("unknown"), null);

    console.log("✓ 3. Security bindings, unassigned 60-Q rejection, End Quiz & FastTrack reviews, and regression checks passed");
    console.log("=== ALL RANDOMIZED 80-TO-20 QUIZ BANK TESTS PASSED ===");
  } finally {
    Progress.findOne = origProgressFindOne;
    Progress.prototype.save = origProgressSave;
    QuizProgress.findOne = origQuizProgFindOne;
    QuizProgress.prototype.save = origQuizProgSave;
    QuizAttempt.findOne = origQuizAttemptFindOne;
    QuizAttempt.create = origQuizAttemptCreate;
    Activity.findOne = origActFindOne;
    Activity.aggregate = origActAggregate;
    Activity.prototype.save = origActSave;
    process.env.NODE_ENV = origNodeEnv;
    if (origJwtSecret !== undefined) process.env.JWT_SECRET = origJwtSecret;
    else delete process.env.JWT_SECRET;
  }
}

runTests().catch((err) => {
  console.error("RANDOMIZED QUIZ BANK TEST FAILED:", err);
  process.exit(1);
});
