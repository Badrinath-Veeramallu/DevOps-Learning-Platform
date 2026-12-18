const mongoose = require("mongoose");
const DeviceToken = require("../models/DeviceToken");
const { NotificationPreference } = require("../models/NotificationPreference");
const {
  NotificationRecord,
  NOTIFICATION_TYPES,
} = require("../models/NotificationRecord");
const {
  isValidTimeZone,
  isValidTimeHHMM,
  normalizeTimeZone,
} = require("../utils/notificationTimeUtils");
const fcmService = require("../services/fcmService");
const {
  cloneDefaults,
  mergeSettings,
  serializePreferences,
  getOrCreatePreferences,
  isAuthorizedDeveloperTester,
  evaluateSimulatedScenario,
  sendDirectDeveloperTestNotification,
} = require("../services/notificationService");

const VALID_PLATFORMS = new Set(["android", "ios", "unknown"]);

/**
 * POST /api/notifications/devices/register
 * Registers or refreshes an FCM device token for the authenticated user.
 */
async function registerDeviceToken(req, res) {
  try {
    const userId = req.user._id;
    const { token, platform = "android", deviceId = null, appVersion = null, timezone = null } =
      req.body || {};

    if (!token || typeof token !== "string" || token.trim().length < 10) {
      return res.status(400).json({
        success: false,
        message: "A valid FCM device token is required.",
      });
    }

    const cleanToken = token.trim();
    const cleanPlatform = VALID_PLATFORMS.has(platform) ? platform : "android";
    const cleanDeviceId =
      typeof deviceId === "string" && deviceId.trim() ? deviceId.trim() : null;
    const cleanVersion =
      typeof appVersion === "string" && appVersion.trim()
        ? appVersion.trim()
        : null;
    const now = new Date();

    // If this physical device previously registered another token for this user, deactivate old tokens
    if (cleanDeviceId) {
      await DeviceToken.updateMany(
        {
          userId,
          deviceId: cleanDeviceId,
          token: { $ne: cleanToken },
          isActive: true,
        },
        {
          $set: {
            isActive: false,
            invalidatedAt: now,
            invalidationReason: "replaced_by_new_token",
          },
        }
      );
    }

    // Upsert by unique token so re-installs or account switches re-bind ownership cleanly
    const deviceDoc = await DeviceToken.findOneAndUpdate(
      { token: cleanToken },
      {
        $set: {
          userId,
          token: cleanToken,
          platform: cleanPlatform,
          deviceId: cleanDeviceId,
          appVersion: cleanVersion,
          isActive: true,
          lastSeenAt: now,
          invalidatedAt: null,
          invalidationReason: null,
        },
      },
      { upsert: true, new: true }
    );

    if (timezone && isValidTimeZone(timezone)) {
      const pref = await getOrCreatePreferences(userId, timezone);
      if (pref.timezone !== timezone.trim()) {
        pref.timezone = timezone.trim();
        await pref.save();
      }
    }

    return res.status(200).json({
      success: true,
      device: {
        id: String(deviceDoc._id),
        platform: deviceDoc.platform,
        deviceId: deviceDoc.deviceId,
        isActive: deviceDoc.isActive,
        lastSeenAt: deviceDoc.lastSeenAt,
      },
    });
  } catch (err) {
    console.error("[Notifications] registerDeviceToken error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to register device token.",
    });
  }
}

/**
 * POST /api/notifications/devices/unregister
 * Deactivates a registered FCM token owned by the authenticated user.
 */
async function unregisterDeviceToken(req, res) {
  try {
    const userId = req.user._id;
    const token =
      (req.body && req.body.token) ||
      (req.params && req.params.token) ||
      "";
    const deviceId = req.body && req.body.deviceId;

    if ((!token || typeof token !== "string") && (!deviceId || typeof deviceId !== "string")) {
      return res.status(400).json({
        success: false,
        message: "token or deviceId is required to unregister a device.",
      });
    }

    const filter = { userId, isActive: true };
    if (token && typeof token === "string" && token.trim()) {
      filter.token = token.trim();
    } else if (deviceId && typeof deviceId === "string" && deviceId.trim()) {
      filter.deviceId = deviceId.trim();
    }

    const result = await DeviceToken.updateMany(filter, {
      $set: {
        isActive: false,
        invalidatedAt: new Date(),
        invalidationReason: "user_unregistered",
      },
    });

    return res.status(200).json({
      success: true,
      deactivatedCount: result.modifiedCount || 0,
    });
  } catch (err) {
    console.error("[Notifications] unregisterDeviceToken error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to unregister device token.",
    });
  }
}

