const Progress = require("../models/Progress");
const AssignmentProgress = require("../models/AssignmentProgress");
const { logActivity } = require("../utils/activityLogger");
const {
  DOCKER_ASSIGNMENTS,
  getDockerAssignmentById,
  sanitizeDockerAssignmentForLearner,
  createInitialDockerEnvState,
} = require("../data/dockerAssignments");
const {
  executeVirtualDockerCommand,
  applyDockerEditorSubmission,
  applyDockerKnowledgeAnswer,
  applyDockerConfirm,
  evaluateDockerAssignmentTasks,
} = require("../utils/virtualDockerEngine");

const MAX_HISTORY_ENTRIES = 120;

async function getCompletedDockerSubtopics(userId) {
  const progress = await Progress.findOne({ userId, pathwayId: "docker" });
  return new Set(progress?.completedModules || []);
}

async function ensureUnlockedDockerAssignment(userId, assignmentId) {
  const assignment = getDockerAssignmentById(assignmentId);
  if (!assignment) {
    return { errorStatus: 404, errorMessage: `Assignment "${assignmentId}" not found.` };
  }
  const completedSubtopics = await getCompletedDockerSubtopics(userId);
  if (!completedSubtopics.has(assignment.subtopicId)) {
    return {
      errorStatus: 403,
      isLocked: true,
      subtopicId: assignment.subtopicId,
      subtopicTitle: assignment.subtopicTitle,
      errorMessage: `Complete Docker Subtopic ${assignment.subtopicNumber} (${assignment.subtopicTitle}) to unlock this assignment.`,
    };
  }
  return { assignment };
}

async function getOrCreateDockerProgress(userId, assignment) {
  let doc = await AssignmentProgress.findOne({ userId, assignmentId: assignment.id });
  if (!doc) {
    doc = await AssignmentProgress.create({
      userId,
      assignmentId: assignment.id,
      pathwayId: "docker",
      subtopicId: assignment.subtopicId,
      status: "not_started",
      completedTaskIds: [],
      currentTaskId: assignment.tasks[0]?.id || "task-1",
      repoState: createInitialDockerEnvState(assignment.id),
      terminalHistory: [],
      completedAt: null,
    });
  }
  return doc;
}

async function persistDockerEvaluation(userId, assignment, doc, nextState, historyEntry) {
  const evaluation = evaluateDockerAssignmentTasks(assignment.id, nextState);
  const wasCompleted = doc.status === "completed";

  doc.repoState = nextState;
  doc.markModified("repoState");
  doc.completedTaskIds = evaluation.completedTaskIds;
  doc.currentTaskId = evaluation.currentTaskId;

  if (historyEntry) {
    doc.terminalHistory = [...(doc.terminalHistory || []), historyEntry].slice(-MAX_HISTORY_ENTRIES);
  }

  if (evaluation.isCompleted) {
    doc.status = "completed";
    if (!doc.completedAt) doc.completedAt = new Date();
  } else {
    doc.status = "in_progress";
    doc.completedAt = null;
  }

  await doc.save();

  if (!wasCompleted && evaluation.isCompleted) {
    await logActivity(userId, "stop_completed", {
      pathwayId: "docker",
      stopSlug: assignment.id,
    });
  }
  return doc;
}

function serializeProgress(doc) {
  return {
    status: doc.status,
    completedTaskIds: doc.completedTaskIds,
    currentTaskId: doc.currentTaskId,
    repoState: doc.repoState,
    terminalHistory: doc.terminalHistory,
    completedAt: doc.completedAt,
  };
}

