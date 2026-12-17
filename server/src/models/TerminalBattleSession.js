const mongoose = require("mongoose");

const commandLogSchema = new mongoose.Schema(
  {
    command: { type: String, required: true },
    output: { type: String, default: "" },
    exitCode: { type: Number, default: 0 },
    cwd: { type: String, default: "/home/player" },
    executedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const terminalBattleSessionSchema = new mongoose.Schema(
  {
    battleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Battle",
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    cwd: {
      type: String,
      default: "/home/player",
    },
    fsTree: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    commandHistory: {
      type: [commandLogSchema],
      default: [],
    },
    commandsExecuted: {
      type: Number,
      default: 0,
    },
    completionPct: {
      type: Number,
      default: 0,
    },
    score: {
      type: Number,
      default: 0,
    },
    ruleProgress: {
      type: [
        {
          id: String,
          label: String,
          passed: Boolean,
        },
      ],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

terminalBattleSessionSchema.index({ battleId: 1, userId: 1 }, { unique: true });

const TerminalBattleSession = mongoose.model(
  "TerminalBattleSession",
  terminalBattleSessionSchema
);

module.exports = {
  TerminalBattleSession,
};
