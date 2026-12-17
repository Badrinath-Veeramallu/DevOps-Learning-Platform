const Activity = require("../models/Activity");
const {
  NotificationPreference,
  DEFAULT_NOTIFICATION_SETTINGS,
} = require("../models/NotificationPreference");
const { NotificationRecord } = require("../models/NotificationRecord");
const { calculateStreaks } = require("../utils/streakUtils");
const {
  normalizeTimeZone,
  isValidTimeHHMM,
  parseTimeToMinutes,
  getLocalParts,
  calendarDayDiff,
  isWithinQuietHours,
  getNextQuietHoursEndUtc,
} = require("../utils/notificationTimeUtils");
const fcmService = require("./fcmService");

const NOTIFICATION_CONTENT = {
  streak_warning: {
    title: "Your streak is at risk! 🔥",
    body: "You haven't completed today's learning. Complete a lesson to keep your streak alive!",
    route: "/dashboard",
  },
  three_day_milestone: {
    title: "Keep your momentum going! 🔥",
    body: "You've maintained a 3-day learning streak. Keep up the great work!",
    route: "/dashboard",
  },
  seven_day_milestone: {
    title: "Congratulations on your 7-day streak! 🎉",
    body: "Seven days of consistent learning! You're building a great habit.",
    route: "/dashboard",
  },
  two_day_inactivity: {
    title: "Your learning journey is waiting! 🚀",
    body: "It's been two days since your last learning session. Come back and continue your DevOps journey!",
    route: "/dashboard",
  },
};

function cloneDefaults() {
  return JSON.parse(JSON.stringify(DEFAULT_NOTIFICATION_SETTINGS));
}

function mergeSettings(rawNotifications = {}) {
  const defaults = cloneDefaults();
  return {
    streakWarning: {
      enabled:
        typeof rawNotifications?.streakWarning?.enabled === "boolean"
          ? rawNotifications.streakWarning.enabled
          : defaults.streakWarning.enabled,
      time: isValidTimeHHMM(rawNotifications?.streakWarning?.time)
        ? rawNotifications.streakWarning.time.trim()
        : defaults.streakWarning.time,
    },
    threeDayMilestone: {
      enabled:
        typeof rawNotifications?.threeDayMilestone?.enabled === "boolean"
          ? rawNotifications.threeDayMilestone.enabled
          : defaults.threeDayMilestone.enabled,
    },
    sevenDayMilestone: {
      enabled:
        typeof rawNotifications?.sevenDayMilestone?.enabled === "boolean"
          ? rawNotifications.sevenDayMilestone.enabled
          : defaults.sevenDayMilestone.enabled,
    },
    twoDayInactivity: {
      enabled:
        typeof rawNotifications?.twoDayInactivity?.enabled === "boolean"
          ? rawNotifications.twoDayInactivity.enabled
          : defaults.twoDayInactivity.enabled,
      time: isValidTimeHHMM(rawNotifications?.twoDayInactivity?.time)
        ? rawNotifications.twoDayInactivity.time.trim()
        : defaults.twoDayInactivity.time,
    },
    quietHours: {
      enabled:
        typeof rawNotifications?.quietHours?.enabled === "boolean"
          ? rawNotifications.quietHours.enabled
          : defaults.quietHours.enabled,
      start: isValidTimeHHMM(rawNotifications?.quietHours?.start)
        ? rawNotifications.quietHours.start.trim()
        : defaults.quietHours.start,
      end: isValidTimeHHMM(rawNotifications?.quietHours?.end)
        ? rawNotifications.quietHours.end.trim()
        : defaults.quietHours.end,
    },
  };
}

function serializePreferences(prefDoc) {
  return {
    userId: String(prefDoc.userId),
    timezone: normalizeTimeZone(prefDoc.timezone),
    notifications: mergeSettings(prefDoc.notifications),
    updatedAt: prefDoc.updatedAt ? prefDoc.updatedAt.toISOString() : null,
  };
}

