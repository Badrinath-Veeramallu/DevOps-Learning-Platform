/**
 * DevOps Arena Backend Integration & Security Test Suite
 *
 * Run via: npm --prefix server run test:arena
 */

const assert = require("assert");
const path = require("path");
const http = require("http");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const mongoose = require("mongoose");
const express = require("express");
const jwt = require("jsonwebtoken");

const User = require("../src/models/User");
const Friendship = require("../src/models/Friendship");
const Block = require("../src/models/Block");
const Progress = require("../src/models/Progress");
const AssignmentProgress = require("../src/models/AssignmentProgress");
const QuizProgress = require("../src/models/QuizProgress");
const Activity = require("../src/models/Activity");
const Achievement = require("../src/models/Achievement");
const UserAchievement = require("../src/models/UserAchievement");
const { LearningPointTransaction } = require("../src/models/LearningPointTransaction");
const { ArenaActivity } = require("../src/models/ArenaActivity");

const progressRoutes = require("../src/routes/progressRoutes");
const activityRoutes = require("../src/routes/activityRoutes");
const friendsRoutes = require("../src/routes/friendsRoutes");
const arenaRoutes = require("../src/routes/arenaRoutes");
const {
  LP_REWARDS,
  handleModuleCompleted,
  handleAssignmentCompleted,
  handleQuizPassed,
  getUserLearningStreak,
} = require("../src/services/arenaService");
const {
  awardLearningPoints,
} = require("../src/services/learningPointsService");
const { calculateStreaks } = require("../src/utils/streakUtils");

function request(port, method, urlPath, token, body) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path: urlPath,
        method,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(data ? { "Content-Length": Buffer.byteLength(data) } : {}),
        },
      },
      (res) => {
        let raw = "";
        res.on("data", (c) => (raw += c));
        res.on("end", () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(raw) });
          } catch {
            resolve({ status: res.statusCode, body: raw });
          }
        });
      }
    );
    req.on("error", reject);
    if (data) req.write(data);
    req.end();
  });
}

