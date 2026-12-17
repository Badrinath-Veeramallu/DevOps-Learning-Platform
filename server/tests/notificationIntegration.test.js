/**
 * Backend Milestone & Qualifying Activity Notification Integration Tests
 *
 * Uses isolated in-memory Mongoose model stores so tests run deterministically
 * without live MongoDB connectivity or external FCM network calls.
 */

const assert = require("assert");
const mongoose = require("mongoose");

const Activity = require("../src/models/Activity");
const { NotificationPreference } = require("../src/models/NotificationPreference");
const { NotificationRecord } = require("../src/models/NotificationRecord");
const Progress = require("../src/models/Progress");
const QuizProgress = require("../src/models/QuizProgress");
const QuizAttempt = require("../src/models/QuizAttempt");
const notificationService = require("../src/services/notificationService");
const activityLogger = require("../src/utils/activityLogger");
const {
  FAST_TRACK_BANKS,
  QUIZ_BANK_VERSION,
  getDifficultyQuotas,
} = require("../src/data/quizQuestions");
const {
  createAttemptToken,
  selectStratifiedQuestions,
  applyShuffleToQuestions,
} = require("../src/utils/quizShuffle");

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret-notification-suite";

// In-memory isolated DB state
let activitiesStore = [];
let prefsStore = [];
let recordsStore = [];
let progressStore = [];
let quizProgressStore = [];
let attemptsStore = [];
let sentPushes = [];

function resetStores() {
  activitiesStore = [];
  prefsStore = [];
  recordsStore = [];
  progressStore = [];
  quizProgressStore = [];
  attemptsStore = [];
  sentPushes = [];
}

