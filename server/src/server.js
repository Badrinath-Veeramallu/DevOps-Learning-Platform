const express = require("express");
const http = require("http");
const path = require("path");
const fs = require("fs");
const cors = require("cors");
const mongoose = require("mongoose");
require("dotenv").config();

const connectDB = require("./config/db");
const { getDatabaseHealth } = require("./config/db");
const { loadSecretsFromAws } = require("./config/secretsManager");
const { getAuthMode, validateAuthModeConfig } = require("./config/authMode");
const {
  buildCorsOptions,
  corsErrorHandler,
  resolveAllowedOrigins,
} = require("./config/corsConfig");
const authRoutes = require("./routes/authRoutes");
const mobileAuthRoutes = require("./routes/mobileAuthRoutes");
const progressRoutes = require("./routes/progressRoutes");
const activityRoutes = require("./routes/activityRoutes");
const quizRoutes = require("./routes/quizRoutes");
const assignmentRoutes = require("./routes/assignmentRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const friendsRoutes = require("./routes/friendsRoutes");
const arenaRoutes = require("./routes/arenaRoutes");
const battleRoutes = require("./routes/battleRoutes");
const learningPointsRoutes = require("./routes/learningPointsRoutes");
const { initSocketServer } = require("./socket/socketServer");
const { startNotificationScheduler } = require("./services/notificationScheduler");

const app = express();
const PORT = process.env.PORT || 5000;

// Render terminates TLS at a single reverse proxy hop; trust 1 hop so req.ip
// reflects the real client IP without blindly trusting spoofed X-Forwarded-For chains.
app.set("trust proxy", 1);
app.disable("x-powered-by");

// Baseline HTTP security headers without external dependencies
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (
    process.env.NODE_ENV === "production" &&
    (req.secure || req.headers["x-forwarded-proto"] === "https")
  ) {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  if (req.path.startsWith("/api/auth")) {
    res.setHeader("Cache-Control", "no-store");
  }
  return next();
});

let cachedCorsKey = null;
let cachedCorsMiddleware = null;

function dynamicCorsMiddleware(req, res, next) {
  const key = `${process.env.NODE_ENV || ""}::${process.env.CORS_ORIGINS || ""}`;
  if (!cachedCorsMiddleware || cachedCorsKey !== key) {
    cachedCorsKey = key;
    cachedCorsMiddleware = cors(buildCorsOptions());
  }
  return cachedCorsMiddleware(req, res, next);
}

app.use(dynamicCorsMiddleware);
app.use(corsErrorHandler);
app.use(express.json({ limit: "256kb" }));
app.use(express.urlencoded({ extended: false, limit: "64kb" }));

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/mobile/auth", mobileAuthRoutes);
app.use("/api/progress", progressRoutes);
app.use("/api/activity", activityRoutes);
app.use("/api/quiz", quizRoutes);
app.use("/api/assignments", assignmentRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/friends", friendsRoutes);
app.use("/api/arena", arenaRoutes);
app.use("/api/battles", battleRoutes);
app.use("/api/learning-points", learningPointsRoutes);

app.get("/api/health", (req, res) => {
  const dbHealth = getDatabaseHealth();
  res.status(200).json({
    success: true,
    status: dbHealth.connected ? "ok" : "degraded",
    db: dbHealth.status,
    uptimeSeconds: Math.floor(process.uptime()),
    message: "DevOps Learning Platform API is running",
  });
});

app.get("/api/health/ready", (req, res) => {
  const dbHealth = getDatabaseHealth();
  const statusCode = dbHealth.connected ? 200 : 503;
  res.status(statusCode).json({
    success: dbHealth.connected,
    status: dbHealth.connected ? "ok" : "degraded",
    db: dbHealth.status,
    uptimeSeconds: Math.floor(process.uptime()),
  });
});

// Return JSON 404 for unknown API paths so they never fall through to SPA HTML
app.use("/api", (req, res) => {
  return res.status(404).json({
    success: false,
    message: "API endpoint not found.",
  });
});

function resolveFrontendDistDir() {
  const candidates = [
    process.env.FRONTEND_DIST_DIR,
    path.resolve(__dirname, "../public"),
    path.resolve(__dirname, "../../web/dist"),
  ].filter(Boolean);

  for (const dir of candidates) {
    const resolved = path.resolve(dir);
    if (fs.existsSync(path.join(resolved, "index.html"))) {
      return resolved;
    }
  }
  return null;
}

const shouldServeFrontend =
  process.env.NODE_ENV !== "test" || process.env.ENABLE_STATIC_IN_TEST === "true";
const frontendDistDir = shouldServeFrontend ? resolveFrontendDistDir() : null;

if (frontendDistDir) {
  const frontendIndexPath = path.join(frontendDistDir, "index.html");
  app.use(
    express.static(frontendDistDir, {
      index: false,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith(".html")) {
          res.setHeader("Cache-Control", "no-cache");
        } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        }
      },
    })
  );

  // React Router SPA fallback (never intercept /api, /socket.io, or missing hashed /assets/)
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    if (
      req.path === "/api" ||
      req.path.startsWith("/api/") ||
      req.path.startsWith("/socket.io") ||
      req.path.startsWith("/assets/")
    ) {
      return next();
    }
    res.setHeader("Cache-Control", "no-cache");
    return res.sendFile(frontendIndexPath);
  });
}

