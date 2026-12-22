const mongoose = require("mongoose");

const LP_TRANSACTION_TYPES = ["earned", "spent"];

const LP_SOURCES = [
  "registration_bonus",
  "assignment_task_completion",
  "quiz_passed",
  "module_24h_bonus",
  "quick_battle_win",
  "incident_response_win",
  "assignment_hint_1",
  "assignment_hint_2",
  "assignment_hint_3",
  "assignment_solution",
  "migration_grant",
];

const LP_REFERENCE_TYPES = [
  "user",
  "assignment_task",
  "quiz",
  "module",
  "battle",
  "assignment_assistance",
  "migration",
];

const learningPointTransactionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: LP_TRANSACTION_TYPES,
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 1,
    },
    source: {
      type: String,
      enum: LP_SOURCES,
      required: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    referenceType: {
      type: String,
      enum: LP_REFERENCE_TYPES,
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
    assignmentId: {
      type: String,
      default: null,
      trim: true,
    },
    taskId: {
      type: String,
      default: null,
      trim: true,
    },
    balanceAfter: {
      type: Number,
      required: true,
      min: 0,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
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
    versionKey: false,
  }
);

learningPointTransactionSchema.index({ userId: 1, createdAt: -1 });
learningPointTransactionSchema.index({ userId: 1, type: 1, createdAt: -1 });

const LearningPointTransaction = mongoose.model(
  "LearningPointTransaction",
  learningPointTransactionSchema
);

module.exports = {
  LearningPointTransaction,
  LP_TRANSACTION_TYPES,
  LP_SOURCES,
  LP_REFERENCE_TYPES,
};