function matchesFilter(doc, filter = {}) {
  for (const [key, val] of Object.entries(filter)) {
    if (key === "$or") {
      if (!val.some((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }
    const docVal = doc[key];
    if (val && typeof val === "object" && !Array.isArray(val) && !(val instanceof Date) && !(val instanceof mongoose.Types.ObjectId)) {
      if ("$in" in val) {
        if (!val.$in.includes(docVal)) return false;
      } else if ("$gte" in val || "$lte" in val) {
        const ts = new Date(docVal).getTime();
        if ("$gte" in val && ts < new Date(val.$gte).getTime()) return false;
        if ("$lte" in val && ts > new Date(val.$lte).getTime()) return false;
      } else if ("$ne" in val) {
        if (String(docVal) === String(val.$ne)) return false;
      }
      continue;
    }
    if (String(docVal) !== String(val)) return false;
  }
  return true;
}

function makeQueryResult(items) {
  return {
    select() { return this; },
    sort() { return this; },
    limit() { return this; },
    lean: async () => items.map((x) => ({ ...x })),
    then(resolve, reject) {
      return Promise.resolve(items).then(resolve, reject);
    },
  };
}

function installStubs() {
  // Activity stubs
  Activity.findOne = (filter) => {
    const found = activitiesStore.find((d) => matchesFilter(d, filter)) || null;
    return {
      select() { return this; },
      lean: async () => (found ? { ...found } : null),
      then(resolve, reject) {
        return Promise.resolve(found).then(resolve, reject);
      },
    };
  };
  Activity.find = (filter) => makeQueryResult(activitiesStore.filter((d) => matchesFilter(d, filter)));
  Activity.prototype.save = async function () {
    const obj = {
      _id: this._id || new mongoose.Types.ObjectId(),
      userId: this.userId,
      type: this.type,
      pathwayId: this.pathwayId,
      stopSlug: this.stopSlug,
      createdAt: this.createdAt || new Date(),
    };
    activitiesStore.push(obj);
    return this;
  };

  // NotificationPreference stubs
  NotificationPreference.findOne = async (filter) => {
    return prefsStore.find((d) => matchesFilter(d, filter)) || null;
  };
  NotificationPreference.create = async (doc) => {
    if (prefsStore.some((p) => String(p.userId) === String(doc.userId))) {
      const err = new Error("Duplicate userId");
      err.code = 11000;
      throw err;
    }
    const saved = {
      ...doc,
      _id: new mongoose.Types.ObjectId(),
      timezone: doc.timezone || "UTC",
      inactivityResetAt: doc.inactivityResetAt || null,
      updatedAt: new Date(),
      async save() {
        this.updatedAt = new Date();
        return this;
      },
    };
    prefsStore.push(saved);
    return saved;
  };

  // NotificationRecord stubs
  NotificationRecord.create = async (doc) => {
    if (recordsStore.some((r) => r.idempotencyKey === doc.idempotencyKey)) {
      const err = new Error("E11000 duplicate key error on idempotencyKey");
      err.code = 11000;
      throw err;
    }
    const saved = {
      ...doc,
      _id: new mongoose.Types.ObjectId(),
      createdAt: new Date(),
      async save() {
        return this;
      },
    };
    recordsStore.push(saved);
    return saved;
  };
  NotificationRecord.updateMany = async (filter, update) => {
    let modified = 0;
    for (const r of recordsStore) {
      if (matchesFilter(r, filter)) {
        Object.assign(r, update.$set || {});
        modified++;
      }
    }
    return { modifiedCount: modified };
  };
  NotificationRecord.findOne = (filter) => {
    const found = recordsStore.find((d) => matchesFilter(d, filter)) || null;
    return {
      lean: async () => (found ? { ...found } : null),
      then(resolve, reject) {
        return Promise.resolve(found).then(resolve, reject);
      },
    };
  };

  // Progress / Quiz stubs for Fast-Track test
  Progress.findOne = async (filter) => progressStore.find((d) => matchesFilter(d, filter)) || null;
  Progress.prototype.save = async function () {
    const existing = progressStore.find(
      (p) => String(p.userId) === String(this.userId) && p.pathwayId === this.pathwayId
    );
    if (existing) {
      existing.completedModules = [...this.completedModules];
      existing.lastUpdated = this.lastUpdated;
    } else {
      progressStore.push({
        _id: new mongoose.Types.ObjectId(),
        userId: this.userId,
        pathwayId: this.pathwayId,
        completedModules: [...(this.completedModules || [])],
        lastUpdated: this.lastUpdated || new Date(),
        save: Progress.prototype.save,
      });
    }
    return this;
  };

  QuizProgress.findOne = async (filter) => quizProgressStore.find((d) => matchesFilter(d, filter)) || null;
  QuizProgress.prototype.save = async function () {
    const existing = quizProgressStore.find(
      (p) => String(p.userId) === String(this.userId) && p.pathwayId === this.pathwayId
    );
    if (existing) {
      Object.assign(existing, {
        hasPassed: this.hasPassed,
        bestScore: this.bestScore,
        attemptsCount: this.attemptsCount,
        lastAttemptAt: this.lastAttemptAt,
        lastFailedAt: this.lastFailedAt,
        firstPassedAt: this.firstPassedAt,
        latestAttemptId: this.latestAttemptId,
      });
    } else {
      quizProgressStore.push({
        _id: new mongoose.Types.ObjectId(),
        userId: this.userId,
        pathwayId: this.pathwayId,
        hasPassed: this.hasPassed,
        bestScore: this.bestScore,
        totalQuestions: this.totalQuestions,
        attemptsCount: this.attemptsCount,
        firstPassedAt: this.firstPassedAt,
        lastAttemptAt: this.lastAttemptAt,
        lastFailedAt: this.lastFailedAt,
        latestAttemptId: this.latestAttemptId,
        save: QuizProgress.prototype.save,
      });
    }
    return this;
  };

  QuizAttempt.findOne = (filter) => {
    const found = attemptsStore.find((d) => matchesFilter(d, filter)) || null;
    return {
      select() { return this; },
      lean: async () => (found ? { ...found } : null),
      then(resolve, reject) {
        return Promise.resolve(found).then(resolve, reject);
      },
    };
  };
  QuizAttempt.create = async (doc) => {
    const saved = { ...doc, _id: new mongoose.Types.ObjectId(), createdAt: new Date() };
    attemptsStore.push(saved);
    return saved;
  };
}

const mockSender = async (userId, payload) => {
  sentPushes.push({ userId: String(userId), ...payload });
  return {
    ok: true,
    reason: "delivered",
    deviceCount: 1,
    successCount: 1,
    failureCount: 0,
    invalidatedTokens: [],
  };
};

async function flushMicrotasks() {
  await new Promise((r) => setTimeout(r, 20));
}

async function runTests() {
  installStubs();

  // --------------------------------------------------------------------------
  // TEST 1: User reaches a 3-day streak -> triggers 3-day milestone once
  // --------------------------------------------------------------------------
  resetStores();
  const u1 = new mongoose.Types.ObjectId();
  await NotificationPreference.create({ userId: u1, timezone: "Asia/Kolkata" });
  const nowDay3 = new Date("2026-12-17T10:00:00.000Z"); // 15:30 IST (outside 22:00-08:00 quiet hours)
  activitiesStore.push(
    { userId: u1, type: "stop_completed", pathwayId: "git", stopSlug: "git-01", createdAt: new Date("2026-12-15T10:00:00.000Z") },
    { userId: u1, type: "stop_completed", pathwayId: "git", stopSlug: "git-02", createdAt: new Date("2026-12-16T10:00:00.000Z") },
    { userId: u1, type: "stop_completed", pathwayId: "git", stopSlug: "git-03", createdAt: nowDay3 }
  );

  const res3 = await notificationService.handleQualifyingActivity(u1, nowDay3, {
    sender: mockSender,
  });
  assert.strictEqual(res3.streak.currentStreak, 3);
  assert.strictEqual(res3.milestones.length, 1);
  assert.strictEqual(res3.milestones[0].action, "sent");
  assert.strictEqual(sentPushes.length, 1);
  assert.strictEqual(sentPushes[0].data.type, "three_day_milestone");

  // Re-evaluating the same 3-day milestone skips duplicate due to idempotencyKey
  const dupRes3 = await notificationService.handleQualifyingActivity(u1, nowDay3, {
    sender: mockSender,
  });
  assert.strictEqual(dupRes3.milestones[0].action, "duplicate_skipped");
  assert.strictEqual(sentPushes.length, 1);
  console.log("PASS Test 1: 3-day milestone triggered and idempotency prevented duplicates");

  // --------------------------------------------------------------------------
  // TEST 2: User reaches a 7-day streak -> triggers 7-day milestone
  // --------------------------------------------------------------------------
  resetStores();
  const u2 = new mongoose.Types.ObjectId();
  await NotificationPreference.create({ userId: u2, timezone: "UTC" });
  const nowDay7 = new Date("2026-12-17T12:00:00.000Z");
  for (let d = 11; d <= 17; d++) {
    activitiesStore.push({
      userId: u2,
      type: "stop_completed",
      pathwayId: "linux",
      stopSlug: `linux-0${d - 10}`,
      createdAt: new Date(`2026-12-${d}T12:00:00.000Z`),
    });
  }

  const res7 = await notificationService.handleQualifyingActivity(u2, nowDay7, {
    sender: mockSender,
  });
  assert.strictEqual(res7.streak.currentStreak, 7);
  assert.strictEqual(res7.milestones.length, 1);
  assert.strictEqual(res7.milestones[0].action, "sent");
  assert.strictEqual(sentPushes.length, 1);
  assert.strictEqual(sentPushes[0].data.type, "seven_day_milestone");
  console.log("PASS Test 2: 7-day milestone triggered accurately");

  // --------------------------------------------------------------------------
  // TEST 3: Duplicate activities do not trigger duplicate notification processing
  // --------------------------------------------------------------------------
  resetStores();
  const u3 = new mongoose.Types.ObjectId();
  let triggerCount = 0;
  const spyHandler = async () => {
    triggerCount++;
  };

  const firstSave = await activityLogger.logActivity(u3, "stop_completed", {
    pathwayId: "git",
    stopSlug: "git-01",
    notificationHandler: spyHandler,
  });
  assert(firstSave !== null, "First save should persist activity");
  await flushMicrotasks();
  assert.strictEqual(triggerCount, 1);

  const duplicateSave = await activityLogger.logActivity(u3, "stop_completed", {
    pathwayId: "git",
    stopSlug: "git-01",
    notificationHandler: spyHandler,
  });
  assert.strictEqual(duplicateSave, null, "Duplicate stop_completed should be deduplicated");
  await flushMicrotasks();
  assert.strictEqual(triggerCount, 1, "Deduplicated activity must not invoke handler");
  console.log("PASS Test 3: Duplicate activity logging does not trigger duplicate notification checks");

  // --------------------------------------------------------------------------
  // TEST 4: Fast-Track batch completion logs 7 stops + quiz_passed cleanly
  //         and triggers notification processing only ONCE
  // --------------------------------------------------------------------------
  resetStores();
  const u4 = new mongoose.Types.ObjectId();
  let batchNotifyCalls = 0;
  const origHandle = notificationService.handleQualifyingActivity;
  notificationService.handleQualifyingActivity = async (userId, now, opts) => {
    batchNotifyCalls++;
    return { skippedReason: "mocked_for_batch_count" };
  };
  // Re-require controller? activityLogger captured reference to handleQualifyingActivity at load time,
  // so verify quizController uses skipNotifications: true on batch items + triggerQualifyingActivityNotifications once!
  notificationService.handleQualifyingActivity = origHandle;

  // Spy directly via triggerQualifyingActivityNotifications wrapper pattern
  const quizControllerPath = require.resolve("../src/controllers/quizController");
  delete require.cache[quizControllerPath];
  const origTrigger = activityLogger.triggerQualifyingActivityNotifications;
  let fastTrackTriggers = 0;
  activityLogger.triggerQualifyingActivityNotifications = () => {
    fastTrackTriggers++;
  };
  const quizController = require("../src/controllers/quizController");

  const bank = FAST_TRACK_BANKS.git;
  const selected = selectStratifiedQuestions(bank, {
    quotas: getDifficultyQuotas({ isFastTrack: true }),
    seed: "notif-fast-track-seed",
  });
  const { attemptToken, seed } = createAttemptToken({
    userId: String(u4),
    pathwayId: "git",
    isFastTrack: true,
    questionIds: selected.map((q) => q.id),
    bankVersion: QUIZ_BANK_VERSION,
  });
  const shuffled = applyShuffleToQuestions(selected, seed);

  // Select canonical correct answer index in shuffled options for every question
  const answers = {};
  for (const sq of shuffled) {
    const canonQ = bank.find((q) => q.id === sq.id);
    const correctText = canonQ.options[canonQ.correctOption];
    answers[sq.id] = sq.options.indexOf(correctText);
  }

  let responseStatus = null;
  let responseBody = null;
  await quizController.submitFastTrackQuiz(
    {
      user: { _id: u4 },
      params: { pathwayId: "git" },
      body: { attemptToken, answers },
    },
    {
      status(code) {
        responseStatus = code;
        return this;
      },
      json(body) {
        responseBody = body;
        return this;
      },
    }
  );

  assert.strictEqual(responseStatus, 200);
  assert.strictEqual(responseBody.passed, true);
  // 7 stop_completed + 1 quiz_passed = 8 activities saved
  assert.strictEqual(activitiesStore.length, 8);
  assert.strictEqual(fastTrackTriggers, 1, "Fast-Track must trigger notification check only ONCE");
  activityLogger.triggerQualifyingActivityNotifications = origTrigger;
  console.log("PASS Test 4: Fast-Track batch completion triggered notification check exactly once across 8 saved activities");

  // --------------------------------------------------------------------------
  // TEST 5 & 6: Resuming activity suppresses pending/deferred streak_warning
  //             and two_day_inactivity notifications
  // --------------------------------------------------------------------------
  resetStores();
  const u5 = new mongoose.Types.ObjectId();
  await NotificationPreference.create({ userId: u5, timezone: "UTC" });
  const todayStr = "2026-12-17";
  const resumeNow = new Date("2026-12-17T14:00:00.000Z");

  await NotificationRecord.create({
    userId: u5,
    type: "streak_warning",
    title: "Warning",
    body: "Body",
    relevantDate: todayStr,
    scheduledFor: resumeNow,
    status: "deferred",
    idempotencyKey: `streak_warning:${u5}:${todayStr}`,
    isSimulated: false,
  });
  await NotificationRecord.create({
    userId: u5,
    type: "two_day_inactivity",
    title: "Come back",
    body: "Body",
    relevantDate: "2026-12-14",
    scheduledFor: resumeNow,
    status: "pending",
    idempotencyKey: `two_day_inactivity:${u5}:2026-12-14:0`,
    isSimulated: false,
  });

  await notificationService.handleQualifyingActivity(u5, resumeNow, {
    sender: mockSender,
  });

  assert.strictEqual(recordsStore[0].status, "suppressed");
  assert.strictEqual(recordsStore[1].status, "suppressed");
  assert.strictEqual(prefsStore[0].inactivityResetAt.getTime(), resumeNow.getTime());
  console.log("PASS Test 5 & 6: Qualifying activity suppressed pending streak warning and two-day inactivity records");

  // --------------------------------------------------------------------------
  // TEST 7: Backdated activities do not trigger incorrect current-day milestones
  // --------------------------------------------------------------------------
  resetStores();
  const u7 = new mongoose.Types.ObjectId();
  await NotificationPreference.create({ userId: u7, timezone: "UTC" });
  const todayRef = new Date("2026-12-17T12:00:00.000Z");

  // Case 7A: Activities on Dec 14, 15, 16 (3-day streak ending yesterday, isActiveToday === false)
  activitiesStore.push(
    { userId: u7, type: "stop_completed", pathwayId: "git", stopSlug: "git-01", createdAt: new Date("2026-12-14T12:00:00.000Z") },
    { userId: u7, type: "stop_completed", pathwayId: "git", stopSlug: "git-02", createdAt: new Date("2026-12-15T12:00:00.000Z") },
    { userId: u7, type: "stop_completed", pathwayId: "git", stopSlug: "git-03", createdAt: new Date("2026-12-16T12:00:00.000Z") }
  );

  const resBackdatedState = await notificationService.handleQualifyingActivity(u7, todayRef, {
    sender: mockSender,
  });
  assert.strictEqual(resBackdatedState.streak.isActiveToday, false);
  assert.strictEqual(resBackdatedState.milestones.length, 0, "Must not trigger 3-day milestone when today is inactive");

  // Case 7B: User IS active today (3-day streak including today), plus receives a backdated logActivity from 5 days ago
  activitiesStore.push({ userId: u7, type: "stop_completed", pathwayId: "git", stopSlug: "git-04", createdAt: todayRef });
  const resBackdatedEvent = await notificationService.handleQualifyingActivity(u7, todayRef, {
    sender: mockSender,
    activityDate: new Date("2026-12-12T12:00:00.000Z"),
  });
  assert.strictEqual(resBackdatedEvent.skippedReason, "backdated_activity");
  assert.strictEqual(sentPushes.length, 0);
  console.log("PASS Test 7: Backdated activities did not trigger current-day milestones");

  // --------------------------------------------------------------------------
  // TEST 8: Notification service failure does not break activity logging
  // --------------------------------------------------------------------------
  resetStores();
  const u8 = new mongoose.Types.ObjectId();
  const failingHandler = async () => {
    throw new Error("Simulated FCM/DB failure");
  };
  const savedOnErr = await activityLogger.logActivity(u8, "stop_completed", {
    pathwayId: "docker",
    stopSlug: "docker-01",
    notificationHandler: failingHandler,
  });
  assert(savedOnErr !== null, "Activity logging must succeed even when notification processing fails");
  await flushMicrotasks();
  assert.strictEqual(activitiesStore.length, 1);
  console.log("PASS Test 8: Notification service failure remained non-blocking and preserved activity logging");

  console.log("\nALL_8_BACKEND_NOTIFICATION_TESTS_PASSED");
}

runTests().catch((err) => {
  console.error("TEST SUITE FAILED:", err);
  process.exit(1);
});
