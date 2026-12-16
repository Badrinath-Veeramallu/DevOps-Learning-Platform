const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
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
  revealTaskSolution,
} = require("../controllers/centralAssignmentController");

// Unified parameterized assignment routes for ALL registered modules
// (git, linux, docker, kubernetes, and any future module in assignmentRegistry.js)
router.get("/:pathwayId", protect, listAssignments);
router.get("/:pathwayId/:assignmentId", protect, getAssignment);
router.post("/:pathwayId/:assignmentId/command", protect, runCommand);
router.post("/:pathwayId/:assignmentId/editor", protect, submitEditor);
router.post("/:pathwayId/:assignmentId/script", protect, submitScript);
router.post("/:pathwayId/:assignmentId/networking-quiz", protect, submitNetworking);
router.post("/:pathwayId/:assignmentId/pull-request", protect, submitPullRequest);
router.post("/:pathwayId/:assignmentId/cicd-decisions", protect, submitCicdDecisions);
router.post("/:pathwayId/:assignmentId/knowledge", protect, submitKnowledge);
router.post("/:pathwayId/:assignmentId/confirm", protect, submitConfirm);
router.post("/:pathwayId/:assignmentId/reset", protect, resetAssignment);
router.post("/:pathwayId/:assignmentId/tasks/:taskId/solution", protect, revealTaskSolution);

// Explicit JSON 404 fallback for unmatched assignment sub-routes
router.use((req, res) => {
  res.status(404).json({
    success: false,
    errorCode: "INVALID_ASSIGNMENT_ROUTE",
    message: `Assignment endpoint "${req.method} ${req.originalUrl}" does not exist.`,
  });
});

module.exports = router;
