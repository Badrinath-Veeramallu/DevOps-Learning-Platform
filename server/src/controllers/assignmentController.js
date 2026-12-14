const Progress = require("../models/Progress");
const AssignmentProgress = require("../models/AssignmentProgress");
const { logActivity } = require("../utils/activityLogger");
const {
  GIT_ASSIGNMENTS,
  getAssignmentById,
  sanitizeAssignmentForLearner,
  createInitialRepoState,
} = require("../data/gitAssignments");
const {
  executeVirtualCommand,
  evaluateAssignmentTasks,
  applyEditorSubmission,
  applyPullRequestSubmission,
  applyCicdDecisions,
} = require("../utils/virtualGitEngine");

const MAX_HISTORY_ENTRIES = 100;

async function getCompletedGitSubtopics(userId) {
  const progress = await Progress.findOne({ userId, pathwayId: "git" });
  return new Set(progress?.completedModules || []);
}

async function ensureUnlockedAssignment(userId, assignmentId) {
  const assignment = getAssignmentById(assignmentId);
  if (!assignment) {
    return { errorStatus: 404, errorMessage: `Assignment "${assignmentId}" not found.` };
  }
  const completedSubtopics = await getCompletedGitSubtopics(userId);
  if (!completedSubtopics.has(assignment.subtopicId)) {
    return {
      errorStatus: 403,
      isLocked: true,
      subtopicId: assignment.subtopicId,
      subtopicTitle: assignment.subtopicTitle,
      errorMessage: `Complete Git Subtopic ${assignment.subtopicNumber} (${assignment.subtopicTitle}) to unlock this assignment.`,
    };
  }
  return { assignment };
}

async function getOrCreateAssignmentProgress(userId, assignment) {
  let doc = await AssignmentProgress.findOne({ userId, assignmentId: assignment.id });
  if (!doc) {
    const initialRepo = createInitialRepoState(assignment.id);
    doc = await AssignmentProgress.create({
      userId,
      assignmentId: assignment.id,
      pathwayId: "git",
      subtopicId: assignment.subtopicId,
      status: "not_started",
      completedTaskIds: [],
      currentTaskId: assignment.tasks[0]?.id || "task-1",
      repoState: initialRepo,
      terminalHistory: [],
      completedAt: null,
    });
  }
  return doc;
}

function buildStatusResponse(assignment, doc, isUnlocked) {
  const completedTaskIds = doc?.completedTaskIds || [];
  let status = "not_started";
  if (!isUnlocked) {
    status = "locked";
  } else if (doc?.status === "completed") {
    status = "completed";
  } else if (doc?.status === "in_progress" || completedTaskIds.length > 0 || (doc?.terminalHistory?.length || 0) > 0) {
    status = "in_progress";
  }

  return {
    id: assignment.id,
    number: assignment.number,
    title: assignment.title,
    shortTitle: assignment.shortTitle,
    level: assignment.level,
    subtopicNumber: assignment.subtopicNumber,
    subtopicId: assignment.subtopicId,
    subtopicTitle: assignment.subtopicTitle,
    scenario: assignment.scenario,
    objective: assignment.objective,
    totalTasks: assignment.tasks.length,
    completedTasksCount: completedTaskIds.length,
    completedTaskIds,
    currentTaskId: doc?.currentTaskId || assignment.tasks[0]?.id || "task-1",
    isUnlocked,
    status,
    lockReason: isUnlocked
      ? null
      : `Complete Git Subtopic ${assignment.subtopicNumber} (${assignment.subtopicTitle}) to unlock.`,
    completedAt: doc?.completedAt || null,
  };
}

/**
 * GET /api/assignments/git
 * List all 7 Git assignments with unlock status and user progress.
 */
async function listGitAssignments(req, res) {
  try {
    const userId = req.user._id;
    const [completedSubtopics, progressDocs] = await Promise.all([
      getCompletedGitSubtopics(userId),
      AssignmentProgress.find({ userId, pathwayId: "git" }),
    ]);

    const docById = new Map(progressDocs.map((d) => [d.assignmentId, d]));
    const assignments = GIT_ASSIGNMENTS.map((a) => {
      const isUnlocked = completedSubtopics.has(a.subtopicId);
      const doc = docById.get(a.id);
      return buildStatusResponse(a, doc, isUnlocked);
    });

    return res.status(200).json({
      success: true,
      pathwayId: "git",
      assignments,
    });
  } catch (err) {
    console.error("Error listing Git assignments:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to load Git assignments.",
    });
  }
}

/**
 * GET /api/assignments/git/:assignmentId
 * Retrieve full assignment details and persisted virtual repository state.
 */
