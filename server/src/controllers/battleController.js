const { Battle } = require("../models/Battle");
const { listFriendOpponents } = require("../services/battle/matchmakingService");
const { getOrCreateRating } = require("../services/battle/ratingService");
const {
  createInvitation,
  listPendingInvitations,
  respondToInvitation,
  cancelInvitation,
  submitAnswer,
  executeTerminalBattleCommand,
  resetTerminalBattleSession,
  inspectIncidentPanel,
  investigateIncidentProbe,
  diagnoseIncident,
  applyIncidentConfig,
  executeIncidentRecoveryAction,
  verifyIncidentRecovery,
  getBattleStateForUser,
  getBattleHistory,
} = require("../services/battle/battleEngineService");
const {
  emitToUser,
  emitToBattle,
  broadcastBattleFinalized,
} = require("../socket/socketServer");

function sendBattleError(res, err, fallbackMessage, extra = {}) {
  const status = err && err.statusCode && err.statusCode < 500 ? err.statusCode : 500;
  if (status >= 500) {
    console.error("[Battle] Unexpected error:", err);
  }
  return res.status(status).json({
    success: false,
    message: status < 500 && err?.message ? err.message : fallbackMessage,
    ...extra,
  });
}

/**
 * GET /api/battles/opponents?q=...
 */
async function getOpponents(req, res) {
  try {
    const userId = req.user._id;
    const q = typeof req.query.q === "string" ? req.query.q : "";
    const [opponents, myRating] = await Promise.all([
      listFriendOpponents(userId, q),
      getOrCreateRating(userId),
    ]);

    return res.status(200).json({
      success: true,
      myRating: {
        currentRating: myRating.currentRating,
        wins: myRating.wins,
        losses: myRating.losses,
        draws: myRating.draws,
        matchesPlayed: myRating.matchesPlayed,
      },
      opponents,
    });
  } catch (err) {
    console.error("[Battle] getOpponents error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to load battle opponents.",
    });
  }
}

/**
 * POST /api/battles/invitations
 */
async function sendBattleInvitation(req, res) {
  try {
    const challengerId = req.user._id;
    const { opponentId, battleMode = "quick_battle" } = req.body || {};

    const invitation = await createInvitation(challengerId, opponentId, battleMode);

    emitToUser(opponentId, "battle:invitation", invitation);

    return res.status(201).json({
      success: true,
      message: "Battle invitation sent.",
      invitation,
    });
  } catch (err) {
    return sendBattleError(res, err, "Failed to send battle invitation.");
  }
}

/**
 * GET /api/battles/invitations
 */
async function getInvitations(req, res) {
  try {
    const userId = req.user._id;
    const data = await listPendingInvitations(userId);
    return res.status(200).json({
      success: true,
      ...data,
    });
  } catch (err) {
    console.error("[Battle] getInvitations error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to load battle invitations.",
    });
  }
}

/**
 * PATCH /api/battles/invitations/:battleId/accept
 */
async function acceptBattleInvitation(req, res) {
  try {
    const userId = req.user._id;
    const { battleId } = req.params;
    const outcome = await respondToInvitation(battleId, userId, "accept");

    const [challengerState, opponentState] = await Promise.all([
      getBattleStateForUser(battleId, outcome.challengerId),
      getBattleStateForUser(battleId, outcome.opponentId),
    ]);

    const acceptPayload = {
      battleId,
      battleMode: outcome.battleMode || "quick_battle",
      startTime: outcome.startTime,
      deadline: outcome.deadline,
    };
    emitToUser(outcome.challengerId, "battle:invitation-accepted", acceptPayload);
    emitToUser(outcome.opponentId, "battle:invitation-accepted", acceptPayload);
    emitToUser(outcome.challengerId, "battle:ready", challengerState);
    emitToUser(outcome.opponentId, "battle:ready", opponentState);
    emitToUser(outcome.challengerId, "battle:started", challengerState);
    emitToUser(outcome.opponentId, "battle:started", opponentState);

    return res.status(200).json({
      success: true,
      message: "Battle invitation accepted! Battle started.",
      battle: opponentState,
    });
  } catch (err) {
    return sendBattleError(res, err, "Failed to accept battle invitation.");
  }
}

