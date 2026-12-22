const User = require("../models/User");
const { LearningPointTransaction } = require("../models/LearningPointTransaction");
const {
  AssignmentAssistanceUnlock,
  ASSISTANCE_TIERS,
} = require("../models/AssignmentAssistanceUnlock");

/**
 * Single server-authoritative Learning Points (LP) reward schedule.
 */
const LP_REWARDS = {
  registration_bonus: 15,
  assignment_task_completion: 10,
  quiz_passed: 20,
  module_24h_bonus: 5,
  quick_battle_win: 10,
  incident_response_win: 10,
};

/**
 * Single server-authoritative assignment assistance pricing schedule.
 * Web and Mobile must always read prices from the backend, never hardcode or submit them.
 */
const ASSISTANCE_PRICING = {
  hint_1: {
    tier: "hint_1",
    label: "Hint 1 — Basic Hint",
    shortLabel: "Hint 1",
    description: "Direction on where to start and what concept or tool area to inspect.",
    cost: 5,
    source: "assignment_hint_1",
  },
  hint_2: {
    tier: "hint_2",
    label: "Hint 2 — Concept Hint",
    shortLabel: "Hint 2",
    description: "Explanation of the relevant DevOps concept and approach without the full answer.",
    cost: 10,
    source: "assignment_hint_2",
  },
  hint_3: {
    tier: "hint_3",
    label: "Hint 3 — Guided Steps",
    shortLabel: "Hint 3",
    description: "Ordered step-by-step guidance, key flags, and checks without copy-paste commands.",
    cost: 15,
    source: "assignment_hint_3",
  },
  solution: {
    tier: "solution",
    label: "Complete Solution",
    shortLabel: "Complete Solution",
    description: "Full commands or configuration, explanations, expected output, verification, and troubleshooting.",
    cost: 30,
    source: "assignment_solution",
  },
};

const MODULE_24H_WINDOW_MS = 24 * 60 * 60 * 1000;

function formatWallet(userDoc) {
  const lp = userDoc?.learningPoints || {};
  return {
    balance: Math.max(0, Number(lp.balance) || 0),
    totalEarned: Math.max(0, Number(lp.totalEarned) || 0),
    totalSpent: Math.max(0, Number(lp.totalSpent) || 0),
  };
}

function getRulesPayload() {
  return {
    rewards: { ...LP_REWARDS },
    assistancePricing: ASSISTANCE_TIERS.map((tier) => ({
      tier: ASSISTANCE_PRICING[tier].tier,
      label: ASSISTANCE_PRICING[tier].label,
      shortLabel: ASSISTANCE_PRICING[tier].shortLabel,
      description: ASSISTANCE_PRICING[tier].description,
      cost: ASSISTANCE_PRICING[tier].cost,
    })),
    earningGuide: [
      { key: "registration_bonus", label: "New user registration", amount: LP_REWARDS.registration_bonus },
      { key: "assignment_task_completion", label: "Complete a practical assignment task", amount: LP_REWARDS.assignment_task_completion },
      { key: "quiz_passed", label: "Pass a module quiz", amount: LP_REWARDS.quiz_passed },
      { key: "module_24h_bonus", label: "Complete a module within 24 hours", amount: LP_REWARDS.module_24h_bonus },
      { key: "quick_battle_win", label: "Win an Arena Quick Battle", amount: LP_REWARDS.quick_battle_win },
      { key: "incident_response_win", label: "Win an Arena Incident Response Battle", amount: LP_REWARDS.incident_response_win },
    ],
  };
}

function serializeTransaction(tx) {
  const isSpent = tx.type === "spent";
  return {
    id: tx._id,
    _id: tx._id,
    type: tx.type,
    amount: tx.amount,
    signedAmount: isSpent ? -tx.amount : tx.amount,
    source: tx.source,
    description: tx.description,
    referenceType: tx.referenceType,
    referenceId: tx.referenceId,
    pathwayId: tx.pathwayId || null,
    assignmentId: tx.assignmentId || null,
    taskId: tx.taskId || null,
    balanceAfter: tx.balanceAfter,
    metadata: tx.metadata || {},
    createdAt: tx.createdAt,
  };
}

