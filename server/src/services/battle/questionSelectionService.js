const crypto = require("crypto");
const Progress = require("../../models/Progress");
const Activity = require("../../models/Activity");
const AssignmentProgress = require("../../models/AssignmentProgress");
const QuizProgress = require("../../models/QuizProgress");
const { getPathwayLockStatus } = require("../../controllers/progressController");
const { QUIZ_BANKS } = require("../../data/quizQuestions");

const ALL_PATHWAYS = [
  "git",
  "linux",
  "docker",
  "cicd",
  "aws",
  "kubernetes",
  "terraform",
];

/**
 * Foundational DevOps fallback questions used ONLY when two players
 * share zero started/eligible modules.
 */
const GENERAL_DEVOPS_BANK = [
  {
    id: "gen-q01",
    pathwayId: "general_devops",
    moduleId: "general-01",
    difficulty: "easy",
    question: "What is the primary goal of DevOps?",
    options: [
      "Replacing all developers with automated scripts",
      "Shortening the software delivery lifecycle while maintaining high quality through collaboration and automation",
      "Eliminating version control systems",
      "Running all applications on a single local machine",
    ],
    correctOption: 1,
    explanation:
      "DevOps combines cultural practices, automation, and tooling to deliver reliable software faster.",
  },
  {
    id: "gen-q02",
    pathwayId: "general_devops",
    moduleId: "general-01",
    difficulty: "easy",
    question: "Which practice ensures code changes are automatically built and tested on every commit?",
    options: [
      "Manual QA sign-off",
      "Continuous Integration (CI)",
      "Cold backup archival",
      "Static DNS routing",
    ],
    correctOption: 1,
    explanation:
      "Continuous Integration automatically builds and tests code changes whenever developers push to the repository.",
  },
  {
    id: "gen-q03",
    pathwayId: "general_devops",
    moduleId: "general-01",
    difficulty: "easy",
    question: "Why is Infrastructure as Code (IaC) valuable in DevOps?",
    options: [
      "It requires manual server clicks for every environment",
      "It allows infrastructure to be versioned, reviewed, and reproduced consistently",
      "It disables network security rules",
      "It removes the need for monitoring",
    ],
    correctOption: 1,
    explanation:
      "IaC defines infrastructure declaratively in code so environments remain consistent and auditable.",
  },
  {
    id: "gen-q04",
    pathwayId: "general_devops",
    moduleId: "general-02",
    difficulty: "medium",
    question: "What is the key benefit of containerizing an application?",
    options: [
      "It packages the app and its dependencies together for consistent execution across environments",
      "It eliminates the need for an operating system kernel",
      "It converts interpreted languages into assembly",
      "It prevents horizontal scaling",
    ],
    correctOption: 0,
    explanation:
      "Containers bundle application code with runtime dependencies so behavior stays consistent from dev to prod.",
  },
  {
    id: "gen-q05",
    pathwayId: "general_devops",
    moduleId: "general-02",
    difficulty: "medium",
    question: "In observability, what are the three core pillars?",
    options: [
      "HTML, CSS, and JavaScript",
      "Logs, Metrics, and Traces",
      "Routers, Switches, and Firewalls",
      "Branches, Tags, and Stashes",
    ],
    correctOption: 1,
    explanation:
      "Logs, metrics, and distributed traces provide full visibility into system behavior.",
  },
  {
    id: "gen-q06",
    pathwayId: "general_devops",
    moduleId: "general-02",
    difficulty: "medium",
    question: "What is the principle of least privilege in cloud and DevOps security?",
    options: [
      "Granting admin access to all CI runners",
      "Granting an identity only the minimum permissions needed to perform its task",
      "Sharing a single root password across teams",
      "Storing API keys in public Git repositories",
    ],
    correctOption: 1,
    explanation:
      "Least privilege limits blast radius by granting only required permissions.",
  },
  {
    id: "gen-q07",
    pathwayId: "general_devops",
    moduleId: "general-02",
    difficulty: "medium",
    question: "What does a blue-green deployment strategy achieve?",
    options: [
      "Zero-downtime releases with fast rollback by switching traffic between two identical environments",
      "Deleting production databases before every deploy",
      "Running only one instance with no health checks",
      "Skipping automated tests in staging",
    ],
    correctOption: 0,
    explanation:
      "Blue-green deployments keep two environments and switch traffic once the new version passes health checks.",
  },
  {
    id: "gen-q08",
    pathwayId: "general_devops",
    moduleId: "general-03",
    difficulty: "hard",
    question: "Why should immutable artifacts be promoted across environments instead of rebuilding per environment?",
    options: [
      "To ensure the exact tested artifact is deployed to staging and production without drift",
      "To increase build time on production servers",
      "To bypass version tagging",
      "To allow manual edits inside production containers",
    ],
    correctOption: 0,
    explanation:
      "Promoting a single immutable artifact guarantees that production runs the exact binary/image verified in staging.",
  },
  {
    id: "gen-q09",
    pathwayId: "general_devops",
    moduleId: "general-03",
    difficulty: "hard",
    question: "Which deployment pattern routes a small percentage of live traffic to a new release before full rollout?",
    options: [
      "Recreate deployment",
      "Canary release",
      "Cold start deployment",
      "Manual FTP upload",
    ],
    correctOption: 1,
    explanation:
      "Canary releases expose a small fraction of users to the new version while monitoring error rates and latency.",
  },
  {
    id: "gen-q10",
    pathwayId: "general_devops",
    moduleId: "general-03",
    difficulty: "hard",
    question: "What is the primary purpose of a post-incident blameless postmortem?",
    options: [
      "Assigning individual blame to the on-call engineer",
      "Identifying systemic root causes and concrete action items to prevent recurrence",
      "Hiding outage metrics from stakeholders",
      "Deleting monitoring alerts",
    ],
    correctOption: 1,
    explanation:
      "Blameless postmortems focus on system weaknesses and preventative improvements rather than punishing individuals.",
  },
];