async function listDockerAssignments(req, res) {
  try {
    const userId = req.user._id;
    const [completedSubtopics, docs] = await Promise.all([
      getCompletedDockerSubtopics(userId),
      AssignmentProgress.find({ userId, pathwayId: "docker" }),
    ]);
    const docById = new Map(docs.map((d) => [d.assignmentId, d]));
    const assignments = DOCKER_ASSIGNMENTS.map((a) => {
      const isUnlocked = completedSubtopics.has(a.subtopicId);
      const doc = docById.get(a.id);
      const completedTaskIds = doc?.completedTaskIds || [];
      let status = "not_started";
      if (!isUnlocked) status = "locked";
      else if (doc?.status === "completed") status = "completed";
      else if (doc?.status === "in_progress" || completedTaskIds.length > 0 || (doc?.terminalHistory?.length || 0) > 0) status = "in_progress";
      return {
        id: a.id,
        number: a.number,
        title: a.title,
        shortTitle: a.shortTitle,
        level: a.level,
        subtopicNumber: a.subtopicNumber,
        subtopicId: a.subtopicId,
        subtopicTitle: a.subtopicTitle,
        totalTasks: a.tasks.length,
        completedTasksCount: completedTaskIds.length,
        isUnlocked,
        status,
      };
    });
    return res.status(200).json({ success: true, pathwayId: "docker", assignments });
  } catch (err) {
    console.error("Error listing Docker assignments:", err);
    return res.status(500).json({ success: false, message: "Failed to load Docker assignments." });
  }
}

async function getDockerAssignment(req, res) {
  try {
    const check = await ensureUnlockedDockerAssignment(req.user._id, req.params.assignmentId);
    if (check.errorStatus) {
      return res.status(check.errorStatus).json({
        success: false,
        isLocked: Boolean(check.isLocked),
        subtopicId: check.subtopicId || null,
        message: check.errorMessage,
      });
    }
    const doc = await getOrCreateDockerProgress(req.user._id, check.assignment);
    return res.status(200).json({
      success: true,
      assignment: sanitizeDockerAssignmentForLearner(check.assignment),
      progress: serializeProgress(doc),
    });
  } catch (err) {
    console.error("Error fetching Docker assignment:", err);
    return res.status(500).json({ success: false, message: "Failed to load assignment." });
  }
}

async function runDockerCommand(req, res) {
  try {
    const { assignmentId } = req.params;
    const { command, taskId } = req.body || {};
    const check = await ensureUnlockedDockerAssignment(req.user._id, assignmentId);
    if (check.errorStatus) {
      return res.status(check.errorStatus).json({ success: false, isLocked: Boolean(check.isLocked), message: check.errorMessage });
    }
    const doc = await getOrCreateDockerProgress(req.user._id, check.assignment);
    const result = executeVirtualDockerCommand(assignmentId, doc.repoState, command);
    const entry = {
      command: typeof command === "string" ? command.trim() : "",
      output: result.output,
      isError: !result.ok,
      taskId: typeof taskId === "string" ? taskId : doc.currentTaskId || null,
      cwd: result.state?.cwd || doc.repoState?.cwd || "~",
      timestamp: new Date(),
    };
    await persistDockerEvaluation(req.user._id, check.assignment, doc, result.state, entry);
    return res.status(200).json({
      success: true,
      commandOk: result.ok,
      output: result.output,
      progress: serializeProgress(doc),
    });
  } catch (err) {
    console.error("Error running virtual Docker command:", err);
    return res.status(500).json({ success: false, message: "Failed to execute command." });
  }
}

async function submitDockerEditor(req, res) {
  try {
    const { assignmentId } = req.params;
    const { filePath, content, secondaryFile, secondaryContent } = req.body || {};
    const check = await ensureUnlockedDockerAssignment(req.user._id, assignmentId);
    if (check.errorStatus) {
      return res.status(check.errorStatus).json({ success: false, isLocked: Boolean(check.isLocked), message: check.errorMessage });
    }
    const doc = await getOrCreateDockerProgress(req.user._id, check.assignment);
    const result = applyDockerEditorSubmission(assignmentId, doc.repoState, filePath, content, secondaryFile, secondaryContent);
    if (!result.ok) {
      return res.status(400).json({ success: false, message: result.message });
    }
    await persistDockerEvaluation(req.user._id, check.assignment, doc, result.state, null);
    return res.status(200).json({ success: true, message: result.message, progress: serializeProgress(doc) });
  } catch (err) {
    console.error("Error saving Docker editor file:", err);
    return res.status(500).json({ success: false, message: "Failed to validate file." });
  }
}

