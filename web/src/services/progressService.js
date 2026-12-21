/**
 * Progress Service for DevOps Learning Platform
 *
 * Scopes learning module progress per authenticated user.
 * Seamlessly backed by REST API (/api/progress) with instant localStorage caching.
 * Enforces both sequential module unlocking and sequential pathway progression (Git -> Docker -> Linux).
 */

import { progressAPI, tokenStorage } from "./api";

const STORAGE_PREFIX = "devops_progress_";
const META_STORAGE_PREFIX = "devops_pathway_meta_";
export const SUPPORTED_PATHWAYS = ["git", "linux", "docker", "kubernetes", "cicd", "aws", "terraform"];

/**
 * Authoritative module sequences for DevOps pathways
 */
export const PATHWAY_CURRICULA = {
  git: [
    "git-01",
    "git-02",
    "git-03",
    "git-04",
    "git-05",
    "git-06",
    "git-07",
  ],
  linux: [
    "linux-01",
    "linux-02",
    "linux-03",
    "linux-04",
    "linux-05",
    "linux-06",
  ],
  docker: [
    "docker-01",
    "docker-02",
    "docker-03",
    "docker-04",
    "docker-05",
    "docker-06",
    "docker-07",
  ],
  cicd: [
    "cicd-01",
    "cicd-02",
    "cicd-03",
    "cicd-04",
    "cicd-05",
    "cicd-06",
    "cicd-07",
  ],
  aws: [
    "aws-01",
    "aws-02",
    "aws-03",
    "aws-04",
    "aws-05",
    "aws-06",
    "aws-07",
    "aws-08",
    "aws-09",
  ],
  kubernetes: [
    "kubernetes-01",
    "kubernetes-02",
    "kubernetes-03",
    "kubernetes-04",
    "kubernetes-05",
    "kubernetes-06",
    "kubernetes-07",
  ],
  terraform: [
    "terraform-01",
    "terraform-02",
    "terraform-03",
    "terraform-04",
    "terraform-05",
    "terraform-06",
    "terraform-07",
  ],
};

/**
 * Returns the storage key for a user and pathway
 */
const getStorageKey = (userId = "guest", pathway = "git") => {
  const cleanId = userId ? String(userId).trim() : "guest";
  return `${STORAGE_PREFIX}${cleanId}_${pathway}`;
};

const getMetaStorageKey = (userId = "guest") => {
  const cleanId = userId ? String(userId).trim() : "guest";
  return `${META_STORAGE_PREFIX}${cleanId}`;
};

