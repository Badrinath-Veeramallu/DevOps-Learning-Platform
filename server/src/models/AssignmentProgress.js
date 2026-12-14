const mongoose = require("mongoose");

const terminalEntrySchema = new mongoose.Schema(
  {
    command: { type: String, required: true },
    output: { type: String, default: "" },
    isError: { type: Boolean, default: false },
    taskId: { type: String, default: null },
    cwd: { type: String, default: "~" },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const assignmentProgressSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    assignmentId: {
      type: String,
      required: true,
      trim: true,
    },
    pathwayId: {
      type: String,
      required: true,
      default: "git",
      trim: true,
    },
    subtopicId: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ["not_started", "in_progress", "completed"],
      default: "not_started",
    },
    completedTaskIds: {
      type: [String],
      default: [],
    },
    currentTaskId: {
      type: String,
      default: "task-1",
    },
    repoState: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    terminalHistory: {
      type: [terminalEntrySchema],
      default: [],
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

assignmentProgressSchema.index({ userId: 1, assignmentId: 1 }, { unique: true });

const AssignmentProgress = mongoose.model("AssignmentProgress", assignmentProgressSchema);

module.exports = AssignmentProgress;
