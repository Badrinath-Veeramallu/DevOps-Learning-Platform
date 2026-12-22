const DEFAULT_DEV_CORS_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
];

/**
 * Strictly validates and normalizes a single CORS origin string.
 * Rejects wildcards, non-HTTP(S) schemes, credentials, paths, queries, fragments,
 * and arbitrary malformed values. Returns canonical `protocol//host[:port]` or null.
 */
function parseStrictOrigin(rawOrigin) {
  if (typeof rawOrigin !== "string") return null;
  const trimmed = rawOrigin.trim();
  if (!trimmed || trimmed === "*" || trimmed.includes("*")) {
    return null;
  }
  // Must not contain whitespace inside
  if (/\s/.test(trimmed)) {
    return null;
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return null;
  }
  if (parsed.username || parsed.password) {
    return null;
  }
  if (parsed.pathname !== "/" || parsed.search || parsed.hash) {
    return null;
  }
  // Require exact canonical origin format (reject e.g. trailing slash or extra syntax)
  if (parsed.origin !== trimmed) {
    return null;
  }
  return parsed.origin;
}

/**
 * Resolves the allowed CORS origins from environment configuration.
 * - Parses comma-separated `CORS_ORIGINS`, trimming whitespace and rejecting malformed/wildcard values.
 * - In production (`NODE_ENV === "production"`), if `CORS_ORIGINS` is missing/empty or has zero valid
 *   entries, fails closed with an empty allowlist `[]` rather than allowing `*`.
 * - Outside production, uses validated `CORS_ORIGINS` if provided, or falls back to local Vite dev origins.
 */
function resolveAllowedOrigins(env = process.env) {
  const isProduction = String(env.NODE_ENV || "").toLowerCase() === "production";
  const rawConfigured = typeof env.CORS_ORIGINS === "string" ? env.CORS_ORIGINS.trim() : "";

  if (!rawConfigured) {
    if (isProduction) {
      return [];
    }
    return [...DEFAULT_DEV_CORS_ORIGINS];
  }

  const valid = [];
  const seen = new Set();
  for (const part of rawConfigured.split(",")) {
    const normalized = parseStrictOrigin(part);
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      valid.push(normalized);
    }
  }

  if (!isProduction) {
    for (const devOrigin of DEFAULT_DEV_CORS_ORIGINS) {
      if (!seen.has(devOrigin)) {
        seen.add(devOrigin);
        valid.push(devOrigin);
      }
    }
  }

  return valid;
}

function isLocalDevOrigin(origin) {
  try {
    const parsed = new URL(origin);
    return (
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    );
  } catch {
    return false;
  }
}

/**
 * Creates a `cors` origin validator callback backed by `resolveAllowedOrigins(env)`.
 * Requests without an `Origin` header (native Flutter, mobile, curl, server-to-server)
 * are allowed to proceed cleanly; browser requests with an `Origin` must match exactly.
 */
function createCorsOriginValidator(env = process.env) {
  const isProduction = String(env.NODE_ENV || "").toLowerCase() === "production";
  const allowedOrigins = resolveAllowedOrigins(env);
  const allowedSet = new Set(allowedOrigins);

  return function validateCorsOrigin(origin, callback) {
    // Allow non-browser / native API clients that do not send an Origin header
    if (origin === undefined) {
      return callback(null, true);
    }

    const normalizedRequestOrigin = parseStrictOrigin(origin);
    if (
      normalizedRequestOrigin &&
      (allowedSet.has(normalizedRequestOrigin) ||
        (!isProduction && isLocalDevOrigin(normalizedRequestOrigin)))
    ) {
      return callback(null, true);
    }

    const err = new Error("Origin is not permitted by CORS policy.");
    err.statusCode = 403;
    err.code = "CORS_ORIGIN_DENIED";
    return callback(err);
  };
}

/**
 * Builds the strict Express `cors` options object.
 */
function buildCorsOptions(env = process.env) {
  return {
    origin: createCorsOriginValidator(env),
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: false,
    maxAge: 600,
    optionsSuccessStatus: 204,
  };
}

/**
 * Rejects malformed or unapproved browser origins with HTTP 403 without leaking stack traces.
 */
function corsErrorHandler(err, req, res, next) {
  if (err && err.code === "CORS_ORIGIN_DENIED") {
    return res.status(403).json({
      success: false,
      errorCode: "CORS_ORIGIN_DENIED",
      message: "Origin is not permitted by CORS policy.",
    });
  }
  return next(err);
}

module.exports = {
  DEFAULT_DEV_CORS_ORIGINS,
  parseStrictOrigin,
  resolveAllowedOrigins,
  createCorsOriginValidator,
  buildCorsOptions,
  corsErrorHandler,
};
