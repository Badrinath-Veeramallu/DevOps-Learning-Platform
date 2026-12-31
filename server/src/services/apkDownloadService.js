const crypto = require("crypto");
const DownloadToken = require("../models/DownloadToken");
const { getUrlExpirySeconds } = require("./apkStorageService");

const DEFAULT_EXPIRY_HOURS = 72;
const MAX_CREATE_ATTEMPTS = 3;
const inFlightByEmail = new Map();

function isValidRawCredential(rawValue) {
  return (
    typeof rawValue === "string" &&
    rawValue.length >= 20 &&
    rawValue.length <= 200
  );
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

async function withEmailMutex(normalizedEmail, taskFn) {
  const prev = inFlightByEmail.get(normalizedEmail) || Promise.resolve();
  let releaseNext;
  const current = new Promise((resolve) => {
    releaseNext = resolve;
  });
  const chained = prev.then(() => current);
  inFlightByEmail.set(normalizedEmail, chained);

  await prev;
  try {
    return await taskFn();
  } finally {
    releaseNext();
    if (inFlightByEmail.get(normalizedEmail) === chained) {
      inFlightByEmail.delete(normalizedEmail);
    }
  }
}

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function getExpiryHours() {
  const configured = Number(process.env.APK_INVITATION_TTL_HOURS);

  if (!Number.isFinite(configured) || configured <= 0) {
    return DEFAULT_EXPIRY_HOURS;
  }

  return configured;
}

function isInvitationUniqueConflict(err) {
  if (!err || err.code !== 11000) return false;
  const keyPattern = err.keyPattern || {};
  const msg = String(err.message || "");
  if (keyPattern.downloadTicketHash || msg.includes("downloadTicketHash")) {
    return false;
  }
  if (
    keyPattern.email ||
    keyPattern.tokenHash ||
    msg.includes("unique_active_download_token_per_email") ||
    msg.includes("tokenHash")
  ) {
    return true;
  }
  // Fall back to conflict only when MongoDB didn't report a different index name.
  return Object.keys(keyPattern).length === 0 && !msg.includes("index:");
}

/**
 * Creates a new invitation atomically per normalized email.
 * Only the hash is stored in MongoDB.
 * The raw token is returned once for the invitation email.
 */
async function createDownloadInvitation({
  email,
  apkVersion,
  createdBy = null,
}) {
  const normalizedEmail = normalizeEmail(email);
  const version = String(apkVersion || "").trim();

  if (!normalizedEmail || !version) {
    throw new Error("Email and APK version are required.");
  }

  return withEmailMutex(normalizedEmail, async () => {
    for (let attempt = 1; attempt <= MAX_CREATE_ATTEMPTS; attempt += 1) {
      // Invalidate any previous outstanding invitations.
      await revokeActiveInvitations(normalizedEmail, "superseded");

      const rawToken = crypto.randomBytes(32).toString("base64url");
      const tokenHash = hashToken(rawToken);
      const expiresAt = new Date(
        Date.now() + getExpiryHours() * 60 * 60 * 1000
      );

      try {
        const created = await DownloadToken.create({
          email: normalizedEmail,
          tokenHash,
          status: "active",
          apkVersion: version,
          expiresAt,
          sentAt: new Date(),
          createdBy,
        });

        return {
          id: created._id,
          token: rawToken,
          tokenHash,
          expiresAt,
          apkVersion: version,
        };
      } catch (err) {
        if (isInvitationUniqueConflict(err) && attempt < MAX_CREATE_ATTEMPTS) {
          continue;
        }
        if (isInvitationUniqueConflict(err)) {
          const conflictError = new Error(
            "Unable to create a unique active APK invitation due to concurrent updates."
          );
          conflictError.code = "INVITATION_CONFLICT";
          conflictError.statusCode = 409;
          throw conflictError;
        }
        throw err;
      }
    }

    throw new Error("Failed to create download invitation.");
  });
}

/**
 * Revokes all active invitations (and any unconsumed short download tickets) for an email address.
 */
async function revokeActiveInvitations(email, reason = "revoked") {
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail) {
    return { modifiedCount: 0 };
  }

  const now = new Date();
  const cleanReason = String(reason).slice(0, 100);

  const activeResult = await DownloadToken.updateMany(
    {
      email: normalizedEmail,
      status: "active",
    },
    {
      $set: {
        status: "revoked",
        revokedAt: now,
        revokeReason: cleanReason,
      },
    }
  );

  // Also invalidate any redeemed invitation whose one-time download ticket has not been consumed yet.
  await DownloadToken.updateMany(
    {
      email: normalizedEmail,
      status: "redeemed",
      downloadedAt: null,
    },
    {
      $set: {
        status: "revoked",
        revokedAt: now,
        revokeReason: cleanReason,
      },
    }
  );

  return activeResult;
}

