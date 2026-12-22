const mongoose = require("mongoose");

const BATTLE_MODES = ["quick_battle", "terminal_battle", "incident_response"];
const MATCHMAKING_SOURCES = ["friends", "random", "private_room"];
const INVITATION_STATUSES = ["pending", "accepted", "declined", "expired", "cancelled"];
const BATTLE_STATUSES = ["waiting", "ready", "active", "completed", "cancelled"];

const frozenQuestionSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true },
    pathwayId: { type: String, required: true },
    moduleId: { type: String, required: true },
    difficulty: {
      type: String,
      enum: ["easy", "medium", "hard"],
      required: true,
    },
    question: { type: String, required: true },
    options: {
      type: [String],
      required: true,
      validate: {
        validator: (v) => Array.isArray(v) && v.length === 4,
        message: "Each battle question must have 4 options",
      },
    },
    correctOption: { type: Number, required: true, min: 0, max: 3 },
    explanation: { type: String, default: "" },
  },
  { _id: false }
);

const playerResultSchema = new mongoose.Schema(
  {
    completedAt: { type: Date, default: null },
    timeTakenMs: { type: Number, default: null },
    score: { type: Number, default: 0 },
    correctCount: { type: Number, default: 0 },
    incorrectCount: { type: Number, default: 0 },
    unansweredCount: { type: Number, default: 0 },
    answeredCount: { type: Number, default: 0 },
    completionPct: { type: Number, default: 0 },
    commandsExecuted: { type: Number, default: 0 },
    actionsCount: { type: Number, default: 0 },
    recovered: { type: Boolean, default: false },
    statusText: { type: String, default: "Investigating" },
    lpAwarded: { type: Number, default: 0 },
    ratingBefore: { type: Number, default: null },
    ratingAfter: { type: Number, default: null },
    ratingDelta: { type: Number, default: 0 },
  },
  { _id: false }
);

const battleSchema = new mongoose.Schema(
  {
    battleMode: {
      type: String,
      enum: BATTLE_MODES,
      default: "quick_battle",
      required: true,
    },
    matchmakingSource: {
      type: String,
      enum: MATCHMAKING_SOURCES,
      default: "friends",
      required: true,
    },
    challenger: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    opponent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    invitationStatus: {
      type: String,
      enum: INVITATION_STATUSES,
      default: "pending",
      required: true,
    },
    battleStatus: {
      type: String,
      enum: BATTLE_STATUSES,
      default: "waiting",
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    eligibleModules: {
      type: [String],
      default: [],
    },
    isGeneralDevOpsFallback: {
      type: Boolean,
      default: false,
    },
    questions: {
      type: [frozenQuestionSchema],
      default: [],
    },
    challenge: {
      challengeId: { type: String, default: null },
      title: { type: String, default: null },
      description: { type: String, default: null },
      category: { type: String, default: null },
      difficulty: { type: String, default: null },
      instructions: { type: [String], default: [] },
      allowedCommands: { type: [String], default: [] },
      incidentCode: { type: String, default: null },
      severity: { type: String, default: null },
      affectedService: { type: String, default: null },
      maxScore: { type: Number, default: 100 },
    },
    durationSeconds: {
      type: Number,
      default: 90,
    },
    countdownSeconds: {
      type: Number,
      default: 3,
    },
    startTime: {
      type: Date,
      default: null,
    },
    deadline: {
      type: Date,
      default: null,
    },
    challengerState: {
      type: playerResultSchema,
      default: () => ({}),
    },
    opponentState: {
      type: playerResultSchema,
      default: () => ({}),
    },
    winnerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    result: {
      type: String,
      enum: ["challenger_win", "opponent_win", "draw", null],
      default: null,
    },
    finalizedAt: {
      type: Date,
      default: null,
    },
    rewardsProcessed: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

battleSchema.index({ challenger: 1, battleStatus: 1, createdAt: -1 });
battleSchema.index({ opponent: 1, invitationStatus: 1, expiresAt: 1 });
battleSchema.index({ opponent: 1, battleStatus: 1, createdAt: -1 });
battleSchema.index({ battleStatus: 1, deadline: 1 });
battleSchema.index({ finalizedAt: -1 });

const Battle = mongoose.model("Battle", battleSchema);

module.exports = {
  Battle,
  BATTLE_MODES,
  MATCHMAKING_SOURCES,
  INVITATION_STATUSES,
  BATTLE_STATUSES,
};
