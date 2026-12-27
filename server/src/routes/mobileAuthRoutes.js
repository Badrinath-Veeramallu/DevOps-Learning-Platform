const express = require("express");
const router = express.Router();
const {
  register,
  verifyEmail,
  resendOtp,
  login,
  googleLogin,
} = require("../controllers/authController");
const {
  isInviteOnlyMode,
  verifyMobileClientAttestation,
} = require("../config/authMode");
const { createRateLimiter } = require("../middleware/rateLimiter");

const mobileAuthLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: "Too many mobile authentication attempts. Please try again in 15 minutes.",
});

/**
 * Protects separated mobile authentication routes in invite_only mode using
 * HMAC-SHA256 client attestation (`MOBILE_ATTESTATION_SECRET`), never trusting
 * spoofable headers like `X-Platform` or `User-Agent`.
 */
function requireMobileAttestation(req, res, next) {
  if (!isInviteOnlyMode()) {
    req.isVerifiedMobileRoute = true;
    return next();
  }

  const check = verifyMobileClientAttestation(req);
  if (!check.valid) {
    return res.status(403).json({
      success: false,
      code: check.reason,
      message: "Mobile client attestation is required.",
    });
  }

  req.isVerifiedMobileRoute = true;
  return next();
}

router.post("/register", mobileAuthLimiter, requireMobileAttestation, register);
router.post("/verify-email", mobileAuthLimiter, requireMobileAttestation, verifyEmail);
router.post("/resend-otp", mobileAuthLimiter, requireMobileAttestation, resendOtp);
router.post("/login", mobileAuthLimiter, requireMobileAttestation, login);

// Mobile Google Sign-In: verifies Google ID token `azp` against GOOGLE_ANDROID_CLIENT_IDS
// (or requires mobile attestation if GOOGLE_ANDROID_CLIENT_IDS is not used).
router.post("/google", mobileAuthLimiter, (req, res, next) => {
  req.isMobileGoogleRoute = true;
  return googleLogin(req, res, next);
});

module.exports = router;
