/**
 * Verifies Kubernetes backend synchronization, timestamps, locking, and 20-question quiz evaluation.
 */
const assert = require("assert");
const mongoose = require("mongoose");
const Progress = require("./src/models/Progress");
const Activity = require("./src/models/Activity");
const QuizProgress = require("./src/models/QuizProgress");
const QuizAttempt = require("./src/models/QuizAttempt");
const progressController = require("./src/controllers/progressController");
const activityController = require("./src/controllers/activityController");
const quizController = require("./src/controllers/quizController");
const { QUIZ_BANKS, FAST_TRACK_BANKS, evaluateQuiz } = require("./src/data/quizQuestions");

function createMockRes() {
  const res = {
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
  return res;
}

async function runTests() {
  console.log("=== RUNNING KUBERNETES SYNC & QUIZ CONTROLLER TESTS ===");

  const origProgressFindOne = Progress.findOne;
  const origProgressCreate = Progress.create;
  const origProgressSave = Progress.prototype.save;
  const origActivityAggregate = Activity.aggregate;
  const origActivityFindOne = Activity.findOne;
  const origActivityCreate = Activity.create;
  const origQuizProgressFindOne = QuizProgress.findOne;
  const origQuizProgressSave = QuizProgress.prototype.save;
  const origQuizAttemptFindOne = QuizAttempt.findOne;
  const origQuizAttemptCreate = QuizAttempt.create;

  const progressDocs = {};
  const quizProgressDocs = {};
  const activities = [];
  const testUserId = new mongoose.Types.ObjectId();

  Progress.prototype.save = async function () {
    const key = `${this.userId}_${this.pathwayId}`;
    progressDocs[key] = {
      _id: this._id || new mongoose.Types.ObjectId(),
      userId: this.userId,
      pathwayId: this.pathwayId,
      completedModules: [...(this.completedModules || [])],
      lastUpdated: this.lastUpdated || new Date(),
    };
    return this;
  };

  Progress.findOne = async ({ userId, pathwayId }) => {
    const key = `${userId}_${pathwayId}`;
    const doc = progressDocs[key];
    if (!doc) return null;
    return {
      ...doc,
      save: async function () {
        progressDocs[key] = {
          _id: this._id || new mongoose.Types.ObjectId(),
          userId: this.userId,
          pathwayId: this.pathwayId,
          completedModules: [...this.completedModules],
          lastUpdated: this.lastUpdated,
        };
      },
    };
  };

  Progress.create = async ({ userId, pathwayId, completedModules = [] }) => {
    const key = `${userId}_${pathwayId}`;
    const now = new Date();
    progressDocs[key] = {
      _id: new mongoose.Types.ObjectId(),
      userId,
      pathwayId,
      completedModules: [...completedModules],
      lastUpdated: now,
    };
    return {
      ...progressDocs[key],
      save: async function () {
        progressDocs[key] = {
          ...progressDocs[key],
          completedModules: [...this.completedModules],
          lastUpdated: this.lastUpdated,
        };
      },
    };
  };

  Activity.aggregate = async (pipeline) => {
    const matchUser = pipeline[0]?.$match?.userId;
    const grouped = {};
    for (const act of activities) {
      if (String(act.userId) !== String(matchUser)) continue;
      if (!grouped[act.pathwayId] || act.createdAt > grouped[act.pathwayId]) {
        grouped[act.pathwayId] = act.createdAt;
      }
    }
    return Object.entries(grouped).map(([pathwayId, lastActivityAt]) => ({
      _id: pathwayId,
      lastActivityAt,
    }));
  };

  Activity.findOne = () => ({
    select: () => ({
      lean: async () => null,
    }),
  });

  Activity.create = async (doc) => {
    const entry = { ...doc, createdAt: doc.createdAt || new Date() };
    activities.push(entry);
    return entry;
  };

  QuizProgress.findOne = async ({ userId, pathwayId }) => {
    const doc = quizProgressDocs[`${userId}_${pathwayId}`];
    return doc || null;
  };

  QuizProgress.prototype.save = async function () {
    const key = `${this.userId}_${this.pathwayId}`;
    quizProgressDocs[key] = this;
    return this;
  };

  QuizAttempt.findOne = () => ({ select: () => ({ lean: async () => null }) });
  QuizAttempt.create = async (doc) => ({ _id: new mongoose.Types.ObjectId(), ...doc });

  try {
    // 1. Kubernetes quiz bank has 80 questions covering kubernetes-01..kubernetes-07
    assert.strictEqual(QUIZ_BANKS.kubernetes.length, 80);
    const coveredModules = new Set(QUIZ_BANKS.kubernetes.map((q) => q.moduleId));
    for (let i = 1; i <= 7; i++) {
      assert.ok(coveredModules.has(`kubernetes-0${i}`), `Missing quiz coverage for kubernetes-0${i}`);
    }

    // 2. Kubernetes is locked initially
    let res = createMockRes();
    await progressController.getProgress(
      { params: { pathwayId: "kubernetes" }, user: { _id: testUserId } },
      res
    );
    assert.strictEqual(res.statusCode, 403);
    assert.strictEqual(res.body.isLocked, true);

    // 3. Unlock Kubernetes by completing git, linux, docker ONLY (AWS & CI/CD NOT required)
    const baseTime = new Date("2026-12-01T10:00:00.000Z");
    for (const [idx, pId] of ["git", "linux", "docker"].entries()) {
      const ts = new Date(baseTime.getTime() + idx * 3600 * 1000);
      progressDocs[`${testUserId}_${pId}`] = {
        _id: new mongoose.Types.ObjectId(),
        userId: testUserId,
        pathwayId: pId,
        completedModules: [...progressController.PATHWAY_CURRICULA[pId]],
        lastUpdated: ts,
      };
    }

    // 3b. Verify GET /api/progress/kubernetes succeeds (200) without AWS or CI/CD completion
    res = createMockRes();
    await progressController.getProgress(
      { params: { pathwayId: "kubernetes" }, user: { _id: testUserId } },
      res
    );
    assert.strictEqual(res.statusCode, 200);

    // 4. Complete kubernetes-01 and verify timestamps in getPathwaysStatus
    res = createMockRes();
    await progressController.toggleProgress(
      { params: { pathwayId: "kubernetes" }, body: { moduleId: "kubernetes-01" }, user: { _id: testUserId } },
      res
    );
    assert.strictEqual(res.statusCode, 200);
    assert.deepStrictEqual(res.body.completedModules, ["kubernetes-01"]);

    res = createMockRes();
    await progressController.getPathwaysStatus({ user: { _id: testUserId } }, res);
    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.body.pathways.aws.isLocked, true, "AWS must remain locked before CI/CD completion");
    assert.strictEqual(res.body.pathways.cicd.isLocked, false, "CI/CD unlocks after Docker");
    const k8sStatus = res.body.pathways.kubernetes;
    assert.strictEqual(k8sStatus.isLocked, false);
    assert.strictEqual(k8sStatus.completedCount, 1);
    assert.strictEqual(k8sStatus.totalModules, 7);
    assert.ok(k8sStatus.lastUpdated, "pathways.kubernetes.lastUpdated must be populated");
    assert.ok(k8sStatus.lastActivityAt, "pathways.kubernetes.lastActivityAt must be populated");

    // 5. Fast-track Kubernetes quiz pass unlocks and marks all 7 modules complete
    const k8sSample20 = FAST_TRACK_BANKS.kubernetes.slice(0, 20);
    const allCorrectAnswers = {};
    for (const q of k8sSample20) {
      allCorrectAnswers[q.id] = q.correctOption;
    }
    const evalRes = evaluateQuiz("kubernetes", allCorrectAnswers, {
      isFastTrack: true,
      questionIds: k8sSample20.map((q) => q.id),
    });
    assert.strictEqual(evalRes.score, 20);
    assert.strictEqual(evalRes.passed, true);

    const ftGetRes = createMockRes();
    await quizController.getFastTrackQuiz(
      { params: { pathwayId: "kubernetes" }, user: { _id: testUserId } },
      ftGetRes
    );
    assert.strictEqual(ftGetRes.statusCode, 200);
    assert.strictEqual(ftGetRes.body.questions.length, 20);
    assert.ok(ftGetRes.body.attemptToken, "getFastTrackQuiz must issue signed attemptToken");

    const shuffledCorrectAnswers = {};
    for (const sq of ftGetRes.body.questions) {
      const origQ = FAST_TRACK_BANKS.kubernetes.find((q) => q.id === sq.id);
      const correctText = origQ.options[origQ.correctOption];
      shuffledCorrectAnswers[sq.id] = sq.options.indexOf(correctText);
    }

    res = createMockRes();
    await quizController.submitFastTrackQuiz(
      {
        params: { pathwayId: "kubernetes" },
        body: { answers: shuffledCorrectAnswers, attemptToken: ftGetRes.body.attemptToken },
        user: { _id: testUserId },
      },
      res
    );
    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.body.passed, true);
    assert.strictEqual(res.body.score, 20);
    assert.strictEqual(res.body.completedModules.length, 7);

    console.log("  ✓ Kubernetes locking, toggle, and lastUpdated/lastActivityAt timestamps verified");
    console.log("  ✓ Kubernetes 20-question quiz & fast-track completion verified");
    console.log("=== ALL KUBERNETES SYNC & QUIZ TESTS PASSED ===");
  } finally {
    Progress.findOne = origProgressFindOne;
    Progress.create = origProgressCreate;
    Progress.prototype.save = origProgressSave;
    Activity.aggregate = origActivityAggregate;
    Activity.findOne = origActivityFindOne;
    Activity.create = origActivityCreate;
    QuizProgress.findOne = origQuizProgressFindOne;
    QuizProgress.prototype.save = origQuizProgressSave;
    QuizAttempt.findOne = origQuizAttemptFindOne;
    QuizAttempt.create = origQuizAttemptCreate;
  }
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
