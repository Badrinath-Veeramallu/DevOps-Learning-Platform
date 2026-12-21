const mongoose = require("mongoose");
const User = require("../models/User");
const Friendship = require("../models/Friendship");
const Block = require("../models/Block");
const Achievement = require("../models/Achievement");
const UserAchievement = require("../models/UserAchievement");
const { LearningPointTransaction } = require("../models/LearningPointTransaction");
const { ArenaActivity } = require("../models/ArenaActivity");
const { getPathwayLockStatus } = require("./progressController");
const {
  FRIEND_ID_REGEX,
  ensureUserHasFriendId,
  normalizeUsername,
} = require("../utils/friendIdGenerator");
const {
  getUserLearningStreak,
  ensureDefaultAchievements,
  evaluateUserAchievements,
} = require("../services/arenaService");
const {
  formatWallet,
  getRulesPayload,
  serializeTransaction,
} = require("../services/learningPointsService");

const PUBLIC_PLAYER_FIELDS = "_id name username friendId avatar bio privacy learningPoints createdAt";

function parsePagination(query, defaultLimit = 15) {
  const page = Math.max(1, parseInt(query?.page, 10) || 1);
  const limit = Math.min(Math.max(1, parseInt(query?.limit, 10) || defaultLimit), 50);
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

async function getBlockedUserIds(currentUserId) {
  const [iBlocked, blockedMe] = await Promise.all([
    Block.find({ blocker: currentUserId }).select("blocked").lean(),
    Block.find({ blocked: currentUserId }).select("blocker").lean(),
  ]);
  const set = new Set();
  for (const row of iBlocked) set.add(String(row.blocked));
  for (const row of blockedMe) set.add(String(row.blocker));
  return set;
}

async function getAcceptedFriendObjectIds(currentUserId) {
  const [friendships, blockedSet] = await Promise.all([
    Friendship.find({
      status: "accepted",
      $or: [{ userA: currentUserId }, { userB: currentUserId }],
    }).lean(),
    getBlockedUserIds(currentUserId),
  ]);

  const ids = [];
  for (const f of friendships) {
    const other =
      String(f.userA) === String(currentUserId) ? f.userB : f.userA;
    if (!blockedSet.has(String(other))) {
      ids.push(other);
    }
  }
  return ids;
}

async function resolveTargetUser(identifier) {
  if (!identifier || typeof identifier !== "string") return null;
  const trimmed = identifier.trim();
  if (!trimmed) return null;

  if (mongoose.Types.ObjectId.isValid(trimmed)) {
    const byId = await User.findById(trimmed).select(PUBLIC_PLAYER_FIELDS);
    if (byId) return byId;
  }

  const upper = trimmed.toUpperCase();
  if (FRIEND_ID_REGEX.test(upper)) {
    const byFriendId = await User.findOne({ friendId: upper }).select(PUBLIC_PLAYER_FIELDS);
    if (byFriendId) return byFriendId;
  }

  const lower = normalizeUsername(trimmed.replace(/^@+/, ""));
  if (lower) {
    const byUsername = await User.findOne({ username: lower }).select(PUBLIC_PLAYER_FIELDS);
    if (byUsername) return byUsername;
  }

  return null;
}

/**
 * Ranks Friends Leaderboard strictly by TOTAL LIFETIME LEARNING POINTS EARNED
 * (or verified earned transactions in the last 7 days for weekly view).
 * Spending LP on hints/solutions NEVER reduces leaderboard rank.
 */
async function buildLeaderboardEntries(currentUserId, period = "all") {
  const friendIds = await getAcceptedFriendObjectIds(currentUserId);
  const participantIds = [currentUserId, ...friendIds];

  const users = await User.find({ _id: { $in: participantIds } })
    .select(PUBLIC_PLAYER_FIELDS)
    .lean();

  let weeklyEarnedMap = new Map();
  if (period === "weekly") {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const agg = await LearningPointTransaction.aggregate([
      {
        $match: {
          userId: { $in: participantIds },
          type: "earned",
          createdAt: { $gte: sevenDaysAgo },
        },
      },
      {
        $group: {
          _id: "$userId",
          weeklyEarned: { $sum: "$amount" },
        },
      },
    ]);
    weeklyEarnedMap = new Map(agg.map((row) => [String(row._id), row.weeklyEarned || 0]));
  }

  const entries = users.map((u) => {
    const wallet = formatWallet(u);
    const periodEarned =
      period === "weekly" ? weeklyEarnedMap.get(String(u._id)) || 0 : wallet.totalEarned;
    return {
      userId: String(u._id),
      name: u.name,
      username: u.username || null,
      friendId: u.friendId || null,
      avatar: u.avatar || "",
      learningPoints: periodEarned,
      totalEarned: wallet.totalEarned,
      isCurrentUser: String(u._id) === String(currentUserId),
    };
  });

  entries.sort((a, b) => {
    if (b.learningPoints !== a.learningPoints) return b.learningPoints - a.learningPoints;
    if (b.totalEarned !== a.totalEarned) return b.totalEarned - a.totalEarned;
    return (a.username || a.name || "").localeCompare(b.username || b.name || "");
  });

  return entries.map((entry, idx) => ({
    rank: idx + 1,
    ...entry,
  }));
}

/**
 * GET /api/arena/dashboard
 */
async function getArenaDashboard(req, res) {
  try {
    const userId = req.user._id;
    await ensureDefaultAchievements();
    await evaluateUserAchievements(userId, { recordFeed: false });

    const requestedTz = (req.query.tz || "").trim();
    const [freshUser, streak, friendIds, unlockedAchievements, leaderboardAll] =
      await Promise.all([
        User.findById(userId).select(PUBLIC_PLAYER_FIELDS).lean(),
        getUserLearningStreak(userId, requestedTz),
        getAcceptedFriendObjectIds(userId),
        UserAchievement.find({ userId })
          .sort({ unlockedAt: -1 })
          .populate("achievementId")
          .lean(),
        buildLeaderboardEntries(userId, "all"),
      ]);

    const wallet = formatWallet(freshUser);
    const myRank = leaderboardAll.find((e) => e.isCurrentUser)?.rank || 1;

    return res.status(200).json({
      success: true,
      playerCard: {
        userId: String(userId),
        name: freshUser?.name || req.user.name,
        username: freshUser?.username || null,
        friendId: freshUser?.friendId || null,
        avatar: freshUser?.avatar || "",
        wallet,
        balance: wallet.balance,
        totalEarned: wallet.totalEarned,
        totalSpent: wallet.totalSpent,
        currentStreak: streak.currentStreak || 0,
        longestStreak: streak.longestStreak || 0,
        streakTimeZone: streak.timeZone || "UTC",
        achievementCount: unlockedAchievements.length,
        friendsCount: friendIds.length,
        friendsRank: myRank,
      },
      lpRules: getRulesPayload(),
      recentAchievements: unlockedAchievements.slice(0, 4).map((ua) => ({
        code: ua.achievementCode,
        title: ua.achievementId?.title || ua.achievementCode,
        description: ua.achievementId?.description || "",
        icon: ua.achievementId?.icon || "trophy",
        unlockedAt: ua.unlockedAt,
      })),
    });
  } catch (err) {
    console.error("[Arena] getArenaDashboard error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to load Arena dashboard.",
    });
  }
}

