const mongoose = require("mongoose");

const incidentResponseSessionSchema = new mongoose.Schema(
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
    scenarioId: {
      type: String,
      required: true,
    },
    currentStage: {
      type: String,
      enum: ["investigate", "diagnose", "troubleshoot", "recover", "verify"],
      default: "investigate",
    },
    serviceHealth: {
      type: String,
      enum: ["critical", "degraded", "recovering", "healthy"],
      default: "critical",
    },
    metrics: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    metricsHistory: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    statusText: {
      type: String,
      default: "Investigating",
    },
    systemState: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    inspectedPanels: {
      type: [String],
      default: [],
    },
    collectedEvidence: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    investigationTimePenaltySec: {
      type: Number,
      default: 0,
    },
    diagnosisSubmitted: {
      type: Boolean,
      default: false,
    },
    diagnosisAttempts: {
      type: Number,
      default: 0,
    },
    configText: {
      type: String,
      default: "",
    },
    configFixed: {
      type: Boolean,
      default: false,
    },
    actionsApplied: {
      type: [String],
      default: [],
    },
    actionsCount: {
      type: Number,
      default: 0,
    },
    lastActionAt: {
      type: Date,
      default: null,
    },
    runtimeLogs: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    runtimeTimeline: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    verificationResults: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    completionPct: {
      type: Number,
      default: 0,
    },
    score: {
      type: Number,
      default: 0,
    },
    recovered: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

incidentResponseSessionSchema.index({ battleId: 1, userId: 1 }, { unique: true });

const IncidentResponseSession = mongoose.model(
  "IncidentResponseSession",
  incidentResponseSessionSchema
);

module.exports = IncidentResponseSession;
