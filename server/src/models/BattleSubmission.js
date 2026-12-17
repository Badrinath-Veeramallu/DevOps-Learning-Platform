const mongoose = require("mongoose");

const battleSubmissionSchema = new mongoose.Schema(
  {
    battleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Battle",
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    questionId: {
      type: String,
      required: true,
      trim: true,
    },
    questionIndex: {
      type: Number,
      required: true,
      min: 0,
    },
    selectedOption: {
      type: Number,
      default: null, // null when skipped
    },
    isCorrect: {
      type: Boolean,
      required: true,
      default: false,
    },
    pointsAwarded: {
      type: Number,
      required: true,
      default: 0,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: false,
    versionKey: false,
  }
);

// Prevent duplicate or modified submissions for the same battle/user/question
battleSubmissionSchema.index(
  { battleId: 1, userId: 1, questionId: 1 },
  { unique: true }
);
battleSubmissionSchema.index({ battleId: 1, userId: 1, questionIndex: 1 });

const BattleSubmission = mongoose.model("BattleSubmission", battleSubmissionSchema);

module.exports = BattleSubmission;
