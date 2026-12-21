const mongoose = require("mongoose");

const ASSISTANCE_TIERS = ["hint_1", "hint_2", "hint_3", "solution"];

const assignmentAssistanceUnlockSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    pathwayId: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    assignmentId: {
      type: String,
      required: true,
      trim: true,
    },
    tier: {
      type: String,
      enum: ASSISTANCE_TIERS,
      required: true,
    },
    cost: {
      type: Number,
      required: true,
      min: 1,
    },
    transactionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LearningPointTransaction",
      default: null,
    },
    unlockedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    versionKey: false,
  }
);

assignmentAssistanceUnlockSchema.index(
  { userId: 1, assignmentId: 1, tier: 1 },
  { unique: true }
);
assignmentAssistanceUnlockSchema.index({ userId: 1, pathwayId: 1 });

const AssignmentAssistanceUnlock = mongoose.model(
  "AssignmentAssistanceUnlock",
  assignmentAssistanceUnlockSchema
);

module.exports = {
  AssignmentAssistanceUnlock,
  ASSISTANCE_TIERS,
};
