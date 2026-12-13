/**
 * In-memory IP/route-based rate limiting middleware for sensitive endpoints.
 * Stores hit counts cleanly without external Redis dependencies.
 *
 * Production Note:
 * Counters live in per-process memory (bounded by MAX_TRACKED_KEYS + periodic TTL pruning).
 * In multi-instance horizontal deployments, counters are per-instance and reset on restart.
 */
const MAX_TRACKED_KEYS = 10000;

function normalizeIp(rawIp) {
  if (!rawIp || typeof rawIp !== "string") {
    return "unknown-ip";
  }
  const trimmed = rawIp.trim();
  // Normalize IPv4-mapped IPv6 addresses (e.g. ::ffff:127.0.0.1 -> 127.0.0.1)
  if (trimmed.startsWith("::ffff:")) {
    return trimmed.slice(7);
  }
  return trimmed;
}

function defaultKeyGenerator(req) {
  // Rely on Express req.ip (governed by app.set("trust proxy", 1)), never raw spoofable headers.
  return normalizeIp(
    req.ip || req.socket?.remoteAddress || req.connection?.remoteAddress
  );
}

function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  max = 10,
  message = "Too many requests, please try again later",
  keyGenerator = defaultKeyGenerator,
} = {}) {
  const store = new Map();

  function pruneExpired(now) {
    for (const [entryKey, entry] of store.entries()) {
      if (now > entry.resetTime) {
        store.delete(entryKey);
      }
    }
    // Bound worst-case memory if bombarded by distinct IPs
    if (store.size > MAX_TRACKED_KEYS) {
      const overflow = store.size - MAX_TRACKED_KEYS;
      let removed = 0;
      for (const entryKey of store.keys()) {
        store.delete(entryKey);
        removed += 1;
        if (removed >= overflow) break;
      }
    }
  }

  // Periodically evict expired entries even under low/moderate traffic;
  // .unref() ensures timers never keep test runners or shutting-down processes alive.
  const pruneIntervalMs = Math.max(30 * 1000, Math.min(windowMs, 10 * 60 * 1000));
  const cleanupTimer = setInterval(() => pruneExpired(Date.now()), pruneIntervalMs);
  if (typeof cleanupTimer.unref === "function") {
    cleanupTimer.unref();
  }

  const middleware = (req, res, next) => {
    // Only skip rate limiting when the server itself runs in NODE_ENV=test.
    // Never accept request headers (e.g. x-test-bypass) to bypass rate limits.
    if (process.env.NODE_ENV === "test") {
      return next();
    }

    const now = Date.now();
    if (store.size > MAX_TRACKED_KEYS) {
      pruneExpired(now);
    }

    const clientKey = keyGenerator(req);
    const key = `${req.baseUrl || ""}${req.path || ""}:${clientKey}`;
    const record = store.get(key);

    if (!record || now > record.resetTime) {
      store.set(key, {
        count: 1,
        resetTime: now + windowMs,
      });
      res.setHeader("X-RateLimit-Limit", String(max));
      res.setHeader("X-RateLimit-Remaining", String(Math.max(0, max - 1)));
      return next();
    }

    if (record.count >= max) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((record.resetTime - now) / 1000)
      );
      res.setHeader("Retry-After", String(retryAfterSec));
      res.setHeader("X-RateLimit-Limit", String(max));
      res.setHeader("X-RateLimit-Remaining", "0");
      return res.status(429).json({
        success: false,
        message: `${message}. Try again in ${retryAfterSec}s.`,
        retryAfter: retryAfterSec,
        retryAfterSeconds: retryAfterSec,
      });
    }

    record.count += 1;
    res.setHeader("X-RateLimit-Limit", String(max));
    res.setHeader(
      "X-RateLimit-Remaining",
      String(Math.max(0, max - record.count))
    );
    return next();
  };

  middleware._pruneExpired = pruneExpired;
  middleware._getStoreSize = () => store.size;
  return middleware;
}

module.exports = { createRateLimiter, normalizeIp, defaultKeyGenerator };
