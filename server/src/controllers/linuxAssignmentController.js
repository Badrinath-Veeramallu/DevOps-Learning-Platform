const Progress = require("../models/Progress");
const AssignmentProgress = require("../models/AssignmentProgress");
const { logActivity } = require("../utils/activityLogger");
const {
  LINUX_ASSIGNMENTS,
  getLinuxAssignmentById,
  sanitizeLinuxAssignmentForLearner,
  createInitialLinuxEnvState,
} = require("../data/linuxAssignments");
const {
  executeVirtualLinuxCommand,
  evaluateLinuxAssignmentTasks,
  applyLinuxEditorSubmission,
  applyLinuxScriptSubmission,
  applyLinuxNetworkingQuiz,
} = require("../utils/virtualLinuxEngine");

const MAX_HISTORY_ENTRIES = 120;

async function getCompletedLinuxSubtopics(userId) {
  const progress = await Progress.findOne({ userId, pathwayId: "linux" });
  return new Set(progress?.completedModules || []);
}

async function ensureUnlockedLinuxAssignment(userId, assignmentId) {
  const assignment = getLinuxAssignmentById(assignmentId);
  if (!assignment) {
    return { errorStatus: 404, errorMessage: `Assignment "${assignmentId}" not found.` };
  }
  const completedSubtopics = await getCompletedLinuxSubtopics(userId);
  if (!completedSubtopics.has(assignment.subtopicId)) {
    return {
      errorStatus: 403,
      isLocked: true,
      subtopicId: assignment.subtopicId,
      subtopicTitle: assignment.subtopicTitle,
      errorMessage: `Complete Linux Subtopic ${assignment.subtopicNumber} (${assignment.subtopicTitle}) to unlock this assignment.`,
    };
  }
  return { assignment };
}

async function getOrCreateLinuxProgress(userId, assignment) {
  let doc = await AssignmentProgress.findOne({ userId, assignmentId: assignment.id });
  if (!doc) {
    doc = await AssignmentProgress.create({
      userId,
      assignmentId: assignment.id,
      pathwayId: "linux",
      subtopicId: assignment.subtopicId,
      status: "not_started",
      completedTaskIds: [],
      currentTaskId: assignment.tasks[0]?.id || "task-1",
      repoState: createInitialLinuxEnvState(assignment.id),
      terminalHistory: [],
      completedAt: null,
    });
  }
  return doc;
}

