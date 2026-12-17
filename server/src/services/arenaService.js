const User = require("../models/User");
const Progress = require("../models/Progress");
const AssignmentProgress = require("../models/AssignmentProgress");
const QuizProgress = require("../models/QuizProgress");
const Activity = require("../models/Activity");
const Achievement = require("../models/Achievement");
const UserAchievement = require("../models/UserAchievement");
const { XPTransaction } = require("../models/XPTransaction");
const { ArenaActivity } = require("../models/ArenaActivity");
const {
  resolveUserTimeZone,
  getUserLearningStreak,
} = require("./streakService");

/**
 * Configurable backend-authoritative XP reward defaults.
 */
const XP_REWARDS = {
  lesson_completion: 10,
  assignment_completion: 30,
  quiz_passed: 50,
  module_completion: 100,
  pathway_completion: 250,
  quick_battle_participation: 25,
  quick_battle_win: 50,
  terminal_battle_participation: 35,
  terminal_battle_win: 70,
};

const PATHWAY_MODULE_TOTALS = {
  git: 7,
  linux: 6,
  docker: 7,
  cicd: 7,
  aws: 9,
  kubernetes: 7,
  terraform: 7,
};

const LEVEL_XP_STEP = 250;

const LEAGUE_TIERS = [
  { name: "Legend", minXp: 7000 },
  { name: "Diamond", minXp: 3500 },
  { name: "Gold", minXp: 1500 },
  { name: "Silver", minXp: 500 },
  { name: "Bronze", minXp: 0 },
];

const DEFAULT_ACHIEVEMENTS = [
  {
    code: "first_steps",
    title: "First Steps",
    description: "Complete your very first DevOps learning module.",
    icon: "rocket",
    criteria: { type: "modules_completed", threshold: 1 },
    xpBonus: 0,
    active: true,
  },
  {
    code: "consistency_king",
    title: "Consistency King",
    description: "Maintain a 7-day learning streak.",
    icon: "flame",
    criteria: { type: "longest_streak", threshold: 7 },
    xpBonus: 0,
    active: true,
  },
  {
    code: "assignment_master",
    title: "Assignment Master",
    description: "Complete 25 hands-on practical assignments.",
    icon: "terminal",
    criteria: { type: "assignments_completed", threshold: 25 },
    xpBonus: 0,
    active: true,
  },
  {
    code: "pathway_champion",
    title: "Pathway Champion",
    description: "Complete all modules in any DevOps learning pathway.",
    icon: "crown",
    criteria: { type: "pathways_completed", threshold: 1 },
    xpBonus: 0,
    active: true,
  },
];

function computeLeague(totalXp = 0) {
  const xp = Math.max(0, Number(totalXp) || 0);
  for (const tier of LEAGUE_TIERS) {
    if (xp >= tier.minXp) {
      return tier.name;
    }
  }
  return "Bronze";
}

function computeLevelProgress(totalXp = 0) {
  const xp = Math.max(0, Number(totalXp) || 0);
  const level = Math.floor(xp / LEVEL_XP_STEP) + 1;
  const currentLevelMinXp = (level - 1) * LEVEL_XP_STEP;
  const nextLevelXp = level * LEVEL_XP_STEP;
  const xpIntoLevel = xp - currentLevelMinXp;
  const xpRequiredForLevel = LEVEL_XP_STEP;
  const progressPercent = Math.min(
    100,
    Math.max(0, Math.round((xpIntoLevel / xpRequiredForLevel) * 100))
  );
  const league = computeLeague(xp);

  return {
    totalXp: xp,
    level,
    league,
    currentLevelMinXp,
    nextLevelXp,
    xpIntoLevel,
    xpRequiredForLevel,
    xpRemainingForNextLevel: Math.max(0, nextLevelXp - xp),
    progressPercent,
  };
}

