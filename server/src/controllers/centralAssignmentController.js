const AssignmentProgress = require("../models/AssignmentProgress");
const Progress = require("../models/Progress");
const { logActivity } = require("../utils/activityLogger");
const {
  handleAssignmentCompleted,
  handleAssignmentTaskCompleted,
} = require("../services/arenaService");
const {
  ASSISTANCE_TIERS,
  getWallet,
  getRulesPayload,
  purchaseAssignmentAssistance,
  hasUnlockedAssistance,
  getUserAssignmentUnlocks,
} = require("../services/learningPointsService");
const {
  getAssignmentAssistanceContent,
  getAssignmentAssistanceSummary,
} = require("../data/assignmentAssistance");
const { resolveModuleAndAssignment } = require("../data/assignmentRegistry");
const {
  checkPathwayUnlocked,
  authorizeAssignmentRegistryAccess,
  sendAssignmentAuthError,
} = require("../utils/assignmentAuthorization");

const MAX_HISTORY_ENTRIES = 120;

/**
 * Strips any task-level hints/solutions from public assignment payloads so locked
 * hints and answers can NEVER leak before purchase.
 */
function stripLockedAssistanceFromAssignment(sanitized) {
  if (!sanitized || !Array.isArray(sanitized.tasks)) return sanitized;
  return {
    ...sanitized,
    tasks: sanitized.tasks.map((task) => {
      const safeTask = { ...task };
      delete safeTask.hints;
      delete safeTask.commands;
      delete safeTask.expectedPR;
      delete safeTask.correctOption;
      delete safeTask.expectedFileContent;
      delete safeTask.solutionContent;
      delete safeTask.decisions;
      return safeTask;
    }),
  };
}

/**
 * Ensures Progress.startedAt is recorded the first time a learner begins a pathway
 * so the 24-hour module completion bonus (+5 LP) uses an authoritative start time.
 */
async function ensurePathwayStartedAt(userId, pathwayId) {
  try {
    const existing = await Progress.findOne({ userId, pathwayId }).select("startedAt").lean();
    if (!existing) {
      await Progress.updateOne(
        { userId, pathwayId },
        {
          $setOnInsert: {
            userId,
            pathwayId,
            completedModules: [],
            startedAt: new Date(),
            lastUpdated: new Date(),
          },
        },
        { upsert: true }
      );
    } else if (!existing.startedAt) {
      await Progress.updateOne(
        { userId, pathwayId, startedAt: null },
        { $set: { startedAt: new Date() } }
      );
    }
  } catch (err) {
    if (!(err && err.code === 11000)) {
      console.error("[Progress] ensurePathwayStartedAt error:", err.message);
    }
  }
}

