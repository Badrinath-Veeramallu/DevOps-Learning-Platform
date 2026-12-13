const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { createRateLimiter } = require("../middleware/rateLimiter");
const {
  getQuiz,
  submitQuiz,
  getQuizStatus,
  getFastTrackQuiz,
  submitFastTrackQuiz,
} = require("../controllers/quizController");

const quizSubmitLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: "Too many quiz submission attempts",
});

// Fast-track routes must come BEFORE /:pathwayId to avoid shadowing
router.get("/:pathwayId/fast-track", protect, getFastTrackQuiz);
router.post("/:pathwayId/fast-track", protect, quizSubmitLimiter, submitFastTrackQuiz);

router.get("/:pathwayId", protect, getQuiz);
router.post("/:pathwayId/submit", protect, quizSubmitLimiter, submitQuiz);
router.get("/:pathwayId/status", protect, getQuizStatus);

module.exports = router;
