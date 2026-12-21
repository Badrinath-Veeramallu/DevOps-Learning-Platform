const express = require("express");
const http = require("http");
const cors = require("cors");
require("dotenv").config();

const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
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

app.use(cors());
app.use(express.json());

// Routes
app.use("/api/auth", authRoutes);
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
  res.status(200).json({
    success: true,
    message: "DevOps Learning Platform API is running",
  });
});

async function startServer() {
  if (
    process.env.NODE_ENV === "production" &&
    (!process.env.JWT_SECRET || !process.env.JWT_SECRET.trim())
  ) {
    throw new Error(
      "FATAL: JWT_SECRET environment variable must be configured in production."
    );
  }

  await connectDB();

  // Ensure additive indexes exist in deployment
  try {
    const User = require("./models/User");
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

  // Run legacy user migrations in background so HTTP binds immediately
  setImmediate(async () => {
    try {
      const User = require("./models/User");
      const { backfillMissingFriendIds } = require("./utils/friendIdGenerator");
      const { ensureDefaultAchievements } = require("./services/arenaService");
      await User.updateMany(
        { isEmailVerified: { $exists: false } },
        { $set: { isEmailVerified: true } }
      );
      await backfillMissingFriendIds(User);
      await ensureDefaultAchievements();
    } catch (migErr) {
      console.error("Background migration error:", migErr);
    }
  });
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