async function persistLinuxEvaluation(userId, assignment, doc, nextState, historyEntry) {
  const evaluation = evaluateLinuxAssignmentTasks(assignment.id, nextState);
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
      pathwayId: "linux",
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

async function listLinuxAssignments(req, res) {
  try {
    const userId = req.user._id;
    const [completedSubtopics, docs] = await Promise.all([
      getCompletedLinuxSubtopics(userId),
      AssignmentProgress.find({ userId, pathwayId: "linux" }),
    ]);
    const docById = new Map(docs.map((d) => [d.assignmentId, d]));
    const assignments = LINUX_ASSIGNMENTS.map((a) => {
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
    return res.status(200).json({ success: true, pathwayId: "linux", assignments });
  } catch (err) {
    console.error("Error listing Linux assignments:", err);
    return res.status(500).json({ success: false, message: "Failed to load Linux assignments." });
  }
}

async function getLinuxAssignment(req, res) {
  try {
    const check = await ensureUnlockedLinuxAssignment(req.user._id, req.params.assignmentId);
    if (check.errorStatus) {
      return res.status(check.errorStatus).json({
        success: false,
        isLocked: Boolean(check.isLocked),
        subtopicId: check.subtopicId || null,
        message: check.errorMessage,
      });
    }
    const doc = await getOrCreateLinuxProgress(req.user._id, check.assignment);
    return res.status(200).json({
      success: true,
      assignment: sanitizeLinuxAssignmentForLearner(check.assignment),
      progress: serializeProgress(doc),
    });
  } catch (err) {
    console.error("Error fetching Linux assignment:", err);
    return res.status(500).json({ success: false, message: "Failed to load assignment." });
  }
}

async function runLinuxCommand(req, res) {
  try {
    const { assignmentId } = req.params;
    const { command, taskId } = req.body || {};
    const check = await ensureUnlockedLinuxAssignment(req.user._id, assignmentId);
    if (check.errorStatus) {
      return res.status(check.errorStatus).json({ success: false, isLocked: Boolean(check.isLocked), message: check.errorMessage });
    }
    const doc = await getOrCreateLinuxProgress(req.user._id, check.assignment);
    const result = executeVirtualLinuxCommand(assignmentId, doc.repoState, command);
    const entry = {
      command: typeof command === "string" ? command.trim() : "",
      output: result.output,
      isError: !result.ok,
      taskId: typeof taskId === "string" ? taskId : doc.currentTaskId || null,
      cwd: result.state?.cwd || doc.repoState?.cwd || "/home/student",
      timestamp: new Date(),
    };
    await persistLinuxEvaluation(req.user._id, check.assignment, doc, result.state, entry);
    return res.status(200).json({
      success: true,
      commandOk: result.ok,
      output: result.output,
      progress: serializeProgress(doc),
    });
  } catch (err) {
    console.error("Error running virtual Linux command:", err);
    return res.status(500).json({ success: false, message: "Failed to execute command." });
  }
}

async function submitLinuxEditor(req, res) {
  try {
    const { assignmentId } = req.params;
    const { editorMode, filePath, content } = req.body || {};
    const check = await ensureUnlockedLinuxAssignment(req.user._id, assignmentId);
    if (check.errorStatus) {
      return res.status(check.errorStatus).json({ success: false, isLocked: Boolean(check.isLocked), message: check.errorMessage });
    }
    const doc = await getOrCreateLinuxProgress(req.user._id, check.assignment);
    const result = applyLinuxEditorSubmission(assignmentId, doc.repoState, editorMode, filePath, content);
    if (!result.ok) {
      return res.status(400).json({ success: false, message: result.message });
    }
    await persistLinuxEvaluation(req.user._id, check.assignment, doc, result.state, null);
    return res.status(200).json({ success: true, message: result.message, progress: serializeProgress(doc) });
  } catch (err) {
    console.error("Error saving Linux editor file:", err);
    return res.status(500).json({ success: false, message: "Failed to validate file." });
  }
}

async function submitLinuxScript(req, res) {
  try {
    const { assignmentId } = req.params;
    const { filePath, content } = req.body || {};
    const check = await ensureUnlockedLinuxAssignment(req.user._id, assignmentId);
    if (check.errorStatus) {
      return res.status(check.errorStatus).json({ success: false, isLocked: Boolean(check.isLocked), message: check.errorMessage });
    }
    const doc = await getOrCreateLinuxProgress(req.user._id, check.assignment);
    const result = applyLinuxScriptSubmission(assignmentId, doc.repoState, filePath, content);
    if (!result.ok) {
      return res.status(400).json({ success: false, message: result.message });
    }
    await persistLinuxEvaluation(req.user._id, check.assignment, doc, result.state, null);
    return res.status(200).json({
      success: true,
      message: result.message,
      output: result.output,
      progress: serializeProgress(doc),
    });
  } catch (err) {
    console.error("Error executing Linux script:", err);
    return res.status(500).json({ success: false, message: "Failed to validate script." });
  }
}

async function submitLinuxNetworking(req, res) {
  try {
    const { assignmentId } = req.params;
    const { answers } = req.body || {};
    const check = await ensureUnlockedLinuxAssignment(req.user._id, assignmentId);
    if (check.errorStatus) {
      return res.status(check.errorStatus).json({ success: false, isLocked: Boolean(check.isLocked), message: check.errorMessage });
    }
    const doc = await getOrCreateLinuxProgress(req.user._id, check.assignment);
    const result = applyLinuxNetworkingQuiz(assignmentId, doc.repoState, answers);
    if (!result.ok) {
      return res.status(400).json({ success: false, message: result.message });
    }
    await persistLinuxEvaluation(req.user._id, check.assignment, doc, result.state, null);
    return res.status(200).json({ success: true, message: result.message, progress: serializeProgress(doc) });
  } catch (err) {
    console.error("Error validating networking answers:", err);
    return res.status(500).json({ success: false, message: "Failed to validate networking answers." });
  }
}

async function resetLinuxAssignment(req, res) {
  try {
    const { assignmentId } = req.params;
    const check = await ensureUnlockedLinuxAssignment(req.user._id, assignmentId);
    if (check.errorStatus) {
      return res.status(check.errorStatus).json({ success: false, isLocked: Boolean(check.isLocked), message: check.errorMessage });
    }
    const doc = await getOrCreateLinuxProgress(req.user._id, check.assignment);
    doc.repoState = createInitialLinuxEnvState(assignmentId);
    doc.markModified("repoState");
    doc.completedTaskIds = [];
    doc.currentTaskId = check.assignment.tasks[0]?.id || "task-1";
    doc.status = "not_started";
    doc.terminalHistory = [];
    doc.completedAt = null;
    await doc.save();
    return res.status(200).json({ success: true, message: "Assignment reset.", progress: serializeProgress(doc) });
  } catch (err) {
    console.error("Error resetting Linux assignment:", err);
    return res.status(500).json({ success: false, message: "Failed to reset assignment." });
  }
}

async function revealLinuxTaskSolution(req, res) {
  try {
    const { assignmentId, taskId } = req.params;
    const check = await ensureUnlockedLinuxAssignment(req.user._id, assignmentId);
    if (check.errorStatus) {
      return res.status(check.errorStatus).json({ success: false, isLocked: Boolean(check.isLocked), message: check.errorMessage });
    }
    const task = check.assignment.tasks.find((t) => t.id === taskId);
    if (!task) return res.status(404).json({ success: false, message: "Task not found." });
    return res.status(200).json({
      success: true,
      taskId,
      commands: task.commands || null,
    });
  } catch (err) {
    console.error("Error revealing Linux task solution:", err);
    return res.status(500).json({ success: false, message: "Failed to load solution." });
  }
}

module.exports = {
  listLinuxAssignments,
  getLinuxAssignment,
  runLinuxCommand,
  submitLinuxEditor,
  submitLinuxScript,
  submitLinuxNetworking,
  resetLinuxAssignment,
  revealLinuxTaskSolution,
};