/**
 * PATCH /api/battles/invitations/:battleId/decline
 */
async function declineBattleInvitation(req, res) {
  try {
    const userId = req.user._id;
    const { battleId } = req.params;
    const outcome = await respondToInvitation(battleId, userId, "decline");

    emitToUser(outcome.challengerId, "battle:invitation-declined", {
      battleId,
      opponentId: outcome.opponentId,
    });

    return res.status(200).json({
      success: true,
      message: "Battle invitation declined.",
      battleId,
    });
  } catch (err) {
    return sendBattleError(res, err, "Failed to decline battle invitation.");
  }
}

/**
 * DELETE /api/battles/invitations/:battleId
 */
async function cancelBattleInvitation(req, res) {
  try {
    const userId = req.user._id;
    const { battleId } = req.params;
    const outcome = await cancelInvitation(battleId, userId);

    emitToUser(outcome.opponentId, "battle:invitation-declined", {
      battleId: outcome.battleId,
      cancelled: true,
    });

    return res.status(200).json({
      success: true,
      message: "Battle invitation cancelled.",
    });
  } catch (err) {
    return sendBattleError(res, err, "Failed to cancel battle invitation.");
  }
}

/**
 * GET /api/battles/history?filter=all|wins|losses|draws&page=1&limit=15
 */
async function listBattleHistory(req, res) {
  try {
    const userId = req.user._id;
    const { filter = "all", page = 1, limit = 15 } = req.query;
    const [history, myRating] = await Promise.all([
      getBattleHistory(userId, { filter, page, limit }),
      getOrCreateRating(userId),
    ]);

    return res.status(200).json({
      success: true,
      myRating: {
        currentRating: myRating.currentRating,
        wins: myRating.wins,
        losses: myRating.losses,
        draws: myRating.draws,
        matchesPlayed: myRating.matchesPlayed,
      },
      ...history,
    });
  } catch (err) {
    console.error("[Battle] listBattleHistory error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to load battle history.",
    });
  }
}

/**
 * GET /api/battles/active
 */
async function getMyActiveBattle(req, res) {
  try {
    const userId = req.user._id;
    const now = new Date();
    const active = await Battle.findOne({
      battleStatus: { $in: ["ready", "active"] },
      $and: [
        { $or: [{ challenger: userId }, { opponent: userId }] },
        { $or: [{ deadline: null }, { deadline: { $gt: now } }] },
      ],
    })
      .select("_id")
      .lean();

    if (!active) {
      return res.status(200).json({ success: true, activeBattle: null });
    }

    const state = await getBattleStateForUser(active._id, userId);
    return res.status(200).json({ success: true, activeBattle: state });
  } catch (err) {
    console.error("[Battle] getMyActiveBattle error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to check active battle.",
    });
  }
}

/**
 * GET /api/battles/:battleId
 */
async function getBattle(req, res) {
  try {
    const userId = req.user._id;
    const state = await getBattleStateForUser(req.params.battleId, userId);
    return res.status(200).json({
      success: true,
      battle: state,
    });
  } catch (err) {
    return sendBattleError(res, err, "Failed to load battle.");
  }
}

/**
 * POST /api/battles/:battleId/answer
 */
async function submitBattleAnswer(req, res) {
  const reqStartMs = Date.now();
  try {
    const userId = req.user._id;
    const { battleId } = req.params;
    const { questionId, selectedOption = null } = req.body || {};

    if (!questionId || typeof questionId !== "string") {
      return res.status(400).json({
        success: false,
        message: "questionId is required.",
      });
    }

    const submissionResult = await submitAnswer(
      battleId,
      userId,
      questionId,
      selectedOption
    );

    emitToBattle(battleId, "battle:answer-submitted", {
      battleId,
      userId: String(userId),
      answeredCount: submissionResult.answeredCount,
      totalQuestions: submissionResult.totalQuestions,
      challengerState: submissionResult.challengerState,
      opponentState: submissionResult.opponentState,
    });

    if (submissionResult.playerCompleted) {
      emitToBattle(battleId, "battle:player-completed", {
        battleId,
        userId: String(userId),
        challengerState: submissionResult.challengerState,
        opponentState: submissionResult.opponentState,
      });
    }

    const responseTimeMs = Date.now() - reqStartMs;

    // Broadcast finalized battle results asynchronously so the HTTP response is never blocked
    if (submissionResult.battleCompleted) {
      Battle.findById(battleId)
        .lean()
        .then((finalizedDoc) => (finalizedDoc ? broadcastBattleFinalized(finalizedDoc) : null))
        .catch((err) => console.error("[Battle] Async broadcastBattleFinalized error:", err.message));
    }

    return res.status(200).json({
      success: true,
      submission: submissionResult,
      serverDurationMs: responseTimeMs,
    });
  } catch (err) {
    return sendBattleError(
      res,
      err,
      "Failed to submit answer.",
      err?.battle ? { battleExpired: true } : {}
    );
  }
}