async function getOrCreateProgress(userId, mod, assignment) {
  let doc = await AssignmentProgress.findOne({ userId, assignmentId: assignment.id });
  if (!doc) {
    doc = await AssignmentProgress.create({
      userId,
      assignmentId: assignment.id,
      pathwayId: mod.pathwayId,
      subtopicId: assignment.subtopicId,
      status: "not_started",
      completedTaskIds: [],
      currentTaskId: assignment.tasks[0]?.id || "task-1",
      repoState: mod.createInitialState(assignment.id),
      terminalHistory: [],
      completedAt: null,
    });
    await ensurePathwayStartedAt(userId, mod.pathwayId);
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

async function persistEvaluation(userId, mod, assignment, doc, nextState, historyEntry) {
  const evaluation = mod.evaluateTasks(assignment.id, nextState);
  const wasCompleted = doc.status === "completed";
  const prevCompletedTaskSet = new Set(doc.completedTaskIds || []);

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

  // Award +10 LP for each newly validated practical assignment task (strictly idempotent)
  const newlyCompletedTaskIds = (evaluation.completedTaskIds || []).filter(
    (taskId) => !prevCompletedTaskSet.has(taskId)
  );
  let lpAwarded = 0;
  let awardedTasks = [];
  let wallet = null;

  for (const taskId of newlyCompletedTaskIds) {
    try {
      const lpRes = await handleAssignmentTaskCompleted(userId, mod.pathwayId, assignment, taskId);
      if (lpRes?.awarded) {
        lpAwarded += lpRes.amount;
        awardedTasks.push(taskId);
      }
      if (lpRes?.wallet) {
        wallet = lpRes.wallet;
      }
    } catch (lpErr) {
      console.error("[LP] assignment task hook error:", lpErr.message);
    }
  }

  if (!wasCompleted && evaluation.isCompleted) {
    await logActivity(userId, "stop_completed", {
      pathwayId: mod.pathwayId,
      stopSlug: assignment.id,
    });
    try {
      await handleAssignmentCompleted(userId, mod.pathwayId, assignment.id);
    } catch (arenaErr) {
      console.error("[Arena] assignment hook error:", arenaErr.message);
    }
  }

  return { doc, lpAwarded, awardedTasks, wallet };
}

async function listAssignments(req, res) {
  try {
    const resolved = resolveModuleAndAssignment(req.params.pathwayId);
    if (resolved.errorStatus) {
      return sendAssignmentAuthError(res, resolved);
    }
    const { mod } = resolved;
    const unlockCheck = await checkPathwayUnlocked(req.user?._id, mod.pathwayId);
    if (!unlockCheck.allowed) {
      return sendAssignmentAuthError(res, unlockCheck);
    }
    const docs = await AssignmentProgress.find({ userId: req.user._id, pathwayId: mod.pathwayId });
    const docById = new Map(docs.map((d) => [d.assignmentId, d]));

    const assignments = mod.assignments.map((a) => {
      const doc = docById.get(a.id);
      const completedTaskIds = doc?.completedTaskIds || [];
      let status = "not_started";
      if (doc?.status === "completed") status = "completed";
      else if (
        doc?.status === "in_progress" ||
        completedTaskIds.length > 0 ||
        (doc?.terminalHistory?.length || 0) > 0
      ) {
        status = "in_progress";
      }
      return {
        id: a.id,
        number: a.number,
        title: a.title,
        shortTitle: a.shortTitle,
        level: a.level,
        subtopicNumber: a.subtopicNumber,
        subtopicId: a.subtopicId,
        subtopicTitle: a.subtopicTitle,
        scenario: a.scenario,
        objective: a.objective,
        totalTasks: a.tasks.length,
        completedTasksCount: completedTaskIds.length,
        completedTaskIds,
        currentTaskId: doc?.currentTaskId || a.tasks[0]?.id || "task-1",
        isUnlocked: true,
        status,
        completedAt: doc?.completedAt || null,
      };
    });

    return res.status(200).json({ success: true, pathwayId: mod.pathwayId, assignments });
  } catch (err) {
    console.error("Error listing assignments:", err);
    return res.status(500).json({ success: false, message: "Failed to load assignments." });
  }
}

async function getAssignment(req, res) {
  try {
    const { pathwayId, assignmentId } = req.params;
    const resolved = await authorizeAssignmentRegistryAccess({
      userId: req.user?._id,
      assignmentId,
      requestedPathwayId: pathwayId,
    });
    if (resolved.errorStatus) {
      return sendAssignmentAuthError(res, resolved);
    }
    const { mod, assignment } = resolved;
    const [doc, wallet, unlockMap] = await Promise.all([
      getOrCreateProgress(req.user._id, mod, assignment),
      getWallet(req.user._id),
      getUserAssignmentUnlocks(req.user._id, assignment.id),
    ]);

    return res.status(200).json({
      success: true,
      assignment: stripLockedAssistanceFromAssignment(mod.sanitize(assignment)),
      progress: serializeProgress(doc),
      wallet,
      assistance: getAssignmentAssistanceSummary(mod.pathwayId, assignment.id, unlockMap),
    });
  } catch (err) {
    console.error("Error fetching assignment:", err);
    return res.status(500).json({ success: false, message: "Failed to load assignment." });
  }
}

async function runCommand(req, res) {
  try {
    const { pathwayId, assignmentId } = req.params;
    const { command, taskId } = req.body || {};
    if (typeof command !== "string" || command.length > 2000) {
      return res.status(400).json({
        success: false,
        message: "Command must be a string within 2000 characters.",
      });
    }
    const resolved = await authorizeAssignmentRegistryAccess({
      userId: req.user?._id,
      assignmentId,
      requestedPathwayId: pathwayId,
    });
    if (resolved.errorStatus) {
      return sendAssignmentAuthError(res, resolved);
    }
    const { mod, assignment } = resolved;
    const doc = await getOrCreateProgress(req.user._id, mod, assignment);
    const result = mod.executeCommand(assignment.id, doc.repoState, command);
    const entry = {
      command: typeof command === "string" ? command.trim() : "",
      output: result.output,
      isError: !result.ok,
      taskId: typeof taskId === "string" ? taskId : doc.currentTaskId || null,
      cwd: result.state?.cwd || doc.repoState?.cwd || mod.defaultCwd,
      timestamp: new Date(),
    };
    const evalRes = await persistEvaluation(req.user._id, mod, assignment, doc, result.state, entry);
    return res.status(200).json({
      success: true,
      commandOk: result.ok,
      output: result.output,
      progress: serializeProgress(evalRes.doc),
      lpAwarded: evalRes.lpAwarded,
      awardedTasks: evalRes.awardedTasks,
      ...(evalRes.wallet ? { wallet: evalRes.wallet } : {}),
    });
  } catch (err) {
    console.error("Error executing virtual command:", err);
    return res.status(500).json({ success: false, message: "Failed to execute command." });
  }
}

async function runModuleAction(actionKey, req, res) {
  try {
    const { pathwayId, assignmentId } = req.params;
    const resolved = await authorizeAssignmentRegistryAccess({
      userId: req.user?._id,
      assignmentId,
      requestedPathwayId: pathwayId,
    });
    if (resolved.errorStatus) {
      return sendAssignmentAuthError(res, resolved);
    }
    const { mod, assignment } = resolved;
    const handler = mod[actionKey];
    if (typeof handler !== "function") {
      return res.status(400).json({
        success: false,
        message: `Action "${actionKey}" is not supported for module "${mod.pathwayId}".`,
      });
    }
    const doc = await getOrCreateProgress(req.user._id, mod, assignment);
    const firstArg = actionKey === "applyKnowledge" || actionKey === "applyConfirm" ? assignment : assignment.id;
    const result = handler(firstArg, doc.repoState, req.body || {});
    if (!result.ok) {
      return res.status(400).json({ success: false, message: result.message });
    }
    const evalRes = await persistEvaluation(req.user._id, mod, assignment, doc, result.state, null);
    return res.status(200).json({
      success: true,
      message: result.message,
      ...(result.output ? { output: result.output } : {}),
      progress: serializeProgress(evalRes.doc),
      lpAwarded: evalRes.lpAwarded,
      awardedTasks: evalRes.awardedTasks,
      ...(evalRes.wallet ? { wallet: evalRes.wallet } : {}),
    });
  } catch (err) {
    console.error(`Error in ${actionKey}:`, err);
    return res.status(500).json({ success: false, message: "Failed to process submission." });
  }
}

async function resetAssignment(req, res) {
  try {
    const { pathwayId, assignmentId } = req.params;
    const resolved = await authorizeAssignmentRegistryAccess({
      userId: req.user?._id,
      assignmentId,
      requestedPathwayId: pathwayId,
    });
    if (resolved.errorStatus) {
      return sendAssignmentAuthError(res, resolved);
    }
    const { mod, assignment } = resolved;
    const doc = await getOrCreateProgress(req.user._id, mod, assignment);
    doc.repoState = mod.createInitialState(assignment.id);
    doc.markModified("repoState");
    doc.completedTaskIds = [];
    doc.currentTaskId = assignment.tasks[0]?.id || "task-1";
    doc.status = "not_started";
    doc.terminalHistory = [];
    doc.completedAt = null;
    await doc.save();
    return res.status(200).json({
      success: true,
      message: "Assignment reset.",
      progress: serializeProgress(doc),
    });
  } catch (err) {
    console.error("Error resetting assignment:", err);
    return res.status(500).json({ success: false, message: "Failed to reset assignment." });
  }
}

/**
 * GET /api/assignments/:pathwayId/:assignmentId/assistance
 * Returns server-defined pricing, lock status, wallet balance, and unlocked content ONLY.
 */
async function getAssignmentAssistance(req, res) {
  try {
    const { pathwayId, assignmentId } = req.params;
    const resolved = resolveModuleAndAssignment(pathwayId, assignmentId);
    if (resolved.errorStatus) {
      return res.status(resolved.errorStatus).json({
        success: false,
        errorCode: resolved.errorCode,
        message: resolved.errorMessage,
      });
    }
    const { mod, assignment } = resolved;
    const [wallet, unlockMap] = await Promise.all([
      getWallet(req.user._id),
      getUserAssignmentUnlocks(req.user._id, assignment.id),
    ]);

    return res.status(200).json({
      success: true,
      pathwayId: mod.pathwayId,
      assignmentId: assignment.id,
      assignmentTitle: assignment.shortTitle || assignment.title,
      wallet,
      assistance: getAssignmentAssistanceSummary(mod.pathwayId, assignment.id, unlockMap),
      earningGuide: getRulesPayload().earningGuide,
    });
  } catch (err) {
    console.error("Error fetching assignment assistance:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to load assignment assistance.",
    });
  }
}

/**
 * POST /api/assignments/:pathwayId/:assignmentId/assistance/:tier/unlock
 * Atomically charges LP using server-defined pricing and permanently unlocks the tier.
 * NEVER completes any assignment or task.
 */
async function unlockAssignmentAssistance(req, res) {
  try {
    const { pathwayId, assignmentId, tier } = req.params;
    const resolved = resolveModuleAndAssignment(pathwayId, assignmentId);
    if (resolved.errorStatus) {
      return res.status(resolved.errorStatus).json({
        success: false,
        errorCode: resolved.errorCode,
        message: resolved.errorMessage,
      });
    }
    if (!ASSISTANCE_TIERS.includes(tier)) {
      return res.status(400).json({
        success: false,
        errorCode: "INVALID_TIER",
        message: `Invalid assistance tier "${tier}". Allowed: ${ASSISTANCE_TIERS.join(", ")}.`,
      });
    }

    const { mod, assignment } = resolved;
    const content = getAssignmentAssistanceContent(mod.pathwayId, assignment.id, tier);

    const purchaseRes = await purchaseAssignmentAssistance({
      userId: req.user._id,
      pathwayId: mod.pathwayId,
      assignment,
      tier,
      content,
    });

    if (!purchaseRes.ok) {
      return res.status(purchaseRes.status || 400).json({
        success: false,
        errorCode: purchaseRes.errorCode,
        message: purchaseRes.message,
        ...(purchaseRes.requiredCost !== undefined ? { requiredCost: purchaseRes.requiredCost } : {}),
        ...(purchaseRes.availableBalance !== undefined ? { availableBalance: purchaseRes.availableBalance } : {}),
        ...(purchaseRes.wallet ? { wallet: purchaseRes.wallet } : {}),
        ...(purchaseRes.earningGuide ? { earningGuide: purchaseRes.earningGuide } : {}),
      });
    }

    const unlockMap = await getUserAssignmentUnlocks(req.user._id, assignment.id);

    return res.status(200).json({
      success: true,
      pathwayId: mod.pathwayId,
      assignmentId: assignment.id,
      tier: purchaseRes.tier,
      label: purchaseRes.label,
      unlocked: true,
      alreadyUnlocked: purchaseRes.alreadyUnlocked,
      charged: purchaseRes.charged,
      unlockedAt: purchaseRes.unlockedAt,
      content: purchaseRes.content,
      wallet: purchaseRes.wallet,
      assistance: getAssignmentAssistanceSummary(mod.pathwayId, assignment.id, unlockMap),
      message: purchaseRes.alreadyUnlocked
        ? `${purchaseRes.label} is already unlocked.`
        : `${purchaseRes.label} unlocked for ${purchaseRes.charged} LP.`,
    });
  } catch (err) {
    console.error("Error unlocking assignment assistance:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to unlock assistance. Please try again.",
    });
  }
}

