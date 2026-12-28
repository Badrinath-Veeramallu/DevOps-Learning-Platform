const express = require("express");
const router = express.Router();
const {
  register,
  verifyEmail,
  resendOtp,
  login,
  googleLogin,
} = require("../controllers/authController");
const { createRateLimiter } = require("../middleware/rateLimiter");

const mobileAuthLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: "Too many mobile authentication attempts. Please try again in 15 minutes.",
});

// Mobile routes delegate directly to shared invite-enforcing controllers.
// Never bypass invite-only allowlist policy via a client secret or request flag.
router.post("/register", mobileAuthLimiter, register);
router.post("/verify-email", mobileAuthLimiter, verifyEmail);
router.post("/resend-otp", mobileAuthLimiter, resendOtp);
router.post("/login", mobileAuthLimiter, login);

// Mobile Google Sign-In: verifies Google ID token `azp` against GOOGLE_ANDROID_CLIENT_IDS
// AND enforces ApprovedTester/admin allowlist in invite_only mode.
router.post("/google", mobileAuthLimiter, (req, res, next) => {
  req.isMobileGoogleRoute = true;
  return googleLogin(req, res, next);
});

module.exports = router;
