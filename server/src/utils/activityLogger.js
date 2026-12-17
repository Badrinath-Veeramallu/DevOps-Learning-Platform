const mongoose = require("mongoose");
const Activity = require("../models/Activity");
const { NotificationPreference } = require("../models/NotificationPreference");
const { handleQualifyingActivity } = require("../services/notificationService");

/**
 * Triggers non-blocking notification evaluation (milestone pushes + daily suppression)
 * after qualifying activity persistence without risking the caller's request lifecycle.
 */
function triggerQualifyingActivityNotifications(
  userId,
  { now = new Date(), activityDate = null, handler = handleQualifyingActivity } = {}
) {
  if (!userId || typeof handler !== "function") return;
  // In isolated unit tests without an active MongoDB connection or stubbed NotificationPreference,
  // skip the default DB-backed handler so unrelated suites do not hit Mongoose buffer timeouts.
  if (
    handler === handleQualifyingActivity &&
    mongoose.connection.readyState !== 1 &&
    NotificationPreference.findOne === mongoose.Model.findOne
  ) {
    return;
  }
  Promise.resolve()
    .then(() => handler(userId, now, { activityDate }))
    .catch((err) => {
      console.error(
        "[Notifications] Failed to process qualifying activity:",
        err?.message || err
      );
    });
}

/**
 * Log an activity event for an authenticated user.
 *
 * @param {string|import('mongoose').Types.ObjectId} userId - User ID
 * @param {'stop_completed'|'lesson_viewed'|'animation_finished'|'quiz_passed'} type - Event type
 * @param {Object} meta - Additional metadata
 * @param {string} [meta.pathwayId='git'] - Pathway or topic ID
 * @param {string} meta.stopSlug - Stop ID, lesson slug, or quiz slug (e.g. 'aws-quiz')
 * @param {Date|number} [meta.timestamp] - Optional timestamp (defaults to now)
 * @param {boolean} [meta.skipNotifications=false] - Skip automatic notification evaluation (for batch loops)
 * @param {Function} [meta.notificationHandler] - Optional notification handler override for tests
 * @returns {Promise<Activity|null>} Newly created activity or null if deduplicated
 */
async function logActivity(userId, type, meta = {}) {
  try {
    const {
      pathwayId = "git",
      stopSlug,
      timestamp,
      skipNotifications = false,
      notificationHandler,
    } = meta;
    if (!userId || !type || !stopSlug) {
      return null;
    }

    const eventTime = timestamp ? new Date(timestamp) : new Date();

    // 1. stop_completed & quiz_passed:
    // Logged only from server-side when a stop or pathway quiz milestone becomes completed.
    // Do not log duplicates if already recorded for the same user & stopSlug.
    if (type === "stop_completed" || type === "quiz_passed") {
      const existingQuery = Activity.findOne({
        userId,
        type,
        stopSlug,
      });
      const alreadyCompleted =
        existingQuery && typeof existingQuery.select === "function"
          ? await existingQuery.select("_id").lean()
          : await existingQuery;

      if (alreadyCompleted) {
        return null; // Already logged previously; do not log duplicate
      }
    }

    // 2. lesson_viewed & 3. animation_finished:
    // Log at most once per user per lesson per day.
    if (type === "lesson_viewed" || type === "animation_finished") {
      const startOfDay = new Date(eventTime);
      startOfDay.setUTCHours(0, 0, 0, 0);
      const endOfDay = new Date(eventTime);
      endOfDay.setUTCHours(23, 59, 59, 999);

      const existingToday = await Activity.findOne({
        userId,
        type,
        stopSlug,
        createdAt: { $gte: startOfDay, $lte: endOfDay },
      });

      if (existingToday) {
        return null; // Already logged today
      }
    }

    const activity = new Activity({
      userId,
      type,
      pathwayId,
      stopSlug,
      createdAt: eventTime,
    });

    await activity.save();

    if (!skipNotifications) {
      triggerQualifyingActivityNotifications(userId, {
        now: new Date(),
        activityDate: timestamp ? eventTime : null,
        handler: notificationHandler,
      });
    }

    return activity;
  } catch (err) {
    console.error("Error logging user activity:", err.message);
    return null;
  }
}

module.exports = { logActivity, triggerQualifyingActivityNotifications };
