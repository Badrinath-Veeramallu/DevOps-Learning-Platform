const mongoose = require("mongoose");

const ARENA_ACTIVITY_TYPES = [
  "module_completed",
  "assignment_completed",
  "pathway_completed",
  "quiz_passed",
  "achievement_earned",
  "level_up",
  "streak_milestone",
  "battle_completed",
];

const arenaActivitySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    activityType: {
      type: String,
      enum: ARENA_ACTIVITY_TYPES,
      required: true,
    },
    referenceId: {
      type: String,
      required: true,
      trim: true,
    },
    pathwayId: {
      type: String,
      default: null,
      trim: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    visibility: {
      type: String,
      enum: ["friends", "public", "private"],
      default: "friends",
    },
    dedupeKey: {
      type: String,
      trim: true,
      default: undefined,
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

arenaActivitySchema.index({ userId: 1, createdAt: -1 });
arenaActivitySchema.index({ dedupeKey: 1 }, { unique: true, sparse: true });

const ArenaActivity = mongoose.model("ArenaActivity", arenaActivitySchema);

module.exports = {
  ArenaActivity,
  ARENA_ACTIVITY_TYPES,
};