async function getGitAssignment(req, res) {
  try {
    const userId = req.user._id;
    const { assignmentId } = req.params;
    const check = await ensureUnlockedAssignment(userId, assignmentId);
    if (check.errorStatus) {
      return res.status(check.errorStatus).json({
        success: false,
        isLocked: Boolean(check.isLocked),
        subtopicId: check.subtopicId || null,
        message: check.errorMessage,
      });
    }

    const doc = await getOrCreateAssignmentProgress(userId, check.assignment);
    return res.status(200).json({
      success: true,
      assignment: sanitizeAssignmentForLearner(check.assignment),
      progress: {
        status: doc.status,
        completedTaskIds: doc.completedTaskIds,
        currentTaskId: doc.currentTaskId,
        repoState: doc.repoState,
        terminalHistory: doc.terminalHistory,
        completedAt: doc.completedAt,
      },
    });
  } catch (err) {
    console.error("Error fetching Git assignment:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to load assignment.",
    });
  }
}

async function persistEvaluation(userId, assignment, doc, nextState, historyEntry) {
  const evaluation = evaluateAssignmentTasks(assignment.id, nextState);
  const wasCompleted = doc.status === "completed";

  doc.repoState = nextState;
  doc.markModified("repoState");
  doc.completedTaskIds = evaluation.completedTaskIds;
  doc.currentTaskId = evaluation.currentTaskId;

  if (historyEntry) {
    const nextHist = [...(doc.terminalHistory || []), historyEntry];
    doc.terminalHistory = nextHist.slice(-MAX_HISTORY_ENTRIES);
  }

  if (evaluation.isCompleted) {
    doc.status = "completed";
    if (!doc.completedAt) {
      doc.completedAt = new Date();
    }
  } else {
    doc.status = "in_progress";
    doc.completedAt = null;
  }

  await doc.save();

  if (!wasCompleted && evaluation.isCompleted) {
    await logActivity(userId, "stop_completed", {
      pathwayId: "git",
      stopSlug: assignment.id,
    });
  }

  return doc;
}

/**
 * POST /api/assignments/git/:assignmentId/command
 * Execute a single virtual Git command on the server.
 */
async function runAssignmentCommand(req, res) {
  try {
    const userId = req.user._id;
    const { assignmentId } = req.params;
    const { command, taskId } = req.body || {};

    const check = await ensureUnlockedAssignment(userId, assignmentId);
    if (check.errorStatus) {
      return res.status(check.errorStatus).json({
        success: false,
        isLocked: Boolean(check.isLocked),
        message: check.errorMessage,
      });
    }

    const doc = await getOrCreateAssignmentProgress(userId, check.assignment);
    const result = executeVirtualCommand(assignmentId, doc.repoState, command);

    const historyEntry = {
      command: typeof command === "string" ? command.trim() : "",
      output: result.output,
      isError: !result.ok,
      taskId: typeof taskId === "string" ? taskId : doc.currentTaskId || null,
      cwd: result.state?.cwd || doc.repoState?.cwd || "taskflow",
      timestamp: new Date(),
    };

    await persistEvaluation(userId, check.assignment, doc, result.state, historyEntry);

    return res.status(200).json({
      success: true,
      commandOk: result.ok,
      output: result.output,
      progress: {
        status: doc.status,
        completedTaskIds: doc.completedTaskIds,
        currentTaskId: doc.currentTaskId,
        repoState: doc.repoState,
        terminalHistory: doc.terminalHistory,
        completedAt: doc.completedAt,
      },
    });
  } catch (err) {
    console.error("Error executing virtual Git command:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to execute command.",
    });
  }
}

/**
 * POST /api/assignments/git/:assignmentId/editor
 * Validate and save simulated file editor content.
 */
async function submitEditorFile(req, res) {
  try {
    const userId = req.user._id;
    const { assignmentId } = req.params;
    const { filePath, content } = req.body || {};

    const check = await ensureUnlockedAssignment(userId, assignmentId);
    if (check.errorStatus) {
      return res.status(check.errorStatus).json({
        success: false,
        isLocked: Boolean(check.isLocked),
        message: check.errorMessage,
      });
    }

    const doc = await getOrCreateAssignmentProgress(userId, check.assignment);
    const result = applyEditorSubmission(assignmentId, doc.repoState, filePath, content);

    if (!result.ok) {
      return res.status(400).json({
        success: false,
        message: result.message,
      });
    }

    await persistEvaluation(userId, check.assignment, doc, result.state, null);

    return res.status(200).json({
      success: true,
      message: result.message,
      progress: {
        status: doc.status,
        completedTaskIds: doc.completedTaskIds,
        currentTaskId: doc.currentTaskId,
        repoState: doc.repoState,
        terminalHistory: doc.terminalHistory,
        completedAt: doc.completedAt,
      },
    });
  } catch (err) {
    console.error("Error submitting editor file:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to validate file changes.",
    });
  }
}

/**
 * POST /api/assignments/git/:assignmentId/pull-request
 * Validate simulated GitHub Pull Request creation.
 */