async function getWallet(userId) {
  const user = await User.findById(userId).select("learningPoints").lean();
  if (!user) return null;
  return formatWallet(user);
}

/**
 * Atomically and idempotently awards Learning Points for a verified backend event.
 * Never decreases balance. Never awards twice for the same idempotencyKey.
 */
async function awardLearningPoints({
  userId,
  source,
  amount = null,
  description,
  referenceType,
  referenceId,
  idempotencyKey,
  pathwayId = null,
  assignmentId = null,
  taskId = null,
  metadata = {},
  extraUserSet = null,
}) {
  if (!userId || !source || !referenceType || !referenceId || !idempotencyKey) {
    return { awarded: false, reason: "invalid_arguments" };
  }

  const lpAmount = amount !== null ? Number(amount) : Number(LP_REWARDS[source] || 0);
  if (!Number.isFinite(lpAmount) || lpAmount <= 0) {
    return { awarded: false, reason: "zero_amount" };
  }

  // Fast check to avoid unnecessary $inc on repeat calls before attempting insert
  const existing = await LearningPointTransaction.findOne({ idempotencyKey })
    .select("_id")
    .lean();
  if (existing) {
    const wallet = await getWallet(userId);
    return { awarded: false, duplicate: true, amount: 0, wallet };
  }

  // Create transaction placeholder via unique idempotencyKey first to serialize concurrent callers
  // (using a temporary balanceAfter that is immediately updated after the atomic $inc).
  let txDoc;
  try {
    txDoc = await LearningPointTransaction.create({
      userId,
      type: "earned",
      amount: lpAmount,
      source,
      description: description || source,
      referenceType,
      referenceId: String(referenceId),
      pathwayId,
      assignmentId,
      taskId,
      balanceAfter: 0,
      metadata,
      idempotencyKey,
    });
  } catch (err) {
    if (err && err.code === 11000) {
      const wallet = await getWallet(userId);
      return { awarded: false, duplicate: true, amount: 0, wallet };
    }
    throw err;
  }

  // Atomically credit the user's LP wallet
  const update = {
    $inc: {
      "learningPoints.balance": lpAmount,
      "learningPoints.totalEarned": lpAmount,
    },
  };
  if (extraUserSet && typeof extraUserSet === "object") {
    update.$set = extraUserSet;
  }

  let updatedUser;
  try {
    updatedUser = await User.findByIdAndUpdate(userId, update, {
      returnDocument: "after",
      select: "learningPoints",
    });
    if (!updatedUser) {
      await LearningPointTransaction.deleteOne({ _id: txDoc._id });
      return { awarded: false, reason: "user_not_found" };
    }
  } catch (err) {
    // Roll back idempotency record if user credit failed so it can be retried cleanly
    await LearningPointTransaction.deleteOne({ _id: txDoc._id });
    throw err;
  }

  const wallet = formatWallet(updatedUser);
  await LearningPointTransaction.updateOne(
    { _id: txDoc._id },
    { $set: { balanceAfter: wallet.balance } }
  );
  txDoc.balanceAfter = wallet.balance;

  return {
    awarded: true,
    duplicate: false,
    amount: lpAmount,
    wallet,
    transaction: serializeTransaction(txDoc),
  };
}

/**
 * Awards +15 LP registration bonus exactly once per account.
 * Guards via BOTH User.learningPoints.registrationBonusAwarded AND unique idempotencyKey.
 */
async function awardRegistrationBonus(userId) {
  if (!userId) return { awarded: false, reason: "invalid_user" };

  // Atomically flip the flag ONLY if false/missing so existing migrated users never receive it twice
  const user = await User.findById(userId).select("learningPoints").lean();
  if (!user) return { awarded: false, reason: "user_not_found" };
  if (user.learningPoints?.registrationBonusAwarded) {
    return {
      awarded: false,
      duplicate: true,
      amount: 0,
      wallet: formatWallet(user),
    };
  }

  const claimed = await User.findOneAndUpdate(
    {
      _id: userId,
      "learningPoints.registrationBonusAwarded": { $ne: true },
    },
    {
      $set: { "learningPoints.registrationBonusAwarded": true },
    },
    { returnDocument: "after", select: "learningPoints" }
  );

  if (!claimed) {
    const wallet = await getWallet(userId);
    return { awarded: false, duplicate: true, amount: 0, wallet };
  }

  return awardLearningPoints({
    userId,
    source: "registration_bonus",
    description: "Registration Bonus",
    referenceType: "user",
    referenceId: String(userId),
    idempotencyKey: `${userId}:registration_bonus:initial`,
    metadata: { event: "account_verified" },
  });
}

