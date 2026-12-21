const mongoose = require("mongoose");
const Progress = require("../models/Progress");
const Activity = require("../models/Activity");
const { logActivity } = require("../utils/activityLogger");
const { handleModuleCompleted } = require("../services/arenaService");

/**
 * Authoritative module sequences for DevOps pathways.
 * Guarantees exact curriculum order for sequential unlocking and progress calculation.
 */
const PATHWAY_CURRICULA = {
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
 * Helper to determine pathway unlocking and completion status for a given user.
 * Sequential rules:
 * - Git: Always unlocked by default.
 * - Linux: Locked until ALL Git modules (7) are completed.
 * - Docker: Locked until ALL Linux lessons (6) are completed AND Git remains complete.
 * - Kubernetes: Locked until ALL Docker modules (7) are completed (AWS/CI/CD not required).
 * - CI/CD: Locked until ALL Docker modules (7) are completed.
 * - AWS: Locked until ALL CI/CD modules (7) are completed.
 * - Terraform: Locked until ALL preceding pathways (Git, Linux, Docker, Kubernetes, CI/CD, AWS) are completed.
 */
async function getPathwayLockStatus(userId) {
  const gitModules = PATHWAY_CURRICULA.git;
  const linuxModules = PATHWAY_CURRICULA.linux;
  const dockerModules = PATHWAY_CURRICULA.docker;
  const cicdModules = PATHWAY_CURRICULA.cicd;
  const awsModules = PATHWAY_CURRICULA.aws;
  const kubernetesModules = PATHWAY_CURRICULA.kubernetes;
  const terraformModules = PATHWAY_CURRICULA.terraform;

  const [gitDoc, linuxDoc, dockerDoc, cicdDoc, awsDoc, kubernetesDoc, terraformDoc] = await Promise.all([
    Progress.findOne({ userId, pathwayId: "git" }),
    Progress.findOne({ userId, pathwayId: "linux" }),
    Progress.findOne({ userId, pathwayId: "docker" }),
    Progress.findOne({ userId, pathwayId: "cicd" }),
    Progress.findOne({ userId, pathwayId: "aws" }),
    Progress.findOne({ userId, pathwayId: "kubernetes" }),
    Progress.findOne({ userId, pathwayId: "terraform" }),
  ]);

  // Aggregate latest activity timestamp per pathway so Continue Learning can pick the most recent active pathway
  const activityMap = {};
  try {
    const matchUserId =
      typeof userId === "string" && mongoose.Types.ObjectId.isValid(userId)
        ? new mongoose.Types.ObjectId(userId)
        : userId;
    const activityAgg = await Activity.aggregate([
      { $match: { userId: matchUserId } },
      { $group: { _id: "$pathwayId", lastActivityAt: { $max: "$createdAt" } } },
    ]);
    for (const row of activityAgg) {
      if (row && row._id && row.lastActivityAt) {
        activityMap[row._id] = new Date(row.lastActivityAt);
      }
    }
  } catch (aggErr) {
    // Non-fatal fallback if Activity collection is unavailable
  }

  const resolveTimestamps = (pathwayId, doc) => {
    const docDateRaw = doc?.lastUpdated || doc?.updatedAt || null;
    const docDate = docDateRaw ? new Date(docDateRaw) : null;
    const validDocDate = docDate && !Number.isNaN(docDate.getTime()) ? docDate : null;

    const actDate = activityMap[pathwayId] || null;
    const validActDate = actDate && !Number.isNaN(actDate.getTime()) ? actDate : null;

    let latestDate = validDocDate;
    if (validActDate && (!latestDate || validActDate > latestDate)) {
      latestDate = validActDate;
    }

    return {
      lastUpdated: validDocDate ? validDocDate.toISOString() : null,
      lastActivityAt: latestDate ? latestDate.toISOString() : null,
    };
  };

  const buildPercentage = (completedCount, totalModules) =>
    totalModules > 0 ? Math.round((completedCount / totalModules) * 100) : 0;

  const cleanGitCompleted = [...new Set(gitDoc?.completedModules || [])].filter((id) =>
    gitModules.includes(id)
  );
  const cleanLinuxCompleted = [...new Set(linuxDoc?.completedModules || [])].filter((id) =>
    linuxModules.includes(id)
  );
  const cleanDockerCompleted = [...new Set(dockerDoc?.completedModules || [])].filter((id) =>
    dockerModules.includes(id)
  );
  const cleanCicdCompleted = [...new Set(cicdDoc?.completedModules || [])].filter((id) =>
    cicdModules.includes(id)
  );
  const cleanAwsCompleted = [...new Set(awsDoc?.completedModules || [])].filter((id) =>
    awsModules.includes(id)
  );
  const cleanKubernetesCompleted = [...new Set(kubernetesDoc?.completedModules || [])].filter((id) =>
    kubernetesModules.includes(id)
  );
  const cleanTerraformCompleted = [...new Set(terraformDoc?.completedModules || [])].filter((id) =>
    terraformModules.includes(id)
  );

  const isGitComplete =
    gitModules.length > 0 &&
    gitModules.every((id) => cleanGitCompleted.includes(id));

  const isLinuxComplete =
    isGitComplete &&
    linuxModules.length > 0 &&
    linuxModules.every((id) => cleanLinuxCompleted.includes(id));

  const isDockerComplete =
    isLinuxComplete &&
    dockerModules.length > 0 &&
    dockerModules.every((id) => cleanDockerCompleted.includes(id));

  const isCicdComplete =
    isDockerComplete &&
    cicdModules.length > 0 &&
    cicdModules.every((id) => cleanCicdCompleted.includes(id));

  const isAwsComplete =
    isCicdComplete &&
    awsModules.length > 0 &&
    awsModules.every((id) => cleanAwsCompleted.includes(id));

  const isKubernetesComplete =
    isDockerComplete &&
    kubernetesModules.length > 0 &&
    kubernetesModules.every((id) => cleanKubernetesCompleted.includes(id));

  const isTerraformComplete =
    isAwsComplete &&
    isKubernetesComplete &&
    terraformModules.length > 0 &&
    terraformModules.every((id) => cleanTerraformCompleted.includes(id));

  return {
    git: {
      isLocked: false,
      isCompleted: isGitComplete,
      totalModules: gitModules.length,
      completedCount: cleanGitCompleted.length,
      percentage: buildPercentage(cleanGitCompleted.length, gitModules.length),
      completedModules: cleanGitCompleted,
      lockReason: null,
      ...resolveTimestamps("git", gitDoc),
    },
    linux: {
      isLocked: !isGitComplete,
      isCompleted: isLinuxComplete,
      totalModules: linuxModules.length,
      completedCount: cleanLinuxCompleted.length,
      percentage: buildPercentage(cleanLinuxCompleted.length, linuxModules.length),
      completedModules: cleanLinuxCompleted,
      lockReason: !isGitComplete
        ? "Linux pathway is locked. Complete all Git modules to unlock."
        : null,
      ...resolveTimestamps("linux", linuxDoc),
    },
    docker: {
      isLocked: !isLinuxComplete,
      isCompleted: isDockerComplete,
      totalModules: dockerModules.length,
      completedCount: cleanDockerCompleted.length,
      percentage: buildPercentage(cleanDockerCompleted.length, dockerModules.length),
      completedModules: cleanDockerCompleted,
      lockReason: !isGitComplete
        ? "Docker pathway is locked. Complete all Git modules first."
        : !isLinuxComplete
          ? "Complete the Linux module to unlock the Docker module."
          : null,
      ...resolveTimestamps("docker", dockerDoc),
    },
    cicd: {
      isLocked: !isDockerComplete,
      isCompleted: isCicdComplete,
      totalModules: cicdModules.length,
      completedCount: cleanCicdCompleted.length,
      percentage: buildPercentage(cleanCicdCompleted.length, cicdModules.length),
      completedModules: cleanCicdCompleted,
      lockReason: !isGitComplete
        ? "CI/CD pathway is locked. Complete all Git modules first."
        : !isLinuxComplete
          ? "CI/CD pathway is locked. Complete all Linux lessons first."
          : !isDockerComplete
            ? "Complete all Docker modules to unlock the CI/CD module."
            : null,
      ...resolveTimestamps("cicd", cicdDoc),
    },
    aws: {
      isLocked: !isCicdComplete,
      isCompleted: isAwsComplete,
      totalModules: awsModules.length,
      completedCount: cleanAwsCompleted.length,
      percentage: buildPercentage(cleanAwsCompleted.length, awsModules.length),
      completedModules: cleanAwsCompleted,
      lockReason: !isGitComplete
        ? "AWS pathway is locked. Complete all Git modules first."
        : !isLinuxComplete
          ? "AWS pathway is locked. Complete all Linux lessons first."
          : !isDockerComplete
            ? "AWS pathway is locked. Complete all Docker modules first."
            : !isCicdComplete
              ? "Complete all CI/CD modules to unlock the AWS pathway."
              : null,
      ...resolveTimestamps("aws", awsDoc),
    },
    kubernetes: {
      isLocked: !isDockerComplete,
      isCompleted: isKubernetesComplete,
      totalModules: kubernetesModules.length,
      completedCount: cleanKubernetesCompleted.length,
      percentage: kubernetesModules.length > 0
        ? Math.round((cleanKubernetesCompleted.length / kubernetesModules.length) * 100)
        : 0,
      completedModules: cleanKubernetesCompleted,
      lockReason: !isGitComplete
        ? "Kubernetes pathway is locked. Complete all Git modules first."
        : !isLinuxComplete
          ? "Kubernetes pathway is locked. Complete all Linux lessons first."
          : !isDockerComplete
            ? "Complete all 7 Docker modules to unlock the Kubernetes pathway."
            : null,
      ...resolveTimestamps("kubernetes", kubernetesDoc),
    },
    terraform: {
      isLocked: !(isAwsComplete && isKubernetesComplete),
      isCompleted: isTerraformComplete,
      totalModules: terraformModules.length,
      completedCount: cleanTerraformCompleted.length,
      percentage: buildPercentage(cleanTerraformCompleted.length, terraformModules.length),
      completedModules: cleanTerraformCompleted,
      lockReason: !isGitComplete
        ? "Terraform pathway is locked. Complete all Git modules first."
        : !isLinuxComplete
          ? "Terraform pathway is locked. Complete all Linux lessons first."
          : !isDockerComplete
            ? "Terraform pathway is locked. Complete all Docker modules first."
            : !isKubernetesComplete
              ? "Terraform pathway is locked. Complete all Kubernetes modules first."
              : !isCicdComplete
                ? "Terraform pathway is locked. Complete all CI/CD modules first."
                : !isAwsComplete
                  ? "Complete all AWS modules to unlock the Terraform pathway."
                  : null,
      ...resolveTimestamps("terraform", terraformDoc),
    },
  };
}

/**
 * GET /api/progress/pathways/status
 * Return lock and completion status for all core pathways.
 */
async function getPathwaysStatus(req, res) {
  try {
    const userId = req.user._id;
    const pathways = await getPathwayLockStatus(userId);
    return res.status(200).json({
      success: true,
      pathways,
    });
  } catch (err) {
    console.error("Error fetching pathways status:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch pathways status",
    });
  }
}