const readPathwayMetaMap = (userId = "guest") => {
  try {
    const raw = localStorage.getItem(getMetaStorageKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

const writePathwayMeta = (userId = "guest", pathway = "git", patch = {}) => {
  try {
    const map = readPathwayMetaMap(userId);
    const prev = map[pathway] || {};
    const next = { ...prev };

    const pickNewerIso = (a, b) => {
      const ta = a ? Date.parse(a) : NaN;
      const tb = b ? Date.parse(b) : NaN;
      if (Number.isNaN(ta) && Number.isNaN(tb)) return null;
      if (Number.isNaN(ta)) return new Date(tb).toISOString();
      if (Number.isNaN(tb)) return new Date(ta).toISOString();
      return ta >= tb ? new Date(ta).toISOString() : new Date(tb).toISOString();
    };

    if (patch.lastUpdated !== undefined) {
      next.lastUpdated = patch.lastUpdated ? pickNewerIso(prev.lastUpdated, patch.lastUpdated) || patch.lastUpdated : prev.lastUpdated || null;
    }
    if (patch.lastActivityAt !== undefined) {
      next.lastActivityAt = patch.lastActivityAt ? pickNewerIso(prev.lastActivityAt, patch.lastActivityAt) || patch.lastActivityAt : prev.lastActivityAt || null;
    }

    map[pathway] = next;
    localStorage.setItem(getMetaStorageKey(userId), JSON.stringify(map));
  } catch {
    // Non-fatal if storage quota exceeded
  }
};

/**
 * Record local activity timestamp for a pathway (e.g., module opened, toggled, fast-track completed).
 */
export const recordPathwayActivity = (
  userId = "guest",
  pathway = "git",
  timestamp = new Date().toISOString()
) => {
  if (!pathway || !SUPPORTED_PATHWAYS.includes(pathway)) return;
  writePathwayMeta(userId, pathway, { lastActivityAt: timestamp });
  window.dispatchEvent(
    new CustomEvent("devops_activity_updated", {
      detail: { userId, pathwayId: pathway, timestamp },
    })
  );
};

/**
 * Get completed module IDs for a user and pathway synchronously from local cache
 * @param {string} userId
 * @param {string} pathway
 * @returns {string[]} array of completed module IDs (e.g. ['git-01', 'git-02'])
 */
export const getCompletedModules = (userId = "guest", pathway = "git") => {
  try {
    const raw = localStorage.getItem(getStorageKey(userId, pathway));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const validIds = PATHWAY_CURRICULA[pathway];
    const unique = Array.isArray(parsed) ? [...new Set(parsed)] : [];
    return validIds ? unique.filter((id) => validIds.includes(id)) : unique;
  } catch (err) {
    console.error("Error reading module progress from storage:", err);
    return [];
  }
};

/**
 * Check if a specific module is completed
 */
export const isModuleCompleted = (userId = "guest", pathway = "git", moduleId) => {
  const completed = getCompletedModules(userId, pathway);
  return completed.includes(moduleId);
};

/**
 * Checks whether an entire pathway is fully completed
 */
export const isPathwayCompleted = (userId = "guest", pathway = "git") => {
  if (pathway === "git") {
    const completed = getCompletedModules(userId, "git");
    return PATHWAY_CURRICULA.git.every((id) => completed.includes(id));
  }
  if (pathway === "linux") {
    if (!isPathwayCompleted(userId, "git")) return false;
    const completed = getCompletedModules(userId, "linux");
    return PATHWAY_CURRICULA.linux.every((id) => completed.includes(id));
  }
  if (pathway === "docker") {
    if (!isPathwayCompleted(userId, "linux")) return false;
    const completed = getCompletedModules(userId, "docker");
    return PATHWAY_CURRICULA.docker.every((id) => completed.includes(id));
  }
  if (pathway === "cicd") {
    if (!isPathwayCompleted(userId, "docker")) return false;
    const completed = getCompletedModules(userId, "cicd");
    return PATHWAY_CURRICULA.cicd.every((id) => completed.includes(id));
  }
  if (pathway === "aws") {
    if (!isPathwayCompleted(userId, "cicd")) return false;
    const completed = getCompletedModules(userId, "aws");
    return PATHWAY_CURRICULA.aws.every((id) => completed.includes(id));
  }
  if (pathway === "kubernetes") {
    if (!isPathwayCompleted(userId, "docker")) return false;
    const completed = getCompletedModules(userId, "kubernetes");
    return PATHWAY_CURRICULA.kubernetes.every((id) => completed.includes(id));
  }
  if (pathway === "terraform") {
    if (!isPathwayCompleted(userId, "aws") || !isPathwayCompleted(userId, "kubernetes")) {
      return false;
    }
    const completed = getCompletedModules(userId, "terraform");
    return PATHWAY_CURRICULA.terraform.every((id) => completed.includes(id));
  }
  return false;
};

/**
 * Checks whether a pathway is unlocked based on prerequisite pathways:
 * Display order: Git -> Linux -> Docker -> Kubernetes -> CI/CD -> AWS -> Terraform
 * - Git: Always unlocked by default.
 * - Linux: Unlocked only after ALL Git modules are completed.
 * - Docker: Unlocked only after ALL Linux lessons are completed (and Git remains complete).
 * - Kubernetes: Unlocked immediately after ALL Docker modules are completed (AWS/CI/CD not required).
 * - CI/CD: Unlocked only after ALL Docker modules are completed.
 * - AWS: Unlocked only after ALL CI/CD modules are completed.
 * - Terraform: Unlocked only after all preceding pathways (Git..AWS + Kubernetes) are completed.
 */
export const isPathwayUnlocked = (userId = "guest", pathway = "git") => {
  if (pathway === "git") return true;
  if (pathway === "linux") return isPathwayCompleted(userId, "git");
  if (pathway === "docker") return isPathwayCompleted(userId, "linux");
  if (pathway === "kubernetes") return isPathwayCompleted(userId, "docker");
  if (pathway === "cicd") return isPathwayCompleted(userId, "docker");
  if (pathway === "aws") return isPathwayCompleted(userId, "cicd");
  if (pathway === "terraform") {
    return (
      isPathwayCompleted(userId, "aws") &&
      isPathwayCompleted(userId, "kubernetes")
    );
  }
  return false;
};

/**
 * Returns human-readable explanation if pathway is locked, or null if unlocked
 */
export const getPathwayLockReason = (userId = "guest", pathway = "git") => {
  if (pathway === "git") return null;
  if (pathway === "linux") {
    if (!isPathwayCompleted(userId, "git")) {
      return "Complete all 7 Git modules to unlock the Linux pathway.";
    }
    return null;
  }
  if (pathway === "docker") {
    if (!isPathwayCompleted(userId, "git")) {
      return "Complete all 7 Git modules first.";
    }
    if (!isPathwayCompleted(userId, "linux")) {
      return "Complete the Linux module to unlock the Docker module.";
    }
    return null;
  }
  if (pathway === "cicd") {
    if (!isPathwayCompleted(userId, "git")) {
      return "Complete all Git modules first.";
    }
    if (!isPathwayCompleted(userId, "linux")) {
      return "Complete all Linux lessons first.";
    }
    if (!isPathwayCompleted(userId, "docker")) {
      return "Complete all 7 Docker modules to unlock the CI/CD pathway.";
    }
    return null;
  }
  if (pathway === "aws") {
    if (!isPathwayCompleted(userId, "git")) {
      return "Complete all Git modules first.";
    }
    if (!isPathwayCompleted(userId, "linux")) {
      return "Complete all Linux lessons first.";
    }
    if (!isPathwayCompleted(userId, "docker")) {
      return "Complete all Docker modules first.";
    }
    if (!isPathwayCompleted(userId, "cicd")) {
      return "Complete all 7 CI/CD modules to unlock the AWS pathway.";
    }
    return null;
  }
  if (pathway === "kubernetes") {
    if (!isPathwayCompleted(userId, "git")) {
      return "Complete all Git modules first.";
    }
    if (!isPathwayCompleted(userId, "linux")) {
      return "Complete all Linux lessons first.";
    }
    if (!isPathwayCompleted(userId, "docker")) {
      return "Complete all 7 Docker modules to unlock the Kubernetes pathway.";
    }
    return null;
  }
  if (pathway === "terraform") {
    if (!isPathwayCompleted(userId, "git")) {
      return "Complete all Git modules first.";
    }
    if (!isPathwayCompleted(userId, "linux")) {
      return "Complete all Linux lessons first.";
    }
    if (!isPathwayCompleted(userId, "docker")) {
      return "Complete all Docker modules first.";
    }
    if (!isPathwayCompleted(userId, "kubernetes")) {
      return "Complete all Kubernetes modules first.";
    }
    if (!isPathwayCompleted(userId, "cicd")) {
      return "Complete all CI/CD modules first.";
    }
    if (!isPathwayCompleted(userId, "aws")) {
      return "Complete all AWS modules to unlock the Terraform pathway.";
    }
    return null;
  }
  return "Pathway coming soon.";
};

/**
 * Checks whether a module is unlocked based on sequential completion of preceding modules.
 * The first module of each pathway is accessible by default (if pathway is unlocked).
 * Every subsequent module requires the immediately preceding module to be completed.
 */
export const isModuleUnlocked = (userId = "guest", pathway = "git", moduleId, curriculum = []) => {
  if (!isPathwayUnlocked(userId, pathway)) return false;
  if (!Array.isArray(curriculum) || curriculum.length === 0) return true;
  const index = curriculum.findIndex((m) => m.id === moduleId || m.number === moduleId);
  if (index <= 0) return true; // First module is always unlocked if pathway is unlocked
  const precedingModuleId = curriculum[index - 1].id;
  const completed = getCompletedModules(userId, pathway);
  return completed.includes(precedingModuleId);
};

/**
 * Fetch latest progress from backend API and sync with local cache
 */
export const fetchUserProgress = async (userId = "guest", pathway = "git") => {
  const token = tokenStorage.get();
  if (!token) return getCompletedModules(userId, pathway);

  // If pathway appears locked client-side (e.g. cold cache after mobile progress), sync all pathways first
  if (!isPathwayUnlocked(userId, pathway)) {
    await fetchAllPathwaysStatus(userId);
    if (!isPathwayUnlocked(userId, pathway)) {
      return [];
    }
  }

  try {
    const res = await progressAPI.getProgress(pathway);
    if (res && res.success && Array.isArray(res.completedModules)) {
      const cleanModules = [...new Set(res.completedModules)];
      localStorage.setItem(getStorageKey(userId, pathway), JSON.stringify(cleanModules));
      if (res.lastUpdated) {
        writePathwayMeta(userId, pathway, {
          lastUpdated: res.lastUpdated,
          lastActivityAt: res.lastUpdated,
        });
      }
      window.dispatchEvent(
        new CustomEvent("devops_progress_updated", {
          detail: { userId, pathway, allCompleted: cleanModules },
        })
      );
      return cleanModules;
    }
  } catch (err) {
    if (err.status !== 403) {
      console.error("Error syncing progress with server:", err);
    }
  }
  return getCompletedModules(userId, pathway);
};

/**
 * Sync status of all pathways from server (useful on dashboard load)
 */
export const fetchAllPathwaysStatus = async (userId = "guest") => {
  const token = tokenStorage.get();
  if (!token) return null;

  try {
    const res = await progressAPI.getPathwaysStatus();
    if (res && res.success && res.pathways) {
      // Sync completed modules and server timestamps into local cache
      for (const [pId, pData] of Object.entries(res.pathways)) {
        if (Array.isArray(pData.completedModules)) {
          const clean = [...new Set(pData.completedModules)];
          localStorage.setItem(getStorageKey(userId, pId), JSON.stringify(clean));
        }
        if (pData.lastUpdated || pData.lastActivityAt) {
          writePathwayMeta(userId, pId, {
            lastUpdated: pData.lastUpdated || null,
            lastActivityAt: pData.lastActivityAt || pData.lastUpdated || null,
          });
        }
      }
      window.dispatchEvent(
        new CustomEvent("devops_progress_updated", {
          detail: { userId, allPathways: res.pathways },
        })
      );
      return res.pathways;
    }
  } catch (err) {
    console.error("Error fetching pathways status from server:", err);
  }
  return null;
};

/**
 * Toggle completion status of a module.
 * Optimistically updates cache and commits to backend /api/progress/:pathwayId/toggle,
 * which logs stop_completed on the server.
 *
 * @param {string} userId
 * @param {string} pathway
 * @param {string} moduleId
 * @param {Array} [curriculum] - Optional authoritative curriculum for sequential validation
 * @returns {Promise<boolean>|boolean} new completed status
 */
export const toggleModuleCompletion = async (
  userId = "guest",
  pathway = "git",
  moduleId,
  curriculum = [],
  options = {}
) => {
  try {
    // Prevent modifying locked pathway
    if (!isPathwayUnlocked(userId, pathway)) {
      console.warn(`Cannot complete module in locked pathway "${pathway}".`);
      return false;
    }

    const current = getCompletedModules(userId, pathway);
    const isNowCompleted = !current.includes(moduleId);

    // If attempting to complete, validate sequential unlocking within the pathway
    if (isNowCompleted && Array.isArray(curriculum) && curriculum.length > 0) {
      const index = curriculum.findIndex((m) => m.id === moduleId || m.number === moduleId);
      if (index > 0) {
        const precedingModuleId = curriculum[index - 1].id;
        if (!current.includes(precedingModuleId)) {
          console.warn(`Cannot complete locked module ${moduleId}: preceding module ${precedingModuleId} not completed.`);
          return false;
        }
      }
    }

    let updated;
    if (isNowCompleted) {
      updated = [...new Set([...current, moduleId])];
    } else {
      if (Array.isArray(curriculum) && curriculum.length > 0) {
        const index = curriculum.findIndex((m) => m.id === moduleId || m.number === moduleId);
        const allowed = curriculum.slice(0, index).map((m) => m.id);
        updated = current.filter((id) => allowed.includes(id));
      } else {
        updated = current.filter((id) => id !== moduleId);
      }
    }

    // Optimistically update localStorage and timestamp
    localStorage.setItem(getStorageKey(userId, pathway), JSON.stringify(updated));
    const nowIso = new Date().toISOString();
    writePathwayMeta(userId, pathway, {
      lastUpdated: nowIso,
      lastActivityAt: nowIso,
    });

    // Dispatch custom event so pathway and module pages update reactively
    window.dispatchEvent(
      new CustomEvent("devops_progress_updated", {
        detail: { userId, pathway, moduleId, isCompleted: isNowCompleted, allCompleted: updated },
      })
    );

    // Also notify activity consumers (like the heat map) to refresh
    window.dispatchEvent(
      new CustomEvent("devops_activity_updated", {
        detail: { userId, type: "stop_completed", stopSlug: moduleId },
      })
    );

    // If authenticated, persist to server
    const token = tokenStorage.get();
    if (token) {
      try {
        const res = await progressAPI.toggleProgress(pathway, moduleId);
        if (res && res.success && Array.isArray(res.completedModules)) {
          const serverModules = [...new Set(res.completedModules)];
          localStorage.setItem(getStorageKey(userId, pathway), JSON.stringify(serverModules));
          if (res.lastUpdated) {
            writePathwayMeta(userId, pathway, {
              lastUpdated: res.lastUpdated,
              lastActivityAt: res.lastUpdated,
            });
          }
          window.dispatchEvent(
            new CustomEvent("devops_progress_updated", {
              detail: { userId, pathway, moduleId, isCompleted: res.isCompleted, allCompleted: serverModules },
            })
          );
          window.dispatchEvent(
            new CustomEvent("devops_activity_updated", {
              detail: { userId, type: "stop_completed", stopSlug: moduleId },
            })
          );
          return res.isCompleted;
        }
      } catch (apiErr) {
        console.error("Server progress toggle failed:", apiErr);
        // Revert optimistic update on failure
        localStorage.setItem(getStorageKey(userId, pathway), JSON.stringify(current));
        window.dispatchEvent(
          new CustomEvent("devops_progress_updated", {
            detail: { userId, pathway, moduleId, isCompleted: !isNowCompleted, allCompleted: current },
          })
        );
        if (typeof options?.onError === "function") {
          options.onError(apiErr?.message || "Failed to update module progress.");
        }
        return !isNowCompleted;
      }
    }

    return isNowCompleted;
  } catch (err) {
    console.error("Error updating module progress:", err);
    return false;
  }
};

/**
 * Computes progress summary metrics for a given pathway.
 */
export const getPathwayProgressSummary = (userId = "guest", pathway = "git") => {
  const curriculumIds = PATHWAY_CURRICULA[pathway] || [];
  const completedIds = getCompletedModules(userId, pathway);
  const totalModules = curriculumIds.length;
  const completedCount = completedIds.length;
  const percentage = totalModules > 0 ? Math.round((completedCount / totalModules) * 100) : 0;
  const isCompleted = isPathwayCompleted(userId, pathway);
  const isUnlocked = isPathwayUnlocked(userId, pathway);
  const nextModuleId = curriculumIds.find((id) => !completedIds.includes(id)) || null;
  const nextModuleNumber = nextModuleId ? curriculumIds.indexOf(nextModuleId) + 1 : null;

  return {
    pathwayId: pathway,
    completedCount,
    totalModules,
    percentage,
    isCompleted,
    isUnlocked,
    nextModuleId,
    nextModuleNumber,
  };
};

/**
 * Resolves the Continue Learning recommendation dynamically from progress & activity timestamps.
 * Rules:
 * - Excludes 100% completed pathways.
 * - Selects the most recently active incomplete unlocked pathway using timestamps.
 * - If previously active pathway reached 100%, recommends the next unlocked incomplete pathway.
 * - Returns `not_started` state if user has zero completions and zero pathway activity.
 * - Returns `all_completed` state if all supported pathways are 100% completed.
 */
export const getContinueLearningRecommendation = (userId = "guest") => {
  const metaMap = readPathwayMetaMap(userId);

  const stats = SUPPORTED_PATHWAYS.map((pId, orderIndex) => {
    const summary = getPathwayProgressSummary(userId, pId);
    const meta = metaMap[pId] || {};
    const timestampIso = meta.lastActivityAt || meta.lastUpdated || null;
    const parsedMs = timestampIso ? Date.parse(timestampIso) : NaN;
    const timestampMs = Number.isNaN(parsedMs) ? 0 : parsedMs;

    return {
      ...summary,
      orderIndex,
      timestampIso,
      timestampMs,
    };
  });

  const hasAnyProgressOrActivity = stats.some(
    (s) => s.completedCount > 0 || s.timestampMs > 0
  );

  if (!hasAnyProgressOrActivity) {
    const first = stats[0];
    return {
      state: "not_started",
      pathwayId: first.pathwayId,
      completedCount: 0,
      totalModules: first.totalModules,
      percentage: 0,
      nextModuleId: first.nextModuleId,
      nextModuleNumber: first.nextModuleNumber,
      lastActivityAt: null,
    };
  }

  const unlockedIncomplete = stats.filter((s) => s.isUnlocked && !s.isCompleted);

  if (unlockedIncomplete.length === 0) {
    const last = stats[stats.length - 1];
    return {
      state: "all_completed",
      pathwayId: last.pathwayId,
      completedCount: last.completedCount,
      totalModules: last.totalModules,
      percentage: 100,
      nextModuleId: null,
      nextModuleNumber: null,
      lastActivityAt: last.timestampIso,
    };
  }

  const startedOrActive = unlockedIncomplete.filter(
    (s) => s.completedCount > 0 || s.timestampMs > 0
  );

  let chosen;
  if (startedOrActive.length > 0) {
    startedOrActive.sort((a, b) => {
      if (b.timestampMs !== a.timestampMs) {
        return b.timestampMs - a.timestampMs;
      }
      return b.orderIndex - a.orderIndex;
    });
    chosen = startedOrActive[0];
  } else {
    // e.g. Previous pathway completed 100%, recommend next unlocked incomplete pathway
    chosen = unlockedIncomplete[0];
  }

  return {
    state: "in_progress",
    pathwayId: chosen.pathwayId,
    completedCount: chosen.completedCount,
    totalModules: chosen.totalModules,
    percentage: chosen.percentage,
    nextModuleId: chosen.nextModuleId,
    nextModuleNumber: chosen.nextModuleNumber,
    lastActivityAt: chosen.timestampIso,
  };
};