let achievementsSeededPromise = null;
async function ensureDefaultAchievements() {
  if (!achievementsSeededPromise) {
    achievementsSeededPromise = Promise.all(
      DEFAULT_ACHIEVEMENTS.map((def) =>
        Achievement.findOneAndUpdate(
          { code: def.code },
          {
            $setOnInsert: {
              code: def.code,
              title: def.title,
              description: def.description,
              icon: def.icon,
              criteria: def.criteria,
              xpBonus: def.xpBonus,
              active: def.active,
            },
          },
          { upsert: true, returnDocument: "after" }
        )
      )
    ).catch((err) => {
      achievementsSeededPromise = null;
      throw err;
    });
  }
  return achievementsSeededPromise;
}

async function recordArenaActivity({
  userId,
  activityType,
  referenceId,
  pathwayId = null,
  metadata = {},
  visibility = "friends",
  dedupeKey,
}) {
  if (!userId || !activityType || !referenceId) return null;
  try {
    const doc = await ArenaActivity.create({
      userId,
      activityType,
      referenceId,
      pathwayId,
      metadata,
      visibility,
      ...(dedupeKey ? { dedupeKey } : {}),
    });
    return doc;
  } catch (err) {
    if (err && err.code === 11000) {
      return null; // Deduplicated
    }
    console.error("[Arena] Failed to record ArenaActivity:", err.message);
    return null;
  }
}

async function getUserMetricsForAchievements(userId) {
  const [progressDocs, assignmentsCount, streak] = await Promise.all([
    Progress.find({ userId }).select("pathwayId completedModules").lean(),
    AssignmentProgress.countDocuments({ userId, status: "completed" }),
    getUserLearningStreak(userId),
  ]);

  let modulesCompleted = 0;
  let pathwaysCompleted = 0;

  for (const doc of progressDocs) {
    const uniqueCount = new Set(doc.completedModules || []).size;
    modulesCompleted += uniqueCount;
    const requiredTotal = PATHWAY_MODULE_TOTALS[doc.pathwayId];
    if (requiredTotal && uniqueCount >= requiredTotal) {
      pathwaysCompleted += 1;
    }
  }

  return {
    modules_completed: modulesCompleted,
    assignments_completed: assignmentsCount,
    pathways_completed: pathwaysCompleted,
    current_streak: streak.currentStreak || 0,
    longest_streak: streak.longestStreak || 0,
  };
}

/**
 * Evaluates all active achievement definitions for a user and unlocks any newly qualified ones.
 */
async function evaluateUserAchievements(userId, { recordFeed = true } = {}) {
  await ensureDefaultAchievements();
  const [definitions, existingUserAchievements, metrics] = await Promise.all([
    Achievement.find({ active: true }).lean(),
    UserAchievement.find({ userId }).select("achievementCode").lean(),
    getUserMetricsForAchievements(userId),
  ]);

  const unlockedSet = new Set(existingUserAchievements.map((u) => u.achievementCode));
  const newlyUnlocked = [];

  for (const def of definitions) {
    if (unlockedSet.has(def.code)) continue;
    const criteriaType = def.criteria?.type;
    const threshold = Number(def.criteria?.threshold) || 0;
    const currentValue = Number(metrics[criteriaType]) || 0;

    if (criteriaType && currentValue >= threshold) {
      try {
        const ua = await UserAchievement.create({
          userId,
          achievementId: def._id,
          achievementCode: def.code,
          unlockedAt: new Date(),
        });
        newlyUnlocked.push({
          ...def,
          unlockedAt: ua.unlockedAt,
        });
        if (recordFeed) {
          await recordArenaActivity({
            userId,
            activityType: "achievement_earned",
            referenceId: def.code,
            metadata: {
              title: def.title,
              icon: def.icon,
              description: def.description,
            },
            dedupeKey: `${userId}:achievement_earned:${def.code}`,
          });
        }
      } catch (err) {
        if (err && err.code === 11000) {
          continue; // Concurrent unlock already persisted
        }
        throw err;
      }
    }
  }

  // Record streak milestone feed events at 3 and 7 days if reached
  if (recordFeed && (metrics.current_streak === 3 || metrics.current_streak === 7)) {
    await recordArenaActivity({
      userId,
      activityType: "streak_milestone",
      referenceId: `streak-${metrics.current_streak}`,
      metadata: { days: metrics.current_streak },
      dedupeKey: `${userId}:streak_milestone:${metrics.current_streak}`,
    });
  }

  return newlyUnlocked;
}

