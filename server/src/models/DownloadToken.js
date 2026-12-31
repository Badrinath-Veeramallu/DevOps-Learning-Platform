const mongoose = require("mongoose");

const downloadTokenSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },

    tokenHash: {
      type: String,
      required: true,
      unique: true,
    },

    status: {
      type: String,
      enum: ["active", "redeemed", "revoked"],
      default: "active",
      required: true,
      index: true,
    },

    apkVersion: {
      type: String,
      required: true,
      trim: true,
    },

    expiresAt: {
      type: Date,
      required: true,
    },

    redeemedAt: {
      type: Date,
      default: null,
    },

    downloadTicketHash: {
      type: String,
      default: null,
    },

    downloadTicketExpiresAt: {
      type: Date,
      default: null,
    },

    downloadedAt: {
      type: Date,
      default: null,
    },

    revokedAt: {
      type: Date,
      default: null,
    },

    revokeReason: {
      type: String,
      default: null,
      maxlength: 100,
    },

    sentAt: {
      type: Date,
      default: null,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

// Automatically remove expired download-token records.
downloadTokenSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);

// Efficiently find active invitations belonging to a tester.
downloadTokenSchema.index({
  email: 1,
  status: 1,
  expiresAt: 1,
});

// Enforce at most one active APK invitation per normalized email without affecting TTL.
downloadTokenSchema.index(
  { email: 1 },
  {
    name: "unique_active_download_token_per_email",
    unique: true,
    partialFilterExpression: { status: "active" },
  }
);

// Lookup redeemed one-time download tickets cleanly without scanning collection.
// Use a partial unique index instead of `sparse: true` because MongoDB sparse indexes
// still index explicit `null` values (causing E11000 collisions on multiple unredeemed tokens).
downloadTokenSchema.index(
  { downloadTicketHash: 1 },
  {
    name: "unique_download_ticket_hash",
    unique: true,
    partialFilterExpression: { downloadTicketHash: { $type: "string" } },
  }
);

const DownloadToken = mongoose.model(
  "DownloadToken",
  downloadTokenSchema
);

module.exports = DownloadToken;
