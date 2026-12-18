const mongoose = require("mongoose");
const User = require("../models/User");
const Friendship = require("../models/Friendship");
const Block = require("../models/Block");
const Activity = require("../models/Activity");
const { getPathwayLockStatus } = require("./progressController");
const { getUserLearningStreak } = require("../services/arenaService");
const {
  FRIEND_ID_REGEX,
  ensureUserHasFriendId,
  normalizeUsername,
} = require("../utils/friendIdGenerator");

const PUBLIC_USER_FIELDS = "_id name username friendId avatar bio privacy createdAt";
const REJECTED_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours anti-spam cooldown

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parsePagination(query) {
  const page = Math.max(1, parseInt(query?.page, 10) || 1);
  const limit = Math.min(Math.max(1, parseInt(query?.limit, 10) || 12), 50);
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

function serializePublicUser(user) {
  if (!user) return null;
  return {
    id: String(user._id),
    name: user.name,
    username: user.username || null,
    friendId: user.friendId || null,
    avatar: user.avatar || "",
    bio: user.bio || "",
  };
}

function computeRelationshipState(friendship, currentUserId) {
  if (!friendship) {
    return { relationshipStatus: "none", friendshipId: null };
  }
  const me = String(currentUserId);
  if (friendship.status === "accepted") {
    return { relationshipStatus: "friends", friendshipId: String(friendship._id) };
  }
  if (friendship.status === "pending") {
    const isSender = String(friendship.requestedBy) === me;
    return {
      relationshipStatus: isSender ? "request_sent" : "request_received",
      friendshipId: String(friendship._id),
    };
  }
  if (friendship.status === "rejected") {
    const isSender = String(friendship.requestedBy) === me;
    const withinCooldown =
      isSender &&
      friendship.rejectedAt &&
      Date.now() - new Date(friendship.rejectedAt).getTime() < REJECTED_COOLDOWN_MS;
    return {
      relationshipStatus: withinCooldown ? "rejected_cooldown" : "none",
      friendshipId: String(friendship._id),
    };
  }
  return { relationshipStatus: "none", friendshipId: null };
}

async function getBlockedUserIds(currentUserId) {
  const [iBlocked, blockedMe] = await Promise.all([
    Block.find({ blocker: currentUserId }).select("blocked").lean(),
    Block.find({ blocked: currentUserId }).select("blocker").lean(),
  ]);
  const blockedSet = new Set();
  for (const row of iBlocked) blockedSet.add(String(row.blocked));
  for (const row of blockedMe) blockedSet.add(String(row.blocker));
  return blockedSet;
}

async function resolveTargetUser(identifier) {
  if (!identifier || typeof identifier !== "string") return null;
  const trimmed = identifier.trim();
  if (!trimmed) return null;

  if (mongoose.Types.ObjectId.isValid(trimmed)) {
    const byId = await User.findById(trimmed).select(PUBLIC_USER_FIELDS);
    if (byId) return byId;
  }

  const upper = trimmed.toUpperCase();
  if (FRIEND_ID_REGEX.test(upper)) {
    const byFriendId = await User.findOne({ friendId: upper }).select(PUBLIC_USER_FIELDS);
    if (byFriendId) return byFriendId;
  }

  const lower = normalizeUsername(trimmed.replace(/^@+/, ""));
  if (lower) {
    const byUsername = await User.findOne({ username: lower }).select(PUBLIC_USER_FIELDS);
    if (byUsername) return byUsername;
  }

  return null;
}

/**
 * GET /api/friends/search?q=...&page=1&limit=12
 */
async function searchUsers(req, res) {
  try {
    const currentUserId = req.user._id;
    const rawQuery = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const handleQuery = rawQuery.replace(/^@+/, "");
    const { page, limit, skip } = parsePagination(req.query);

    if (handleQuery.length < 2) {
      return res.status(200).json({
        success: true,
        results: [],
        pagination: { page, limit, total: 0, totalPages: 0 },
      });
    }

    const blockedSet = await getBlockedUserIds(currentUserId);
    const excludedIds = [
      currentUserId,
      ...[...blockedSet].filter((id) => mongoose.Types.ObjectId.isValid(id)).map((id) => new mongoose.Types.ObjectId(id)),
    ];

    const escaped = escapeRegex(rawQuery);
    const upperQuery = handleQuery.toUpperCase();
    const lowerQuery = handleQuery.toLowerCase();

    const searchOr = [
      { username: { $regex: escapeRegex(lowerQuery), $options: "i" } },
      { friendId: { $regex: `^${escapeRegex(upperQuery)}`, $options: "i" } },
    ];
    if (FRIEND_ID_REGEX.test(upperQuery)) {
      searchOr.unshift({ friendId: upperQuery });
    }
    // Also allow exact/partial display name search when >= 2 chars
    searchOr.push({ name: { $regex: escaped, $options: "i" } });

    const filter = {
      _id: { $nin: excludedIds },
      isEmailVerified: true,
      $or: searchOr,
    };

    const [total, users] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter)
        .select(PUBLIC_USER_FIELDS)
        .sort({ username: 1, name: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    const targetIds = users.map((u) => u._id);
    const friendships =
      targetIds.length > 0
        ? await Friendship.find({
            $or: [
              { userA: currentUserId, userB: { $in: targetIds } },
              { userB: currentUserId, userA: { $in: targetIds } },
            ],
          }).lean()
        : [];

    const friendshipByOtherId = new Map();
    for (const f of friendships) {
      const otherId =
        String(f.userA) === String(currentUserId) ? String(f.userB) : String(f.userA);
      friendshipByOtherId.set(otherId, f);
    }

    const results = [];
    for (const u of users) {
      await ensureUserHasFriendId(User, u);
      const rel = computeRelationshipState(
        friendshipByOtherId.get(String(u._id)),
        currentUserId
      );
      results.push({
        ...serializePublicUser(u),
        ...rel,
      });
    }

    return res.status(200).json({
      success: true,
      results,
      pagination: {
        page,
        limit,
        total,
        totalPages: total > 0 ? Math.ceil(total / limit) : 0,
      },
    });
  } catch (err) {
    console.error("[Friends] searchUsers error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to search users.",
    });
  }
}

/**
 * GET /api/friends/me?q=...&page=1&limit=12
 */
async function getMyFriends(req, res) {
  try {
    const currentUserId = req.user._id;
    const rawQuery = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";
    const { page, limit, skip } = parsePagination(req.query);

    const friendships = await Friendship.find({
      status: "accepted",
      $or: [{ userA: currentUserId }, { userB: currentUserId }],
    })
      .sort({ updatedAt: -1 })
      .lean();

    const blockedSet = await getBlockedUserIds(currentUserId);
    const friendEntries = [];
    for (const f of friendships) {
      const friendIdObj =
        String(f.userA) === String(currentUserId) ? f.userB : f.userA;
      if (!blockedSet.has(String(friendIdObj))) {
        friendEntries.push({ friendshipId: String(f._id), friendId: friendIdObj, friendsSince: f.updatedAt });
      }
    }

    const friendObjectIds = friendEntries.map((e) => e.friendId);
    if (friendObjectIds.length === 0) {
      return res.status(200).json({
        success: true,
        friends: [],
        pagination: { page, limit, total: 0, totalPages: 0 },
      });
    }

    const userFilter = { _id: { $in: friendObjectIds } };
    if (rawQuery) {
      const cleanQuery = rawQuery.replace(/^@+/, "");
      const escaped = escapeRegex(rawQuery);
      const escapedClean = escapeRegex(cleanQuery || rawQuery);
      userFilter.$or = [
        { name: { $regex: escaped, $options: "i" } },
        { username: { $regex: escapedClean, $options: "i" } },
        { friendId: { $regex: escapedClean, $options: "i" } },
      ];
    }

    const [total, friendUsers] = await Promise.all([
      User.countDocuments(userFilter),
      User.find(userFilter)
        .select(PUBLIC_USER_FIELDS)
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    const metaByUserId = new Map(friendEntries.map((e) => [String(e.friendId), e]));
    const friends = [];
    for (const u of friendUsers) {
      await ensureUserHasFriendId(User, u);
      const meta = metaByUserId.get(String(u._id));
      friends.push({
        ...serializePublicUser(u),
        friendshipId: meta?.friendshipId || null,
        friendsSince: meta?.friendsSince || null,
      });
    }

    return res.status(200).json({
      success: true,
      friends,
      pagination: {
        page,
        limit,
        total,
        totalPages: total > 0 ? Math.ceil(total / limit) : 0,
      },
    });
  } catch (err) {
    console.error("[Friends] getMyFriends error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to load friends list.",
    });
  }
}

/**
 * POST /api/friends/requests
 * Body: { targetUserId } or { friendId } or { username }
 */
async function sendFriendRequest(req, res) {
  try {
    const currentUserId = req.user._id;
    const { targetUserId, friendId, username } = req.body || {};
    const identifier = targetUserId || friendId || username;

    if (!identifier || typeof identifier !== "string") {
      return res.status(400).json({
        success: false,
        message: "A target user ID, Friend ID, or username is required.",
      });
    }

    const targetUser = await resolveTargetUser(identifier);
    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: "Target user not found.",
      });
    }

    if (String(targetUser._id) === String(currentUserId)) {
      return res.status(400).json({
        success: false,
        message: "You cannot send a friend request to yourself.",
      });
    }

    // Check block in either direction
    const blockExists = await Block.findOne({
      $or: [
        { blocker: currentUserId, blocked: targetUser._id },
        { blocker: targetUser._id, blocked: currentUserId },
      ],
    }).lean();

    if (blockExists) {
      return res.status(403).json({
        success: false,
        message: "Unable to send friend request due to block settings.",
      });
    }

    const [userA, userB] = Friendship.sortUserPair(currentUserId, targetUser._id);
    const existing = await Friendship.findOne({ userA, userB });

    if (existing) {
      if (existing.status === "accepted") {
        return res.status(409).json({
          success: false,
          message: "You are already friends with this user.",
        });
      }

      if (existing.status === "pending") {
        if (String(existing.requestedBy) === String(currentUserId)) {
          return res.status(409).json({
            success: false,
            message: "Friend request already sent.",
          });
        }

        // Reciprocal request: target already sent a pending request to current user -> auto-accept atomically
        const accepted = await Friendship.findOneAndUpdate(
          { _id: existing._id, status: "pending" },
          { $set: { status: "accepted", rejectedAt: null } },
          { returnDocument: "after" }
        );
        return res.status(200).json({
          success: true,
          autoAccepted: true,
          message: "Reciprocal friend request detected — you are now friends!",
          friendship: {
            id: String(accepted._id),
            status: accepted.status,
            user: serializePublicUser(targetUser),
          },
        });
      }

      if (existing.status === "rejected") {
        const sameRequester = String(existing.requestedBy) === String(currentUserId);
        const withinCooldown =
          sameRequester &&
          existing.rejectedAt &&
          Date.now() - new Date(existing.rejectedAt).getTime() < REJECTED_COOLDOWN_MS;

        if (withinCooldown) {
          return res.status(429).json({
            success: false,
            message: "Your previous request was declined. Please wait before sending another request.",
          });
        }

        // Allow re-request after cooldown or from the other user
        existing.requestedBy = currentUserId;
        existing.status = "pending";
        existing.rejectedAt = null;
        await existing.save();

        return res.status(201).json({
          success: true,
          autoAccepted: false,
          message: "Friend request sent.",
          friendship: {
            id: String(existing._id),
            status: existing.status,
            user: serializePublicUser(targetUser),
          },
        });
      }
    }

    try {
      const created = await Friendship.create({
        userA,
        userB,
        requestedBy: currentUserId,
        status: "pending",
      });
      return res.status(201).json({
        success: true,
        autoAccepted: false,
        message: "Friend request sent.",
        friendship: {
          id: String(created._id),
          status: created.status,
          user: serializePublicUser(targetUser),
        },
      });
    } catch (createErr) {
      if (createErr && createErr.code === 11000) {
        return res.status(409).json({
          success: false,
          message: "A friend request between you and this user already exists.",
        });
      }
      throw createErr;
    }
  } catch (err) {
    console.error("[Friends] sendFriendRequest error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to send friend request.",
    });
  }
}