function formatPathwayLabel(pathwayId) {
  const labels = {
    git: "Git",
    linux: "Linux",
    docker: "Docker",
    cicd: "CI/CD",
    aws: "AWS",
    kubernetes: "Kubernetes",
    terraform: "Terraform",
  };
  return labels[String(pathwayId || "").toLowerCase()] || String(pathwayId || "Module");
}

function formatTaskNumberLabel(taskId) {
  const m = /^task-(\d+)$/i.exec(String(taskId || ""));
  return m ? `Task ${m[1]}` : String(taskId || "Task");
}

/**
 * Awards +10 LP for a single verified practical assignment task completion.
 */
async function awardAssignmentTaskLP({ userId, pathwayId, assignment, taskId }) {
  const shortTitle = assignment?.shortTitle || assignment?.title || assignment?.id || "Assignment";
  const taskLabel = formatTaskNumberLabel(taskId);
  return awardLearningPoints({
    userId,
    source: "assignment_task_completion",
    description: `${shortTitle} — ${taskLabel}`,
    referenceType: "assignment_task",
    referenceId: `${assignment.id}:${taskId}`,
    pathwayId,
    assignmentId: assignment.id,
    taskId,
    idempotencyKey: `${userId}:assignment_task_completion:${assignment.id}:${taskId}`,
    metadata: { assignmentTitle: shortTitle, taskId, pathwayId },
  });
}

/**
 * Awards +20 LP for passing a module quiz.
 */
async function awardQuizPassedLP({ userId, pathwayId, score, totalQuestions, isFastTrack = false }) {
  const label = formatPathwayLabel(pathwayId);
  return awardLearningPoints({
    userId,
    source: "quiz_passed",
    description: isFastTrack ? `${label} Module Fast-Track Quiz Passed` : `${label} Module Quiz Passed`,
    referenceType: "quiz",
    referenceId: `${pathwayId}-quiz`,
    pathwayId,
    idempotencyKey: `${userId}:quiz_passed:${pathwayId}-quiz`,
    metadata: { pathwayId, score, totalQuestions, isFastTrack },
  });
}

/**
 * Awards +5 LP bonus if an entire module/pathway is completed within 24 hours of starting it.
 */
async function awardModule24hBonusLP({ userId, pathwayId, startedAt, completedAt = new Date() }) {
  if (!startedAt) {
    return { awarded: false, reason: "no_start_timestamp" };
  }
  const startMs = new Date(startedAt).getTime();
  const endMs = new Date(completedAt).getTime();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) {
    return { awarded: false, reason: "invalid_timestamps" };
  }
  if (endMs - startMs > MODULE_24H_WINDOW_MS) {
    return { awarded: false, reason: "outside_24h_window" };
  }

  const label = formatPathwayLabel(pathwayId);
  return awardLearningPoints({
    userId,
    source: "module_24h_bonus",
    description: `${label} Module Completed Within 24 Hours`,
    referenceType: "module",
    referenceId: `pathway:${pathwayId}`,
    pathwayId,
    idempotencyKey: `${userId}:module_24h_bonus:${pathwayId}`,
    metadata: {
      pathwayId,
      startedAt: new Date(startMs).toISOString(),
      completedAt: new Date(endMs).toISOString(),
      durationMs: endMs - startMs,
    },
  });
}

/**
 * Awards +10 LP for winning an Arena Quick Battle.
 * Losses, draws, participation, and Terminal Battles earn 0 LP.
 */
