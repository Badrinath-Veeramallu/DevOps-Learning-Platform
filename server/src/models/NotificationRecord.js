const mongoose = require("mongoose");

const NOTIFICATION_TYPES = [
  "streak_warning",
  "three_day_milestone",
  "seven_day_milestone",
  "two_day_inactivity",
];

const DELIVERY_STATUSES = [
  "pending",
  "deferred",
  "sent",
  "suppressed",
  "cancelled",
  "failed",
];

const notificationRecordSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      required: true,
      enum: NOTIFICATION_TYPES,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    body: {
      type: String,
      required: true,
      trim: true,
    },
    data: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    relevantDate: {
      type: String,
      default: null,
      trim: true,
    },
    milestoneDays: {
      type: Number,
      default: null,
    },
    scheduledFor: {
      type: Date,
      required: true,
      index: true,
    },
    status: {
      type: String,
      required: true,
      enum: DELIVERY_STATUSES,
      default: "pending",
      index: true,
    },
    sentAt: {
      type: Date,
      default: null,
    },
    readAt: {
      type: Date,
      default: null,
    },
    idempotencyKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    failureReason: {
      type: String,
      default: null,
    },
    isSimulated: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

notificationRecordSchema.index({ status: 1, scheduledFor: 1 });
notificationRecordSchema.index({ userId: 1, createdAt: -1 });
notificationRecordSchema.index({ userId: 1, type: 1, relevantDate: 1 });

const NotificationRecord = mongoose.model(
  "NotificationRecord",
  notificationRecordSchema
);

module.exports = {
  NotificationRecord,
  NOTIFICATION_TYPES,
  DELIVERY_STATUSES,
};
