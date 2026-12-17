const crypto = require("crypto");

// Unambiguous uppercase alphanumeric alphabet (excludes 0/O, 1/I/L for readability)
const FRIEND_ID_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const FRIEND_ID_LENGTH = 6;
const FRIEND_ID_PREFIX = "DEV-";
const FRIEND_ID_REGEX = /^DEV-[A-Z0-9]{6}$/;

const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;
const RESERVED_USERNAMES = new Set([
  "admin",
  "administrator",
  "root",
  "system",
  "support",
  "devops",
  "null",
  "undefined",
  "me",
  "search",
  "requests",
  "blocked",
]);

function generateCandidateFriendId() {
  let suffix = "";
  const bytes = crypto.randomBytes(FRIEND_ID_LENGTH);
  for (let i = 0; i < FRIEND_ID_LENGTH; i++) {
    suffix += FRIEND_ID_ALPHABET[bytes[i] % FRIEND_ID_ALPHABET.length];
  }
  return `${FRIEND_ID_PREFIX}${suffix}`;
}

/**
 * Generates a unique Friend ID (e.g. DEV-8K29XQ) not currently assigned to any user.
 */
async function generateUniqueFriendId(UserModel, maxAttempts = 12) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const candidate = generateCandidateFriendId();
    const exists = await UserModel.exists({ friendId: candidate });
    if (!exists) {
      return candidate;
    }
  }
  throw new Error("Unable to generate a unique Friend ID after maximum attempts");
}

/**
 * Ensures a single user document has a permanent Friend ID, persisting it if missing.
 * Safe against concurrent updates and rare unique index collisions.
 */
async function ensureUserHasFriendId(UserModel, userDoc) {
  if (!userDoc || userDoc.friendId) {
    return userDoc;
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = await generateUniqueFriendId(UserModel);
    try {
      const updated = await UserModel.findOneAndUpdate(
        { _id: userDoc._id, $or: [{ friendId: null }, { friendId: { $exists: false } }, { friendId: "" }] },
        { $set: { friendId: candidate } },
        { returnDocument: "after" }
      );
      if (updated) {
        userDoc.friendId = updated.friendId;
        return updated;
      }
      // Another concurrent call already set friendId; re-fetch
      const fresh = await UserModel.findById(userDoc._id);
      if (fresh?.friendId) {
        userDoc.friendId = fresh.friendId;
        return fresh;
      }
    } catch (err) {
      if (err && err.code === 11000) {
        continue;
      }
      throw err;
    }
  }
  return userDoc;
}

/**
 * Backfills Friend IDs for all existing users who do not yet have one.
 */
async function backfillMissingFriendIds(UserModel) {
  const usersMissingId = await UserModel.find({
    $or: [{ friendId: null }, { friendId: { $exists: false } }, { friendId: "" }],
  }).select("_id friendId");

  let updatedCount = 0;
  for (const userDoc of usersMissingId) {
    const res = await ensureUserHasFriendId(UserModel, userDoc);
    if (res && res.friendId) {
      updatedCount += 1;
    }
  }
  return updatedCount;
}

function normalizeUsername(raw) {
  if (typeof raw !== "string") return "";
  return raw.trim().toLowerCase();
}

function validateUsername(raw) {
  const username = normalizeUsername(raw);
  if (!username) {
    return { valid: false, username: "", message: "Username is required." };
  }
  if (username.length < 3 || username.length > 24) {
    return {
      valid: false,
      username,
      message: "Username must be between 3 and 24 characters.",
    };
  }
  if (!USERNAME_REGEX.test(username)) {
    return {
      valid: false,
      username,
      message: "Username may only contain lowercase letters, numbers, and underscores.",
    };
  }
  if (RESERVED_USERNAMES.has(username)) {
    return {
      valid: false,
      username,
      message: "This username is reserved. Please choose another.",
    };
  }
  return { valid: true, username, message: "" };
}

module.exports = {
  FRIEND_ID_PREFIX,
  FRIEND_ID_REGEX,
  USERNAME_REGEX,
  generateCandidateFriendId,
  generateUniqueFriendId,
  ensureUserHasFriendId,
  backfillMissingFriendIds,
  normalizeUsername,
  validateUsername,
};