// Safe global error handler (prevents leaking stack traces or malformed JSON parse internals)
app.use((err, req, res, next) => {
  if (!err) return next();
  if (err.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      message: "Request payload too large.",
    });
  }
  if (err.type === "entity.parse.failed" || err instanceof SyntaxError) {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON request body.",
    });
  }
  console.error("[Server] Unhandled error:", err);
  return res.status(500).json({
    success: false,
    message: "Internal server error.",
  });
});

async function startServer() {
  await loadSecretsFromAws();
  validateAuthModeConfig();
  console.log(`[AuthMode] Active authentication mode: ${getAuthMode()}`);

  if (
    process.env.NODE_ENV === "production" &&
    (!process.env.JWT_SECRET || !process.env.JWT_SECRET.trim())
  ) {
    throw new Error(
      "FATAL: JWT_SECRET environment variable must be configured in production."
    );
  }
  if (
    process.env.NODE_ENV === "production" &&
    resolveAllowedOrigins().length === 0
  ) {
    console.warn(
      "[CORS] CORS_ORIGINS is unset or empty in production; browser cross-origin requests will be rejected."
    );
  }

  await connectDB();

  // Ensure additive indexes exist in deployment
  try {
    const User = require("./models/User");
    const ApprovedTester = require("./models/ApprovedTester");
    const OtpVerification = require("./models/OtpVerification");
    const RevokedToken = require("./models/RevokedToken");
    const Friendship = require("./models/Friendship");
    const Block = require("./models/Block");
    const Achievement = require("./models/Achievement");
    const UserAchievement = require("./models/UserAchievement");
    const { LearningPointTransaction } = require("./models/LearningPointTransaction");
    const { AssignmentAssistanceUnlock } = require("./models/AssignmentAssistanceUnlock");
    const { ArenaActivity } = require("./models/ArenaActivity");
    const { Battle } = require("./models/Battle");
    const BattleSubmission = require("./models/BattleSubmission");
    const BattleRating = require("./models/BattleRating");
    const QuizAttempt = require("./models/QuizAttempt");
    const { NotificationPreference } = require("./models/NotificationPreference");
    const DeviceToken = require("./models/DeviceToken");
    const { NotificationRecord } = require("./models/NotificationRecord");
    const SchedulerLock = require("./models/SchedulerLock");
    await Promise.all([
      User.createIndexes(),
      ApprovedTester.createIndexes(),
      OtpVerification.createIndexes(),
      RevokedToken.createIndexes(),
      Friendship.createIndexes(),
      Block.createIndexes(),
      Achievement.createIndexes(),
      UserAchievement.createIndexes(),
      LearningPointTransaction.createIndexes(),
      AssignmentAssistanceUnlock.createIndexes(),
      ArenaActivity.createIndexes(),
      Battle.createIndexes(),
      BattleSubmission.createIndexes(),
      BattleRating.createIndexes(),
      QuizAttempt.createIndexes(),
      NotificationPreference.createIndexes(),
      DeviceToken.createIndexes(),
      NotificationRecord.createIndexes(),
      SchedulerLock.createIndexes(),
    ]);
  } catch (idxErr) {
    console.error("Index initialization error:", idxErr);
  }

  startNotificationScheduler();

  const httpServer = http.createServer(app);
  initSocketServer(httpServer);

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });

  let shuttingDown = false;
  const gracefulShutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[Server] Received ${signal}; closing HTTP and database connections.`);
    httpServer.close(async () => {
      try {
        await mongoose.connection.close(false);
      } catch (closeErr) {
        console.error("[Server] Error closing MongoDB connection:", closeErr.message);
      }
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
  process.on("SIGINT", () => gracefulShutdown("SIGINT"));
  process.on("unhandledRejection", (reason) => {
    console.error("[Server] Unhandled promise rejection:", reason);
  });

  // Run legacy user migrations and seed approved testers in background so HTTP binds immediately
  setImmediate(async () => {
    try {
      const User = require("./models/User");
      const { backfillMissingFriendIds } = require("./utils/friendIdGenerator");
      const { ensureDefaultAchievements } = require("./services/arenaService");
      const { seedApprovedTestersFromEnv } = require("./utils/seedApprovedTesters");
      await User.updateMany(
        { isEmailVerified: { $exists: false } },
        { $set: { isEmailVerified: true } }
      );
      await backfillMissingFriendIds(User);
      await ensureDefaultAchievements();
      await seedApprovedTestersFromEnv();
    } catch (migErr) {
      console.error("Background migration error:", migErr);
    }
  });
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