(async () => {
  process.env.NODE_ENV = "test";
  await mongoose.connect(process.env.MONGODB_URI || process.env.MONGO_URI);

  await Promise.all([
    User.createIndexes(),
    Friendship.createIndexes(),
    Block.createIndexes(),
    Achievement.createIndexes(),
    UserAchievement.createIndexes(),
    LearningPointTransaction.createIndexes(),
    ArenaActivity.createIndexes(),
  ]);

  const app = express();
  app.use(express.json());
  app.use("/api/progress", progressRoutes);
  app.use("/api/activity", activityRoutes);
  app.use("/api/friends", friendsRoutes);
  app.use("/api/arena", arenaRoutes);
  const server = app.listen(0);
  const port = server.address().port;

  const ts = Date.now();
  const createdUserIds = [];

  async function makeUser(suffix, opts = {}) {
    const shortTs = String(ts).slice(-6);
    const u = await User.create({
      name: `Arena ${suffix}`,
      email: `arena_${suffix}_${ts}@example.com`,
      username: `a_${suffix}_${shortTs}`,
      password: "Password123!",
      isEmailVerified: true,
      ...(opts.privacy ? { privacy: opts.privacy } : {}),
    });
    createdUserIds.push(u._id);
    const token = jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: "1h" });
    return { user: u, token };
  }

  try {
    // 1. Unauthorized access check
    const unauth = await request(port, "GET", "/api/arena/dashboard");
    assert.strictEqual(unauth.status, 401);

    const p1 = await makeUser("one");
    const p2 = await makeUser("two", {
      privacy: {
        showLearningProgress: false,
        showStreaksAndAchievements: false,
        showArenaActivity: false,
      },
    });
    const stranger = await makeUser("stranger");

    // 2. Concurrent LP award protection -> only 1 succeeds
    const [c1, c2] = await Promise.all([
      awardLearningPoints({
        userId: p1.user._id,
        source: "assignment_task_completion",
        description: "Git Assignment 01 — Task 1",
        referenceType: "assignment_task",
        referenceId: "git-assignment-01:task-1",
        pathwayId: "git",
        assignmentId: "git-assignment-01",
        taskId: "task-1",
        idempotencyKey: `${p1.user._id}:assignment_task_completion:git-assignment-01:task-1`,
      }),
      awardLearningPoints({
        userId: p1.user._id,
        source: "assignment_task_completion",
        description: "Git Assignment 01 — Task 1",
        referenceType: "assignment_task",
        referenceId: "git-assignment-01:task-1",
        pathwayId: "git",
        assignmentId: "git-assignment-01",
        taskId: "task-1",
        idempotencyKey: `${p1.user._id}:assignment_task_completion:git-assignment-01:task-1`,
      }),
    ]);
    assert.strictEqual([c1.awarded, c2.awarded].filter(Boolean).length, 1);

    // 3. Verified module toggle records activity and awards 0 XP (only 24h module completion awards +5 LP)
    const toggle1 = await request(port, "POST", "/api/progress/git/toggle", p1.token, {
      moduleId: "git-01",
    });
    assert.strictEqual(toggle1.status, 200);
    assert.strictEqual(toggle1.body.isCompleted, true);
    assert.strictEqual(toggle1.body.lpAwarded, 0);

    // 4. Assignment activity & Quiz LP (+20 LP) + First Steps achievement
    await handleAssignmentCompleted(p1.user._id, "git", "git-assignment-01");
    await handleQuizPassed(p1.user._id, "git");

    const expectedP1Lp =
      LP_REWARDS.assignment_task_completion + LP_REWARDS.quiz_passed; // 10 + 20 = 30 LP

    const dash1 = await request(port, "GET", "/api/arena/dashboard?tz=UTC", p1.token);
    assert.strictEqual(dash1.status, 200);
    assert.strictEqual(dash1.body.playerCard.balance, expectedP1Lp);
    assert.strictEqual(dash1.body.playerCard.totalEarned, expectedP1Lp);
    assert.strictEqual(dash1.body.playerCard.level, undefined, "Levels must be removed");
    assert.strictEqual(dash1.body.playerCard.league, undefined, "Leagues must be removed");
    assert.strictEqual(dash1.body.playerCard.currentStreak, 1);
    assert.strictEqual(dash1.body.playerCard.longestStreak, 1);
    assert.ok(dash1.body.playerCard.achievementCount >= 1);

    const achRes = await request(port, "GET", "/api/arena/achievements", p1.token);
    assert.strictEqual(achRes.status, 200);
    const firstSteps = achRes.body.achievements.find((a) => a.code === "first_steps");
    assert.strictEqual(firstSteps.unlocked, true);

    // 5. Pathway Champion achievement when all Linux modules are completed + 24h bonus (+5 LP)
    await Progress.create({
      userId: p2.user._id,
      pathwayId: "git",
      completedModules: ["git-01", "git-02", "git-03", "git-04", "git-05", "git-06", "git-07"],
    });
    await Progress.create({
      userId: p2.user._id,
      pathwayId: "linux",
      completedModules: ["linux-01", "linux-02", "linux-03", "linux-04", "linux-05"],
      startedAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
    });
    const linuxCompleteRes = await request(port, "POST", "/api/progress/linux/toggle", p2.token, {
      moduleId: "linux-06",
    });
    assert.strictEqual(linuxCompleteRes.status, 200);
    assert.strictEqual(linuxCompleteRes.body.lpAwarded, 5);
    await handleQuizPassed(p2.user._id, "linux"); // +20 LP -> p2 total = 25 LP

    // 6. Friends-only leaderboard + Weekly vs All-time filtering
    // Make p1 (30 LP) and p2 (25 LP) friends (stranger is NOT a friend and must never appear)
    const [userA, userB] = Friendship.sortUserPair(p1.user._id, p2.user._id);
    await Friendship.create({
      userA,
      userB,
      requestedBy: p1.user._id,
      status: "accepted",
    });

    await handleModuleCompleted(stranger.user._id, "git", "git-01", ["git-01"]);

    const lbAll = await request(port, "GET", "/api/arena/leaderboard?period=all", p1.token);
    assert.strictEqual(lbAll.status, 200);
    assert.strictEqual(lbAll.body.entries.length, 2);
    assert.strictEqual(lbAll.body.entries[0].userId, String(p1.user._id)); // 30 LP > 25 LP
    assert.strictEqual(lbAll.body.entries[1].userId, String(p2.user._id));
    assert.ok(!lbAll.body.entries.some((e) => e.userId === String(stranger.user._id)));

    // Move p2's LP transactions older than 7 days to verify weekly filtering
    await LearningPointTransaction.updateMany(
      { userId: p2.user._id },
      { $set: { createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000) } }
    );

    const lbWeekly = await request(port, "GET", "/api/arena/leaderboard?period=weekly", p1.token);
    assert.strictEqual(lbWeekly.status, 200);
    assert.strictEqual(lbWeekly.body.entries[0].userId, String(p1.user._id));
    assert.strictEqual(lbWeekly.body.entries[0].learningPoints, expectedP1Lp);
    assert.strictEqual(lbWeekly.body.entries[1].learningPoints, 0);

    // 8. Activity privacy & pagination
    await handleModuleCompleted(p2.user._id, "git", "git-01", ["git-01"]);
    const feedRes = await request(port, "GET", "/api/arena/activity?page=1&limit=2", p1.token);
    assert.strictEqual(feedRes.status, 200);
    assert.ok(feedRes.body.activities.length <= 2);
    // p2 has showArenaActivity: false -> p2's activity must not appear in p1's feed
    assert.ok(!feedRes.body.activities.some((a) => a.actor?.id === String(p2.user._id)));

    // 9. Public Arena Profile privacy
    const p2ProfileRes = await request(
      port,
      "GET",
      `/api/arena/profile/${p2.user.username}`,
      p1.token
    );
    assert.strictEqual(p2ProfileRes.status, 200);
    assert.strictEqual(p2ProfileRes.body.profile.learningProgress, null);
    assert.strictEqual(p2ProfileRes.body.profile.streak, null);
    assert.strictEqual(p2ProfileRes.body.profile.achievements, null);
    assert.strictEqual(p2ProfileRes.body.profile.email, undefined);

    // 10. Learning Points History pagination
    const lpHistRes = await request(port, "GET", "/api/arena/lp-history?page=1&limit=2", p1.token);
    assert.strictEqual(lpHistRes.status, 200);
    assert.strictEqual(lpHistRes.body.transactions.length, 2);
    assert.ok(lpHistRes.body.pagination.total >= 2);

    // 11. Learning Streak edge cases & timezone boundaries
    const refNow = new Date("2026-12-16T18:00:00.000Z"); // 23:30 IST on Dec 16
    // No activity -> 0
    assert.strictEqual(calculateStreaks([], "UTC", refNow).currentStreak, 0);
    // Multiple activities same day -> 1
    assert.strictEqual(
      calculateStreaks(
        [new Date("2026-12-16T08:00:00Z"), new Date("2026-12-16T15:00:00Z")],
        "UTC",
        refNow
      ).currentStreak,
      1
    );
    // Consecutive days including today -> 3
    assert.strictEqual(
      calculateStreaks(
        [
          new Date("2026-12-14T10:00:00Z"),
          new Date("2026-12-15T10:00:00Z"),
          new Date("2026-12-16T10:00:00Z"),
        ],
        "UTC",
        refNow
      ).currentStreak,
      3
    );
    // Last activity yesterday (none today) -> preserves 2-day streak
    assert.strictEqual(
      calculateStreaks(
        [new Date("2026-12-14T10:00:00Z"), new Date("2026-12-15T10:00:00Z")],
        "UTC",
        refNow
      ).currentStreak,
      2
    );
    // Missed a full calendar day -> resets currentStreak to 0, retains longestStreak 2
    const broken = calculateStreaks(
      [new Date("2026-12-13T10:00:00Z"), new Date("2026-12-14T10:00:00Z")],
      "UTC",
      refNow
    );
    assert.strictEqual(broken.currentStreak, 0);
    assert.strictEqual(broken.longestStreak, 2);

    // Midnight / timezone boundary: 2026-12-15T19:00:00Z is Dec 16 00:30 in Asia/Kolkata,
    // but Dec 15 14:00 in America/New_York
    const istRef = new Date("2026-12-16T12:00:00.000Z");
    const boundaryDates = [
      new Date("2026-12-15T10:00:00.000Z"), // Dec 15 in both
      new Date("2026-12-15T19:00:00.000Z"), // Dec 16 in IST, Dec 15 in UTC/NY
    ];
    assert.strictEqual(calculateStreaks(boundaryDates, "Asia/Kolkata", istRef).currentStreak, 2);
    assert.strictEqual(calculateStreaks(boundaryDates, "America/New_York", istRef).currentStreak, 1);

    // Non-qualifying lesson_viewed & animation_finished must NOT create a learning streak
    const viewer = await makeUser("viewer");
    await Activity.create([
      {
        userId: viewer.user._id,
        type: "lesson_viewed",
        pathwayId: "git",
        stopSlug: "git-01",
      },
      {
        userId: viewer.user._id,
        type: "animation_finished",
        pathwayId: "git",
        stopSlug: "git-01",
      },
    ]);
    const viewerStreak = await getUserLearningStreak(viewer.user._id, "UTC");
    assert.strictEqual(viewerStreak.currentStreak, 0);
    assert.strictEqual(viewerStreak.longestStreak, 0);

    // 12. Dashboard (/api/activity/streak & /api/activity) and Arena (/api/arena/dashboard & profile)
    // must return identical 5-day currentStreak and longestStreak for 5 consecutive learning days
    const fiveDayUser = await makeUser("fiveday");
    const nowMs = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const fiveDayRecords = [0, 1, 2, 3, 4].map((daysAgo) => ({
      userId: fiveDayUser.user._id,
      type: daysAgo === 0 ? "quiz_passed" : "stop_completed",
      pathwayId: "git",
      stopSlug: daysAgo === 0 ? "git-quiz" : `git-0${5 - daysAgo}`,
      createdAt: new Date(nowMs - daysAgo * dayMs),
    }));
    // Add an extra earlier lesson_viewed 6 days ago that must NOT extend streak to 6
    fiveDayRecords.push({
      userId: fiveDayUser.user._id,
      type: "lesson_viewed",
      pathwayId: "git",
      stopSlug: "git-01",
      createdAt: new Date(nowMs - 5 * dayMs),
    });
    await Activity.create(fiveDayRecords);

    const [dashStreakRes, dashActRes, arenaDash5, arenaProf5, friendProf5] = await Promise.all([
      request(port, "GET", "/api/activity/streak?tz=UTC", fiveDayUser.token),
      request(port, "GET", "/api/activity?tz=UTC", fiveDayUser.token),
      request(port, "GET", "/api/arena/dashboard?tz=UTC", fiveDayUser.token),
      request(port, "GET", `/api/arena/profile/${fiveDayUser.user.username}?tz=UTC`, fiveDayUser.token),
      request(port, "GET", `/api/friends/users/${fiveDayUser.user.username}`, p1.token),
    ]);

    assert.strictEqual(dashStreakRes.status, 200);
    assert.strictEqual(dashStreakRes.body.streak.currentStreak, 5);
    assert.strictEqual(dashStreakRes.body.streak.longestStreak, 5);
    assert.strictEqual(dashActRes.body.streak.currentStreak, 5);
    assert.strictEqual(arenaDash5.body.playerCard.currentStreak, 5);
    assert.strictEqual(arenaDash5.body.playerCard.longestStreak, 5);
    assert.strictEqual(arenaProf5.body.profile.streak.currentStreak, 5);
    assert.strictEqual(friendProf5.body.profile.stats.currentStreak, 5);

    console.log("DEVOPS ARENA TEST SUITE PASSED (12/12 CHECKS)!");
  } finally {
    await Promise.all([
      Friendship.deleteMany({
        $or: [{ userA: { $in: createdUserIds } }, { userB: { $in: createdUserIds } }],
      }),
      Block.deleteMany({
        $or: [{ blocker: { $in: createdUserIds } }, { blocked: { $in: createdUserIds } }],
      }),
      Progress.deleteMany({ userId: { $in: createdUserIds } }),
      AssignmentProgress.deleteMany({ userId: { $in: createdUserIds } }),
      QuizProgress.deleteMany({ userId: { $in: createdUserIds } }),
      Activity.deleteMany({ userId: { $in: createdUserIds } }),
      UserAchievement.deleteMany({ userId: { $in: createdUserIds } }),
      LearningPointTransaction.deleteMany({ userId: { $in: createdUserIds } }),
      ArenaActivity.deleteMany({ userId: { $in: createdUserIds } }),
      User.deleteMany({ _id: { $in: createdUserIds } }),
    ]);
    server.close();
    await mongoose.disconnect();
  }
})();