/**
 * GET /api/arena/leaderboard?period=all|weekly&page=1&limit=20
 */
async function getArenaLeaderboard(req, res) {
  try {
    const userId = req.user._id;
    const period = req.query.period === "weekly" ? "weekly" : "all";
    const { page, limit, skip } = parsePagination(req.query, 20);

    const allEntries = await buildLeaderboardEntries(userId, period);
    const total = allEntries.length;
    const entries = allEntries.slice(skip, skip + limit);
    const currentUserEntry = allEntries.find((e) => e.isCurrentUser) || null;

    return res.status(200).json({
      success: true,
      period,
      rankingMetric: "total_earned_lp",
      entries,
      currentUserEntry,
      pagination: {
        page,
        limit,
        total,
        totalPages: total > 0 ? Math.ceil(total / limit) : 0,
      },
    });
  } catch (err) {
    console.error("[Arena] getArenaLeaderboard error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to load Arena leaderboard.",
    });
  }
}

/**
 * GET /api/arena/activity?page=1&limit=15
 * Returns paginated social Arena activities from accepted friends & self, respecting privacy.
 * Excludes legacy `level_up` entries.
 */
async function getArenaActivityFeed(req, res) {
  try {
    const currentUserId = req.user._id;
    const { page, limit, skip } = parsePagination(req.query, 15);
    const friendIds = await getAcceptedFriendObjectIds(currentUserId);

    const visibleFriendUsers =
      friendIds.length > 0
        ? await User.find({
            _id: { $in: friendIds },
            "privacy.showArenaActivity": { $ne: false },
          })
            .select("_id")
            .lean()
        : [];

    const allowedUserIds = [
      currentUserId,
      ...visibleFriendUsers.map((u) => u._id),
    ];

    const filter = {
      userId: { $in: allowedUserIds },
      visibility: { $ne: "private" },
      activityType: { $ne: "level_up" },
    };

    const [total, docs] = await Promise.all([
      ArenaActivity.countDocuments(filter),
      ArenaActivity.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("userId", "_id name username friendId avatar")
        .lean(),
    ]);

    const activities = docs.map((d) => {
      const metadata = { ...(d.metadata || {}) };
      delete metadata.xpEarned;
      delete metadata.level;
      delete metadata.league;
      return {
        id: String(d._id),
        activityType: d.activityType,
        referenceId: d.referenceId,
        pathwayId: d.pathwayId,
        metadata,
        createdAt: d.createdAt,
        actor: d.userId
          ? {
              id: String(d.userId._id),
              name: d.userId.name,
              username: d.userId.username || null,
              friendId: d.userId.friendId || null,
              avatar: d.userId.avatar || "",
            }
          : null,
      };
    });

    return res.status(200).json({
      success: true,
      activities,
      pagination: {
        page,
        limit,
        total,
        totalPages: total > 0 ? Math.ceil(total / limit) : 0,
      },
    });
  } catch (err) {
    console.error("[Arena] getArenaActivityFeed error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to load Arena activity feed.",
    });
  }
}

