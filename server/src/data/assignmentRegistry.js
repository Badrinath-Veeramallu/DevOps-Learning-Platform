/**
 * Centralized Assignment Registry for the DevOps Learning Platform.
 * Single source of truth mapping pathwayId -> assignment definitions, virtual engines,
 * validation, initial state, and solution extractors.
 *
 * Adding a new module (e.g. "aws", "terraform") only requires adding an entry here;
 * Express routes in assignmentRoutes.js resolve all registered modules automatically.
 */

const {
  GIT_ASSIGNMENTS,
  getAssignmentById: getGitAssignmentById,
  sanitizeAssignmentForLearner: sanitizeGit,
  createInitialRepoState: createInitialGitState,
} = require("./gitAssignments");
const {
  executeVirtualCommand: executeGitCommand,
  evaluateAssignmentTasks: evaluateGitTasks,
  applyEditorSubmission: applyGitEditor,
  applyPullRequestSubmission: applyGitPullRequest,
  applyCicdDecisions: applyGitCicdDecisions,
} = require("../utils/virtualGitEngine");

const {
  LINUX_ASSIGNMENTS,
  getLinuxAssignmentById,
  sanitizeLinuxAssignmentForLearner: sanitizeLinux,
  createInitialLinuxEnvState: createInitialLinuxState,
} = require("./linuxAssignments");
const {
  executeVirtualLinuxCommand: executeLinuxCommand,
  evaluateLinuxAssignmentTasks: evaluateLinuxTasks,
  applyLinuxEditorSubmission: applyLinuxEditor,
  applyLinuxScriptSubmission: applyLinuxScript,
  applyLinuxNetworkingQuiz: applyLinuxNetworking,
} = require("../utils/virtualLinuxEngine");

const {
  DOCKER_ASSIGNMENTS,
  getDockerAssignmentById,
  sanitizeDockerAssignmentForLearner: sanitizeDocker,
  createInitialDockerEnvState: createInitialDockerState,
} = require("./dockerAssignments");
const {
  executeVirtualDockerCommand: executeDockerCommand,
  evaluateDockerAssignmentTasks: evaluateDockerTasks,
  applyDockerEditorSubmission: applyDockerEditor,
  applyDockerKnowledgeAnswer: applyDockerKnowledge,
  applyDockerConfirm,
} = require("../utils/virtualDockerEngine");

const {
  KUBERNETES_ASSIGNMENTS,
  getKubernetesAssignmentById,
  sanitizeKubernetesAssignmentForLearner: sanitizeKubernetes,
  createInitialKubernetesEnvState: createInitialKubernetesState,
} = require("./kubernetesAssignments");
const {
  executeVirtualKubernetesCommand: executeKubernetesCommand,
  evaluateKubernetesAssignmentTasks: evaluateKubernetesTasks,
} = require("../utils/virtualKubernetesEngine");

const {
  CICD_ASSIGNMENTS,
  getCicdAssignmentById,
  sanitizeCicdAssignmentForLearner: sanitizeCicd,
  createInitialCicdEnvState: createInitialCicdState,
} = require("./cicdAssignments");
const {
  executeVirtualCicdCommand: executeCicdCommand,
  applyCicdEditorSubmission: applyCicdEditor,
  applyCicdKnowledgeAnswer: applyCicdKnowledge,
  evaluateCicdAssignmentTasks: evaluateCicdTasks,
} = require("../utils/virtualCicdEngine");

const {
  AWS_ASSIGNMENTS,
  getAwsAssignmentById,
  sanitizeAwsAssignmentForLearner: sanitizeAws,
  createInitialAwsEnvState: createInitialAwsState,
} = require("./awsAssignments");
const {
  executeVirtualAwsCommand: executeAwsCommand,
  applyAwsEditorSubmission: applyAwsEditor,
  applyAwsKnowledgeAnswer: applyAwsKnowledge,
  evaluateAwsAssignmentTasks: evaluateAwsTasks,
} = require("../utils/virtualAwsEngine");

