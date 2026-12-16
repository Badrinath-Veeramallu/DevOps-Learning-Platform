const crypto = require("crypto");
const SchedulerLock = require("../models/SchedulerLock");
const { NotificationPreference } = require("../models/NotificationPreference");
const DeviceToken = require("../models/DeviceToken");
const {
  evaluateUserScheduledNotifications,
  processDueDeferredNotifications,
} = require("./notificationService");

const INSTANCE_ID = `srv_${process.pid}_${crypto.randomBytes(4).toString("hex")}`;
const LOCK_KEY = "notification_scheduler_tick";
const LOCK_TTL_MS = 55 * 1000;
const TICK_INTERVAL_MS = 60 * 1000;

let intervalHandle = null;
let startupTimerHandle = null;

/**
 * Acquires a distributed MongoDB lease lock so multiple server instances
 * or overlapping timer ticks never run concurrently.
 */
async function acquireSchedulerLock(now = new Date()) {
  const expiresAt = new Date(now.getTime() + LOCK_TTL_MS);
  try {
    const lock = await SchedulerLock.findOneAndUpdate(
      {
        lockKey: LOCK_KEY,
        $or: [{ expiresAt: { $lte: now } }, { ownerId: INSTANCE_ID }],
      },
      {
        $set: {
          ownerId: INSTANCE_ID,
          expiresAt,
          lastRunAt: now,
        },
      },
      { new: true, upsert: true }
    );
    return lock && lock.ownerId === INSTANCE_ID;
  } catch (err) {
    if (err && err.code === 11000) {
      // Another instance currently holds a valid non-expired lock
      return false;
    }
    throw err;
  }
}

async function releaseSchedulerLock() {
  try {
    await SchedulerLock.updateOne(
      { lockKey: LOCK_KEY, ownerId: INSTANCE_ID },
      { $set: { expiresAt: new Date(0) } }
    );
  } catch (err) {
    console.error("[NotificationScheduler] Failed to release lock:", err.message);
  }
}

/**
 * Executes one full evaluation & delivery pass across deferred records
 * and users with active devices/preferences.
 */
async function runSchedulerTick(now = new Date(), options = {}) {
  const { skipLock = false, sender } = options;

  if (!skipLock) {
    const acquired = await acquireSchedulerLock(now);
    if (!acquired) {
      return { skipped: true, reason: "lock_held_by_another_worker" };
    }
  }

  try {
    // 1. Deliver due pending/deferred notifications (quiet hours end / downtime recovery)
    const deferredStats = await processDueDeferredNotifications(now, { sender });

    // 2. Evaluate all users who have registered active devices
    const activeUserIds = await DeviceToken.distinct("userId", { isActive: true });
    let evaluatedUsers = 0;

    if (activeUserIds.length > 0) {
      const prefs = await NotificationPreference.find({
        userId: { $in: activeUserIds },
        $or: [
          { "notifications.streakWarning.enabled": true },
          { "notifications.twoDayInactivity.enabled": true },
        ],
      });

      for (const pref of prefs) {
        await evaluateUserScheduledNotifications(pref, now, { sender });
        evaluatedUsers++;
      }
    }

    return {
      skipped: false,
      evaluatedUsers,
      deferredStats,
    };
  } finally {
    if (!skipLock) {
      await releaseSchedulerLock();
    }
  }
}

function startNotificationScheduler() {
  if (intervalHandle) return;

  // Run an initial recovery pass shortly after startup to catch missed/deferred jobs
  startupTimerHandle = setTimeout(() => {
    runSchedulerTick(new Date()).catch((err) => {
      console.error("[NotificationScheduler] Startup tick error:", err);
    });
  }, 5000);

  intervalHandle = setInterval(() => {
    runSchedulerTick(new Date()).catch((err) => {
      console.error("[NotificationScheduler] Periodic tick error:", err);
    });
  }, TICK_INTERVAL_MS);

  if (typeof intervalHandle.unref === "function") {
    intervalHandle.unref();
  }
  if (typeof startupTimerHandle.unref === "function") {
    startupTimerHandle.unref();
  }

  console.log("[NotificationScheduler] Background scheduler started (60s interval)");
}

function stopNotificationScheduler() {
  if (startupTimerHandle) {
    clearTimeout(startupTimerHandle);
    startupTimerHandle = null;
  }
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
}

module.exports = {
  acquireSchedulerLock,
  releaseSchedulerLock,
  runSchedulerTick,
  startNotificationScheduler,
  stopNotificationScheduler,
  INSTANCE_ID,
};
