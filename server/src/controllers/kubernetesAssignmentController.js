const AssignmentProgress = require("../models/AssignmentProgress");
const { logActivity } = require("../utils/activityLogger");
const { handleAssignmentCompleted } = require("../services/arenaService");
const {
  checkPathwayUnlocked,
  sendAssignmentAuthError,
} = require("../utils/assignmentAuthorization");
const {
  KUBERNETES_ASSIGNMENTS,
  getKubernetesAssignmentById,
  sanitizeKubernetesAssignmentForLearner,
  createInitialKubernetesEnvState,
} = require("../data/kubernetesAssignments");
const {
  executeVirtualKubernetesCommand,
  evaluateKubernetesAssignmentTasks,
} = require("../utils/virtualKubernetesEngine");

const MAX_HISTORY_ENTRIES = 120;

async function ensureUnlockedKubernetesAssignment(userId, assignmentId) {
  const assignment = getKubernetesAssignmentById(assignmentId);
  if (!assignment) {
    return { errorStatus: 404, errorCode: "UNKNOWN_ASSIGNMENT", errorMessage: `Assignment "${assignmentId}" not found.` };
  }
  const unlockCheck = await checkPathwayUnlocked(userId, "kubernetes");
  if (!unlockCheck.allowed) {
    return unlockCheck;
  }
  return { assignment };
}

async function getOrCreateKubernetesProgress(userId, assignment) {
  let doc = await AssignmentProgress.findOne({ userId, assignmentId: assignment.id });
  if (!doc) {
    doc = await AssignmentProgress.create({
      userId,
      assignmentId: assignment.id,
      pathwayId: "kubernetes",
      subtopicId: assignment.subtopicId,
      status: "not_started",
      completedTaskIds: [],
      currentTaskId: assignment.tasks[0]?.id || "task-1",
      repoState: createInitialKubernetesEnvState(assignment.id),
      terminalHistory: [],
      completedAt: null,
    });
  }
  return doc;
}

async function persistKubernetesEvaluation(userId, assignment, doc, nextState, historyEntry) {
  const evaluation = evaluateKubernetesAssignmentTasks(assignment.id, nextState);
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
      pathwayId: "kubernetes",
      stopSlug: assignment.id,
    });
    try {
      await handleAssignmentCompleted(userId, "kubernetes", assignment.id);
    } catch (arenaErr) {
      console.error("[Arena] kubernetes assignment hook error:", arenaErr.message);
    }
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

async function listKubernetesAssignments(req, res) {
  try {
    const userId = req.user?._id;
    const unlockCheck = await checkPathwayUnlocked(userId, "kubernetes");
    if (!unlockCheck.allowed) {
      return sendAssignmentAuthError(res, unlockCheck);
    }
    const docs = await AssignmentProgress.find({ userId, pathwayId: "kubernetes" });
    const docById = new Map(docs.map((d) => [d.assignmentId, d]));
    const assignments = KUBERNETES_ASSIGNMENTS.map((a) => {
      const doc = docById.get(a.id);
      const completedTaskIds = doc?.completedTaskIds || [];
      let status = "not_started";
      if (doc?.status === "completed") status = "completed";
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
        isUnlocked: true,
        status,
      };
    });
    return res.status(200).json({ success: true, pathwayId: "kubernetes", assignments });
  } catch (err) {
    console.error("Error listing Kubernetes assignments:", err);
    return res.status(500).json({ success: false, message: "Failed to load Kubernetes assignments." });
  }
}

async function getKubernetesAssignment(req, res) {
  try {
    const check = await ensureUnlockedKubernetesAssignment(req.user?._id, req.params.assignmentId);
    if (check.errorStatus) {
      return sendAssignmentAuthError(res, check);
    }
    const doc = await getOrCreateKubernetesProgress(req.user._id, check.assignment);
    return res.status(200).json({
      success: true,
      assignment: sanitizeKubernetesAssignmentForLearner(check.assignment),
      progress: serializeProgress(doc),
    });
  } catch (err) {
    console.error("Error fetching Kubernetes assignment:", err);
    return res.status(500).json({ success: false, message: "Failed to load assignment." });
  }
}

async function runKubernetesCommand(req, res) {
  try {
    const { assignmentId } = req.params;
    const { command, taskId } = req.body || {};
    const check = await ensureUnlockedKubernetesAssignment(req.user?._id, assignmentId);
    if (check.errorStatus) {
      return sendAssignmentAuthError(res, check);
    }
    const doc = await getOrCreateKubernetesProgress(req.user._id, check.assignment);
    const result = executeVirtualKubernetesCommand(assignmentId, doc.repoState, command);
    const entry = {
      command: typeof command === "string" ? command.trim() : "",
      output: result.output,
      isError: !result.ok,
      taskId: typeof taskId === "string" ? taskId : doc.currentTaskId || null,
      cwd: result.state?.cwd || doc.repoState?.cwd || "novacart",
      timestamp: new Date(),
    };
    await persistKubernetesEvaluation(req.user._id, check.assignment, doc, result.state, entry);
    return res.status(200).json({
      success: true,
      commandOk: result.ok,
      output: result.output,
      progress: serializeProgress(doc),
    });
  } catch (err) {
    console.error("Error running virtual Kubernetes command:", err);
    return res.status(500).json({ success: false, message: "Failed to execute command." });
  }
}

async function resetKubernetesAssignment(req, res) {
  try {
    const { assignmentId } = req.params;
    const check = await ensureUnlockedKubernetesAssignment(req.user?._id, assignmentId);
    if (check.errorStatus) {
      return sendAssignmentAuthError(res, check);
    }
    const doc = await getOrCreateKubernetesProgress(req.user._id, check.assignment);
    doc.repoState = createInitialKubernetesEnvState(assignmentId);
    doc.markModified("repoState");
    doc.completedTaskIds = [];
    doc.currentTaskId = check.assignment.tasks[0]?.id || "task-1";
    doc.status = "not_started";
    doc.terminalHistory = [];
    doc.completedAt = null;
    await doc.save();
    return res.status(200).json({ success: true, message: "Assignment reset.", progress: serializeProgress(doc) });
  } catch (err) {
    console.error("Error resetting Kubernetes assignment:", err);
    return res.status(500).json({ success: false, message: "Failed to reset assignment." });
  }
}

async function revealKubernetesTaskSolution(req, res) {
  try {
    const { assignmentId, taskId } = req.params;
    const check = await ensureUnlockedKubernetesAssignment(req.user?._id, assignmentId);
    if (check.errorStatus) {
      return sendAssignmentAuthError(res, check);
    }
    const task = check.assignment.tasks.find((t) => t.id === taskId);
    if (!task) return res.status(404).json({ success: false, message: "Task not found." });
    return res.status(200).json({
      success: true,
      taskId,
      commands: task.commands || null,
    });
  } catch (err) {
    console.error("Error revealing Kubernetes task solution:", err);
    return res.status(500).json({ success: false, message: "Failed to load solution." });
  }
}

module.exports = {
  listKubernetesAssignments,
  getKubernetesAssignment,
  runKubernetesCommand,
  resetKubernetesAssignment,
  revealKubernetesTaskSolution,
};