const {
  TERRAFORM_ASSIGNMENTS,
  getTerraformAssignmentById,
  sanitizeTerraformAssignmentForLearner: sanitizeTerraform,
  createInitialTerraformEnvState: createInitialTerraformState,
} = require("./terraformAssignments");
const {
  executeVirtualTerraformCommand: executeTerraformCommand,
  applyTerraformEditorSubmission: applyTerraformEditor,
  applyTerraformKnowledgeAnswer: applyTerraformKnowledge,
  evaluateTerraformAssignmentTasks: evaluateTerraformTasks,
} = require("../utils/virtualTerraformEngine");

const ASSIGNMENT_REGISTRY = {
  git: {
    pathwayId: "git",
    label: "Git",
    defaultCwd: "taskflow",
    assignments: GIT_ASSIGNMENTS,
    getById: getGitAssignmentById,
    sanitize: sanitizeGit,
    createInitialState: createInitialGitState,
    executeCommand: executeGitCommand,
    evaluateTasks: evaluateGitTasks,
    applyEditor: (assignmentId, state, body) =>
      applyGitEditor(assignmentId, state, body.filePath, body.content),
    applyPullRequest: (assignmentId, state, body) =>
      applyGitPullRequest(assignmentId, state, body),
    applyCicdDecisions: (assignmentId, state, body) =>
      applyGitCicdDecisions(assignmentId, state, body.decisions),
    extractSolution: (task) => ({
      commands: task.commands || null,
      expectedPR: task.expectedPR || null,
    }),
  },
  linux: {
    pathwayId: "linux",
    label: "Linux",
    defaultCwd: "/home/student",
    assignments: LINUX_ASSIGNMENTS,
    getById: getLinuxAssignmentById,
    sanitize: sanitizeLinux,
    createInitialState: createInitialLinuxState,
    executeCommand: executeLinuxCommand,
    evaluateTasks: evaluateLinuxTasks,
    applyEditor: (assignmentId, state, body) =>
      applyLinuxEditor(assignmentId, state, body.editorMode, body.filePath, body.content),
    applyScript: (assignmentId, state, body) =>
      applyLinuxScript(assignmentId, state, body.filePath, body.content),
    applyNetworking: (assignmentId, state, body) =>
      applyLinuxNetworking(assignmentId, state, body.answers),
    extractSolution: (task) => ({
      commands: task.commands || null,
    }),
  },
  docker: {
    pathwayId: "docker",
    label: "Docker",
    defaultCwd: "~",
    assignments: DOCKER_ASSIGNMENTS,
    getById: getDockerAssignmentById,
    sanitize: sanitizeDocker,
    createInitialState: createInitialDockerState,
    executeCommand: executeDockerCommand,
    evaluateTasks: evaluateDockerTasks,
    applyEditor: (assignmentId, state, body) =>
      applyDockerEditor(
        assignmentId,
        state,
        body.filePath,
        body.content,
        body.secondaryFile,
        body.secondaryContent
      ),
    applyKnowledge: (assignment, state, body) =>
      applyDockerKnowledge(assignment, state, body.taskId, body.selectedOption),
    applyConfirm: (assignment, state, body) =>
      applyDockerConfirm(assignment, state, body.taskId, body.confirmed),
    extractSolution: (task) => ({
      commands: task.commands || null,
      correctOption: typeof task.correctOption === "number" ? task.correctOption : null,
    }),
  },
  kubernetes: {
    pathwayId: "kubernetes",
    label: "Kubernetes",
    defaultCwd: "novacart",
    assignments: KUBERNETES_ASSIGNMENTS,
    getById: getKubernetesAssignmentById,
    sanitize: sanitizeKubernetes,
    createInitialState: createInitialKubernetesState,
    executeCommand: executeKubernetesCommand,
    evaluateTasks: evaluateKubernetesTasks,
    extractSolution: (task) => ({
      commands: task.commands || null,
    }),
  },
  cicd: {
    pathwayId: "cicd",
    label: "CI/CD",
    defaultCwd: "shopsphere",
    assignments: CICD_ASSIGNMENTS,
    getById: getCicdAssignmentById,
    sanitize: sanitizeCicd,
    createInitialState: createInitialCicdState,
    executeCommand: executeCicdCommand,
    evaluateTasks: evaluateCicdTasks,
    applyEditor: (assignmentId, state, body) =>
      applyCicdEditor(assignmentId, state, body.filePath, body.content),
    applyKnowledge: (assignment, state, body) =>
      applyCicdKnowledge(assignment, state, body.taskId, body.selectedOption),
    extractSolution: (task) => ({
      commands: task.commands || null,
      correctOption: typeof task.correctOption === "number" ? task.correctOption : null,
    }),
  },
  aws: {
    pathwayId: "aws",
    label: "AWS",
    defaultCwd: "cloudnova",
    assignments: AWS_ASSIGNMENTS,
    getById: getAwsAssignmentById,
    sanitize: sanitizeAws,
    createInitialState: createInitialAwsState,
    executeCommand: executeAwsCommand,
    evaluateTasks: evaluateAwsTasks,
    applyEditor: (assignmentId, state, body) =>
      applyAwsEditor(assignmentId, state, body.filePath, body.content),
    applyKnowledge: (assignment, state, body) =>
      applyAwsKnowledge(assignment, state, body.taskId, body.selectedOption),
    extractSolution: (task) => ({
      commands: task.commands || null,
      correctOption: typeof task.correctOption === "number" ? task.correctOption : null,
    }),
  },
  terraform: {
    pathwayId: "terraform",
    label: "Terraform",
    defaultCwd: "nexora",
    assignments: TERRAFORM_ASSIGNMENTS,
    getById: getTerraformAssignmentById,
    sanitize: sanitizeTerraform,
    createInitialState: createInitialTerraformState,
    executeCommand: executeTerraformCommand,
    evaluateTasks: evaluateTerraformTasks,
    applyEditor: (assignmentId, state, body) =>
      applyTerraformEditor(
        assignmentId,
        state,
        body.filePath,
        body.content,
        body.secondaryFile,
        body.secondaryContent
      ),
    applyKnowledge: (assignment, state, body) =>
      applyTerraformKnowledge(assignment, state, body.taskId, body.selectedOption),
    extractSolution: (task) => ({
      commands: task.commands || null,
      correctOption: typeof task.correctOption === "number" ? task.correctOption : null,
    }),
  },
};

