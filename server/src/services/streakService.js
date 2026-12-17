const Activity = require("../models/Activity");
const AssignmentProgress = require("../models/AssignmentProgress");
const QuizProgress = require("../models/QuizProgress");
const { NotificationPreference } = require("../models/NotificationPreference");
const { calculateStreaks } = require("../utils/streakUtils");
const { normalizeTimeZone, isValidTimeZone } = require("../utils/notificationTimeUtils");

const ELIGIBLE_ACTIVITY_TYPES = ["stop_completed", "quiz_passed"];

/**
 * Resolves the user's IANA timezone:
 * 1. Explicit valid `requestedTz` (e.g., from browser `?tz=...`)
 * 2. Saved `NotificationPreference.timezone`
 * 3. Fallback `"UTC"`
 */
async function resolveUserTimeZone(userId, requestedTz) {
  if (requestedTz && isValidTimeZone(requestedTz)) {
    return normalizeTimeZone(requestedTz);
  }
  if (userId) {
    const pref = await NotificationPreference.findOne({ userId })
      .select("timezone")
      .lean();
    if (pref?.timezone && isValidTimeZone(pref.timezone)) {
      return normalizeTimeZone(pref.timezone);
    }
  }
  return "UTC";
}

/**
 * Single authoritative backend learning streak calculation used by:
 * - Main Dashboard (`GET /api/activity/streak`, `GET /api/activity`)
 * - DevOps Arena (`GET /api/arena/dashboard`, `GET /api/arena/profile/:userId`)
 * - Friends public profiles (`GET /api/friends/users/:identifier`)
 * - Achievement evaluation (`Consistency King`)
 *
 * Counts ONLY genuine completed learning activities (module/stop completions,
 * assignment completions, passed quizzes, and verified learning XP events).
 * Excludes logins, dashboard visits, `lesson_viewed`, and `animation_finished`.
 */
async function getUserLearningStreak(userId, requestedTz, referenceNow = new Date()) {
  const [timezone, activities, completedAssignments, passedQuizzes] =
    await Promise.all([
      resolveUserTimeZone(userId, requestedTz),
      Activity.find({
        userId,
        type: { $in: ELIGIBLE_ACTIVITY_TYPES },
      })
        .select("createdAt")
        .lean(),
      AssignmentProgress.find({
        userId,
        status: "completed",
        completedAt: { $ne: null },
      })
        .select("completedAt")
        .lean(),
      QuizProgress.find({
        userId,
        hasPassed: true,
        firstPassedAt: { $ne: null },
      })
        .select("firstPassedAt")
        .lean(),
    ]);

  const timestamps = [
    ...activities.map((a) => a.createdAt),
    ...completedAssignments.map((a) => a.completedAt),
    ...passedQuizzes.map((q) => q.firstPassedAt),
  ].filter(Boolean);

  const result = calculateStreaks(timestamps, timezone, referenceNow);

  return {
    ...result,
    lastLearningDate: result.lastActiveDate,
    timezone,
    timeZone: timezone,
  };
}

module.exports = {
  ELIGIBLE_ACTIVITY_TYPES,
  resolveUserTimeZone,
  getUserLearningStreak,
};