async function submitDockerKnowledge(req, res) {
  try {
    const { assignmentId } = req.params;
    const { taskId, selectedOption } = req.body || {};
    const check = await ensureUnlockedDockerAssignment(req.user._id, assignmentId);
    if (check.errorStatus) {
      return res.status(check.errorStatus).json({ success: false, isLocked: Boolean(check.isLocked), message: check.errorMessage });
    }
    const doc = await getOrCreateDockerProgress(req.user._id, check.assignment);
    const result = applyDockerKnowledgeAnswer(check.assignment, doc.repoState, taskId, selectedOption);
    if (!result.ok) {
      return res.status(400).json({ success: false, message: result.message });
    }
    await persistDockerEvaluation(req.user._id, check.assignment, doc, result.state, null);
    return res.status(200).json({ success: true, message: result.message, progress: serializeProgress(doc) });
  } catch (err) {
    console.error("Error validating Docker knowledge task:", err);
    return res.status(500).json({ success: false, message: "Failed to validate answer." });
  }
}

async function submitDockerConfirm(req, res) {
  try {
    const { assignmentId } = req.params;
    const { taskId, confirmed } = req.body || {};
    const check = await ensureUnlockedDockerAssignment(req.user._id, assignmentId);
    if (check.errorStatus) {
      return res.status(check.errorStatus).json({ success: false, isLocked: Boolean(check.isLocked), message: check.errorMessage });
    }
    const doc = await getOrCreateDockerProgress(req.user._id, check.assignment);
    const result = applyDockerConfirm(check.assignment, doc.repoState, taskId, confirmed);
    if (!result.ok) {
      return res.status(400).json({ success: false, message: result.message });
    }
    await persistDockerEvaluation(req.user._id, check.assignment, doc, result.state, null);
    return res.status(200).json({ success: true, message: result.message, progress: serializeProgress(doc) });
  } catch (err) {
    console.error("Error confirming Docker task:", err);
    return res.status(500).json({ success: false, message: "Failed to record confirmation." });
  }
}

async function resetDockerAssignment(req, res) {
  try {
    const { assignmentId } = req.params;
    const check = await ensureUnlockedDockerAssignment(req.user._id, assignmentId);
    if (check.errorStatus) {
      return res.status(check.errorStatus).json({ success: false, isLocked: Boolean(check.isLocked), message: check.errorMessage });
    }
    const doc = await getOrCreateDockerProgress(req.user._id, check.assignment);
    doc.repoState = createInitialDockerEnvState(assignmentId);
    doc.markModified("repoState");
    doc.completedTaskIds = [];
    doc.currentTaskId = check.assignment.tasks[0]?.id || "task-1";
    doc.status = "not_started";
    doc.terminalHistory = [];
    doc.completedAt = null;
    await doc.save();
    return res.status(200).json({ success: true, message: "Assignment reset.", progress: serializeProgress(doc) });
  } catch (err) {
    console.error("Error resetting Docker assignment:", err);
    return res.status(500).json({ success: false, message: "Failed to reset assignment." });
  }
}

async function revealDockerTaskSolution(req, res) {
  try {
    const { assignmentId, taskId } = req.params;
    const check = await ensureUnlockedDockerAssignment(req.user._id, assignmentId);
    if (check.errorStatus) {
      return res.status(check.errorStatus).json({ success: false, isLocked: Boolean(check.isLocked), message: check.errorMessage });
    }
    const task = check.assignment.tasks.find((t) => t.id === taskId);
    if (!task) return res.status(404).json({ success: false, message: "Task not found." });
    return res.status(200).json({
      success: true,
      taskId,
      commands: task.commands || null,
      correctOption: typeof task.correctOption === "number" ? task.correctOption : null,
    });
  } catch (err) {
    console.error("Error revealing Docker task solution:", err);
    return res.status(500).json({ success: false, message: "Failed to load solution." });
  }
}

module.exports = {
  listDockerAssignments,
  getDockerAssignment,
  runDockerCommand,
  submitDockerEditor,
  submitDockerKnowledge,
  submitDockerConfirm,
  resetDockerAssignment,
  revealDockerTaskSolution,
};