/**
 * GET /api/notifications/preferences
 * Retrieves user's notification preferences, creating defaults if absent.
 */
async function getPreferences(req, res) {
  try {
    const userId = req.user._id;
    const queryTz = (req.query.tz || "").trim();
    const pref = await getOrCreatePreferences(userId, queryTz || "UTC");

    // Optionally synchronize timezone if a valid IANA tz query param is supplied and differs
    if (queryTz && isValidTimeZone(queryTz) && pref.timezone === "UTC" && queryTz !== "UTC") {
      pref.timezone = queryTz;
      await pref.save();
    }

    const registeredDevicesCount = await DeviceToken.countDocuments({
      userId,
      isActive: true,
    });

    return res.status(200).json({
      success: true,
      preferences: serializePreferences(pref),
      canUseDeveloperTools: isAuthorizedDeveloperTester(req.user),
      registeredDevicesCount,
      fcmStatus: fcmService.getFcmStatus(),
    });
  } catch (err) {
    console.error("[Notifications] getPreferences error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to load notification preferences.",
    });
  }
}

/**
 * PUT /api/notifications/preferences
 * Validates and persists updated notification preferences & timezone.
 */
async function updatePreferences(req, res) {
  try {
    const userId = req.user._id;
    const { timezone, notifications } = req.body || {};

    if (timezone !== undefined && !isValidTimeZone(timezone)) {
      return res.status(400).json({
        success: false,
        message: "Invalid IANA timezone identifier.",
      });
    }

    if (notifications !== undefined && (typeof notifications !== "object" || notifications === null)) {
      return res.status(400).json({
        success: false,
        message: "notifications must be an object.",
      });
    }

    // Validate time formats if provided
    const timeFields = [
      ["streakWarning.time", notifications?.streakWarning?.time],
      ["twoDayInactivity.time", notifications?.twoDayInactivity?.time],
      ["quietHours.start", notifications?.quietHours?.start],
      ["quietHours.end", notifications?.quietHours?.end],
    ];

    for (const [field, val] of timeFields) {
      if (val !== undefined && !isValidTimeHHMM(val)) {
        return res.status(400).json({
          success: false,
          message: `Invalid time format for ${field}. Expected HH:mm (24-hour).`,
        });
      }
    }

    const pref = await getOrCreatePreferences(userId, timezone || "UTC");
    if (timezone !== undefined) {
      pref.timezone = normalizeTimeZone(timezone);
    }

    const currentSettings = mergeSettings(pref.notifications);
    const nextSettings = mergeSettings({
      streakWarning: {
        enabled:
          typeof notifications?.streakWarning?.enabled === "boolean"
            ? notifications.streakWarning.enabled
            : currentSettings.streakWarning.enabled,
        time: notifications?.streakWarning?.time ?? currentSettings.streakWarning.time,
      },
      threeDayMilestone: {
        enabled:
          typeof notifications?.threeDayMilestone?.enabled === "boolean"
            ? notifications.threeDayMilestone.enabled
            : currentSettings.threeDayMilestone.enabled,
      },
      sevenDayMilestone: {
        enabled:
          typeof notifications?.sevenDayMilestone?.enabled === "boolean"
            ? notifications.sevenDayMilestone.enabled
            : currentSettings.sevenDayMilestone.enabled,
      },
      twoDayInactivity: {
        enabled:
          typeof notifications?.twoDayInactivity?.enabled === "boolean"
            ? notifications.twoDayInactivity.enabled
            : currentSettings.twoDayInactivity.enabled,
        time: notifications?.twoDayInactivity?.time ?? currentSettings.twoDayInactivity.time,
      },
      quietHours: {
        enabled:
          typeof notifications?.quietHours?.enabled === "boolean"
            ? notifications.quietHours.enabled
            : currentSettings.quietHours.enabled,
        start: notifications?.quietHours?.start ?? currentSettings.quietHours.start,
        end: notifications?.quietHours?.end ?? currentSettings.quietHours.end,
      },
    });

    pref.notifications = nextSettings;
    pref.markModified("notifications");
    await pref.save();

    // Cancel any queued/deferred notifications for types that were disabled
    const disabledTypes = [];
    if (!nextSettings.streakWarning.enabled) disabledTypes.push("streak_warning");
    if (!nextSettings.threeDayMilestone.enabled) disabledTypes.push("three_day_milestone");
    if (!nextSettings.sevenDayMilestone.enabled) disabledTypes.push("seven_day_milestone");
    if (!nextSettings.twoDayInactivity.enabled) disabledTypes.push("two_day_inactivity");

    if (disabledTypes.length > 0) {
      await NotificationRecord.updateMany(
        {
          userId,
          type: { $in: disabledTypes },
          status: { $in: ["pending", "deferred"] },
          isSimulated: false,
        },
        {
          $set: {
            status: "cancelled",
            failureReason: "disabled_by_user",
          },
        }
      );
    }

    return res.status(200).json({
      success: true,
      message: "Notification preferences saved.",
      preferences: serializePreferences(pref),
    });
  } catch (err) {
    console.error("[Notifications] updatePreferences error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to save notification preferences.",
    });
  }
}

