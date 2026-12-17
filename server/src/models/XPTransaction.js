const mongoose = require("mongoose");

const XP_SOURCES = [
  "lesson_completion",
  "module_completion",
  "assignment_completion",
  "quiz_passed",
  "pathway_completion",
  "achievement_bonus",
  "quick_battle_participation",
  "quick_battle_win",
  "terminal_battle_participation",
  "terminal_battle_win",
];

const xpTransactionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 1,
    },
    source: {
      type: String,
      enum: XP_SOURCES,
      required: true,
    },
    sourceReference: {
      type: String,
      required: true,
      trim: true,
    },
    pathwayId: {
      type: String,
      default: null,
      trim: true,
    },
    idempotencyKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: false,
    versionKey: false,
  }
);

xpTransactionSchema.index({ userId: 1, createdAt: -1 });
xpTransactionSchema.index({ createdAt: -1, userId: 1 });

const XPTransaction = mongoose.model("XPTransaction", xpTransactionSchema);

module.exports = {
  XPTransaction,
  XP_SOURCES,
};
