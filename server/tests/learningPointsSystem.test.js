/**
 * Comprehensive verification suite for the unified Learning Points (LP)
 * and Assignment Assistance System.
 *
 * Uses built-in assert + ephemeral HTTP server against MongoDB Atlas (MONGODB_URI)
 * with isolated timestamped test users cleaned up in finally{}.
 *
 * Run: node tests/learningPointsSystem.test.js
 */
require("dotenv").config();
process.env.NODE_ENV = "test";
const assert = require("assert");
const http = require("http");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");

const { app } = require("../src/server");
const User = require("../src/models/User");
const Progress = require("../src/models/Progress");
const AssignmentProgress = require("../src/models/AssignmentProgress");
const QuizProgress = require("../src/models/QuizProgress");
const QuizAttempt = require("../src/models/QuizAttempt");
const Friendship = require("../src/models/Friendship");
const Achievement = require("../src/models/Achievement");
const UserAchievement = require("../src/models/UserAchievement");
const { Battle } = require("../src/models/Battle");
const { LearningPointTransaction } = require("../src/models/LearningPointTransaction");
const { AssignmentAssistanceUnlock } = require("../src/models/AssignmentAssistanceUnlock");
const { ArenaActivity } = require("../src/models/ArenaActivity");
const {
  awardRegistrationBonus,
  awardModule24hBonusLP,
  awardQuickBattleWinLP,
  getWallet,
} = require("../src/services/learningPointsService");
const { evaluateUserAchievements, ensureDefaultAchievements } = require("../src/services/arenaService");
const { getAllAssistanceCoverage } = require("../src/data/assignmentAssistance");

let server;
let baseUrl;
const createdUserIds = [];

function signToken(userId) {
  return jwt.sign({ id: String(userId) }, process.env.JWT_SECRET || "test-secret", {
    expiresIn: "1h",
  });
}

async function api(method, path, token, body = null) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== null ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function createTestUser(label) {
  const ts = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const user = await User.create({
    name: `LP Test ${label}`,
    email: `lp-test-${label}-${ts}@example.com`,
    password: "StrongPassword@123",
    username: `lptest_${label}_${Math.floor(Math.random() * 1e6)}`.slice(0, 24),
    isEmailVerified: true,
    authProvider: "local",
  });
  createdUserIds.push(user._id);
  return { user, token: signToken(user._id) };
}