/**
 * POST /api/battles/:battleId/terminal/exec
 */
async function executeTerminalCommand(req, res) {
  try {
    const userId = req.user._id;
    const { battleId } = req.params;
    const { command } = req.body || {};

    if (typeof command !== "string") {
      return res.status(400).json({
        success: false,
        message: "command string is required.",
      });
    }

    const result = await executeTerminalBattleCommand(battleId, userId, command);

    // Broadcast ONLY safe progress summaries (never command text or terminal output)
    emitToBattle(battleId, "battle:terminal-progress", {
      battleId,
      userId: String(userId),
      challengerState: result.challengerState,
      opponentState: result.opponentState,
    });

    if (result.playerCompleted) {
      emitToBattle(battleId, "battle:player-completed", {
        battleId,
        userId: String(userId),
        challengerState: result.challengerState,
        opponentState: result.opponentState,
      });
    }

    if (result.battleCompleted) {
      Battle.findById(battleId)
        .lean()
        .then((finalizedDoc) => (finalizedDoc ? broadcastBattleFinalized(finalizedDoc) : null))
        .catch((err) => console.error("[Battle] Async broadcastBattleFinalized error:", err.message));
    }

    return res.status(200).json({
      success: true,
      terminal: result,
    });
  } catch (err) {
    return sendBattleError(
      res,
      err,
      "Failed to execute terminal command.",
      err?.battle ? { battleExpired: true } : {}
    );
  }
}

/**
 * POST /api/battles/:battleId/terminal/reset
 */
async function resetTerminalSession(req, res) {
  try {
    const userId = req.user._id;
    const { battleId } = req.params;

    const result = await resetTerminalBattleSession(battleId, userId);

    emitToBattle(battleId, "battle:terminal-progress", {
      battleId,
      userId: String(userId),
      challengerState: result.challengerState,
      opponentState: result.opponentState,
    });

    return res.status(200).json({
      success: true,
      terminal: result,
    });
  } catch (err) {
    return sendBattleError(res, err, "Failed to reset terminal environment.");
  }
}

/**
 * POST /api/battles/:battleId/incident/inspect
 */
async function inspectIncident(req, res) {
  try {
    const userId = req.user._id;
    const { battleId } = req.params;
    const { panelId } = req.body || {};

    const result = await inspectIncidentPanel(battleId, userId, panelId);

    emitToBattle(battleId, "battle:incident-progress", {
      battleId,
      userId: String(userId),
      type: "investigation",
      panelId: result.panelId,
      inspectedCount: result.inspectedPanels.length,
      statusText: result.statusText,
      challengerState: result.challengerState,
      opponentState: result.opponentState,
    });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    return sendBattleError(res, err, "Failed to inspect incident panel.");
  }
}

/**
 * POST /api/battles/:battleId/incident/action
 */