/**
 * GET /api/progress/:pathwayId
 * Fetch all completed modules for the authenticated user and given pathway.
 * Returns deduplicated, valid completed module IDs.
 * Rejects access to locked pathways with 403 Forbidden.
 */
async function getProgress(req, res) {
  try {
    const pathwayId = req.params.pathwayId || "git";
    const userId = req.user._id;

    // Validate pathway-level locking
    if (
      pathwayId === "docker" ||
      pathwayId === "linux" ||
      pathwayId === "cicd" ||
      pathwayId === "aws" ||
      pathwayId === "kubernetes" ||
      pathwayId === "terraform"
    ) {
      const lockStatus = await getPathwayLockStatus(userId);
      if (lockStatus[pathwayId] && lockStatus[pathwayId].isLocked) {
        return res.status(403).json({
          success: false,
          pathwayId,
          isLocked: true,
          message: lockStatus[pathwayId].lockReason || `Pathway "${pathwayId}" is locked.`,
        });
      }
    }

    let progress = await Progress.findOne({ userId, pathwayId });
    if (!progress) {
      progress = await Progress.create({
        userId,
        pathwayId,
        completedModules: [],
      });
    }

    const pathwayModules = PATHWAY_CURRICULA[pathwayId];
    let uniqueModules = [...new Set(progress.completedModules || [])];
    if (pathwayModules) {
      uniqueModules = uniqueModules.filter((id) => pathwayModules.includes(id));
    }

    const totalModules = pathwayModules ? pathwayModules.length : 0;
    const completedCount = uniqueModules.length;
    const percentage = totalModules > 0 ? Math.round((completedCount / totalModules) * 100) : 0;

    return res.status(200).json({
      success: true,
      pathwayId,
      completedModules: uniqueModules,
      totalModules,
      completedCount,
      percentage,
      lastUpdated: progress.lastUpdated ? new Date(progress.lastUpdated).toISOString() : null,
    });
  } catch (err) {
    console.error("Error fetching progress:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch user progress",
    });
  }
}