/**
 * GET /api/friends/requests/received?page=1&limit=12
 */
async function getReceivedRequests(req, res) {
  try {
    const currentUserId = req.user._id;
    const { page, limit, skip } = parsePagination(req.query);
    const blockedSet = await getBlockedUserIds(currentUserId);

    const filter = {
      status: "pending",
      requestedBy: { $ne: currentUserId },
      $or: [{ userA: currentUserId }, { userB: currentUserId }],
    };

    const allPending = await Friendship.find(filter)
      .sort({ createdAt: -1 })
      .populate("requestedBy", PUBLIC_USER_FIELDS)
      .lean();

    const visible = allPending.filter(
      (f) => f.requestedBy && !blockedSet.has(String(f.requestedBy._id))
    );
    const total = visible.length;
    const paged = visible.slice(skip, skip + limit);

    const requests = [];
    for (const f of paged) {
      await ensureUserHasFriendId(User, f.requestedBy);
      requests.push({
        id: String(f._id),
        status: f.status,
        createdAt: f.createdAt,
        from: serializePublicUser(f.requestedBy),
      });
    }

    return res.status(200).json({
      success: true,
      requests,
      pagination: {
        page,
        limit,
        total,
        totalPages: total > 0 ? Math.ceil(total / limit) : 0,
      },
    });
  } catch (err) {
    console.error("[Friends] getReceivedRequests error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to load received friend requests.",
    });
  }
}