async function applyIncidentAction(req, res) {
  try {
    const userId = req.user._id;
    const { battleId } = req.params;
    const { actionId } = req.body || {};

    const result = await executeIncidentRecoveryAction(battleId, userId, actionId);

    emitToBattle(battleId, "battle:incident-progress", {
      battleId,
      userId: String(userId),
      type: result.recovered ? "recovered" : "action",
      challengerState: result.challengerState,
      opponentState: result.opponentState,
    });

    if (result.recovered) {
      emitToBattle(battleId, "battle:player-completed", {
        battleId,
        userId: String(userId),
        challengerState: result.challengerState,
        opponentState: result.opponentState,
      });
    }

    if (result.battleCompleted) {
      Battle.findById(battleId)
        .lean()
        .then((finalizedDoc) => (finalizedDoc ? broadcastBattleFinalized(finalizedDoc) : null))
        .catch((err) => console.error("[Battle] Async broadcastBattleFinalized error:", err.message));
    }

    return res.status(200).json({
      success: true,
      incident: result,
    });
  } catch (err) {
    return sendBattleError(
      res,
      err,
      "Failed to apply incident recovery action.",
      err?.battle ? { battleExpired: true } : {}
    );
  }
}

async function investigateIncident(req, res) {
  try {
    const userId = req.user._id;
    const { battleId } = req.params;
    const { probeId } = req.body || {};
    const result = await investigateIncidentProbe(battleId, userId, probeId);

    emitToBattle(battleId, "battle:incident-progress", {
      battleId,
      userId: String(userId),
      type: "investigate",
      challengerState: result.challengerState,
      opponentState: result.opponentState,
    });

    return res.status(200).json({ success: true, incident: result });
  } catch (err) {
    return sendBattleError(res, err, "Failed to run investigation probe.", err?.battle ? { battleExpired: true } : {});
  }
}

async function submitIncidentDiagnosis(req, res) {
  try {
    const userId = req.user._id;
    const { battleId } = req.params;
    const result = await diagnoseIncident(battleId, userId, req.body || {});

    if (result.valid) {
      emitToBattle(battleId, "battle:incident-progress", {
        battleId,
        userId: String(userId),
        type: "diagnose",
        challengerState: result.challengerState,
        opponentState: result.opponentState,
      });
    }

    return res.status(200).json({ success: true, incident: result });
  } catch (err) {
    return sendBattleError(res, err, "Failed to validate diagnosis.", err?.battle ? { battleExpired: true } : {});
  }
}

async function saveIncidentConfig(req, res) {
  try {
    const userId = req.user._id;
    const { battleId } = req.params;
    const { configText } = req.body || {};
    const result = await applyIncidentConfig(battleId, userId, configText);

    if (result.valid) {
      emitToBattle(battleId, "battle:incident-progress", {
        battleId,
        userId: String(userId),
        type: "troubleshoot",
        challengerState: result.challengerState,
        opponentState: result.opponentState,
      });
    }

    return res.status(200).json({ success: true, incident: result });
  } catch (err) {
    return sendBattleError(res, err, "Failed to validate configuration.", err?.battle ? { battleExpired: true } : {});
  }
}

async function verifyIncident(req, res) {
  try {
    const userId = req.user._id;
    const { battleId } = req.params;
    const result = await verifyIncidentRecovery(battleId, userId);

    emitToBattle(battleId, "battle:incident-progress", {
      battleId,
      userId: String(userId),
      type: result.recovered ? "recovered" : "verify",
      challengerState: result.challengerState,
      opponentState: result.opponentState,
    });

    if (result.recovered) {
      emitToBattle(battleId, "battle:player-completed", {
        battleId,
        userId: String(userId),
        challengerState: result.challengerState,
        opponentState: result.opponentState,
      });
    }

    if (result.battleCompleted) {
      Battle.findById(battleId)
        .lean()
        .then((finalizedDoc) => (finalizedDoc ? broadcastBattleFinalized(finalizedDoc) : null))
        .catch((err) => console.error("[Battle] Async broadcastBattleFinalized error:", err.message));
    }

    return res.status(200).json({ success: true, incident: result });
  } catch (err) {
    return sendBattleError(res, err, "Failed to verify service recovery.", err?.battle ? { battleExpired: true } : {});
  }
}

module.exports = {
  getOpponents,
  sendBattleInvitation,
  getInvitations,
  acceptBattleInvitation,
  declineBattleInvitation,
  cancelBattleInvitation,
  listBattleHistory,
  getMyActiveBattle,
  getBattle,
  submitBattleAnswer,
  executeTerminalCommand,
  resetTerminalSession,
  inspectIncident,
  investigateIncident,
  submitIncidentDiagnosis,
  saveIncidentConfig,
  applyIncidentAction,
  verifyIncident,
};