/**
 * Legacy per-task solution endpoint — strictly protected behind permanent Complete Solution unlock.
 * Never reveals solutions before purchase.
 */
async function revealTaskSolution(req, res) {
  try {
    const { pathwayId, assignmentId, taskId } = req.params;
    const resolved = await authorizeAssignmentRegistryAccess({
      userId: req.user?._id,
      assignmentId,
      requestedPathwayId: pathwayId,
    });
    if (resolved.errorStatus) {
      return sendAssignmentAuthError(res, resolved);
    }
    const { mod, assignment } = resolved;
    const task = assignment.tasks.find((t) => t.id === taskId);
    if (!task) {
      return res.status(404).json({
        success: false,
        errorCode: "UNKNOWN_TASK",
        message: `Task "${taskId}" not found in assignment "${assignmentId}".`,
      });
    }

    const unlocked = await hasUnlockedAssistance(req.user._id, assignment.id, "solution");
    if (!unlocked) {
      return res.status(403).json({
        success: false,
        errorCode: "SOLUTION_LOCKED",
        message: "Unlock the Complete Solution (30 LP) for this assignment before viewing task solutions.",
        requiredCost: 30,
      });
    }

    return res.status(200).json({
      success: true,
      taskId,
      ...mod.extractSolution(task),
    });
  } catch (err) {
    console.error("Error revealing task solution:", err);
    return res.status(500).json({ success: false, message: "Failed to load solution." });
  }
}

module.exports = {
  listAssignments,
  getAssignment,
  runCommand,
  submitEditor: (req, res) => runModuleAction("applyEditor", req, res),
  submitScript: (req, res) => runModuleAction("applyScript", req, res),
  submitNetworking: (req, res) => runModuleAction("applyNetworking", req, res),
  submitPullRequest: (req, res) => runModuleAction("applyPullRequest", req, res),
  submitCicdDecisions: (req, res) => runModuleAction("applyCicdDecisions", req, res),
  submitKnowledge: (req, res) => runModuleAction("applyKnowledge", req, res),
  submitConfirm: (req, res) => runModuleAction("applyConfirm", req, res),
  resetAssignment,
  getAssignmentAssistance,
  unlockAssignmentAssistance,
  revealTaskSolution,
};
