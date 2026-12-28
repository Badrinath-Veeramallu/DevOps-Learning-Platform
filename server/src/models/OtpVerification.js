const mongoose = require("mongoose");

const otpVerificationSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    purpose: {
      type: String,
      enum: ["email_verify", "invite_otp"],
      default: "email_verify",
      index: true,
    },
    otpHash: {
      type: String,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 }, // Automatic TTL deletion when expiresAt is reached
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    lastSentAt: {
      type: Date,
      default: Date.now,
    },
    isConsumed: {
      type: Boolean,
      default: false,
      index: true,
    },
    setupCompletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index to quickly find active, unconsumed OTPs for an email
otpVerificationSchema.index({ email: 1, purpose: 1, isConsumed: 1 });

const OtpVerification = mongoose.model(
  "OtpVerification",
  otpVerificationSchema
);

module.exports = OtpVerification;