function inferQuestionDifficulty(indexInBank, totalInBank) {
  const ratio = indexInBank / Math.max(1, totalInBank);
  if (ratio < 0.35) return "easy";
  if (ratio < 0.7) return "medium";
  return "hard";
}

function shuffleSecure(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Determines pathways a player has started OR is unlocked/eligible to learn.
 * Note: Returns empty only if explicitly overridden; otherwise git is unlocked by default,
 * while started/unlocked pathways are computed from Progress, Activity, AssignmentProgress, QuizProgress, and lock status.
 */
async function getPlayerEligiblePathways(userId) {
  const [lockStatus, progressDocs, activityPathways, assignmentPathways, quizPathways] =
    await Promise.all([
      getPathwayLockStatus(userId),
      Progress.find({ userId }).select("pathwayId completedModules").lean(),
      Activity.distinct("pathwayId", { userId }),
      AssignmentProgress.distinct("pathwayId", { userId }),
      QuizProgress.distinct("pathwayId", { userId }),
    ]);

  const startedOrUnlocked = new Set();

  for (const pathwayId of ALL_PATHWAYS) {
    if (lockStatus[pathwayId] && !lockStatus[pathwayId].isLocked) {
      startedOrUnlocked.add(pathwayId);
    }
  }
  for (const doc of progressDocs) {
    if (doc.pathwayId && (doc.completedModules || []).length > 0) {
      startedOrUnlocked.add(doc.pathwayId);
    }
  }
  for (const p of [...activityPathways, ...assignmentPathways, ...quizPathways]) {
    if (p && ALL_PATHWAYS.includes(p)) {
      startedOrUnlocked.add(p);
    }
  }

  return ALL_PATHWAYS.filter((p) => startedOrUnlocked.has(p));
}

/**
 * Intersects both players' eligible/started pathways.
 * Falls back to `["general_devops"]` if there is zero overlap.
 */
async function getSharedEligibleModules(challengerId, opponentId) {
  const [p1Modules, p2Modules] = await Promise.all([
    getPlayerEligiblePathways(challengerId),
    getPlayerEligiblePathways(opponentId),
  ]);

  const p2Set = new Set(p2Modules);
  const shared = p1Modules.filter((m) => p2Set.has(m));

  if (shared.length === 0) {
    return {
      eligibleModules: ["general_devops"],
      isGeneralDevOpsFallback: true,
    };
  }

  return {
    eligibleModules: shared,
    isGeneralDevOpsFallback: false,
  };
}

/**
 * Selects and freezes exactly 10 battle questions with difficulty distribution:
 * 3 Easy, 4 Medium, 3 Hard.
 */
function selectFrozenBattleQuestions(eligibleModules = []) {
  const useFallback =
    !Array.isArray(eligibleModules) ||
    eligibleModules.length === 0 ||
    (eligibleModules.length === 1 && eligibleModules[0] === "general_devops");

  let pool = [];
  if (useFallback) {
    pool = GENERAL_DEVOPS_BANK.map((q) => ({
      questionId: q.id,
      pathwayId: q.pathwayId,
      moduleId: q.moduleId,
      difficulty: q.difficulty,
      question: q.question,
      options: [...q.options],
      correctOption: q.correctOption,
      explanation: q.explanation,
    }));
  } else {
    for (const pathwayId of eligibleModules) {
      const bank = QUIZ_BANKS[pathwayId];
      if (!Array.isArray(bank)) continue;
      bank.forEach((q, idx) => {
        pool.push({
          questionId: q.id,
          pathwayId,
          moduleId: q.moduleId || `${pathwayId}-01`,
          difficulty: q.difficulty || inferQuestionDifficulty(idx, bank.length),
          question: q.question,
          options: [...q.options],
          correctOption: q.correctOption,
          explanation: q.explanation || "",
        });
      });
    }
  }

  if (pool.length < 10) {
    // Supplement with General DevOps questions if a custom bank is too small
    const existingIds = new Set(pool.map((q) => q.questionId));
    for (const gq of GENERAL_DEVOPS_BANK) {
      if (!existingIds.has(gq.id)) {
        pool.push({
          questionId: gq.id,
          pathwayId: gq.pathwayId,
          moduleId: gq.moduleId,
          difficulty: gq.difficulty,
          question: gq.question,
          options: [...gq.options],
          correctOption: gq.correctOption,
          explanation: gq.explanation,
        });
      }
    }
  }

  const easyPool = shuffleSecure(pool.filter((q) => q.difficulty === "easy"));
  const medPool = shuffleSecure(pool.filter((q) => q.difficulty === "medium"));
  const hardPool = shuffleSecure(pool.filter((q) => q.difficulty === "hard"));

  const selected = [
    ...easyPool.slice(0, 3),
    ...medPool.slice(0, 4),
    ...hardPool.slice(0, 3),
  ];

  // Fill any shortfall deterministically without duplicates
  if (selected.length < 10) {
    const pickedIds = new Set(selected.map((q) => q.questionId));
    const remaining = shuffleSecure(pool.filter((q) => !pickedIds.has(q.questionId)));
    while (selected.length < 10 && remaining.length > 0) {
      selected.push(remaining.shift());
    }
  }

  return selected.slice(0, 10);
}

module.exports = {
  ALL_PATHWAYS,
  GENERAL_DEVOPS_BANK,
  getPlayerEligiblePathways,
  getSharedEligibleModules,
  selectFrozenBattleQuestions,
};