/**
 * GET /api/friends/requests/sent?page=1&limit=12
 */
async function getSentRequests(req, res) {
  try {
    const currentUserId = req.user._id;
    const { page, limit, skip } = parsePagination(req.query);
    const blockedSet = await getBlockedUserIds(currentUserId);

    const allSent = await Friendship.find({
      status: "pending",
      requestedBy: currentUserId,
    })
      .sort({ createdAt: -1 })
      .populate("userA", PUBLIC_USER_FIELDS)
      .populate("userB", PUBLIC_USER_FIELDS)
      .lean();

    const visible = allSent
      .map((f) => {
        const recipient =
          String(f.userA?._id) === String(currentUserId) ? f.userB : f.userA;
        return { f, recipient };
      })
      .filter(({ recipient }) => recipient && !blockedSet.has(String(recipient._id)));

    const total = visible.length;
    const paged = visible.slice(skip, skip + limit);

    const requests = [];
    for (const { f, recipient } of paged) {
      await ensureUserHasFriendId(User, recipient);
      requests.push({
        id: String(f._id),
        status: f.status,
        createdAt: f.createdAt,
        to: serializePublicUser(recipient),
      });
    }

    return res.status(200).json({
      success: true,
      requests,
      pagination: {
        page,
        limit,
        total,
        totalPages: total > 0 ? Math.ceil(total / limit) : 0,
      },
    });
  } catch (err) {
    console.error("[Friends] getSentRequests error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to load sent friend requests.",
    });
  }
}