async function awardQuickBattleWinLP({ userId, battleId, opponentId = null, battleMode = "quick_battle" }) {
  if (battleMode !== "quick_battle") {
    return { awarded: false, reason: "not_quick_battle" };
  }
  return awardLearningPoints({
    userId,
    source: "quick_battle_win",
    description: "Quick Battle Victory",
    referenceType: "battle",
    referenceId: String(battleId),
    idempotencyKey: `${userId}:quick_battle_win:${battleId}`,
    metadata: { battleId: String(battleId), battleMode, opponentId: opponentId ? String(opponentId) : null },
  });
}

/**
 * Awards +10 LP for winning an Arena Incident Response Battle.
 * Losses, draws, and participation earn 0 LP.
 */
async function awardIncidentResponseWinLP({ userId, battleId, opponentId = null, battleMode = "incident_response" }) {
  if (battleMode !== "incident_response") {
    return { awarded: false, reason: "not_incident_response" };
  }
  return awardLearningPoints({
    userId,
    source: "incident_response_win",
    description: "Incident Response Battle Victory",
    referenceType: "battle",
    referenceId: String(battleId),
    idempotencyKey: `${userId}:incident_response_win:${battleId}`,
    metadata: { battleId: String(battleId), battleMode, opponentId: opponentId ? String(opponentId) : null },
  });
}

/**
 * Atomically unlocks an assignment assistance tier (hint_1, hint_2, hint_3, solution)
 * using server-defined pricing. Prevents double-spending, negative balances, and duplicate charges.
 */
