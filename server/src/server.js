const express = require("express");
const cors = require("cors");
require("dotenv").config();

const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const progressRoutes = require("./routes/progressRoutes");
const activityRoutes = require("./routes/activityRoutes");
const quizRoutes = require("./routes/quizRoutes");
const assignmentRoutes = require("./routes/assignmentRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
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

  // Ensure legacy accounts created before OTP was introduced are preserved as verified
  try {
    const User = require("./models/User");
    await User.updateMany(
      { isEmailVerified: { $exists: false } },
      { $set: { isEmailVerified: true } }
    );
  } catch (migErr) {
    console.error("Migration error preserving legacy users:", migErr);
  }

  // Ensure additive indexes exist in deployment
  try {
    const QuizAttempt = require("./models/QuizAttempt");
    const { NotificationPreference } = require("./models/NotificationPreference");
    const DeviceToken = require("./models/DeviceToken");
    const { NotificationRecord } = require("./models/NotificationRecord");
    const SchedulerLock = require("./models/SchedulerLock");
    await Promise.all([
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

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
