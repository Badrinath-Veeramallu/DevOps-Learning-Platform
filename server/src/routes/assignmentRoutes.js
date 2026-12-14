const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const {
  listGitAssignments,
  getGitAssignment,
  runAssignmentCommand,
  submitEditorFile,
  submitPullRequest,
  submitCicdDecisions,
  resetGitAssignment,
  revealTaskSolution,
} = require("../controllers/assignmentController");
const {
  listLinuxAssignments,
  getLinuxAssignment,
  runLinuxCommand,
  submitLinuxEditor,
  submitLinuxScript,
  submitLinuxNetworking,
  resetLinuxAssignment,
  revealLinuxTaskSolution,
} = require("../controllers/linuxAssignmentController");
const {
  listDockerAssignments,
  getDockerAssignment,
  runDockerCommand,
  submitDockerEditor,
  submitDockerKnowledge,
  submitDockerConfirm,
  resetDockerAssignment,
  revealDockerTaskSolution,
} = require("../controllers/dockerAssignmentController");

// Git Practical Assignments
router.get("/git", protect, listGitAssignments);
router.get("/git/:assignmentId", protect, getGitAssignment);
router.post("/git/:assignmentId/command", protect, runAssignmentCommand);
router.post("/git/:assignmentId/editor", protect, submitEditorFile);
router.post("/git/:assignmentId/pull-request", protect, submitPullRequest);
router.post("/git/:assignmentId/cicd-decisions", protect, submitCicdDecisions);
router.post("/git/:assignmentId/reset", protect, resetGitAssignment);
router.post("/git/:assignmentId/tasks/:taskId/solution", protect, revealTaskSolution);

// Linux Practical Assignments
router.get("/linux", protect, listLinuxAssignments);
router.get("/linux/:assignmentId", protect, getLinuxAssignment);
router.post("/linux/:assignmentId/command", protect, runLinuxCommand);
router.post("/linux/:assignmentId/editor", protect, submitLinuxEditor);
router.post("/linux/:assignmentId/script", protect, submitLinuxScript);
router.post("/linux/:assignmentId/networking-quiz", protect, submitLinuxNetworking);
router.post("/linux/:assignmentId/reset", protect, resetLinuxAssignment);
router.post("/linux/:assignmentId/tasks/:taskId/solution", protect, revealLinuxTaskSolution);

// Docker Practical Assignments
router.get("/docker", protect, listDockerAssignments);
router.get("/docker/:assignmentId", protect, getDockerAssignment);
router.post("/docker/:assignmentId/command", protect, runDockerCommand);
router.post("/docker/:assignmentId/editor", protect, submitDockerEditor);
router.post("/docker/:assignmentId/knowledge", protect, submitDockerKnowledge);
router.post("/docker/:assignmentId/confirm", protect, submitDockerConfirm);
router.post("/docker/:assignmentId/reset", protect, resetDockerAssignment);
router.post("/docker/:assignmentId/tasks/:taskId/solution", protect, revealDockerTaskSolution);

module.exports = router;