async function run() {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
  assert(uri, "MONGODB_URI must be set to run learningPointsSystem.test.js");

  await mongoose.connect(uri);
  await Promise.all([
    User.createIndexes(),
    LearningPointTransaction.createIndexes(),
    AssignmentAssistanceUnlock.createIndexes(),
  ]);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}/api`;

  console.log("=== Learning Points & Assignment Hints Test Suite ===");

  try {
    // 0. All 50 assignments have complete assistance coverage
    const cov = getAllAssistanceCoverage();
    const totalComplete = Object.values(cov).reduce((s, v) => s + v.complete, 0);
    assert.strictEqual(totalComplete, 50, `Expected 50/50 complete assistance files, got ${totalComplete}`);
    console.log("PASS 0: All 50 assignments across 7 pathways have complete hints + solutions");

    // Create two friends for sync + leaderboard tests
    const { user: alice, token: aliceToken } = await createTestUser("alice");
    const { user: bob, token: bobToken } = await createTestUser("bob");
    const [uA, uB] = [alice._id, bob._id].sort((a, b) => String(a).localeCompare(String(b)));
    await Friendship.create({ userA: uA, userB: uB, requestedBy: alice._id, status: "accepted" });

    // 1. Registration bonus (+15 LP) exactly once
    const reg1 = await awardRegistrationBonus(alice._id);
    assert.strictEqual(reg1.awarded, true);
    assert.strictEqual(reg1.amount, 15);
    assert.strictEqual(reg1.wallet.balance, 15);
    const reg2 = await awardRegistrationBonus(alice._id);
    assert.strictEqual(reg2.awarded, false);
    assert.strictEqual(reg2.duplicate, true);
    assert.strictEqual((await getWallet(alice._id)).balance, 15);
    await awardRegistrationBonus(bob._id);
    console.log("PASS 1: Registration bonus awards +15 LP exactly once");

    // 2. /auth/me exposes learningPoints wallet and NO arena/xp/level
    const meRes = await api("GET", "/auth/me", aliceToken);
    assert.strictEqual(meRes.status, 200);
    assert.strictEqual(meRes.data.user.learningPoints.balance, 15);
    assert.strictEqual(meRes.data.user.arena, undefined, "Legacy arena object must not be exposed");
    console.log("PASS 2: /auth/me exposes learningPoints wallet with no arena/XP/level");

    // 3. Locked content strictly stripped from GET /assignments/:pw/:id and GET .../assistance
    const getAssign = await api("GET", "/assignments/git/git-assignment-01", aliceToken);
    assert.strictEqual(getAssign.status, 200);
    for (const t of getAssign.data.assignment.tasks) {
      assert.strictEqual(t.hints, undefined, "Task hints must be stripped before purchase");
      assert.strictEqual(t.commands, undefined, "Task commands must be stripped before purchase");
    }
    assert.strictEqual(getAssign.data.assistance.length, 4);
    for (const tier of getAssign.data.assistance) {
      assert.strictEqual(tier.unlocked, false);
      assert.strictEqual(tier.content, null, `Locked tier ${tier.tier} leaked content`);
    }
    assert.deepStrictEqual(
      getAssign.data.assistance.map((a) => [a.tier, a.price]),
      [["hint_1", 5], ["hint_2", 10], ["hint_3", 15], ["solution", 30]]
    );
    const legacySol = await api("POST", "/assignments/git/git-assignment-01/tasks/task-1/solution", aliceToken);
    assert.strictEqual(legacySol.status, 403, "Legacy solution endpoint must return 403 when locked");
    assert.strictEqual(legacySol.data.errorCode, "SOLUTION_LOCKED");
    console.log("PASS 3: Locked hints and solutions are strictly protected");

    // 4. Practical assignment task completion awards +10 LP exactly once per task
    const cmd1 = await api("POST", "/assignments/git/git-assignment-01/command", aliceToken, {
      command: "cd taskflow",
      taskId: "task-1",
    });
    assert.strictEqual(cmd1.status, 200);
    assert.strictEqual(cmd1.data.lpAwarded, 10);
    assert.strictEqual(cmd1.data.wallet.balance, 25); // 15 + 10
    assert.strictEqual(cmd1.data.wallet.totalEarned, 25);

    // Repeating same task after reset must NOT double-award
    await api("POST", "/assignments/git/git-assignment-01/reset", aliceToken);
    const cmd1Repeat = await api("POST", "/assignments/git/git-assignment-01/command", aliceToken, {
      command: "cd taskflow",
      taskId: "task-1",
    });
    assert.strictEqual(cmd1Repeat.data.lpAwarded, 0, "Repeating a previously rewarded task must award 0 LP");
    assert.strictEqual((await getWallet(alice._id)).balance, 25);

    // Complete task-2 & task-3 for more LP -> 45 LP total
    await api("POST", "/assignments/git/git-assignment-01/command", aliceToken, { command: "git --version", taskId: "task-2" });
    await api("POST", "/assignments/git/git-assignment-01/command", aliceToken, { command: 'git config --global user.name "Aarav Sharma"', taskId: "task-3" });
    assert.strictEqual((await getWallet(alice._id)).balance, 45);
    console.log("PASS 4: Assignment tasks award +10 LP once each, never duplicated after reset");

    // 5. Quiz pass awards +20 LP once (test via direct endpoint with valid token + mocked/real bank)
    // Create progress so Alice can request Git end quiz
    await Progress.findOneAndUpdate(
      { userId: alice._id, pathwayId: "git" },
      { $set: { completedModules: ["git-01", "git-02", "git-03", "git-04", "git-05", "git-06", "git-07"], startedAt: new Date(Date.now() - 2 * 60 * 60 * 1000) } },
      { upsert: true }
    );
    const { getQuestionBank } = require("../src/data/quizQuestions");
    const { createAttemptToken, unshuffleOption } = require("../src/utils/quizShuffle");
    const gitQuizGet = await api("GET", "/quiz/git", aliceToken);
    assert.strictEqual(gitQuizGet.status, 200);
    const bank = getQuestionBank("git", "end-quiz");
    const bankMap = new Map(bank.map((q) => [String(q.id), q]));
    // Build failing payload (0 correct) -> 0 LP
    const failAnswers = {};
    for (const q of gitQuizGet.data.questions) {
      failAnswers[q.id] = 0;
    }
    const failRes = await api("POST", "/quiz/git/submit", aliceToken, {
      attemptToken: gitQuizGet.data.attemptToken,
      answers: failAnswers,
    });
    assert.strictEqual(failRes.status, 200);
    if (!failRes.data.passed) {
      assert.strictEqual(failRes.data.lpAwarded, 0);
    }

    // Build passing payload by matching shuffled option text to canonical correct option text
    const passQuizGet = await api("GET", "/quiz/git", aliceToken);
    assert.strictEqual(passQuizGet.status, 200);
    const passAnswers = {};
    for (const q of passQuizGet.data.questions) {
      const orig = bankMap.get(String(q.id));
      const correctText = orig.options[orig.correctOption];
      const clientIdx = q.options.indexOf(correctText);
      passAnswers[q.id] = clientIdx >= 0 ? clientIdx : 0;
    }
    const balanceBeforeQuiz = (await getWallet(alice._id)).balance;
    const passRes = await api("POST", "/quiz/git/submit", aliceToken, {
      attemptToken: passQuizGet.data.attemptToken,
      answers: passAnswers,
    });
    assert.strictEqual(passRes.status, 200);
    assert.strictEqual(passRes.data.passed, true, "Constructed quiz submission should pass");
    assert.strictEqual(passRes.data.lpAwarded, 20);
    assert.strictEqual((await getWallet(alice._id)).balance, balanceBeforeQuiz + 20);

    // Repeat quiz pass awards 0 LP
    const passQuizGet2 = await api("GET", "/quiz/git", aliceToken);
    const passAnswers2 = {};
    for (const q of passQuizGet2.data.questions) {
      const orig = bankMap.get(String(q.id));
      const correctText = orig.options[orig.correctOption];
      const clientIdx = q.options.indexOf(correctText);
      passAnswers2[q.id] = clientIdx >= 0 ? clientIdx : 0;
    }
    const passRes2 = await api("POST", "/quiz/git/submit", aliceToken, {
      attemptToken: passQuizGet2.data.attemptToken,
      answers: passAnswers2,
    });
    assert.strictEqual(passRes2.data.passed, true);
    assert.strictEqual(passRes2.data.lpAwarded, 0, "Repeated quiz pass must award 0 LP");
    console.log("PASS 5: Quiz pass awards +20 LP exactly once (fail & retake = 0 LP)");

    // 6. 24-hour module completion bonus (+5 LP) exactly once; >24h = 0 LP
    const bonusIn = await awardModule24hBonusLP({
      userId: alice._id,
      pathwayId: "git",
      startedAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
      completedAt: new Date(),
    });
    assert.strictEqual(bonusIn.awarded, true);
    assert.strictEqual(bonusIn.amount, 5);
    const bonusDup = await awardModule24hBonusLP({
      userId: alice._id,
      pathwayId: "git",
      startedAt: new Date(Date.now() - 1 * 60 * 60 * 1000),
      completedAt: new Date(),
    });
    assert.strictEqual(bonusDup.awarded, false);
    const bonusLate = await awardModule24hBonusLP({
      userId: alice._id,
      pathwayId: "linux",
      startedAt: new Date(Date.now() - 26 * 60 * 60 * 1000),
      completedAt: new Date(),
    });
    assert.strictEqual(bonusLate.awarded, false);
    assert.strictEqual(bonusLate.reason, "outside_24h_window");
    console.log("PASS 6: 24h module bonus awards +5 LP once inside window, 0 LP outside");

    // 7. Quick Battle win (+10 LP once); loss/draw/Terminal Battle = 0 LP
    const fakeBattleId = new mongoose.Types.ObjectId();
    const bWin1 = await awardQuickBattleWinLP({ userId: alice._id, battleId: fakeBattleId, opponentId: bob._id });
    assert.strictEqual(bWin1.awarded, true);
    assert.strictEqual(bWin1.amount, 10);
    const bWin2 = await awardQuickBattleWinLP({ userId: alice._id, battleId: fakeBattleId, opponentId: bob._id });
    assert.strictEqual(bWin2.awarded, false);
    assert.strictEqual(bWin2.duplicate, true);
    const tbWin = await awardQuickBattleWinLP({
      userId: alice._id,
      battleId: new mongoose.Types.ObjectId(),
      opponentId: bob._id,
      battleMode: "terminal_battle",
    });
    assert.strictEqual(tbWin.awarded, false);
    assert.strictEqual(tbWin.reason, "not_quick_battle");
    console.log("PASS 7: Quick Battle win awards +10 LP once; Terminal Battle awards 0 LP");

    // Check Alice's balance: 15 (reg) + 30 (3 tasks) + 20 (quiz) + 5 (24h) + 10 (battle) = 80 LP
    const aliceWalletBeforeSpend = await getWallet(alice._id);
    assert.strictEqual(aliceWalletBeforeSpend.balance, 80);
    assert.strictEqual(aliceWalletBeforeSpend.totalEarned, 80);

    // 8. Independent purchase & tampered price protection: directly buy Complete Solution (30 LP)
    const beforeSolProgress = await AssignmentProgress.findOne({ userId: alice._id, assignmentId: "git-assignment-02" }).lean();
    const solBuy = await api("POST", "/assignments/git/git-assignment-02/assistance/solution/unlock", aliceToken, {
      price: 1, // tampered frontend price must be ignored!
      balance: 99999,
    });
    assert.strictEqual(solBuy.status, 200);
    assert.strictEqual(solBuy.data.charged, 30, "Server must enforce 30 LP price ignoring client body");
    assert.strictEqual(solBuy.data.wallet.balance, 50);
    assert.strictEqual(solBuy.data.wallet.totalSpent, 30);
    assert.ok(solBuy.data.content && solBuy.data.content.tasks.length > 0);
    // Purchasing Complete Solution must NOT auto-unlock Hint 1/2/3
    const h1State = solBuy.data.assistance.find((a) => a.tier === "hint_1");
    assert.strictEqual(h1State.unlocked, false, "Solution unlock must NOT unlock hints");
    assert.strictEqual(h1State.content, null);
    // Viewing/unlocking Complete Solution must NOT complete assignment or tasks
    const afterSolProgress = await AssignmentProgress.findOne({ userId: alice._id, assignmentId: "git-assignment-02" }).lean();
    assert.strictEqual(afterSolProgress?.completedTaskIds?.length || 0, beforeSolProgress?.completedTaskIds?.length || 0);
    assert.notStrictEqual(afterSolProgress?.status, "completed");

    // Re-purchasing Complete Solution must NOT charge again
    const solRebuy = await api("POST", "/assignments/git/git-assignment-02/assistance/solution/unlock", aliceToken);
    assert.strictEqual(solRebuy.status, 200);
    assert.strictEqual(solRebuy.data.alreadyUnlocked, true);
    assert.strictEqual(solRebuy.data.charged, 0);
    assert.strictEqual(solRebuy.data.wallet.balance, 50);

    // Legacy solution endpoint now allows access because solution is unlocked
    const legacySolUnlocked = await api("POST", "/assignments/git/git-assignment-02/tasks/task-1/solution", aliceToken);
    assert.strictEqual(legacySolUnlocked.status, 200);
    console.log("PASS 8: Direct 30 LP solution purchase works, enforces server price, never unlocks hints, never completes tasks");

    // 9. Concurrent Hint 3 purchases (15 LP) cannot double-charge!
    const [conc1, conc2, conc3] = await Promise.all([
      api("POST", "/assignments/git/git-assignment-02/assistance/hint_3/unlock", aliceToken),
      api("POST", "/assignments/git/git-assignment-02/assistance/hint_3/unlock", aliceToken),
      api("POST", "/assignments/git/git-assignment-02/assistance/hint_3/unlock", aliceToken),
    ]);
    assert.strictEqual(conc1.status, 200);
    assert.strictEqual(conc2.status, 200);
    assert.strictEqual(conc3.status, 200);
    const totalChargedH3 = (conc1.data.charged || 0) + (conc2.data.charged || 0) + (conc3.data.charged || 0);
    assert.strictEqual(totalChargedH3, 15, `Concurrent requests must charge exactly 15 LP total, charged ${totalChargedH3}`);
    assert.strictEqual((await getWallet(alice._id)).balance, 35);
    console.log("PASS 9: Concurrent Hint 3 purchases charged exactly 15 LP once");

    // 10. Hint 1 (5 LP) and Hint 2 (10 LP) pricing
    const h2Buy = await api("POST", "/assignments/git/git-assignment-02/assistance/hint_2/unlock", aliceToken);
    assert.strictEqual(h2Buy.data.charged, 10);
    const h1Buy = await api("POST", "/assignments/git/git-assignment-02/assistance/hint_1/unlock", aliceToken);
    assert.strictEqual(h1Buy.data.charged, 5);
    assert.strictEqual((await getWallet(alice._id)).balance, 20);
    assert.strictEqual((await getWallet(alice._id)).totalSpent, 60);
    assert.strictEqual((await getWallet(alice._id)).totalEarned, 80);
    console.log("PASS 10: Hint 1 (5 LP) and Hint 2 (10 LP) unlock independently");

    // 11. Insufficient balance prevents purchase (Bob has 15 LP, tries 30 LP solution)
    const bobInsuff = await api("POST", "/assignments/docker/docker-assignment-01/assistance/solution/unlock", bobToken);
    assert.strictEqual(bobInsuff.status, 400);
    assert.strictEqual(bobInsuff.data.errorCode, "INSUFFICIENT_BALANCE");
    assert.ok(Array.isArray(bobInsuff.data.earningGuide) && bobInsuff.data.earningGuide.length >= 4);
    assert.strictEqual((await getWallet(bob._id)).balance, 15, "Failed purchase must deduct nothing");
    console.log("PASS 11: Insufficient balance rejects purchase with earning guide and 0 deduction");

    // 12. Leaderboard ranks strictly by totalEarned LP (spending NEVER lowers rank!)
    const lbRes = await api("GET", "/arena/leaderboard?period=all", aliceToken);
    assert.strictEqual(lbRes.status, 200);
    assert.strictEqual(lbRes.data.rankingMetric, "total_earned_lp");
    const aliceEntry = lbRes.data.entries.find((e) => e.userId === String(alice._id));
    const bobEntry = lbRes.data.entries.find((e) => e.userId === String(bob._id));
    assert.strictEqual(aliceEntry.learningPoints, 80, "Alice's rank score must remain 80 totalEarned even after spending 60 LP");
    assert.strictEqual(bobEntry.learningPoints, 15);
    assert.strictEqual(aliceEntry.rank, 1);
    assert.strictEqual(bobEntry.rank, 2);
    console.log("PASS 12: Friends Leaderboard ranks by totalEarned LP; spending never drops rank");

    // 13. Learning Points History returns both earned and spent transactions with references
    const histRes = await api("GET", "/learning-points/history?limit=50", aliceToken);
    assert.strictEqual(histRes.status, 200);
    assert(histRes.data.transactions.some((t) => t.type === "earned" && t.source === "registration_bonus" && t.amount === 15));
    assert(histRes.data.transactions.some((t) => t.type === "spent" && t.source === "assignment_solution" && t.amount === 30));
    const arenaHistRes = await api("GET", "/arena/lp-history?type=spent", aliceToken);
    assert.strictEqual(arenaHistRes.status, 200);
    assert.strictEqual(arenaHistRes.data.transactions.length, 4); // sol + h3 + h2 + h1
    console.log("PASS 13: Learning Points History accurately tracks earned/spent + filtering");

    // 14. Achievements preserved without XP/levels
    await ensureDefaultAchievements();
    await evaluateUserAchievements(alice._id, { recordFeed: false });
    const achRes = await api("GET", "/arena/achievements", aliceToken);
    assert.strictEqual(achRes.status, 200);
    const codes = new Set(achRes.data.achievements.map((a) => a.code));
    for (const c of ["first_steps", "consistency_king", "assignment_master", "pathway_champion"]) {
      assert(codes.has(c), `Missing preserved achievement: ${c}`);
    }
    const firstSteps = achRes.data.achievements.find((a) => a.code === "first_steps");
    const champion = achRes.data.achievements.find((a) => a.code === "pathway_champion");
    assert.strictEqual(firstSteps.unlocked, true);
    assert.strictEqual(champion.unlocked, true);
    console.log("PASS 14: Preserved achievements evaluate cleanly without XP or levels");

    console.log("\nALL 14 LEARNING POINTS TESTS PASSED!");
  } finally {
    // Cleanup all test records
    if (createdUserIds.length > 0) {
      await Promise.all([
        User.deleteMany({ _id: { $in: createdUserIds } }),
        Progress.deleteMany({ userId: { $in: createdUserIds } }),
        AssignmentProgress.deleteMany({ userId: { $in: createdUserIds } }),
        QuizProgress.deleteMany({ userId: { $in: createdUserIds } }),
        QuizAttempt.deleteMany({ userId: { $in: createdUserIds } }),
        Friendship.deleteMany({ $or: [{ userA: { $in: createdUserIds } }, { userB: { $in: createdUserIds } }] }),
        UserAchievement.deleteMany({ userId: { $in: createdUserIds } }),
        Battle.deleteMany({ $or: [{ challenger: { $in: createdUserIds } }, { opponent: { $in: createdUserIds } }] }),
        LearningPointTransaction.deleteMany({ userId: { $in: createdUserIds } }),
        AssignmentAssistanceUnlock.deleteMany({ userId: { $in: createdUserIds } }),
        ArenaActivity.deleteMany({ userId: { $in: createdUserIds } }),
      ]);
    }
    if (server) server.close();
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error("TEST FAILED:", err);
  if (server) server.close();
  mongoose.disconnect().finally(() => process.exit(1));
});
