const Progress = require("../models/Progress");
const AssignmentProgress = require("../models/AssignmentProgress");
const Achievement = require("../models/Achievement");
const UserAchievement = require("../models/UserAchievement");
const { ArenaActivity } = require("../models/ArenaActivity");
const {
  resolveUserTimeZone,
  getUserLearningStreak,
} = require("./streakService");
const {
  LP_REWARDS,
  awardAssignmentTaskLP,
  awardQuizPassedLP,
  awardModule24hBonusLP,
} = require("./learningPointsService");

const PATHWAY_MODULE_TOTALS = {
  git: 7,
  linux: 6,
  docker: 7,
  cicd: 7,
  aws: 9,
  kubernetes: 7,
  terraform: 7,
};

const DEFAULT_ACHIEVEMENTS = [
  {
    code: "first_steps",
    title: "First Steps",
    description: "Complete your very first DevOps learning module.",
    icon: "rocket",
    criteria: { type: "modules_completed", threshold: 1 },
    active: true,
  },
  {
    code: "consistency_king",
    title: "Consistency King",
    description: "Maintain a 7-day learning streak.",
    icon: "flame",
    criteria: { type: "longest_streak", threshold: 7 },
    active: true,
  },
  {
    code: "assignment_master",
    title: "Assignment Master",
    description: "Complete 25 hands-on practical assignments.",
    icon: "terminal",
    criteria: { type: "assignments_completed", threshold: 25 },
    active: true,
  },
  {
    code: "pathway_champion",
    title: "Pathway Champion",
    description: "Complete all modules in any DevOps learning pathway.",
    icon: "crown",
    criteria: { type: "pathways_completed", threshold: 1 },
    active: true,
  },
];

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
 * Achievements are strictly tied to verified learning milestones (no XP or levels).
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
          code: def.code,
          title: def.title,
          description: def.description,
          icon: def.icon,
          criteria: def.criteria,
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
 * Verified completion hooks (Learning Points + Arena Activity + Achievements).
 */
async function handleModuleCompleted(
  userId,
  pathwayId,
  moduleId,
  completedModulesList = [],
  { startedAt = null, completedAt = new Date() } = {}
) {
  await recordArenaActivity({
    userId,
    activityType: "module_completed",
    referenceId: moduleId,
    pathwayId,
    metadata: { moduleId, pathwayId },
    dedupeKey: `${userId}:module_completed:${moduleId}`,
  });

  let bonusRes = { awarded: false, amount: 0 };
  const requiredCount = PATHWAY_MODULE_TOTALS[pathwayId];
  const isPathwayComplete = Boolean(
    requiredCount && new Set(completedModulesList).size >= requiredCount
  );

  if (isPathwayComplete) {
    if (startedAt) {
      bonusRes = await awardModule24hBonusLP({
        userId,
        pathwayId,
        startedAt,
        completedAt,
      });
    }

    await recordArenaActivity({
      userId,
      activityType: "pathway_completed",
      referenceId: `pathway:${pathwayId}`,
      pathwayId,
      metadata: {
        pathwayId,
        lpEarned: bonusRes.awarded ? bonusRes.amount : 0,
      },
      dedupeKey: `${userId}:pathway_completed:pathway:${pathwayId}`,
    });
  }

  const unlockedAchievements = await evaluateUserAchievements(userId, { recordFeed: true });
  return {
    isPathwayComplete,
    bonusRes,
    lpAwarded: bonusRes.awarded ? bonusRes.amount : 0,
    wallet: bonusRes.wallet || null,
    unlockedAchievements,
  };
}

async function handleAssignmentTaskCompleted(userId, pathwayId, assignment, taskId) {
  return awardAssignmentTaskLP({
    userId,
    pathwayId,
    assignment,
    taskId,
  });
}

async function handleAssignmentCompleted(userId, pathwayId, assignmentId) {
  await recordArenaActivity({
    userId,
    activityType: "assignment_completed",
    referenceId: assignmentId,
    pathwayId,
    metadata: { assignmentId, pathwayId },
    dedupeKey: `${userId}:assignment_completed:${assignmentId}`,
  });
  return evaluateUserAchievements(userId, { recordFeed: true });
}

async function handleQuizPassed(
  userId,
  pathwayId,
  { score = null, totalQuestions = null, isFastTrack = false } = {}
) {
  const lpRes = await awardQuizPassedLP({
    userId,
    pathwayId,
    score,
    totalQuestions,
    isFastTrack,
  });

  await recordArenaActivity({
    userId,
    activityType: "quiz_passed",
    referenceId: `${pathwayId}-quiz`,
    pathwayId,
    metadata: {
      pathwayId,
      isFastTrack,
      lpEarned: lpRes.awarded ? lpRes.amount : 0,
    },
    dedupeKey: `${userId}:quiz_passed:${pathwayId}-quiz`,
  });

  const unlockedAchievements = await evaluateUserAchievements(userId, { recordFeed: true });
  return {
    ...lpRes,
    unlockedAchievements,
  };
}

module.exports = {
  LP_REWARDS,
  DEFAULT_ACHIEVEMENTS,
  PATHWAY_MODULE_TOTALS,
  resolveUserTimeZone,
  getUserLearningStreak,
  ensureDefaultAchievements,
  recordArenaActivity,
  getUserMetricsForAchievements,
  evaluateUserAchievements,
  handleModuleCompleted,
  handleAssignmentTaskCompleted,
  handleAssignmentCompleted,
  handleQuizPassed,
};
