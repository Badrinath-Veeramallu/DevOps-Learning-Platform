const mongoose = require("mongoose");

const ratingHistoryEntrySchema = new mongoose.Schema(
  {
    battleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Battle",
      required: true,
    },
    opponentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    ratingBefore: { type: Number, required: true },
    ratingAfter: { type: Number, required: true },
    delta: { type: Number, required: true },
    result: {
      type: String,
      enum: ["win", "loss", "draw"],
      required: true,
    },
    recordedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const battleRatingSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    currentRating: {
      type: Number,
      default: 1000,
      required: true,
    },
    previousRating: {
      type: Number,
      default: 1000,
      required: true,
    },
    wins: { type: Number, default: 0 },
    losses: { type: Number, default: 0 },
    draws: { type: Number, default: 0 },
    matchesPlayed: { type: Number, default: 0 },
    history: {
      type: [ratingHistoryEntrySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

battleRatingSchema.index({ currentRating: -1 });

const BattleRating = mongoose.model("BattleRating", battleRatingSchema);

module.exports = BattleRating;