/**
 * Awards XP idempotently for a verified backend event, updates User.arena, logs ArenaActivity,
 * and evaluates achievements.
 */
async function awardXpForEvent({
  userId,
  source,
  sourceReference,
  pathwayId = null,
  amount = null,
  activityType = null,
  activityMetadata = {},
  recordFeed = true,
  evaluateAchievements = true,
}) {
  if (!userId || !source || !sourceReference) {
    return { awarded: false, reason: "invalid_arguments" };
  }

  const xpAmount = amount !== null ? Number(amount) : Number(XP_REWARDS[source] || 0);
  if (xpAmount <= 0) {
    return { awarded: false, reason: "zero_amount" };
  }

  const idempotencyKey = `${userId}:${source}:${sourceReference}`;

  try {
    await XPTransaction.create({
      userId,
      amount: xpAmount,
      source,
      sourceReference,
      pathwayId,
      idempotencyKey,
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return { awarded: false, duplicate: true };
    }
    throw err;
  }

  // Atomically increment User.arena.totalXp and recompute level & league
  const updatedUser = await User.findByIdAndUpdate(
    userId,
    { $inc: { "arena.totalXp": xpAmount } },
    { returnDocument: "after" }
  );

  let levelProgress = null;
  if (updatedUser) {
    const prevLevel = updatedUser.arena?.level || 1;
    levelProgress = computeLevelProgress(updatedUser.arena?.totalXp || 0);
    if (
      updatedUser.arena?.level !== levelProgress.level ||
      updatedUser.arena?.league !== levelProgress.league
    ) {
      await User.updateOne(
        { _id: userId },
        {
          $set: {
            "arena.level": levelProgress.level,
            "arena.league": levelProgress.league,
          },
        }
      );
    }

    if (recordFeed && levelProgress.level > prevLevel) {
      await recordArenaActivity({
        userId,
        activityType: "level_up",
        referenceId: `level-${levelProgress.level}`,
        metadata: {
          level: levelProgress.level,
          league: levelProgress.league,
        },
        dedupeKey: `${userId}:level_up:${levelProgress.level}`,
      });
    }
  }

  if (recordFeed && activityType) {
    await recordArenaActivity({
      userId,
      activityType,
      referenceId: sourceReference,
      pathwayId,
      metadata: { xpEarned: xpAmount, ...activityMetadata },
      dedupeKey: `${userId}:${activityType}:${sourceReference}`,
    });
  }

  let unlockedAchievements = [];
  if (evaluateAchievements) {
    unlockedAchievements = await evaluateUserAchievements(userId, { recordFeed });
  }

  return {
    awarded: true,
    amount: xpAmount,
    levelProgress,
    unlockedAchievements,
  };
}

/**
 * Convenience helpers for verified completion hooks.
 */
async function handleModuleCompleted(userId, pathwayId, moduleId, completedModulesList = []) {
  const moduleRes = await awardXpForEvent({
    userId,
    source: "module_completion",
    sourceReference: moduleId,
    pathwayId,
    activityType: "module_completed",
    activityMetadata: { moduleId, pathwayId },
  });

  let pathwayRes = { awarded: false };
  const requiredCount = PATHWAY_MODULE_TOTALS[pathwayId];
  if (requiredCount && new Set(completedModulesList).size >= requiredCount) {
    pathwayRes = await awardXpForEvent({
      userId,
      source: "pathway_completion",
      sourceReference: `pathway:${pathwayId}`,
      pathwayId,
      activityType: "pathway_completed",
      activityMetadata: { pathwayId },
    });
  }

  return { moduleRes, pathwayRes };
}

async function handleAssignmentCompleted(userId, pathwayId, assignmentId) {
  return awardXpForEvent({
    userId,
    source: "assignment_completion",
    sourceReference: assignmentId,
    pathwayId,
    activityType: "assignment_completed",
    activityMetadata: { assignmentId, pathwayId },
  });
}

async function handleQuizPassed(userId, pathwayId) {
  return awardXpForEvent({
    userId,
    source: "quiz_passed",
    sourceReference: `${pathwayId}-quiz`,
    pathwayId,
    activityType: "quiz_passed",
    activityMetadata: { pathwayId },
  });
}

/**
 * Idempotently backfills XP & achievements for a user's existing historical completions.
 */
async function backfillUserArenaProgress(userId) {
  const [progressDocs, assignmentDocs, quizDocs] = await Promise.all([
    Progress.find({ userId }).select("pathwayId completedModules").lean(),
    AssignmentProgress.find({ userId, status: "completed" })
      .select("pathwayId assignmentId")
      .lean(),
    QuizProgress.find({ userId, hasPassed: true }).select("pathwayId").lean(),
  ]);

  let awardedCount = 0;

  for (const doc of progressDocs) {
    const uniqueMods = [...new Set(doc.completedModules || [])];
    for (const modId of uniqueMods) {
      const r = await awardXpForEvent({
        userId,
        source: "module_completion",
        sourceReference: modId,
        pathwayId: doc.pathwayId,
        recordFeed: false,
        evaluateAchievements: false,
      });
      if (r.awarded) awardedCount += 1;
    }

    const requiredCount = PATHWAY_MODULE_TOTALS[doc.pathwayId];
    if (requiredCount && uniqueMods.length >= requiredCount) {
      const p = await awardXpForEvent({
        userId,
        source: "pathway_completion",
        sourceReference: `pathway:${doc.pathwayId}`,
        pathwayId: doc.pathwayId,
        recordFeed: false,
        evaluateAchievements: false,
      });
      if (p.awarded) awardedCount += 1;
    }
  }

  for (const a of assignmentDocs) {
    const r = await awardXpForEvent({
      userId,
      source: "assignment_completion",
      sourceReference: a.assignmentId,
      pathwayId: a.pathwayId,
      recordFeed: false,
      evaluateAchievements: false,
    });
    if (r.awarded) awardedCount += 1;
  }

  for (const q of quizDocs) {
    const r = await awardXpForEvent({
      userId,
      source: "quiz_passed",
      sourceReference: `${q.pathwayId}-quiz`,
      pathwayId: q.pathwayId,
      recordFeed: false,
      evaluateAchievements: false,
    });
    if (r.awarded) awardedCount += 1;
  }

  await evaluateUserAchievements(userId, { recordFeed: false });
  return awardedCount;
}

async function backfillAllUsersArenaProgress() {
  await ensureDefaultAchievements();
  const users = await User.find({ isEmailVerified: true }).select("_id").lean();
  let totalEventsAwarded = 0;
  for (const u of users) {
    totalEventsAwarded += await backfillUserArenaProgress(u._id);
  }
  return totalEventsAwarded;
}

module.exports = {
  XP_REWARDS,
  LEVEL_XP_STEP,
  LEAGUE_TIERS,
  DEFAULT_ACHIEVEMENTS,
  PATHWAY_MODULE_TOTALS,
  computeLeague,
  computeLevelProgress,
  resolveUserTimeZone,
  getUserLearningStreak,
  ensureDefaultAchievements,
  recordArenaActivity,
  evaluateUserAchievements,
  awardXpForEvent,
  handleModuleCompleted,
  handleAssignmentCompleted,
  handleQuizPassed,
  backfillUserArenaProgress,
  backfillAllUsersArenaProgress,
};
