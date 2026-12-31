const express = require("express");
const router = express.Router();
const {
  register,
  verifyEmail,
  resendOtp,
  login,
  getMe,
  googleLogin,
  logout,
  updateProfile,
  checkUsernameAvailability,
  setUsername,
  getPublicAuthConfig,
} = require("../controllers/authController");
const {
  getAuthModeConfig,
  requestInviteOtp,
  verifyInviteOtp,
  completeInviteAuth,
  listApprovedTesters,
  addApprovedTester,
  resendTesterInvitation,
  revokeApprovedTester,
  redeemApkInvitation,
  downloadRedeemedApk,
} = require("../controllers/inviteAuthController");
const { protect, requireAdmin } = require("../middleware/authMiddleware");
const { createRateLimiter } = require("../middleware/rateLimiter");

// Rate limiters for endpoints
const registerLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Too many registration attempts. Please try again in 15 minutes.",
});

const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: "Too many login attempts. Please try again in 15 minutes.",
});

const verifyLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "Too many verification attempts. Please try again in 15 minutes.",
});

const resendLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 6,
  message: "Too many OTP resend attempts. Please try again in 15 minutes.",
});

const googleLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "Too many Google authentication attempts. Please try again in 15 minutes.",
});

const usernameCheckLimiter = createRateLimiter({
  windowMs: 1 * 60 * 1000,
  max: 45,
  message: "Too many username availability checks. Please slow down.",
});

const inviteOtpRequestLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: "Too many verification code requests. Please try again in 15 minutes.",
});

const inviteOtpVerifyLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: "Too many verification attempts. Please try again in 15 minutes.",
});

const apkInviteRedeemLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "Too many APK invitation redemption attempts. Please try again in 15 minutes.",
});

const apkInviteDownloadLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "Too many APK download attempts. Please try again in 15 minutes.",
});

// Public routes
router.get("/public-config", getPublicAuthConfig);
router.get("/mode", getAuthModeConfig);
router.get("/username-available", usernameCheckLimiter, checkUsernameAvailability);
router.post("/register", registerLimiter, register);
router.post("/verify-email", verifyLimiter, verifyEmail);
router.post("/resend-otp", resendLimiter, resendOtp);
router.post("/login", loginLimiter, login);
router.post("/google", googleLimiter, googleLogin);

// Invite-only Web OTP authentication routes
router.post("/invite/request-otp", inviteOtpRequestLimiter, requestInviteOtp);
router.post("/invite/verify-otp", inviteOtpVerifyLimiter, verifyInviteOtp);
router.post("/invite/complete", inviteOtpVerifyLimiter, completeInviteAuth);

// Public private-APK invitation redemption & direct stream routes (rate-limited, atomic single-use)
router.post("/apk-invitations/redeem", apkInviteRedeemLimiter, redeemApkInvitation);
router.get("/apk-invitations/download/:ticket", apkInviteDownloadLimiter, downloadRedeemedApk);

// Protected routes
router.get("/me", protect, getMe);
router.post("/logout", protect, logout);
router.put("/profile", protect, updateProfile);
router.post("/username", protect, setUsername);

// Admin-only invite allowlist & APK invitation management
router.get("/approved-testers", protect, requireAdmin, listApprovedTesters);
router.post("/approved-testers", protect, requireAdmin, addApprovedTester);
router.post(
  "/approved-testers/:email/resend-invitation",
  protect,
  requireAdmin,
  resendTesterInvitation
);
router.delete("/approved-testers/:email", protect, requireAdmin, revokeApprovedTester);

module.exports = router;