async function submitPullRequest(req, res) {
  try {
    const userId = req.user._id;
    const { assignmentId } = req.params;

    const check = await ensureUnlockedAssignment(userId, assignmentId);
    if (check.errorStatus) {
      return res.status(check.errorStatus).json({
        success: false,
        isLocked: Boolean(check.isLocked),
        message: check.errorMessage,
      });
    }

    const doc = await getOrCreateAssignmentProgress(userId, check.assignment);
    const result = applyPullRequestSubmission(assignmentId, doc.repoState, req.body);

    if (!result.ok) {
      return res.status(400).json({
        success: false,
        message: result.message,
      });
    }

    await persistEvaluation(userId, check.assignment, doc, result.state, null);

    return res.status(200).json({
      success: true,
      message: result.message,
      progress: {
        status: doc.status,
        completedTaskIds: doc.completedTaskIds,
        currentTaskId: doc.currentTaskId,
        repoState: doc.repoState,
        terminalHistory: doc.terminalHistory,
        completedAt: doc.completedAt,
      },
    });
  } catch (err) {
    console.error("Error creating simulated pull request:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to create pull request.",
    });
  }
}

/**
 * POST /api/assignments/git/:assignmentId/cicd-decisions
 * Validate CI/CD workflow decisions for Assignment 07.
 */
async function submitCicdDecisions(req, res) {
  try {
    const userId = req.user._id;
    const { assignmentId } = req.params;
    const { decisions } = req.body || {};

    const check = await ensureUnlockedAssignment(userId, assignmentId);
    if (check.errorStatus) {
      return res.status(check.errorStatus).json({
        success: false,
        isLocked: Boolean(check.isLocked),
        message: check.errorMessage,
      });
    }

    const doc = await getOrCreateAssignmentProgress(userId, check.assignment);
    const result = applyCicdDecisions(assignmentId, doc.repoState, decisions);

    if (!result.ok) {
      return res.status(400).json({
        success: false,
        message: result.message,
        incorrectDecisions: result.incorrectDecisions || [],
      });
    }

    await persistEvaluation(userId, check.assignment, doc, result.state, null);

    return res.status(200).json({
      success: true,
      message: result.message,
      progress: {
        status: doc.status,
        completedTaskIds: doc.completedTaskIds,
        currentTaskId: doc.currentTaskId,
        repoState: doc.repoState,
        terminalHistory: doc.terminalHistory,
        completedAt: doc.completedAt,
      },
    });
  } catch (err) {
    console.error("Error validating CI/CD decisions:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to validate CI/CD decisions.",
    });
  }
}

/**
 * POST /api/assignments/git/:assignmentId/reset
 * Reset assignment to initial virtual Git state and clear completed tasks/history.
 */
async function resetGitAssignment(req, res) {
  try {
    const userId = req.user._id;
    const { assignmentId } = req.params;

    const check = await ensureUnlockedAssignment(userId, assignmentId);
    if (check.errorStatus) {
      return res.status(check.errorStatus).json({
        success: false,
        isLocked: Boolean(check.isLocked),
        message: check.errorMessage,
      });
    }

    const doc = await getOrCreateAssignmentProgress(userId, check.assignment);
    doc.repoState = createInitialRepoState(assignmentId);
    doc.markModified("repoState");
    doc.completedTaskIds = [];
    doc.currentTaskId = check.assignment.tasks[0]?.id || "task-1";
    doc.status = "not_started";
    doc.terminalHistory = [];
    doc.completedAt = null;
    await doc.save();

    return res.status(200).json({
      success: true,
      message: "Assignment reset to initial repository state.",
      progress: {
        status: doc.status,
        completedTaskIds: doc.completedTaskIds,
        currentTaskId: doc.currentTaskId,
        repoState: doc.repoState,
        terminalHistory: doc.terminalHistory,
        completedAt: doc.completedAt,
      },
    });
  } catch (err) {
    console.error("Error resetting Git assignment:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to reset assignment.",
    });
  }
}

/**
 * POST /api/assignments/git/:assignmentId/tasks/:taskId/solution
 * Explicitly reveal the solution for a single task only when requested by the learner.
 */
async function revealTaskSolution(req, res) {
  try {
    const userId = req.user._id;
    const { assignmentId, taskId } = req.params;
    const check = await ensureUnlockedAssignment(userId, assignmentId);
    if (check.errorStatus) {
      return res.status(check.errorStatus).json({
        success: false,
        isLocked: Boolean(check.isLocked),
        message: check.errorMessage,
      });
    }
    const task = check.assignment.tasks.find((t) => t.id === taskId);
    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found." });
    }
    return res.status(200).json({
      success: true,
      taskId,
      commands: task.commands || null,
      expectedPR: task.expectedPR || null,
    });
  } catch (err) {
    console.error("Error revealing task solution:", err);
    return res.status(500).json({ success: false, message: "Failed to load solution." });
  }
}

module.exports = {
  listGitAssignments,
  getGitAssignment,
  runAssignmentCommand,
  submitEditorFile,
  submitPullRequest,
  submitCicdDecisions,
  resetGitAssignment,
  revealTaskSolution,
};