/**
 * GET /api/arena/profile/:userId
 */
async function getArenaProfile(req, res) {
  try {
    const currentUserId = req.user._id;
    const target = await resolveTargetUser(req.params.userId);
    if (!target) {
      return res.status(404).json({
        success: false,
        message: "Arena player profile not found.",
      });
    }

    await ensureUserHasFriendId(User, target);
    const isSelf = String(target._id) === String(currentUserId);

    const [iBlocked, blockedMe] = await Promise.all([
      Block.exists({ blocker: currentUserId, blocked: target._id }),
      Block.exists({ blocker: target._id, blocked: currentUserId }),
    ]);

    if (blockedMe) {
      return res.status(403).json({
        success: false,
        message: "This player profile is not available.",
      });
    }

    let relationshipStatus = isSelf ? "self" : "none";
    let friendshipId = null;

    if (!isSelf && iBlocked) {
      relationshipStatus = "blocked_by_me";
    } else if (!isSelf) {
      const [userA, userB] = Friendship.sortUserPair(currentUserId, target._id);
      const friendship = await Friendship.findOne({ userA, userB }).lean();
      if (friendship) {
        friendshipId = String(friendship._id);
        if (friendship.status === "accepted") {
          relationshipStatus = "friends";
        } else if (friendship.status === "pending") {
          relationshipStatus =
            String(friendship.requestedBy) === String(currentUserId)
              ? "request_sent"
              : "request_received";
        }
      }
    }

    const showLearningProgress =
      !iBlocked && (isSelf || target.privacy?.showLearningProgress !== false);
    const showStreaksAndAchievements =
      !iBlocked && (isSelf || target.privacy?.showStreaksAndAchievements !== false);

    const wallet = formatWallet(target);

    let learningProgress = null;
    let streak = null;
    let achievements = null;

    if (showLearningProgress) {
      const pathwayStatus = await getPathwayLockStatus(target._id);
      learningProgress = Object.entries(pathwayStatus).map(([id, info]) => ({
        pathwayId: id,
        completedCount: info.completedCount,
        totalModules: info.totalModules,
        percentage: info.percentage,
        isCompleted: info.isCompleted,
      }));
    }

    if (showStreaksAndAchievements) {
      const requestedTz = (req.query.tz || "").trim();
      const [computedStreak, userAchievements] = await Promise.all([
        getUserLearningStreak(target._id, requestedTz),
        UserAchievement.find({ userId: target._id })
          .sort({ unlockedAt: -1 })
          .populate("achievementId")
          .lean(),
      ]);

      streak = computedStreak;

      achievements = userAchievements.map((ua) => ({
        code: ua.achievementCode,
        title: ua.achievementId?.title || ua.achievementCode,
        description: ua.achievementId?.description || "",
        icon: ua.achievementId?.icon || "trophy",
        unlockedAt: ua.unlockedAt,
      }));
    }

    return res.status(200).json({
      success: true,
      profile: {
        id: String(target._id),
        name: target.name,
        username: target.username || null,
        friendId: target.friendId || null,
        avatar: target.avatar || "",
        bio: target.bio || "",
        joinedAt: target.createdAt || null,
        relationshipStatus,
        friendshipId,
        isBlockedByMe: Boolean(iBlocked),
        totalEarned: wallet.totalEarned,
        ...(isSelf ? { wallet } : {}),
        privacy: {
          showLearningProgress,
          showStreaksAndAchievements,
        },
        learningProgress,
        streak,
        achievements,
      },
    });
  } catch (err) {
    console.error("[Arena] getArenaProfile error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to load Arena player profile.",
    });
  }
}