const ASSIGNMENT_BY_ID = new Map();
for (const mod of Object.values(ASSIGNMENT_REGISTRY)) {
  for (const assignment of mod.assignments || []) {
    if (assignment && assignment.id) {
      ASSIGNMENT_BY_ID.set(assignment.id, { mod, assignment });
    }
  }
}

function getRegisteredModule(pathwayId) {
  if (!pathwayId || typeof pathwayId !== "string") return null;
  return ASSIGNMENT_REGISTRY[pathwayId.trim().toLowerCase()] || null;
}

function resolveAssignmentById(assignmentId) {
  if (!assignmentId || typeof assignmentId !== "string") return null;
  return ASSIGNMENT_BY_ID.get(assignmentId.trim()) || null;
}

function resolveModuleAndAssignment(pathwayId, assignmentId) {
  const mod = getRegisteredModule(pathwayId);
  if (!mod) {
    return {
      errorStatus: 404,
      errorCode: "UNKNOWN_MODULE",
      errorMessage: `Learning module "${pathwayId}" is not registered for assignments.`,
    };
  }
  if (assignmentId !== undefined) {
    const canonical = resolveAssignmentById(assignmentId);
    if (!canonical || canonical.mod.pathwayId !== mod.pathwayId) {
      return {
        errorStatus: 404,
        errorCode: "UNKNOWN_ASSIGNMENT",
        errorMessage: `Assignment "${assignmentId}" not found in module "${mod.pathwayId}".`,
      };
    }
    return { mod: canonical.mod, assignment: canonical.assignment };
  }
  return { mod };
}

module.exports = {
  ASSIGNMENT_REGISTRY,
  getRegisteredModule,
  resolveAssignmentById,
  resolveModuleAndAssignment,
};