async function getOrCreatePreferences(userId, preferredTimezone) {
  let doc = await NotificationPreference.findOne({ userId });
  if (!doc) {
    const tz = normalizeTimeZone(preferredTimezone || "UTC");
    try {
      doc = await NotificationPreference.create({
        userId,
        timezone: tz,
        notifications: cloneDefaults(),
      });
    } catch (err) {
      if (err && err.code === 11000) {
        doc = await NotificationPreference.findOne({ userId });
      } else {
        throw err;
      }
    }
  }
  return doc;
}

/**
 * Checks if a user is authorized to use Developer Notification Testing Mode.
 * Never bypasses authorization: only admin role or explicit allowlisted dev/test emails.
 */
function isAuthorizedDeveloperTester(user) {
  if (!user) return false;
  if (user.role === "admin") return true;

  const allowListRaw = process.env.DEV_TEST_USER_EMAILS || "";
  const allowList = allowListRaw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (user.email && allowList.includes(user.email.toLowerCase())) {
    return true;
  }

  if (
    process.env.ALLOW_DEV_NOTIFICATION_TEST_MODE === "true" &&
    process.env.NODE_ENV !== "production"
  ) {
    return true;
  }

  return false;
}

/**
 * Computes streak state for a user using the single existing `calculateStreaks` engine.
 */
async function getUserStreakState(userId, timeZone, now = new Date()) {
  const activities = await Activity.find({ userId })
    .select("createdAt")
    .lean();
  return calculateStreaks(
    activities.map((a) => a.createdAt),
    normalizeTimeZone(timeZone),
    now
  );
}

/**
 * Atomically reserves a notification record by idempotencyKey and delivers (or defers) it.
 */