async function purchaseAssignmentAssistance({
  userId,
  pathwayId,
  assignment,
  tier,
  content,
}) {
  const pricing = ASSISTANCE_PRICING[tier];
  if (!pricing) {
    return { ok: false, status: 400, errorCode: "INVALID_TIER", message: `Invalid assistance tier "${tier}".` };
  }
  if (!content) {
    return {
      ok: false,
      status: 404,
      errorCode: "ASSISTANCE_UNAVAILABLE",
      message: `Assistance content for "${assignment.id}" (${tier}) is not available.`,
    };
  }

  // 1. Check if already permanently unlocked for this user + assignment + tier
  const existingUnlock = await AssignmentAssistanceUnlock.findOne({
    userId,
    assignmentId: assignment.id,
    tier,
  }).lean();

  if (existingUnlock) {
    const wallet = await getWallet(userId);
    return {
      ok: true,
      unlocked: true,
      alreadyUnlocked: true,
      charged: 0,
      tier,
      label: pricing.label,
      cost: pricing.cost,
      unlockedAt: existingUnlock.unlockedAt,
      content,
      wallet,
    };
  }

  // 2. Atomically verify balance >= cost AND deduct points in ONE conditional DB update
  const updatedUser = await User.findOneAndUpdate(
    {
      _id: userId,
      "learningPoints.balance": { $gte: pricing.cost },
    },
    {
      $inc: {
        "learningPoints.balance": -pricing.cost,
        "learningPoints.totalSpent": pricing.cost,
      },
    },
    {
      returnDocument: "after",
      select: "learningPoints",
    }
  );

  if (!updatedUser) {
    const wallet = await getWallet(userId);
    const available = wallet?.balance ?? 0;
    return {
      ok: false,
      status: 400,
      errorCode: "INSUFFICIENT_BALANCE",
      message: `You need ${pricing.cost} LP to unlock ${pricing.label}, but you only have ${available} LP. Complete practical assignment tasks (+10 LP), pass a module quiz (+20 LP), complete a module within 24 hours (+5 LP), or win an Arena Quick Battle (+10 LP) to earn more.`,
      requiredCost: pricing.cost,
      availableBalance: available,
      wallet,
      earningGuide: getRulesPayload().earningGuide,
    };
  }

  // 3. Persist permanent unlock guarded by unique index { userId, assignmentId, tier }
  let unlockDoc;
  try {
    unlockDoc = await AssignmentAssistanceUnlock.create({
      userId,
      pathwayId,
      assignmentId: assignment.id,
      tier,
      cost: pricing.cost,
      unlockedAt: new Date(),
    });
  } catch (err) {
    // Race condition: another concurrent request already unlocked this tier. Refund immediately!
    await User.updateOne(
      { _id: userId },
      {
        $inc: {
          "learningPoints.balance": pricing.cost,
          "learningPoints.totalSpent": -pricing.cost,
        },
      }
    );

    if (err && err.code === 11000) {
      const winner = await AssignmentAssistanceUnlock.findOne({
        userId,
        assignmentId: assignment.id,
        tier,
      }).lean();
      const wallet = await getWallet(userId);
      return {
        ok: true,
        unlocked: true,
        alreadyUnlocked: true,
        charged: 0,
        tier,
        label: pricing.label,
        cost: pricing.cost,
        unlockedAt: winner?.unlockedAt || new Date(),
        content,
        wallet,
      };
    }
    throw err;
  }

  const wallet = formatWallet(updatedUser);

  // 4. Record immutable spent transaction
  const shortTitle = assignment.shortTitle || assignment.title || assignment.id;
  const description =
    tier === "solution"
      ? `Complete Solution Unlocked — ${shortTitle}`
      : `${pricing.shortLabel} Unlocked — ${shortTitle}`;

  let txDoc;
  try {
    txDoc = await LearningPointTransaction.create({
      userId,
      type: "spent",
      amount: pricing.cost,
      source: pricing.source,
      description,
      referenceType: "assignment_assistance",
      referenceId: `${assignment.id}:${tier}`,
      pathwayId,
      assignmentId: assignment.id,
      balanceAfter: wallet.balance,
      metadata: {
        tier,
        label: pricing.label,
        assignmentTitle: shortTitle,
      },
      idempotencyKey: `${userId}:assignment_assistance:${assignment.id}:${tier}`,
    });

    await AssignmentAssistanceUnlock.updateOne(
      { _id: unlockDoc._id },
      { $set: { transactionId: txDoc._id } }
    );
  } catch (err) {
    if (!(err && err.code === 11000)) {
      // Roll back unlock + wallet deduction if transaction log fails unexpectedly
      await AssignmentAssistanceUnlock.deleteOne({ _id: unlockDoc._id });
      await User.updateOne(
        { _id: userId },
        {
          $inc: {
            "learningPoints.balance": pricing.cost,
            "learningPoints.totalSpent": -pricing.cost,
          },
        }
      );
      throw err;
    }
  }

  return {
    ok: true,
    unlocked: true,
    alreadyUnlocked: false,
    charged: pricing.cost,
    tier,
    label: pricing.label,
    cost: pricing.cost,
    unlockedAt: unlockDoc.unlockedAt,
    content,
    wallet,
    transaction: txDoc ? serializeTransaction(txDoc) : null,
  };
}

/**
 * Checks whether the user has permanently unlocked a specific assistance tier for an assignment.
 */
async function hasUnlockedAssistance(userId, assignmentId, tier) {
  const existing = await AssignmentAssistanceUnlock.findOne({
    userId,
    assignmentId,
    tier,
  })
    .select("_id unlockedAt")
    .lean();
  return existing || null;
}

/**
 * Returns a map of tier -> unlockDoc for a given user + assignment.
 */
async function getUserAssignmentUnlocks(userId, assignmentId) {
  const docs = await AssignmentAssistanceUnlock.find({ userId, assignmentId }).lean();
  const map = new Map();
  for (const doc of docs) {
    map.set(doc.tier, doc);
  }
  return map;
}

module.exports = {
  LP_REWARDS,
  ASSISTANCE_PRICING,
  ASSISTANCE_TIERS,
  MODULE_24H_WINDOW_MS,
  formatWallet,
  getRulesPayload,
  serializeTransaction,
  getWallet,
  awardLearningPoints,
  awardRegistrationBonus,
  awardAssignmentTaskLP,
  awardQuizPassedLP,
  awardModule24hBonusLP,
  awardQuickBattleWinLP,
  awardIncidentResponseWinLP,
  purchaseAssignmentAssistance,
  hasUnlockedAssistance,
  getUserAssignmentUnlocks,
  formatPathwayLabel,
};
