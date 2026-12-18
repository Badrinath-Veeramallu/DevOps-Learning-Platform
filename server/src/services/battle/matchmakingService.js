const User = require("../../models/User");
const Friendship = require("../../models/Friendship");
const Block = require("../../models/Block");
const BattleRating = require("../../models/BattleRating");
const { Battle } = require("../../models/Battle");
const { isUserOnline } = require("../../socket/presenceRegistry");

/**
 * Friends-only matchmaking strategy for Quick Battle v1.
 * Kept isolated from the core battle engine so future strategies
 * (random matchmaking, private rooms) can plug in cleanly.
 */
async function areAcceptedFriendsWithoutBlock(userAId, userBId) {
  const [blockExists, [uA, uB]] = await Promise.all([
    Block.exists({
      $or: [
        { blocker: userAId, blocked: userBId },
        { blocker: userBId, blocked: userAId },
      ],
    }),
    Promise.resolve(Friendship.sortUserPair(userAId, userBId)),
  ]);

  if (blockExists) {
    return { allowed: false, reason: "Cannot challenge a blocked user." };
  }

  const friendship = await Friendship.findOne({
    userA: uA,
    userB: uB,
    status: "accepted",
  }).lean();

  if (!friendship) {
    return {
      allowed: false,
      reason: "Quick Battle v1 challenges are only available between accepted friends.",
    };
  }

  return { allowed: true };
}

async function getActiveBattleForUser(userId) {
  const now = new Date();
  return Battle.findOne({
    battleStatus: { $in: ["ready", "active"] },
    $and: [
      { $or: [{ challenger: userId }, { opponent: userId }] },
      { $or: [{ deadline: null }, { deadline: { $gt: now } }] },
    ],
  }).lean();
}

async function listFriendOpponents(currentUserId, search = "") {
  const [friendships, blocks] = await Promise.all([
    Friendship.find({
      status: "accepted",
      $or: [{ userA: currentUserId }, { userB: currentUserId }],
    }).lean(),
    Block.find({
      $or: [{ blocker: currentUserId }, { blocked: currentUserId }],
    }).lean(),
  ]);

  const blockedIds = new Set();
  for (const b of blocks) {
    blockedIds.add(String(b.blocker));
    blockedIds.add(String(b.blocked));
  }

  const friendIds = [];
  for (const f of friendships) {
    const other =
      String(f.userA) === String(currentUserId) ? f.userB : f.userA;
    if (!blockedIds.has(String(other))) {
      friendIds.push(other);
    }
  }

  if (friendIds.length === 0) {
    return [];
  }

  const queryFilter = { _id: { $in: friendIds } };
  const cleanSearch = typeof search === "string" ? search.trim() : "";
  if (cleanSearch) {
    const cleanHandle = cleanSearch.replace(/^@+/, "");
    const escaped = cleanSearch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const escapedHandle = (cleanHandle || cleanSearch).replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );
    queryFilter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { username: { $regex: escapedHandle, $options: "i" } },
      { friendId: { $regex: escapedHandle, $options: "i" } },
    ];
  }

  const [users, ratings, pendingInvites, activeBattles] = await Promise.all([
    User.find(queryFilter)
      .select("_id name username friendId avatar arena")
      .sort({ name: 1 })
      .lean(),
    BattleRating.find({ userId: { $in: friendIds } })
      .select("userId currentRating wins losses draws")
      .lean(),
    Battle.find({
      challenger: currentUserId,
      opponent: { $in: friendIds },
      invitationStatus: "pending",
      expiresAt: { $gt: new Date() },
    })
      .select("_id opponent expiresAt")
      .lean(),
    Battle.find({
      battleStatus: { $in: ["ready", "active"] },
      $or: [{ challenger: { $in: friendIds } }, { opponent: { $in: friendIds } }],
    })
      .select("challenger opponent deadline")
      .lean(),
  ]);

  const ratingMap = new Map(ratings.map((r) => [String(r.userId), r]));
  const pendingMap = new Map(pendingInvites.map((p) => [String(p.opponent), p]));
  const busyIds = new Set();
  const now = new Date();
  for (const ab of activeBattles) {
    if (!ab.deadline || new Date(ab.deadline) > now) {
      busyIds.add(String(ab.challenger));
      busyIds.add(String(ab.opponent));
    }
  }

  return users.map((u) => {
    const uid = String(u._id);
    const ratingDoc = ratingMap.get(uid);
    const pending = pendingMap.get(uid);
    return {
      userId: uid,
      name: u.name,
      username: u.username || null,
      friendId: u.friendId || null,
      avatar: u.avatar || "",
      level: u.arena?.level || 1,
      league: u.arena?.league || "Bronze",
      rating: ratingDoc?.currentRating ?? 1000,
      wins: ratingDoc?.wins ?? 0,
      losses: ratingDoc?.losses ?? 0,
      hasPendingInviteFromMe: Boolean(pending),
      pendingBattleId: pending ? String(pending._id) : null,
      inActiveBattle: busyIds.has(uid),
      isOnline: isUserOnline(uid),
    };
  });
}

module.exports = {
  areAcceptedFriendsWithoutBlock,
  getActiveBattleForUser,
  listFriendOpponents,
};