async function dispatchOrDeferNotification({
  userId,
  type,
  relevantDate = null,
  milestoneDays = null,
  idempotencyKey,
  timeZone,
  quietHours,
  now = new Date(),
  isSimulated = false,
  extraData = {},
  sender = fcmService.sendToUserDevices,
}) {
  const template = NOTIFICATION_CONTENT[type];
  if (!template) {
    throw new Error(`Unsupported notification type: ${type}`);
  }

  const lp = getLocalParts(now, timeZone);
  const inQuietHours = isWithinQuietHours(lp.totalMinutes, quietHours);

  if (inQuietHours) {
    const nextAllowedUtc = getNextQuietHoursEndUtc(now, timeZone, quietHours);
    const nextAllowedLocal = getLocalParts(nextAllowedUtc, timeZone);

    // For streak_warning, never defer past midnight into tomorrow morning when streak has already expired
    if (type === "streak_warning" && nextAllowedLocal.dateStr !== lp.dateStr) {
      return {
        action: "skipped_quiet_hours_expired",
        type,
      };
    }

    try {
      const deferredDoc = await NotificationRecord.create({
        userId,
        type,
        title: template.title,
        body: template.body,
        data: {
          type,
          route: template.route,
          ...extraData,
        },
        relevantDate,
        milestoneDays,
        scheduledFor: nextAllowedUtc,
        status: "deferred",
        idempotencyKey,
        isSimulated,
      });
      return {
        action: "deferred",
        record: deferredDoc,
      };
    } catch (err) {
      if (err && err.code === 11000) {
        return { action: "duplicate_skipped", type };
      }
      throw err;
    }
  }

  let record;
  try {
    record = await NotificationRecord.create({
      userId,
      type,
      title: template.title,
      body: template.body,
      data: {
        type,
        route: template.route,
        ...extraData,
      },
      relevantDate,
      milestoneDays,
      scheduledFor: now,
      status: "pending",
      idempotencyKey,
      isSimulated,
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return { action: "duplicate_skipped", type };
    }
    throw err;
  }

  const delivery = await sender(userId, {
    title: template.title,
    body: template.body,
    data: {
      type,
      route: template.route,
      recordId: String(record._id),
      isSimulated: isSimulated ? "true" : "false",
      ...extraData,
    },
  });

  if (delivery.ok) {
    record.status = "sent";
    record.sentAt = now;
    record.failureReason = null;
  } else {
    record.status = "failed";
    record.failureReason = delivery.error || delivery.reason || "delivery_failed";
  }
  await record.save();

  return {
    action: delivery.ok ? "sent" : "failed",
    record,
    delivery,
  };
}

/**
 * Triggered whenever a user completes qualifying learning activity
 * (learning module/subtopic, quiz, or practical assignment).
 *
 * Implements:
 * - Daily Activity Completed suppression rule (cancels pending/deferred streak warnings & inactivity)
 * - Resets two-day inactivity period
 * - Immediate 3-day and 7-day milestone achievement notifications (respecting quiet hours & preferences)
 */
async function handleQualifyingActivity(
  userId,
  now = new Date(),
  { sender = fcmService.sendToUserDevices, activityDate = null } = {}
) {
  try {
    const pref = await getOrCreatePreferences(userId);
    const tz = normalizeTimeZone(pref.timezone);
    const settings = mergeSettings(pref.notifications);
    const lp = getLocalParts(now, tz);

    if (activityDate) {
      const parsedActivityDate = new Date(activityDate);
      if (!isNaN(parsedActivityDate.getTime())) {
        const actLp = getLocalParts(parsedActivityDate, tz);
        if (actLp.dateStr !== lp.dateStr) {
          return {
            skippedReason: "backdated_activity",
            activityDate: actLp.dateStr,
            currentDate: lp.dateStr,
            milestones: [],
          };
        }
      }
    }

    // 1. Suppress any pending/deferred streak warnings for today & pending inactivity notices
    await NotificationRecord.updateMany(
      {
        userId,
        isSimulated: false,
        status: { $in: ["pending", "deferred"] },
        $or: [
          { type: "streak_warning", relevantDate: lp.dateStr },
          { type: "two_day_inactivity" },
        ],
      },
      {
        $set: {
          status: "suppressed",
          failureReason: "suppressed_by_qualifying_activity",
        },
      }
    );

    // 2. Record inactivity reset timestamp
    pref.inactivityResetAt = now;
    await pref.save();

    // 3. Evaluate streak milestones using the authoritative streak calculator
    const streak = await getUserStreakState(userId, tz, now);
    const results = [];

    if (
      streak.isActiveToday &&
      streak.currentStreak === 3 &&
      settings.threeDayMilestone.enabled
    ) {
      const res3 = await dispatchOrDeferNotification({
        userId,
        type: "three_day_milestone",
        relevantDate: lp.dateStr,
        milestoneDays: 3,
        idempotencyKey: `three_day_milestone:${userId}`,
        timeZone: tz,
        quietHours: settings.quietHours,
        now,
        sender,
      });
      results.push(res3);
    }

    if (
      streak.isActiveToday &&
      streak.currentStreak === 7 &&
      settings.sevenDayMilestone.enabled
    ) {
      const res7 = await dispatchOrDeferNotification({
        userId,
        type: "seven_day_milestone",
        relevantDate: lp.dateStr,
        milestoneDays: 7,
        idempotencyKey: `seven_day_milestone:${userId}`,
        timeZone: tz,
        quietHours: settings.quietHours,
        now,
        sender,
      });
      results.push(res7);
    }

    return {
      suppressedDate: lp.dateStr,
      streak,
      milestones: results,
    };
  } catch (err) {
    console.error("[Notifications] handleQualifyingActivity error:", err?.message || err);
    return null;
  }
}

/**
 * Evaluates a single user's scheduled notifications (Streak At-Risk & Two-Day Inactivity)
 * against their current timezone, preferences, quiet hours, and live streak/activity state.
 */
async function evaluateUserScheduledNotifications(
  prefDoc,
  now = new Date(),
  { sender = fcmService.sendToUserDevices } = {}
) {
  const userId = prefDoc.userId;
  const tz = normalizeTimeZone(prefDoc.timezone);
  const settings = mergeSettings(prefDoc.notifications);
  const lp = getLocalParts(now, tz);
  const streak = await getUserStreakState(userId, tz, now);
  const outcomes = [];

  // 1. Streak At-Risk Notification
  if (settings.streakWarning.enabled) {
    const warningMinutes = parseTimeToMinutes(
      settings.streakWarning.time,
      20 * 60
    );
    const isActiveStreakWithoutToday =
      streak.currentStreak > 0 &&
      !streak.isActiveToday &&
      streak.hasActivityYesterday;

    if (isActiveStreakWithoutToday && lp.totalMinutes >= warningMinutes) {
      // Prevent duplicate warnings across a same-day timezone change (within 16 hours)
      const sixteenHoursAgo = new Date(now.getTime() - 16 * 60 * 60 * 1000);
      const recentWarning = await NotificationRecord.findOne({
        userId,
        type: "streak_warning",
        isSimulated: false,
        status: { $in: ["sent", "deferred", "pending"] },
        createdAt: { $gte: sixteenHoursAgo },
      }).lean();

      if (!recentWarning) {
        const res = await dispatchOrDeferNotification({
          userId,
          type: "streak_warning",
          relevantDate: lp.dateStr,
          idempotencyKey: `streak_warning:${userId}:${lp.dateStr}`,
          timeZone: tz,
          quietHours: settings.quietHours,
          now,
          sender,
        });
        outcomes.push(res);
      }
    }
  }

  // 2. Two-Day Inactivity Notification
  if (settings.twoDayInactivity.enabled) {
    const inactivityMinutes = parseTimeToMinutes(
      settings.twoDayInactivity.time,
      10 * 60
    );
    const daysSinceLast = streak.lastActiveDate
      ? calendarDayDiff(streak.lastActiveDate, lp.dateStr)
      : null;

    // Two complete inactive calendar days have passed (e.g. active Mon -> Tue & Wed completely inactive -> Thu >= 3)
    const hasTwoCompleteInactiveDays =
      !streak.isActiveToday &&
      daysSinceLast !== null &&
      daysSinceLast >= 3;

    if (hasTwoCompleteInactiveDays && lp.totalMinutes >= inactivityMinutes) {
      const resetMarker = prefDoc.inactivityResetAt
        ? new Date(prefDoc.inactivityResetAt).toISOString().slice(0, 10)
        : "0";
      const anchor = `${streak.lastActiveDate}:${resetMarker}`;

      const res = await dispatchOrDeferNotification({
        userId,
        type: "two_day_inactivity",
        relevantDate: streak.lastActiveDate,
        idempotencyKey: `two_day_inactivity:${userId}:${anchor}`,
        timeZone: tz,
        quietHours: settings.quietHours,
        now,
        sender,
      });
      outcomes.push(res);
    }
  }

  return outcomes;
}

/**
 * Processes due pending/deferred notifications (e.g. queued during quiet hours or missed during downtime).
 * Always re-evaluates live eligibility & preferences so stale notifications are never delivered.
 */
async function processDueDeferredNotifications(
  now = new Date(),
  { sender = fcmService.sendToUserDevices } = {}
) {
  const dueRecords = await NotificationRecord.find({
    status: { $in: ["pending", "deferred"] },
    scheduledFor: { $lte: now },
    isSimulated: false,
  })
    .sort({ scheduledFor: 1 })
    .limit(100);

  let sentCount = 0;
  let suppressedCount = 0;
  let deferredCount = 0;

  for (const record of dueRecords) {
    const pref = await NotificationPreference.findOne({ userId: record.userId });
    const tz = normalizeTimeZone(pref?.timezone || "UTC");
    const settings = mergeSettings(pref?.notifications);
    const lp = getLocalParts(now, tz);

    // Check if the user disabled this notification type while it was queued
    const typeEnabled =
      (record.type === "streak_warning" && settings.streakWarning.enabled) ||
      (record.type === "three_day_milestone" && settings.threeDayMilestone.enabled) ||
      (record.type === "seven_day_milestone" && settings.sevenDayMilestone.enabled) ||
      (record.type === "two_day_inactivity" && settings.twoDayInactivity.enabled);

    if (!typeEnabled) {
      await NotificationRecord.updateOne(
        { _id: record._id, status: { $in: ["pending", "deferred"] } },
        { $set: { status: "cancelled", failureReason: "disabled_by_user" } }
      );
      suppressedCount++;
      continue;
    }

    // Check if currently back inside quiet hours (e.g. user changed quiet hours)
    if (isWithinQuietHours(lp.totalMinutes, settings.quietHours)) {
      const nextEnd = getNextQuietHoursEndUtc(now, tz, settings.quietHours);
      const nextEndLocal = getLocalParts(nextEnd, tz);
      if (record.type === "streak_warning" && nextEndLocal.dateStr !== record.relevantDate) {
        await NotificationRecord.updateOne(
          { _id: record._id, status: { $in: ["pending", "deferred"] } },
          {
            $set: {
              status: "suppressed",
              failureReason: "expired_during_quiet_hours",
            },
          }
        );
        suppressedCount++;
      } else {
        await NotificationRecord.updateOne(
          { _id: record._id, status: { $in: ["pending", "deferred"] } },
          { $set: { scheduledFor: nextEnd, status: "deferred" } }
        );
        deferredCount++;
      }
      continue;
    }

    // Re-validate live eligibility before sending
    const streak = await getUserStreakState(record.userId, tz, now);
    if (record.type === "streak_warning") {
      const stillEligible =
        lp.dateStr === record.relevantDate &&
        streak.currentStreak > 0 &&
        !streak.isActiveToday &&
        streak.hasActivityYesterday;
      if (!stillEligible) {
        await NotificationRecord.updateOne(
          { _id: record._id, status: { $in: ["pending", "deferred"] } },
          {
            $set: {
              status: "suppressed",
              failureReason: "no_longer_eligible",
            },
          }
        );
        suppressedCount++;
        continue;
      }
    } else if (record.type === "two_day_inactivity") {
      const daysSince = streak.lastActiveDate
        ? calendarDayDiff(streak.lastActiveDate, lp.dateStr)
        : null;
      const stillInactive = !streak.isActiveToday && daysSince !== null && daysSince >= 3;
      if (!stillInactive) {
        await NotificationRecord.updateOne(
          { _id: record._id, status: { $in: ["pending", "deferred"] } },
          {
            $set: {
              status: "suppressed",
              failureReason: "user_resumed_learning",
            },
          }
        );
        suppressedCount++;
        continue;
      }
    }

    // Atomically claim the record so concurrent processes cannot double-send
    const claimed = await NotificationRecord.findOneAndUpdate(
      { _id: record._id, status: { $in: ["pending", "deferred"] } },
      { $set: { status: "sent", sentAt: now } },
      { new: true }
    );
    if (!claimed) {
      continue;
    }

    const delivery = await sender(record.userId, {
      title: record.title,
      body: record.body,
      data: {
        ...(record.data || {}),
        type: record.type,
        recordId: String(record._id),
      },
    });

    if (!delivery.ok) {
      await NotificationRecord.updateOne(
        { _id: record._id },
        {
          $set: {
            status: "failed",
            sentAt: null,
            failureReason: delivery.error || delivery.reason || "delivery_failed",
          },
        }
      );
    } else {
      sentCount++;
    }
  }

  return { sentCount, suppressedCount, deferredCount };
}

/**
 * Evaluates a developer's isolated simulated scenario without modifying real user data.
 */
async function evaluateSimulatedScenario(
  userId,
  scenario = {},
  { deliverPush = false, sender = fcmService.sendToUserDevices } = {}
) {
  const pref = await getOrCreatePreferences(userId, scenario.timezone);
  const tz = normalizeTimeZone(scenario.timezone || pref.timezone);
  const settings = mergeSettings(pref.notifications);
  const now = new Date();
  const lp = getLocalParts(now, tz);

  const simState = {
    activeStreak: Boolean(scenario.activeStreak),
    todayCompleted: Boolean(scenario.todayCompleted),
    inactiveDays: Number(scenario.inactiveDays) || 0,
    streakDays: Number(scenario.streakDays) || 0,
    updatedAt: now.toISOString(),
  };

  pref.developerTestState = simState;
  pref.markModified("developerTestState");
  await pref.save();

  const quietHoursActive = isWithinQuietHours(lp.totalMinutes, settings.quietHours);
  const eligible = [];
  const suppressed = [];

  // Daily completion suppression check
  if (simState.todayCompleted) {
    suppressed.push({
      type: "streak_warning",
      reason: "Suppressed because today's qualifying learning activity is completed.",
    });
  } else if (simState.activeStreak && simState.inactiveDays === 0) {
    if (settings.streakWarning.enabled) {
      eligible.push("streak_warning");
    } else {
      suppressed.push({
        type: "streak_warning",
        reason: "Disabled in notification preferences.",
      });
    }
  }

  if (simState.streakDays === 3) {
    if (settings.threeDayMilestone.enabled) {
      eligible.push("three_day_milestone");
    } else {
      suppressed.push({
        type: "three_day_milestone",
        reason: "Disabled in notification preferences.",
      });
    }
  }

  if (simState.streakDays === 7) {
    if (settings.sevenDayMilestone.enabled) {
      eligible.push("seven_day_milestone");
    } else {
      suppressed.push({
        type: "seven_day_milestone",
        reason: "Disabled in notification preferences.",
      });
    }
  }

  if (!simState.todayCompleted && simState.inactiveDays >= 2) {
    if (settings.twoDayInactivity.enabled) {
      eligible.push("two_day_inactivity");
    } else {
      suppressed.push({
        type: "two_day_inactivity",
        reason: "Disabled in notification preferences.",
      });
    }
  }

  const deliveries = [];
  if (deliverPush) {
    for (const type of eligible) {
      const template = NOTIFICATION_CONTENT[type];
      const simRecord = await NotificationRecord.create({
        userId,
        type,
        title: template.title,
        body: template.body,
        data: {
          type,
          route: template.route,
          isSimulated: "true",
          simulationMode: "scenario_evaluation",
        },
        relevantDate: lp.dateStr,
        scheduledFor: now,
        status: "pending",
        idempotencyKey: `sim:${userId}:${type}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
        isSimulated: true,
      });

      const res = await sender(userId, {
        title: template.title,
        body: template.body,
        data: {
          type,
          route: template.route,
          recordId: String(simRecord._id),
          isSimulated: "true",
        },
      });
      simRecord.status = res.ok ? "sent" : "failed";
      simRecord.sentAt = res.ok ? now : null;
      simRecord.failureReason = res.ok ? null : (res.error || res.reason);
      await simRecord.save();
      deliveries.push({ type, record: simRecord, delivery: res });
    }
  }

  return {
    simulatedState: simState,
    timezone: tz,
    quietHoursActive,
    eligibleTypes: eligible,
    suppressed,
    deliveries,
  };
}

/**
 * Direct immediate developer test delivery for one of the 4 notification types.
 */
async function sendDirectDeveloperTestNotification(
  userId,
  type,
  { sender = fcmService.sendToUserDevices } = {}
) {
  const template = NOTIFICATION_CONTENT[type];
  if (!template) {
    const err = new Error(`Invalid notification type: ${type}`);
    err.statusCode = 400;
    throw err;
  }

  const pref = await getOrCreatePreferences(userId);
  const tz = normalizeTimeZone(pref.timezone);
  const now = new Date();
  const lp = getLocalParts(now, tz);

  const record = await NotificationRecord.create({
    userId,
    type,
    title: template.title,
    body: template.body,
    data: {
      type,
      route: template.route,
      isSimulated: "true",
      deliveryMode: "direct_developer_test",
    },
    relevantDate: lp.dateStr,
    scheduledFor: now,
    status: "pending",
    idempotencyKey: `dev_direct:${userId}:${type}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
    isSimulated: true,
  });

  const delivery = await sender(userId, {
    title: template.title,
    body: template.body,
    data: {
      type,
      route: template.route,
      recordId: String(record._id),
      isSimulated: "true",
      deliveryMode: "direct_developer_test",
    },
  });

  record.status = delivery.ok ? "sent" : "failed";
  record.sentAt = delivery.ok ? now : null;
  record.failureReason = delivery.ok ? null : (delivery.error || delivery.reason);
  await record.save();

  return { record, delivery };
}

module.exports = {
  NOTIFICATION_CONTENT,
  cloneDefaults,
  mergeSettings,
  serializePreferences,
  getOrCreatePreferences,
  isAuthorizedDeveloperTester,
  getUserStreakState,
  dispatchOrDeferNotification,
  handleQualifyingActivity,
  evaluateUserScheduledNotifications,
  processDueDeferredNotifications,
  evaluateSimulatedScenario,
  sendDirectDeveloperTestNotification,
};
