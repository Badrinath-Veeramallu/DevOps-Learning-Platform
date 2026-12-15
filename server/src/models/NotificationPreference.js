const mongoose = require("mongoose");

const TIME_HH_MM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

const DEFAULT_NOTIFICATION_SETTINGS = {
  streakWarning: {
    enabled: true,
    time: "20:00",
  },
  threeDayMilestone: {
    enabled: true,
  },
  sevenDayMilestone: {
    enabled: true,
  },
  twoDayInactivity: {
    enabled: true,
    time: "10:00",
  },
  quietHours: {
    enabled: true,
    start: "22:00",
    end: "08:00",
  },
};

const notificationPreferenceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    timezone: {
      type: String,
      default: "UTC",
      trim: true,
      maxlength: 100,
    },
    notifications: {
      streakWarning: {
        enabled: { type: Boolean, default: true },
        time: {
          type: String,
          default: "20:00",
          match: [TIME_HH_MM_REGEX, "Invalid HH:mm time format"],
        },
      },
      threeDayMilestone: {
        enabled: { type: Boolean, default: true },
      },
      sevenDayMilestone: {
        enabled: { type: Boolean, default: true },
      },
      twoDayInactivity: {
        enabled: { type: Boolean, default: true },
        time: {
          type: String,
          default: "10:00",
          match: [TIME_HH_MM_REGEX, "Invalid HH:mm time format"],
        },
      },
      quietHours: {
        enabled: { type: Boolean, default: true },
        start: {
          type: String,
          default: "22:00",
          match: [TIME_HH_MM_REGEX, "Invalid HH:mm time format"],
        },
        end: {
          type: String,
          default: "08:00",
          match: [TIME_HH_MM_REGEX, "Invalid HH:mm time format"],
        },
      },
    },
    // Tracks the latest inactivity period reset timestamp (updated on qualifying activity)
    inactivityResetAt: {
      type: Date,
      default: null,
    },
    // Isolated developer/test simulation state (never modifies real user streaks/progress)
    developerTestState: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

notificationPreferenceSchema.index({ "notifications.streakWarning.enabled": 1 });
notificationPreferenceSchema.index({ "notifications.twoDayInactivity.enabled": 1 });

const NotificationPreference = mongoose.model(
  "NotificationPreference",
  notificationPreferenceSchema
);

module.exports = {
  NotificationPreference,
  DEFAULT_NOTIFICATION_SETTINGS,
  TIME_HH_MM_REGEX,
};
