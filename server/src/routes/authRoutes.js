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
const { protect } = require("../middleware/authMiddleware");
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

// Public routes
router.get("/public-config", getPublicAuthConfig);
router.get("/username-available", usernameCheckLimiter, checkUsernameAvailability);
router.post("/register", registerLimiter, register);
router.post("/verify-email", verifyLimiter, verifyEmail);
router.post("/resend-otp", resendLimiter, resendOtp);
router.post("/login", loginLimiter, login);
router.post("/google", googleLimiter, googleLogin);

// Protected routes
router.get("/me", protect, getMe);
router.post("/logout", protect, logout);
router.put("/profile", protect, updateProfile);
router.post("/username", protect, setUsername);

module.exports = router;
