const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const RevokedToken = require("../models/RevokedToken");

const MAX_REVOKED_CACHE = 10000;
const DEFAULT_FALLBACK_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const revokedHashCache = new Map();

// Tracks whether MongoDB was observed connected in this process so a mid-run
// disconnect cannot silently fall open outside offline unit-test mocks.
let observedDbConnection = false;

class RevocationStoreError extends Error {
  constructor(message) {
    super(message);
    this.name = "RevocationStoreError";
    this.code = "REVOCATION_STORE_UNAVAILABLE";
    this.statusCode = 503;
  }
}

function hashToken(rawToken) {
  return crypto.createHash("sha256").update(String(rawToken)).digest("hex");
}

function pruneRevokedCache(now = Date.now()) {
  for (const [hash, expiresAtMs] of revokedHashCache.entries()) {
    if (now > expiresAtMs) {
      revokedHashCache.delete(hash);
    }
  }
  if (revokedHashCache.size > MAX_REVOKED_CACHE) {
    const overflow = revokedHashCache.size - MAX_REVOKED_CACHE;
    let removed = 0;
    for (const hash of revokedHashCache.keys()) {
      revokedHashCache.delete(hash);
      removed += 1;
      if (removed >= overflow) break;
    }
  }
}

function markPersistentStoreActive() {
  observedDbConnection = true;
}

function getDbConnectionStatus() {
  const readyState = mongoose.connection ? mongoose.connection.readyState : 0;
  if (readyState === 1) {
    observedDbConnection = true;
  }
  return {
    readyState,
    isConnected: readyState === 1,
    requirePersistentStore: observedDbConnection,
  };
}

function isTokenRevokedInMemory(rawToken) {
  if (!rawToken || typeof rawToken !== "string") return false;
  pruneRevokedCache();
  const tokenHash = hashToken(rawToken.trim());
  const cachedExp = revokedHashCache.get(tokenHash);
  return Boolean(cachedExp && Date.now() <= cachedExp);
}

async function revokeToken(rawToken, { userId = null, expEpochSec = null } = {}) {
  if (!rawToken || typeof rawToken !== "string") return false;
  pruneRevokedCache();

  const cleanToken = rawToken.trim();
  const tokenHash = hashToken(cleanToken);

  let resolvedExpSec = expEpochSec;
  if (typeof resolvedExpSec !== "number" || !Number.isFinite(resolvedExpSec)) {
    try {
      const decoded = jwt.decode(cleanToken);
      if (decoded && typeof decoded.exp === "number" && Number.isFinite(decoded.exp)) {
        resolvedExpSec = decoded.exp;
      }
    } catch {
      // Fallback TTL handled below
    }
  }

  const expiresAtMs =
    typeof resolvedExpSec === "number" && Number.isFinite(resolvedExpSec)
      ? resolvedExpSec * 1000
      : Date.now() + DEFAULT_FALLBACK_TTL_MS;
  const expiresAt = new Date(Math.max(expiresAtMs, Date.now() + 1000));

  // Populate in-memory cache synchronously BEFORE any await so concurrent requests
  // racing against logout are rejected immediately within this process.
  revokedHashCache.set(tokenHash, expiresAt.getTime());

  const { isConnected, requirePersistentStore } = getDbConnectionStatus();
  if (!isConnected) {
    if (requirePersistentStore) {
      throw new RevocationStoreError(
        "Authentication revocation store is temporarily unavailable."
      );
    }
    return { tokenHash, persisted: false };
  }

  try {
    await RevokedToken.findOneAndUpdate(
      { tokenHash },
      {
        $setOnInsert: {
          tokenHash,
          ...(userId ? { userId } : {}),
          expiresAt,
        },
      },
      { upsert: true }
    );
    return { tokenHash, persisted: true };
  } catch (err) {
    if (err && err.code === 11000) {
      return { tokenHash, persisted: true };
    }
    console.error("[Auth] Failed to persist revoked token:", err.message);
    throw new RevocationStoreError(
      "Authentication revocation store is temporarily unavailable."
    );
  }
}

async function isTokenRevoked(rawToken) {
  if (!rawToken || typeof rawToken !== "string") return false;
  if (isTokenRevokedInMemory(rawToken)) {
    return true;
  }

  const tokenHash = hashToken(rawToken.trim());
  const { isConnected, requirePersistentStore } = getDbConnectionStatus();
  if (!isConnected) {
    if (requirePersistentStore) {
      throw new RevocationStoreError(
        "Authentication revocation store is temporarily unavailable."
      );
    }
    return false;
  }

  try {
    let record;
    const query = RevokedToken.findOne({
      tokenHash,
      expiresAt: { $gt: new Date() },
    });
    if (query && typeof query.select === "function") {
      record = await query.select("expiresAt").lean();
    } else {
      record = await query;
    }

    if (record) {
      const expMs = record.expiresAt
        ? new Date(record.expiresAt).getTime()
        : Date.now() + DEFAULT_FALLBACK_TTL_MS;
      revokedHashCache.set(tokenHash, expMs);
      pruneRevokedCache();
      return true;
    }
    return false;
  } catch (err) {
    console.error("[Auth] Failed to check token revocation store:", err.message);
    throw new RevocationStoreError(
      "Authentication revocation store is temporarily unavailable."
    );
  }
}

function resetRevocationStateForTests({ resetDbObserved = true } = {}) {
  revokedHashCache.clear();
  if (resetDbObserved) {
    observedDbConnection = false;
  }
}

module.exports = {
  RevocationStoreError,
  hashToken,
  revokeToken,
  isTokenRevoked,
  isTokenRevokedInMemory,
  markPersistentStoreActive,
  clearRevokedCacheForTests: () => resetRevocationStateForTests({ resetDbObserved: false }),
  resetRevocationStateForTests,
};