/**
 * Revokes only the exact active invitation identified by document ID or token hash.
 */
async function revokeInvitation({ invitationId = null, tokenHash = null } = {}, reason = "revoked") {
  const filter = { status: "active" };
  if (invitationId) {
    filter._id = invitationId;
  } else if (tokenHash) {
    filter.tokenHash = tokenHash;
  } else {
    return { modifiedCount: 0 };
  }

  const updated = await DownloadToken.findOneAndUpdate(
    filter,
    {
      $set: {
        status: "revoked",
        revokedAt: new Date(),
        revokeReason: String(reason).slice(0, 100),
      },
    },
    { new: true }
  );

  return { modifiedCount: updated ? 1 : 0 };
}

/**
 * Marks a specific active or just-redeemed invitation as revoked for audit accuracy.
 */
async function markInvitationRevoked(tokenId, reason = "tester_revoked") {
  if (!tokenId) return null;
  return DownloadToken.findOneAndUpdate(
    { _id: tokenId, status: { $in: ["active", "redeemed"] } },
    {
      $set: {
        status: "revoked",
        revokedAt: new Date(),
        revokeReason: String(reason).slice(0, 100),
      },
    },
    { new: true }
  );
}

/**
 * Atomically redeems an invitation and issues a short single-use download ticket.
 * Only one request can successfully change an active token to redeemed.
 * Returns null for invalid, expired, revoked, or already-used tokens.
 */
async function redeemDownloadInvitation(rawToken) {
  if (!isValidRawCredential(rawToken)) {
    return null;
  }

  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const downloadTicket = crypto.randomBytes(24).toString("base64url");
  const downloadTicketHash = hashToken(downloadTicket);
  const downloadTtlSeconds = getUrlExpirySeconds();
  const downloadTicketExpiresAt = new Date(now.getTime() + downloadTtlSeconds * 1000);

  const updated = await DownloadToken.findOneAndUpdate(
    {
      tokenHash,
      status: "active",
      expiresAt: { $gt: now },
    },
    {
      $set: {
        status: "redeemed",
        redeemedAt: now,
        downloadTicketHash,
        downloadTicketExpiresAt,
        downloadedAt: null,
      },
    },
    {
      new: true,
    }
  );

  if (!updated) {
    return null;
  }

  const record = typeof updated.toObject === "function" ? updated.toObject() : { ...updated };
  return {
    ...record,
    downloadTicket,
    downloadTicketExpiresAt,
    downloadExpiresInSeconds: downloadTtlSeconds,
  };
}

async function getInvitationByToken(rawToken) {
  if (!isValidRawCredential(rawToken)) {
    return null;
  }

  return DownloadToken.findOne({ tokenHash: hashToken(rawToken) })
    .select("email status expiresAt apkVersion")
    .lean();
}

async function getInvitationByDownloadTicket(rawTicket) {
  if (!isValidRawCredential(rawTicket)) {
    return null;
  }

  return DownloadToken.findOne({ downloadTicketHash: hashToken(rawTicket) })
    .select("email status expiresAt downloadTicketExpiresAt downloadedAt apkVersion")
    .lean();
}

/**
 * Atomically consumes a redeemed download ticket so each issued download link
 * streams the private APK strictly once.
 */
async function consumeDownloadTicket(rawTicket) {
  if (!isValidRawCredential(rawTicket)) {
    return null;
  }

  const now = new Date();
  return DownloadToken.findOneAndUpdate(
    {
      downloadTicketHash: hashToken(rawTicket),
      status: "redeemed",
      downloadedAt: null,
      downloadTicketExpiresAt: { $gt: now },
    },
    {
      $set: {
        downloadedAt: now,
      },
    },
    { new: true }
  );
}

module.exports = {
  createDownloadInvitation,
  revokeActiveInvitations,
  revokeInvitation,
  markInvitationRevoked,
  redeemDownloadInvitation,
  getInvitationByToken,
  getInvitationByDownloadTicket,
  consumeDownloadTicket,
  hashToken,
  normalizeEmail,
};