/**
 * PATCH /api/friends/requests/:id/accept
 */
async function acceptFriendRequest(req, res) {
  try {
    const currentUserId = req.user._id;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid request ID." });
    }

    const friendship = await Friendship.findById(id);
    if (!friendship) {
      return res.status(404).json({ success: false, message: "Friend request not found." });
    }

    const isParticipant =
      String(friendship.userA) === String(currentUserId) ||
      String(friendship.userB) === String(currentUserId);
    const isRecipient = isParticipant && String(friendship.requestedBy) !== String(currentUserId);

    if (!isRecipient) {
      return res.status(403).json({
        success: false,
        message: "Only the recipient of this friend request can accept it.",
      });
    }

    if (friendship.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: `Cannot accept a request with status "${friendship.status}".`,
      });
    }

    const otherId =
      String(friendship.userA) === String(currentUserId) ? friendship.userB : friendship.userA;
    const blockExists = await Block.findOne({
      $or: [
        { blocker: currentUserId, blocked: otherId },
        { blocker: otherId, blocked: currentUserId },
      ],
    }).lean();

    if (blockExists) {
      return res.status(403).json({
        success: false,
        message: "Cannot accept request because a block exists between users.",
      });
    }

    const updated = await Friendship.findOneAndUpdate(
      { _id: friendship._id, status: "pending" },
      { $set: { status: "accepted", rejectedAt: null } },
      { returnDocument: "after" }
    );

    if (!updated) {
      return res.status(409).json({
        success: false,
        message: "Friend request was already processed.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Friend request accepted.",
      friendship: {
        id: String(updated._id),
        status: updated.status,
      },
    });
  } catch (err) {
    console.error("[Friends] acceptFriendRequest error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to accept friend request.",
    });
  }
}

