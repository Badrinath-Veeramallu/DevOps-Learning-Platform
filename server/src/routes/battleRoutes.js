const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { createRateLimiter } = require("../middleware/rateLimiter");
const {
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
} = require("../controllers/battleController");

const inviteLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: "Too many battle invitations sent. Please wait a bit.",
  keyGenerator: (req) => String(req.user?._id || req.ip),
});

const incidentActionLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 40,
  message: "Too many incident recovery actions. Please slow down.",
  keyGenerator: (req) => String(req.user?._id || req.ip),
});

router.use(protect);

// Opponent discovery & active battle
router.get("/opponents", getOpponents);
router.get("/active", getMyActiveBattle);
router.get("/history", listBattleHistory);

// Invitations
router.get("/invitations", getInvitations);
router.post("/invitations", inviteLimiter, sendBattleInvitation);
router.patch("/invitations/:battleId/accept", acceptBattleInvitation);
router.patch("/invitations/:battleId/decline", declineBattleInvitation);
router.delete("/invitations/:battleId", cancelBattleInvitation);

// Battle state & answer / terminal / incident-response submission
router.get("/:battleId", getBattle);
router.post("/:battleId/answer", submitBattleAnswer);
router.post("/:battleId/terminal/exec", executeTerminalCommand);
router.post("/:battleId/terminal/reset", resetTerminalSession);
router.post("/:battleId/incident/inspect", inspectIncident);
router.post("/:battleId/incident/investigate", incidentActionLimiter, investigateIncident);
router.post("/:battleId/incident/diagnose", incidentActionLimiter, submitIncidentDiagnosis);
router.post("/:battleId/incident/config", incidentActionLimiter, saveIncidentConfig);
router.post("/:battleId/incident/action", incidentActionLimiter, applyIncidentAction);
router.post("/:battleId/incident/verify", incidentActionLimiter, verifyIncident);

module.exports = router;