/**
 * GET /api/arena/achievements
 */
async function getArenaAchievements(req, res) {
  try {
    const userId = req.user._id;
    await ensureDefaultAchievements();
    await evaluateUserAchievements(userId, { recordFeed: false });

    const [definitions, unlocked] = await Promise.all([
      Achievement.find({ active: true }).sort({ createdAt: 1 }).lean(),
      UserAchievement.find({ userId }).lean(),
    ]);

    const unlockedMap = new Map(
      unlocked.map((u) => [u.achievementCode, u.unlockedAt])
    );

    const achievements = definitions.map((def) => ({
      code: def.code,
      title: def.title,
      description: def.description,
      icon: def.icon,
      criteria: def.criteria,
      unlocked: unlockedMap.has(def.code),
      unlockedAt: unlockedMap.get(def.code) || null,
    }));

    return res.status(200).json({
      success: true,
      unlockedCount: unlocked.length,
      totalCount: definitions.length,
      achievements,
    });
  } catch (err) {
    console.error("[Arena] getArenaAchievements error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to load achievements.",
    });
  }
}

/**
 * GET /api/arena/lp-history?page=1&limit=20&type=earned|spent
 */
async function getLpHistory(req, res) {
  try {
    const userId = req.user._id;
    const { page, limit, skip } = parsePagination(req.query, 20);
    const filter = { userId };
    if (req.query?.type === "earned" || req.query?.type === "spent") {
      filter.type = req.query.type;
    }

    const [total, transactions, freshUser] = await Promise.all([
      LearningPointTransaction.countDocuments(filter),
      LearningPointTransaction.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.findById(userId).select("learningPoints").lean(),
    ]);

    return res.status(200).json({
      success: true,
      wallet: formatWallet(freshUser),
      transactions: transactions.map(serializeTransaction),
      pagination: {
        page,
        limit,
        total,
        totalPages: total > 0 ? Math.ceil(total / limit) : 1,
      },
    });
  } catch (err) {
    console.error("[Arena] getLpHistory error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to load Learning Points history.",
    });
  }
}

module.exports = {
  getArenaDashboard,
  getArenaLeaderboard,
  getArenaActivityFeed,
  getArenaProfile,
  getArenaAchievements,
  getLpHistory,
};
