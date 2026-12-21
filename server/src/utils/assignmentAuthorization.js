const {
  getRegisteredModule,
  resolveAssignmentById,
} = require("../data/assignmentRegistry");
const { getPathwayLockStatus } = require("../controllers/progressController");

/**
 * Verifies whether an authenticated user has unlocked a specific pathway
 * according to the authoritative backend progression policy.
 *
 * Fail-closed: missing user or unknown/locked pathway denies access.
 */
async function checkPathwayUnlocked(userId, pathwayId) {
  if (!userId) {
    return {
      allowed: false,
      errorStatus: 401,
      errorCode: "UNAUTHORIZED",
      isLocked: false,
      errorMessage: "Not authorized, no user context provided.",
    };
  }

  const canonicalPathway =
    typeof pathwayId === "string" ? pathwayId.trim().toLowerCase() : "";

  if (!canonicalPathway) {
    return {
      allowed: false,
      errorStatus: 404,
      errorCode: "UNKNOWN_MODULE",
      isLocked: false,
      errorMessage: "Unknown learning pathway.",
    };
  }

  const lockStatus = await getPathwayLockStatus(userId);
  const pathwayState = lockStatus[canonicalPathway];

  if (!pathwayState) {
    return {
      allowed: false,
      errorStatus: 404,
      errorCode: "UNKNOWN_MODULE",
      isLocked: false,
      errorMessage: `Learning module "${canonicalPathway}" is not registered.`,
    };
  }

  if (pathwayState.isLocked) {
    return {
      allowed: false,
      errorStatus: 403,
      errorCode: "PATHWAY_LOCKED",
      isLocked: true,
      pathwayId: canonicalPathway,
      errorMessage:
        pathwayState.lockReason ||
        `Pathway "${canonicalPathway}" is locked. Complete prerequisite pathways first.`,
    };
  }

  return {
    allowed: true,
    pathwayId: canonicalPathway,
  };
}

/**
 * Sends a structured assignment authorization/lookup error response.
 */
function sendAssignmentAuthError(res, errObj) {
  return res.status(errObj.errorStatus || 403).json({
    success: false,
    ...(errObj.pathwayId ? { pathwayId: errObj.pathwayId } : {}),
    isLocked: Boolean(errObj.isLocked),
    ...(errObj.errorCode ? { errorCode: errObj.errorCode } : {}),
    ...(errObj.subtopicId ? { subtopicId: errObj.subtopicId } : {}),
    message: errObj.errorMessage || "Access denied.",
  });
}

/**
 * Resolves an assignmentId authoritatively from the server-side registry
 * (never trusting client-supplied pathwayId) and enforces pathway unlocking.
 */
async function authorizeAssignmentRegistryAccess({
  userId,
  assignmentId,
  requestedPathwayId,
}) {
  if (!userId) {
    return {
      errorStatus: 401,
      errorCode: "UNAUTHORIZED",
      isLocked: false,
      errorMessage: "Not authorized, no user context provided.",
    };
  }

  const requestedMod =
    typeof requestedPathwayId === "string" && requestedPathwayId.trim()
      ? getRegisteredModule(requestedPathwayId)
      : null;

  if (
    typeof requestedPathwayId === "string" &&
    requestedPathwayId.trim() &&
    !requestedMod
  ) {
    return {
      errorStatus: 404,
      errorCode: "UNKNOWN_MODULE",
      errorMessage: `Learning module "${requestedPathwayId}" is not registered for assignments.`,
    };
  }

  const canonical = resolveAssignmentById(assignmentId);
  if (!canonical) {
    return {
      errorStatus: 404,
      errorCode: "UNKNOWN_ASSIGNMENT",
      errorMessage: `Assignment "${assignmentId}" not found${requestedMod ? ` in module "${requestedMod.pathwayId}"` : ""}.`,
    };
  }

  const { mod, assignment } = canonical;

  // Enforce lock against the server-side registry pathway (ignoring spoofed client pathwayId)
  const unlockCheck = await checkPathwayUnlocked(userId, mod.pathwayId);
  if (!unlockCheck.allowed) {
    return unlockCheck;
  }

  if (requestedMod && requestedMod.pathwayId !== mod.pathwayId) {
    return {
      errorStatus: 404,
      errorCode: "UNKNOWN_ASSIGNMENT",
      errorMessage: `Assignment "${assignmentId}" not found in module "${requestedMod.pathwayId}".`,
    };
  }

  return { mod, assignment };
}

module.exports = {
  checkPathwayUnlocked,
  sendAssignmentAuthError,
  authorizeAssignmentRegistryAccess,
};