/**
 * POST /api/progress/:pathwayId/toggle
 * Toggle completion of a stop/module.
 * Enforces sequential pathway locking and sequential module unlocking.
 * Preceding module must be completed before a later module can be marked completed.
 * When a stop becomes completed, logs `stop_completed` server-side.
 */
async function toggleProgress(req, res) {
  try {
    const pathwayId = req.params.pathwayId || "git";
    const { moduleId } = req.body;
    const userId = req.user._id;

    if (!moduleId || typeof moduleId !== "string") {
      return res.status(400).json({
        success: false,
        message: "moduleId is required",
      });
    }

    const pathwayModules = PATHWAY_CURRICULA[pathwayId];
    if (!pathwayModules) {
      return res.status(400).json({
        success: false,
        message: `Unknown pathway: "${pathwayId}"`,
      });
    }

    // Validate pathway-level locking before allowing any module mutations
    if (
      pathwayId === "linux" ||
      pathwayId === "docker" ||
      pathwayId === "cicd" ||
      pathwayId === "aws" ||
      pathwayId === "kubernetes" ||
      pathwayId === "terraform"
    ) {
      const lockStatus = await getPathwayLockStatus(userId);
      if (lockStatus[pathwayId] && lockStatus[pathwayId].isLocked) {
        return res.status(403).json({
          success: false,
          pathwayId,
          moduleId,
          isLocked: true,
          message: lockStatus[pathwayId].lockReason || `Pathway "${pathwayId}" is locked.`,
        });
      }
    }

    const moduleIndex = pathwayModules.indexOf(moduleId);
    if (moduleIndex === -1) {
      return res.status(400).json({
        success: false,
        message: `Invalid moduleId "${moduleId}" for pathway "${pathwayId}"`,
      });
    }

    let progress = await Progress.findOne({ userId, pathwayId });
    if (!progress) {
      progress = new Progress({
        userId,
        pathwayId,
        completedModules: [],
      });
    }

    // Clean and deduplicate existing modules
    const currentModules = [...new Set(progress.completedModules || [])].filter((id) =>
      pathwayModules.includes(id)
    );
    const isAlreadyCompleted = currentModules.includes(moduleId);
    let isNowCompleted;

    if (isAlreadyCompleted) {
      // Un-complete stop: remove this module and any subsequent modules that depended on it
      const allowedPrefix = pathwayModules.slice(0, moduleIndex);
      progress.completedModules = currentModules.filter((id) => allowedPrefix.includes(id));
      isNowCompleted = false;
      // Note: Historical progress in subsequent pathways is NOT deleted, but pathways will be locked dynamically.
    } else {
      // Complete stop: validate sequential completion within the pathway
      if (moduleIndex > 0) {
        const precedingModuleId = pathwayModules[moduleIndex - 1];
        if (!currentModules.includes(precedingModuleId)) {
          return res.status(400).json({
            success: false,
            message: `Cannot complete module "${moduleId}" out of sequence. Preceding module "${precedingModuleId}" must be completed first.`,
          });
        }
      }

      progress.completedModules = [...new Set([...currentModules, moduleId])];
      isNowCompleted = true;

      const now = new Date();
      if (!progress.startedAt) {
        progress.startedAt = now;
      }

      const isNowPathwayComplete = progress.completedModules.length >= pathwayModules.length;
      if (isNowPathwayComplete && !progress.completedAt) {
        progress.completedAt = now;
      }

      // Log stop_completed server-side at the moment it becomes completed
      await logActivity(userId, "stop_completed", {
        pathwayId,
        stopSlug: moduleId,
      });

      progress.lastUpdated = now;
      await progress.save();

      // Award authoritative LP (24-hour module bonus when applicable) & evaluate achievements
      let lpResult = { lpAwarded: 0, wallet: null };
      try {
        lpResult = await handleModuleCompleted(
          userId,
          pathwayId,
          moduleId,
          progress.completedModules,
          { startedAt: progress.startedAt, completedAt: progress.completedAt || now }
        );
      } catch (arenaErr) {
        console.error("[Arena] module completion hook error:", arenaErr.message);
      }

      const totalModules = pathwayModules.length;
      const completedCount = progress.completedModules.length;
      const percentage = totalModules > 0 ? Math.round((completedCount / totalModules) * 100) : 0;

      return res.status(200).json({
        success: true,
        pathwayId,
        moduleId,
        isCompleted: isNowCompleted,
        completedModules: progress.completedModules,
        totalModules,
        completedCount,
        percentage,
        lpAwarded: lpResult?.lpAwarded || 0,
        ...(lpResult?.wallet ? { wallet: lpResult.wallet } : {}),
        startedAt: progress.startedAt ? progress.startedAt.toISOString() : null,
        completedAt: progress.completedAt ? progress.completedAt.toISOString() : null,
        lastUpdated: progress.lastUpdated.toISOString(),
      });
    }

    progress.lastUpdated = new Date();
    await progress.save();

    const totalModules = pathwayModules.length;
    const completedCount = progress.completedModules.length;
    const percentage = totalModules > 0 ? Math.round((completedCount / totalModules) * 100) : 0;

    return res.status(200).json({
      success: true,
      pathwayId,
      moduleId,
      isCompleted: isNowCompleted,
      completedModules: progress.completedModules,
      totalModules,
      completedCount,
      percentage,
      lastUpdated: progress.lastUpdated.toISOString(),
    });
  } catch (err) {
    console.error("Error toggling progress:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to update progress",
    });
  }
}

module.exports = {
  getProgress,
  toggleProgress,
  getPathwaysStatus,
  getPathwayLockStatus,
  PATHWAY_CURRICULA,
};