/**
 * POST /api/notifications/preferences/reset
 * Resets notification preferences to defaults.
 */
async function resetPreferences(req, res) {
  try {
    const userId = req.user._id;
    const { timezone } = req.body || {};
    const pref = await getOrCreatePreferences(userId, timezone || "UTC");
    if (timezone && isValidTimeZone(timezone)) {
      pref.timezone = normalizeTimeZone(timezone);
    }
    pref.notifications = cloneDefaults();
    pref.markModified("notifications");
    await pref.save();

    return res.status(200).json({
      success: true,
      message: "Notification preferences reset to defaults.",
      preferences: serializePreferences(pref),
    });
  } catch (err) {
    console.error("[Notifications] resetPreferences error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to reset notification preferences.",
    });
  }
}

/**
 * GET /api/notifications/history
 * Returns recent notification delivery records for the authenticated user.
 */
async function getHistory(req, res) {
  try {
    const userId = req.user._id;
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 30, 1), 100);
    const includeSimulated =
      req.query.includeSimulated === "true" && isAuthorizedDeveloperTester(req.user);

    const filter = { userId };
    if (!includeSimulated) {
      filter.isSimulated = false;
    }

    const records = await NotificationRecord.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    return res.status(200).json({
      success: true,
      notifications: records.map((r) => ({
        id: String(r._id),
        type: r.type,
        title: r.title,
        body: r.body,
        data: r.data || {},
        status: r.status,
        relevantDate: r.relevantDate,
        scheduledFor: r.scheduledFor,
        sentAt: r.sentAt,
        readAt: r.readAt,
        isSimulated: Boolean(r.isSimulated),
        createdAt: r.createdAt,
      })),
    });
  } catch (err) {
    console.error("[Notifications] getHistory error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch notification history.",
    });
  }
}

/**
 * PATCH /api/notifications/history/:recordId/read
 */
async function markNotificationRead(req, res) {
  try {
    const userId = req.user._id;
    const { recordId } = req.params;
    if (!recordId || !mongoose.Types.ObjectId.isValid(recordId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification record ID.",
      });
    }
    const now = new Date();

    const updated = await NotificationRecord.findOneAndUpdate(
      { _id: recordId, userId },
      { $set: { readAt: now } },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Notification record not found.",
      });
    }

    return res.status(200).json({
      success: true,
      id: String(updated._id),
      readAt: updated.readAt,
    });
  } catch (err) {
    console.error("[Notifications] markNotificationRead error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to mark notification as read.",
    });
  }
}

/**
 * Middleware-style helper checking developer tester authorization.
 */
function requireDeveloperTester(req, res, next) {
  if (!isAuthorizedDeveloperTester(req.user)) {
    return res.status(403).json({
      success: false,
      message: "Developer notification testing is restricted to authorized developer/test accounts.",
    });
  }
  return next();
}

/**
 * GET /api/notifications/dev/state
 */