/**
 * PATCH /api/friends/requests/:id/reject
 */
async function rejectFriendRequest(req, res) {
  try {
    const currentUserId = req.user._id;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid request ID." });
    }

    const friendship = await Friendship.findById(id);
    if (!friendship) {
      return res.status(404).json({ success: false, message: "Friend request not found." });
    }

    const isParticipant =
      String(friendship.userA) === String(currentUserId) ||
      String(friendship.userB) === String(currentUserId);
    const isRecipient = isParticipant && String(friendship.requestedBy) !== String(currentUserId);

    if (!isRecipient) {
      return res.status(403).json({
        success: false,
        message: "Only the recipient of this friend request can reject it.",
      });
    }

    if (friendship.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: `Cannot reject a request with status "${friendship.status}".`,
      });
    }

    const updated = await Friendship.findOneAndUpdate(
      { _id: friendship._id, status: "pending" },
      { $set: { status: "rejected", rejectedAt: new Date() } },
      { returnDocument: "after" }
    );

    if (!updated) {
      return res.status(409).json({
        success: false,
        message: "Friend request was already processed.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Friend request rejected.",
      friendship: {
        id: String(updated._id),
        status: updated.status,
      },
    });
  } catch (err) {
    console.error("[Friends] rejectFriendRequest error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to reject friend request.",
    });
  }
}

/**
 * DELETE /api/friends/requests/:id
 * Allows the requester to cancel their outgoing pending request.
 */
