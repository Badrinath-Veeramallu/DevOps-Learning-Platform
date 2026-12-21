const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { createRateLimiter } = require("../middleware/rateLimiter");

const assignmentActionLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 120,
  message: "Too many assignment requests. Please slow down.",
  keyGenerator: (req) => String(req.user?._id || req.ip),
});
const {
  listAssignments,
  getAssignment,
  runCommand,
  submitEditor,
  submitScript,
  submitNetworking,
  submitPullRequest,
  submitCicdDecisions,
  submitKnowledge,
  submitConfirm,
  resetAssignment,
  getAssignmentAssistance,
  unlockAssignmentAssistance,
  revealTaskSolution,
} = require("../controllers/centralAssignmentController");

// Unified parameterized assignment routes for ALL registered modules
// (git, linux, docker, kubernetes, cicd, aws, terraform)
router.get("/:pathwayId", protect, listAssignments);
router.get("/:pathwayId/:assignmentId", protect, getAssignment);
router.get("/:pathwayId/:assignmentId/assistance", protect, getAssignmentAssistance);
router.post("/:pathwayId/:assignmentId/assistance/:tier/unlock", protect, assignmentActionLimiter, unlockAssignmentAssistance);
router.post("/:pathwayId/:assignmentId/command", protect, assignmentActionLimiter, runCommand);
router.post("/:pathwayId/:assignmentId/editor", protect, assignmentActionLimiter, submitEditor);
router.post("/:pathwayId/:assignmentId/script", protect, assignmentActionLimiter, submitScript);
router.post("/:pathwayId/:assignmentId/networking-quiz", protect, assignmentActionLimiter, submitNetworking);
router.post("/:pathwayId/:assignmentId/pull-request", protect, assignmentActionLimiter, submitPullRequest);
router.post("/:pathwayId/:assignmentId/cicd-decisions", protect, assignmentActionLimiter, submitCicdDecisions);
router.post("/:pathwayId/:assignmentId/knowledge", protect, assignmentActionLimiter, submitKnowledge);
router.post("/:pathwayId/:assignmentId/confirm", protect, assignmentActionLimiter, submitConfirm);
router.post("/:pathwayId/:assignmentId/reset", protect, assignmentActionLimiter, resetAssignment);
router.post("/:pathwayId/:assignmentId/tasks/:taskId/solution", protect, assignmentActionLimiter, revealTaskSolution);

// Explicit JSON 404 fallback for unmatched assignment sub-routes
router.use((req, res) => {
  res.status(404).json({
    success: false,
    errorCode: "INVALID_ASSIGNMENT_ROUTE",
    message: `Assignment endpoint "${req.method} ${req.originalUrl}" does not exist.`,
  });
});

module.exports = router;