async function getDeveloperTestState(req, res) {
  try {
    const userId = req.user._id;
    const pref = await getOrCreatePreferences(userId);
    const registeredDevicesCount = await DeviceToken.countDocuments({
      userId,
      isActive: true,
    });
    const recentSimulated = await NotificationRecord.find({
      userId,
      isSimulated: true,
    })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    return res.status(200).json({
      success: true,
      developerTestState: pref.developerTestState || null,
      registeredDevicesCount,
      fcmStatus: fcmService.getFcmStatus(),
      recentSimulated: recentSimulated.map((r) => ({
        id: String(r._id),
        type: r.type,
        title: r.title,
        body: r.body,
        status: r.status,
        failureReason: r.failureReason,
        sentAt: r.sentAt,
        createdAt: r.createdAt,
      })),
    });
  } catch (err) {
    console.error("[Notifications] getDeveloperTestState error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to load developer test state.",
    });
  }
}

/**
 * POST /api/notifications/dev/test-send
 * Triggers an immediate direct FCM push notification to the developer's registered devices.
 */
async function triggerDeveloperTestSend(req, res) {
  try {
    const userId = req.user._id;
    const { type } = req.body || {};

    if (!NOTIFICATION_TYPES.includes(type)) {
      return res.status(400).json({
        success: false,
        message: `Invalid notification type. Allowed: ${NOTIFICATION_TYPES.join(", ")}`,
      });
    }

    const result = await sendDirectDeveloperTestNotification(userId, type);

    return res.status(200).json({
      success: true,
      mode: "direct_delivery_test",
      delivered: result.delivery.ok,
      delivery: result.delivery,
      record: {
        id: String(result.record._id),
        type: result.record.type,
        title: result.record.title,
        body: result.record.body,
        status: result.record.status,
        failureReason: result.record.failureReason,
        sentAt: result.record.sentAt,
      },
    });
  } catch (err) {
    console.error("[Notifications] triggerDeveloperTestSend error:", err);
    const status = err && err.statusCode && err.statusCode < 500 ? err.statusCode : 500;
    return res.status(status).json({
      success: false,
      message: status < 500 && err.message
        ? err.message
        : "Failed to send developer test notification.",
    });
  }
}

/**
 * POST /api/notifications/dev/simulate
 * Simulates an isolated learning/inactivity scenario using saved preferences and quiet hours.
 * Never mutates real user streaks or progress.
 */
async function simulateDeveloperScenario(req, res) {
  try {
    const userId = req.user._id;
    const {
      activeStreak = false,
      todayCompleted = false,
      inactiveDays = 0,
      streakDays = 0,
      timezone,
      deliverPush = true,
    } = req.body || {};

    if (timezone !== undefined && !isValidTimeZone(timezone)) {
      return res.status(400).json({
        success: false,
        message: "Invalid IANA timezone identifier.",
      });
    }

    const result = await evaluateSimulatedScenario(
      userId,
      {
        activeStreak,
        todayCompleted,
        inactiveDays,
        streakDays,
        timezone,
      },
      { deliverPush: Boolean(deliverPush) }
    );

    return res.status(200).json({
      success: true,
      mode: "isolated_scheduler_simulation",
      ...result,
    });
  } catch (err) {
    console.error("[Notifications] simulateDeveloperScenario error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to simulate notification scenario.",
    });
  }
}

/**
 * DELETE /api/notifications/dev/state
 * Clears isolated developer test state and simulated notification records.
 */
async function clearDeveloperTestState(req, res) {
  try {
    const userId = req.user._id;
    await NotificationPreference.updateOne(
      { userId },
      { $set: { developerTestState: null } }
    );
    const deleted = await NotificationRecord.deleteMany({
      userId,
      isSimulated: true,
    });

    return res.status(200).json({
      success: true,
      message: "Developer test state cleared.",
      clearedRecordsCount: deleted.deletedCount || 0,
    });
  } catch (err) {
    console.error("[Notifications] clearDeveloperTestState error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to clear developer test state.",
    });
  }
}

module.exports = {
  registerDeviceToken,
  unregisterDeviceToken,
  getPreferences,
  updatePreferences,
  resetPreferences,
  getHistory,
  markNotificationRead,
  requireDeveloperTester,
  getDeveloperTestState,
  triggerDeveloperTestSend,
  simulateDeveloperScenario,
  clearDeveloperTestState,
};