async function cancelFriendRequest(req, res) {
  try {
    const currentUserId = req.user._id;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid request ID." });
    }

    const friendship = await Friendship.findById(id);
    if (!friendship) {
      return res.status(404).json({ success: false, message: "Friend request not found." });
    }

    if (String(friendship.requestedBy) !== String(currentUserId)) {
      return res.status(403).json({
        success: false,
        message: "Only the sender can cancel an outgoing friend request.",
      });
    }

    if (friendship.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel a request with status "${friendship.status}".`,
      });
    }

    await Friendship.deleteOne({ _id: friendship._id, status: "pending" });

    return res.status(200).json({
      success: true,
      message: "Friend request cancelled.",
    });
  } catch (err) {
    console.error("[Friends] cancelFriendRequest error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to cancel friend request.",
    });
  }
}

/**
 * DELETE /api/friends/:userId
 * Removes an accepted friendship for both participants.
 */
async function removeFriend(req, res) {
  try {
    const currentUserId = req.user._id;
    const { userId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ success: false, message: "Invalid user ID." });
    }

    if (String(userId) === String(currentUserId)) {
      return res.status(400).json({ success: false, message: "Invalid target user." });
    }

    const [userA, userB] = Friendship.sortUserPair(currentUserId, userId);
    const deleted = await Friendship.findOneAndDelete({
      userA,
      userB,
      status: "accepted",
    });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Friendship not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Friend removed.",
    });
  } catch (err) {
    console.error("[Friends] removeFriend error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to remove friend.",
    });
  }
}

/**
 * POST /api/friends/block/:userId
 * Blocks a user and removes any existing friendship or pending/rejected request.
 */
async function blockUser(req, res) {
  try {
    const currentUserId = req.user._id;
    const { userId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ success: false, message: "Invalid user ID." });
    }

    if (String(userId) === String(currentUserId)) {
      return res.status(400).json({
        success: false,
        message: "You cannot block yourself.",
      });
    }

    const targetExists = await User.exists({ _id: userId });
    if (!targetExists) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    await Block.findOneAndUpdate(
      { blocker: currentUserId, blocked: userId },
      { $setOnInsert: { blocker: currentUserId, blocked: userId } },
      { upsert: true, returnDocument: "after" }
    );

    const [userA, userB] = Friendship.sortUserPair(currentUserId, userId);
    await Friendship.deleteMany({ userA, userB });

    return res.status(200).json({
      success: true,
      message: "User blocked.",
    });
  } catch (err) {
    console.error("[Friends] blockUser error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to block user.",
    });
  }
}

/**
 * DELETE /api/friends/block/:userId
 * Unblocks a user without restoring any previous friendship.
 */
async function unblockUser(req, res) {
  try {
    const currentUserId = req.user._id;
    const { userId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ success: false, message: "Invalid user ID." });
    }

    const deleted = await Block.findOneAndDelete({
      blocker: currentUserId,
      blocked: userId,
    });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Block record not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "User unblocked.",
    });
  } catch (err) {
    console.error("[Friends] unblockUser error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to unblock user.",
    });
  }
}

/**
 * GET /api/friends/blocked?page=1&limit=12
 */
async function getBlockedUsers(req, res) {
  try {
    const currentUserId = req.user._id;
    const { page, limit, skip } = parsePagination(req.query);

    const [total, blocks] = await Promise.all([
      Block.countDocuments({ blocker: currentUserId }),
      Block.find({ blocker: currentUserId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("blocked", PUBLIC_USER_FIELDS)
        .lean(),
    ]);

    const blockedUsers = [];
    for (const b of blocks) {
      if (b.blocked) {
        await ensureUserHasFriendId(User, b.blocked);
        blockedUsers.push({
          ...serializePublicUser(b.blocked),
          blockedAt: b.createdAt,
        });
      }
    }

    return res.status(200).json({
      success: true,
      blockedUsers,
      pagination: {
        page,
        limit,
        total,
        totalPages: total > 0 ? Math.ceil(total / limit) : 0,
      },
    });
  } catch (err) {
    console.error("[Friends] getBlockedUsers error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to load blocked users.",
    });
  }
}

/**
 * GET /api/friends/users/:identifier
 * Public, privacy-respecting user profile lookup by userId, username, or friendId.
 */
async function getPublicProfile(req, res) {
  try {
    const currentUserId = req.user._id;
    const { identifier } = req.params;

    const target = await resolveTargetUser(identifier);
    if (!target) {
      return res.status(404).json({
        success: false,
        message: "User profile not found.",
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
        message: "This profile is not available.",
      });
    }

    let relationshipStatus = isSelf ? "self" : "none";
    let friendshipId = null;

    if (!isSelf && iBlocked) {
      relationshipStatus = "blocked_by_me";
    } else if (!isSelf) {
      const [userA, userB] = Friendship.sortUserPair(currentUserId, target._id);
      const friendship = await Friendship.findOne({ userA, userB }).lean();
      const rel = computeRelationshipState(friendship, currentUserId);
      relationshipStatus = rel.relationshipStatus;
      friendshipId = rel.friendshipId;
    }

    // Mutual friends count
    let mutualFriendsCount = 0;
    let mutualFriends = [];
    if (!isSelf && !iBlocked) {
      const [myFriendsDocs, targetFriendsDocs] = await Promise.all([
        Friendship.find({
          status: "accepted",
          $or: [{ userA: currentUserId }, { userB: currentUserId }],
        }).lean(),
        Friendship.find({
          status: "accepted",
          $or: [{ userA: target._id }, { userB: target._id }],
        }).lean(),
      ]);

      const myFriendIds = new Set(
        myFriendsDocs.map((f) =>
          String(f.userA) === String(currentUserId) ? String(f.userB) : String(f.userA)
        )
      );
      const mutualIds = [];
      for (const f of targetFriendsDocs) {
        const other =
          String(f.userA) === String(target._id) ? String(f.userB) : String(f.userA);
        if (myFriendIds.has(other) && other !== String(currentUserId) && other !== String(target._id)) {
          mutualIds.push(other);
        }
      }
      mutualFriendsCount = mutualIds.length;
      if (mutualIds.length > 0) {
        const previewUsers = await User.find({ _id: { $in: mutualIds.slice(0, 5) } })
          .select(PUBLIC_USER_FIELDS)
          .lean();
        mutualFriends = previewUsers.map(serializePublicUser);
      }
    }

    const showLearningProgress = !iBlocked && target.privacy?.showLearningProgress !== false;
    const showStreaksAndAchievements =
      !iBlocked && target.privacy?.showStreaksAndAchievements !== false;

    let learningProgress = null;
    let stats = null;

    if (showLearningProgress || showStreaksAndAchievements) {
      const pathwayStatus = await getPathwayLockStatus(target._id);
      const pathwaySummaries = Object.entries(pathwayStatus).map(([id, info]) => ({
        pathwayId: id,
        completedCount: info.completedCount,
        totalModules: info.totalModules,
        percentage: info.percentage,
        isCompleted: info.isCompleted,
      }));

      if (showLearningProgress) {
        learningProgress = pathwaySummaries;
      }

      if (showStreaksAndAchievements) {
        const streak = await getUserLearningStreak(target._id);
        const totalCompletedModules = pathwaySummaries.reduce(
          (sum, p) => sum + p.completedCount,
          0
        );
        const completedPathwaysCount = pathwaySummaries.filter((p) => p.isCompleted).length;
        stats = {
          xp: totalCompletedModules * 50 + completedPathwaysCount * 200,
          completedModulesCount: totalCompletedModules,
          completedPathwaysCount,
          currentStreak: streak.currentStreak || 0,
          longestStreak: streak.longestStreak || 0,
        };
      }
    }

    return res.status(200).json({
      success: true,
      profile: {
        ...serializePublicUser(target),
        joinedAt: target.createdAt || null,
        relationshipStatus,
        friendshipId,
        isBlockedByMe: Boolean(iBlocked),
        mutualFriendsCount,
        mutualFriends,
        privacy: {
          showLearningProgress,
          showStreaksAndAchievements,
        },
        learningProgress,
        stats,
      },
    });
  } catch (err) {
    console.error("[Friends] getPublicProfile error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to load user profile.",
    });
  }
}

module.exports = {
  searchUsers,
  getMyFriends,
  sendFriendRequest,
  getReceivedRequests,
  getSentRequests,
  acceptFriendRequest,
  rejectFriendRequest,
  cancelFriendRequest,
  removeFriend,
  blockUser,
  unblockUser,
  getBlockedUsers,
  getPublicProfile,
};
