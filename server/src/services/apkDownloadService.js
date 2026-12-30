const crypto = require("crypto");
const DownloadToken = require("../models/DownloadToken");

const DEFAULT_EXPIRY_HOURS = 72;
const MAX_CREATE_ATTEMPTS = 3;
const inFlightByEmail = new Map();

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
        if (err && err.code === 11000 && attempt < MAX_CREATE_ATTEMPTS) {
          continue;
        }
        if (err && err.code === 11000) {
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
 * Revokes all active invitations for an email address.
 */
async function revokeActiveInvitations(email, reason = "revoked") {
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail) {
    return { modifiedCount: 0 };
  }

  return DownloadToken.updateMany(
    {
      email: normalizedEmail,
      status: "active",
    },
    {
      $set: {
        status: "revoked",
        revokedAt: new Date(),
        revokeReason: String(reason).slice(0, 100),
      },
    }
  );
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
 * Atomically redeems an invitation.
 * Only one request can successfully change an active token to redeemed.
 * Returns null for invalid, expired, revoked, or already-used tokens.
 */
async function redeemDownloadInvitation(rawToken) {
  if (
    typeof rawToken !== "string" ||
    rawToken.length < 20 ||
    rawToken.length > 200
  ) {
    return null;
  }

  const tokenHash = hashToken(rawToken);
  const now = new Date();

  return DownloadToken.findOneAndUpdate(
    {
      tokenHash,
      status: "active",
      expiresAt: { $gt: now },
    },
    {
      $set: {
        status: "redeemed",
        redeemedAt: now,
      },
    },
    {
      new: true,
    }
  );
}

async function getInvitationByToken(rawToken) {
  if (
    typeof rawToken !== "string" ||
    rawToken.length < 20 ||
    rawToken.length > 200
  ) {
    return null;
  }

  return DownloadToken.findOne({ tokenHash: hashToken(rawToken) })
    .select("email status expiresAt apkVersion")
    .lean();
}

module.exports = {
  createDownloadInvitation,
  revokeActiveInvitations,
  revokeInvitation,
  markInvitationRevoked,
  redeemDownloadInvitation,
  getInvitationByToken,
  hashToken,
  normalizeEmail,
};
