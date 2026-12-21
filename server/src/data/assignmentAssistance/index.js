/**
 * Backend-only registry for Assignment Assistance (Hint 1, Hint 2, Hint 3, Complete Solution).
 * Content is NEVER included in public assignment list/detail responses.
 * It is only returned by the backend after verifying a permanent user unlock.
 */
const {
  ASSISTANCE_PRICING,
  ASSISTANCE_TIERS,
} = require("../../services/learningPointsService");

const PATHWAY_ASSISTANCE_FILES = {
  git: "./gitAssistance",
  linux: "./linuxAssistance",
  docker: "./dockerAssistance",
  kubernetes: "./kubernetesAssistance",
  cicd: "./cicdAssistance",
  aws: "./awsAssistance",
  terraform: "./terraformAssistance",
};

const cache = new Map();

function loadPathwayAssistance(pathwayId) {
  const key = String(pathwayId || "").trim().toLowerCase();
  if (!PATHWAY_ASSISTANCE_FILES[key]) return null;
  if (!cache.has(key)) {
    try {
      cache.set(key, require(PATHWAY_ASSISTANCE_FILES[key]));
    } catch (err) {
      console.error(`[Assistance] Failed loading ${key} assistance:`, err.message);
      cache.set(key, {});
    }
  }
  return cache.get(key);
}

function getAssignmentAssistanceContent(pathwayId, assignmentId, tier) {
  if (!ASSISTANCE_TIERS.includes(tier)) return null;
  const pathwayMap = loadPathwayAssistance(pathwayId);
  if (!pathwayMap) return null;
  const entry = pathwayMap[assignmentId];
  if (!entry) return null;
  return entry[tier] || null;
}

function getAssignmentAssistanceSummary(pathwayId, assignmentId, unlockMap = new Map()) {
  const pathwayMap = loadPathwayAssistance(pathwayId);
  const entry = pathwayMap ? pathwayMap[assignmentId] : null;

  return ASSISTANCE_TIERS.map((tier) => {
    const pricing = ASSISTANCE_PRICING[tier];
    const unlockDoc = unlockMap.get(tier) || null;
    const isAvailable = Boolean(entry && entry[tier]);
    const unlocked = Boolean(unlockDoc);

    return {
      tier,
      label: pricing.label,
      shortLabel: pricing.shortLabel,
      description: pricing.description,
      price: pricing.cost,
      cost: pricing.cost,
      available: isAvailable,
      unlocked,
      unlockedAt: unlockDoc ? unlockDoc.unlockedAt : null,
      // Strictly omit locked content so it never leaks over the wire before purchase
      content: unlocked && isAvailable ? entry[tier] : null,
    };
  });
}

function getAllAssistanceCoverage() {
  const report = {};
  for (const pathwayId of Object.keys(PATHWAY_ASSISTANCE_FILES)) {
    const map = loadPathwayAssistance(pathwayId) || {};
    const entries = Object.entries(map);
    report[pathwayId] = {
      count: entries.length,
      assignmentIds: entries.map(([id]) => id),
      complete: entries.filter(
        ([, val]) => val && val.hint_1 && val.hint_2 && val.hint_3 && val.solution
      ).length,
    };
  }
  return report;
}

module.exports = {
  getAssignmentAssistanceContent,
  getAssignmentAssistanceSummary,
  getAllAssistanceCoverage,
  ASSISTANCE_PRICING,
  ASSISTANCE_TIERS,
};
