const crypto = require("crypto");

/**
 * Authentication mode configuration and cryptographic client verification.
 *
 * AUTH_MODE:
 * - "invite_only": Public web registration and web Google Sign-In are disabled;
 *   only approved testers and admins may authenticate on web. Never relies on
 *   spoofable Origin/Referer/Sec-Fetch/User-Agent headers as a security boundary.
 * - "normal": Standard email/password registration, login, and Google Sign-In.
 */

const VALID_AUTH_MODES = new Set(["normal", "invite_only"]);
const MOBILE_ATTESTATION_WINDOW_MS = 5 * 60 * 1000;
const MAX_REPLAY_CACHE_SIZE = 5000;
const seenAttestationSignatures = new Map();

function pruneReplayCache(now) {
  for (const [sig, expiresAt] of seenAttestationSignatures.entries()) {
    if (now > expiresAt) {
      seenAttestationSignatures.delete(sig);
    }
  }
  if (seenAttestationSignatures.size > MAX_REPLAY_CACHE_SIZE) {
    const overflow = seenAttestationSignatures.size - MAX_REPLAY_CACHE_SIZE;
    let removed = 0;
    for (const key of seenAttestationSignatures.keys()) {
      seenAttestationSignatures.delete(key);
      removed += 1;
      if (removed >= overflow) break;
    }
  }
}

function getAuthMode(env = process.env) {
  const raw =
    env.AUTH_MODE === undefined || env.AUTH_MODE === null
      ? ""
      : String(env.AUTH_MODE).trim().toLowerCase();
  if (VALID_AUTH_MODES.has(raw)) {
    return raw;
  }
  // Never allow an invalid non-empty AUTH_MODE value to silently open public registration.
  if (raw !== "") {
    return "invite_only";
  }
  // In production, missing AUTH_MODE also fails closed to invite_only.
  if (String(env.NODE_ENV || "").trim().toLowerCase() === "production") {
    return "invite_only";
  }
  return "normal";
}

function isInviteOnlyMode(env = process.env) {
  return getAuthMode(env) === "invite_only";
}

/**
 * Validates AUTH_MODE configuration at startup so typos or invalid values
 * cannot silently disable invite-only enforcement.
 */
function validateAuthModeConfig(env = process.env) {
  const raw =
    env.AUTH_MODE === undefined || env.AUTH_MODE === null
      ? ""
      : String(env.AUTH_MODE).trim().toLowerCase();

  if (raw !== "" && !VALID_AUTH_MODES.has(raw)) {
    throw new Error(
      `FATAL: Invalid AUTH_MODE "${env.AUTH_MODE}". Allowed values are "normal" or "invite_only".`
    );
  }

  const isProd = String(env.NODE_ENV || "").trim().toLowerCase() === "production";
  if (isProd && raw === "") {
    console.warn(
      '[AuthMode] AUTH_MODE is unset in production; failing closed to "invite_only". Set AUTH_MODE explicitly in configuration.'
    );
  }

  return {
    authMode: getAuthMode(env),
    explicit: VALID_AUTH_MODES.has(raw),
  };
}

/**
 * Parses comma-separated Android OAuth Client IDs allowed to use Google Sign-In
 * during invite-only mode (verified via Google's signed `azp` ID token claim).
 */
function getAllowedAndroidGoogleClientIds(env = process.env) {
  const raw =
    typeof env.GOOGLE_ANDROID_CLIENT_IDS === "string"
      ? env.GOOGLE_ANDROID_CLIENT_IDS.trim()
      : "";
  if (!raw) return [];
  return raw
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
}

/**
 * Verifies an HMAC-SHA256 mobile attestation signature over
 * `${timestamp}:${method}:${path}` using `MOBILE_ATTESTATION_SECRET`.
 * Fails closed when `MOBILE_ATTESTATION_SECRET` is not configured.
 */
function verifyMobileClientAttestation(req, env = process.env) {
  const secret =
    typeof env.MOBILE_ATTESTATION_SECRET === "string"
      ? env.MOBILE_ATTESTATION_SECRET.trim()
      : "";
  if (!secret) {
    return { valid: false, reason: "MOBILE_ATTESTATION_NOT_CONFIGURED" };
  }

  const timestampHeader = req.headers["x-mobile-timestamp"];
  const signatureHeader = req.headers["x-mobile-signature"];

  if (
    typeof timestampHeader !== "string" ||
    typeof signatureHeader !== "string" ||
    !timestampHeader.trim() ||
    !signatureHeader.trim()
  ) {
    return { valid: false, reason: "MISSING_MOBILE_ATTESTATION" };
  }

  const ts = Number(timestampHeader.trim());
  if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > MOBILE_ATTESTATION_WINDOW_MS) {
    return { valid: false, reason: "EXPIRED_MOBILE_ATTESTATION" };
  }

  const method = String(req.method || "POST").toUpperCase();
  const path = String(req.originalUrl || req.url || "").split("?")[0];
  const expectedHex = crypto
    .createHmac("sha256", secret)
    .update(`${ts}:${method}:${path}`)
    .digest("hex");

  const providedHex = signatureHeader.trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(providedHex)) {
    return { valid: false, reason: "INVALID_MOBILE_ATTESTATION" };
  }

  const expectedBuf = Buffer.from(expectedHex, "hex");
  const providedBuf = Buffer.from(providedHex, "hex");
  if (expectedBuf.length !== providedBuf.length) {
    return { valid: false, reason: "INVALID_MOBILE_ATTESTATION" };
  }

  if (!crypto.timingSafeEqual(expectedBuf, providedBuf)) {
    return { valid: false, reason: "INVALID_MOBILE_ATTESTATION" };
  }

  const now = Date.now();
  pruneReplayCache(now);
  if (seenAttestationSignatures.has(providedHex)) {
    return { valid: false, reason: "REPLAYED_MOBILE_ATTESTATION" };
  }
  seenAttestationSignatures.set(providedHex, ts + MOBILE_ATTESTATION_WINDOW_MS);

  return { valid: true };
}

module.exports = {
  VALID_AUTH_MODES,
  getAuthMode,
  isInviteOnlyMode,
  validateAuthModeConfig,
  getAllowedAndroidGoogleClientIds,
  verifyMobileClientAttestation,
};
