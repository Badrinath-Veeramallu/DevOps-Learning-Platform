/**
 * Safe, deterministic virtual CI/CD engine for all 7 ShopSphere Assignments.
 * Zero child_process, exec, spawn, host binaries, or external network calls.
 */

const MAX_COMMAND_LENGTH = 300;
const FORBIDDEN_PATTERN = /&&|\|\||;|\||`|\$\(|<|>|\r|\n/;

function cloneState(state) {
  return JSON.parse(JSON.stringify(state || {}));
}

function ensureFlag(state, key) {
  if (!state.flags) state.flags = {};
  state.flags[key] = true;
}

function tokenizeCommand(raw) {
  if (typeof raw !== "string") return { error: "Command must be a string." };
  const trimmed = raw.trim();
  if (!trimmed) return { error: "Please enter a command." };
  if (trimmed.length > MAX_COMMAND_LENGTH) {
    return { error: `Command exceeds maximum length of ${MAX_COMMAND_LENGTH} characters.` };
  }
  if (FORBIDDEN_PATTERN.test(trimmed)) {
    return {
      error: "Chaining, pipes, redirection, subshells, and multi-line commands are disabled in this simulator.",
    };
  }
  const tokens = [];
  const regex = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let match;
  while ((match = regex.exec(trimmed)) !== null) {
    tokens.push(match[1] !== undefined ? match[1] : match[2] !== undefined ? match[2] : match[3]);
  }
  return { tokens, trimmed };
}

function executeVirtualCicdCommand(assignmentId, prevState, rawCommand) {
  const state = cloneState(prevState);
  const parsed = tokenizeCommand(rawCommand);
  if (parsed.error) return { ok: false, output: parsed.error, state };

  const { tokens, trimmed } = parsed;
  const cmd = tokens[0];
  const args = tokens.slice(1);

  // Filesystem basics
  if (cmd === "mkdir") {
    const dir = args.find((a) => !a.startsWith("-"));
    if (!dir) return { ok: false, output: "mkdir: missing operand", state };
    if (!Array.isArray(state.dirs)) state.dirs = ["shopsphere"];
    if (!state.dirs.includes(dir)) state.dirs.push(dir);
    return { ok: true, output: `Created directory '${dir}'`, state };
  }
  if (cmd === "cd") {
    const dir = args[0] || "shopsphere";
    if (!Array.isArray(state.dirs)) state.dirs = ["shopsphere"];
    if (!state.dirs.includes(dir) && dir !== ".." && dir !== "~") {
      return { ok: false, output: `bash: cd: ${dir}: No such file or directory`, state };
    }
    state.cwd = dir === ".." || dir === "~" ? "shopsphere" : dir;
    return { ok: true, output: "", state };
  }
  if (cmd === "touch") {
    const file = args[0];
    if (!file) return { ok: false, output: "touch: missing file operand", state };
    if (!state.files) state.files = {};
    if (state.files[file] === undefined) state.files[file] = "";
    return { ok: true, output: `Created file '${file}'`, state };
  }
  if (cmd === "pwd") {
    return { ok: true, output: `/home/devops/${state.cwd || "shopsphere"}`, state };
  }

  // npm / npx / sonar-scanner
  if (cmd === "npm") {
    const sub = args[0];
    if (sub === "install" || sub === "ci") {
      ensureFlag(state, "npmInstalled");
      return { ok: true, output: "added 412 packages in 2.1s\nfound 0 vulnerabilities", state };
    }
    if (sub === "test") {
      if (args.includes("--coverage")) {
        ensureFlag(state, "coverageGenerated");
        return {
          ok: true,
          output:
            "PASS tests/order.test.js\n----------|---------|----------|---------|---------|\nFile      | % Stmts | % Branch | % Funcs | % Lines |\n----------|---------|----------|---------|---------|\nAll files |   94.12 |    88.89 |   95.00 |   94.12 |\n----------|---------|----------|---------|---------|",
          state,
        };
      }
      ensureFlag(state, "npmTested");
      return { ok: true, output: "PASS tests/unit.test.js\nTests: 14 passed, 14 total", state };
    }
    if (sub === "run") {
      const script = args[1];
      if (script === "build") {
        ensureFlag(state, "npmBuilt");
        return { ok: true, output: "vite build\n✓ built in 1.12s (dist/ ready)", state };
      }
      if (script === "test:integration") {
        ensureFlag(state, "integrationTested");
        return { ok: true, output: "PASS tests/integration/orderApi.test.js\nOrder API Integration: 6 passed, 6 total", state };
      }
    }
    if (sub === "audit") {
      if (args.includes("fix")) {
        ensureFlag(state, "npmAuditFixed");
        return { ok: true, output: "fixed 2 of 2 vulnerabilities in 412 scanned packages", state };
      }
      if (args.some((a) => a.startsWith("--audit-level"))) {
        ensureFlag(state, "npmAuditGate");
        return { ok: true, output: "found 0 high or critical vulnerabilities", state };
      }
      ensureFlag(state, "npmAudited");
      return { ok: true, output: "2 moderate severity vulnerabilities found. Run `npm audit fix` to resolve.", state };
    }
    return { ok: false, output: `npm: unsupported subcommand '${trimmed}'`, state };
  }

  if (cmd === "npx" && args[0] === "playwright" && args[1] === "test") {
    ensureFlag(state, "e2eTested");
    return { ok: true, output: "Running 3 tests using 1 worker\n  ✓ registration.spec.js: Customer registration journey (1.4s)\n3 passed", state };
  }

  if (cmd === "sonar-scanner") {
    ensureFlag(state, "sonarScanned");
    return {
      ok: true,
      output: "INFO: Quality Gate status: PASSED\nINFO: Bugs: 0 | Vulnerabilities: 0 | Code Smells: 2 | Duplications: 0.4%",
      state,
    };
  }

  // Java & Jenkins
  if (cmd === "java" && args[0] === "-version") {
    ensureFlag(state, "checkedJava");
    return { ok: true, output: 'openjdk version "21.0.4" 2024-07-16 LTS', state };
  }

  if (cmd === "jenkins") {
    const sub = args[0];
    if (sub === "--version" || sub === "version") {
      ensureFlag(state, "checkedJenkins");
      return { ok: true, output: "Jenkins LTS 2.462.2 (Controller: Online, Agents: 2 idle)", state };
    }
    if (sub === "create-job" && args[1]) {
      const name = args[1];
      if (!Array.isArray(state.jenkinsJobs)) state.jenkinsJobs = [];
      state.jenkinsJobs.push({ name, triggers: [], lastBuild: null });
      return { ok: true, output: `Created Jenkins job '${name}'`, state };
    }
    if (sub === "build" && args[1]) {
      const job = (state.jenkinsJobs || []).find((j) => j.name === args[1]);
      if (!job) return { ok: false, output: `Error: Jenkins job '${args[1]}' not found.`, state };
      job.lastBuild = "SUCCESS";
      ensureFlag(state, "ranJenkinsBuild");
      return { ok: true, output: `Building ${job.name} #1 on agent-linux-01\nFinished: SUCCESS`, state };
    }
    if (sub === "configure-triggers" && args[1]) {
      const job = (state.jenkinsJobs || []).find((j) => j.name === args[1]);
      if (!job) return { ok: false, output: `Error: Jenkins job '${args[1]}' not found.`, state };
      if (args.includes("--poll-scm")) job.triggers.push("poll-scm");
      if (args.includes("--github-webhook")) job.triggers.push("github-webhook");
      ensureFlag(state, "configuredJenkinsTriggers");
      return { ok: true, output: `Configured triggers on '${job.name}': ${job.triggers.join(", ") || "manual"}`, state };
    }
    if (sub === "run-pipeline") {
      if (!state.files?.["Jenkinsfile"]) {
        return { ok: false, output: "Error: Create a valid Jenkinsfile first before running the pipeline.", state };
      }
      ensureFlag(state, "ranJenkinsPipeline");
      return {
        ok: true,
        output: "[Stage: Checkout] OK\n[Stage: Install Dependencies] OK\n[Stage: Run Tests] OK\n[Stage: Build Application] OK\n[Post: always] Archived artifacts. Pipeline: SUCCESS",
        state,
      };
    }
    return { ok: false, output: `jenkins: unsupported subcommand '${sub || ""}'`, state };
  }

  // Git
  if (cmd === "git") {
    const sub = args[0];
    if (sub === "init") {
      if (!state.git) state.git = { initialized: false, commits: 1, pushed: false };
      state.git.initialized = true;
      return { ok: true, output: "Initialized empty Git repository in shopsphere-gitops/.git/", state };
    }
    if (sub === "revert") {
      ensureFlag(state, "gitReverted");
      return { ok: true, output: "[main 8b4d12a] Revert \"Problematic deployment config\"\n 1 file changed, 1 insertion(+), 1 deletion(-)", state };
    }
    if (sub === "push") {
      if (!state.git) state.git = {};
      state.git.pushed = true;
      ensureFlag(state, "gitPushed");
      return { ok: true, output: "To https://github.com/shopsphere/shopsphere-gitops.git\n   4c2a11f..8b4d12a  main -> main", state };
    }
    if (sub === "add" || sub === "commit") {
      return { ok: true, output: sub === "add" ? "Staged changes." : "[main 9f1c2b3] Update manifests", state };
    }
  }

  // Docker
  if (cmd === "docker") {
    const sub = args[0];
    if (sub === "build") {
      const tIdx = args.indexOf("-t");
      const tag = tIdx >= 0 ? args[tIdx + 1] : "devops-backend:v1";
      if (!Array.isArray(state.images)) state.images = [];
      state.images.push(tag);
      ensureFlag(state, "builtDockerImage");
      return { ok: true, output: `Successfully built and tagged ${tag}`, state };
    }
    if (sub === "run") {
      if (!Array.isArray(state.containers)) state.containers = [];
      state.containers.push({ name: "backend", image: "devops-backend:v1", ports: "5000:5000", status: "Up" });
      ensureFlag(state, "ranBackendContainer");
      return { ok: true, output: "c84e19a7b2d1 (backend listening on port 5000)", state };
    }
    if (sub === "login") {
      ensureFlag(state, "dockerLoggedIn");
      return { ok: true, output: "Login Succeeded (simulated registry session)", state };
    }
    if (sub === "tag") {
      if (args[1]) state.images.push(args[1]);
      ensureFlag(state, "taggedDockerImage");
      return { ok: true, output: `Tagged ${args[0] || ""} as ${args[1] || ""}`, state };
    }
    if (sub === "push") {
      ensureFlag(state, "pushedDockerImage");
      return { ok: true, output: `Pushed ${args[0] || "image"} to registry`, state };
    }
    if (sub === "ps") {
      ensureFlag(state, "checkedDockerPs");
      return { ok: true, output: "CONTAINER ID   IMAGE               STATUS         PORTS                    NAMES\nc84e19a7b2d1   devops-backend:v1   Up 2 minutes   0.0.0.0:5000->5000/tcp   backend", state };
    }
    if (sub === "images") {
      ensureFlag(state, "checkedDockerImages");
      return { ok: true, output: "REPOSITORY                    TAG   IMAGE ID       SIZE\ndevops-backend                v1    a7b8c9d0e1f2   142MB", state };
    }
  }

  // Kubernetes
  if (cmd === "kubectl") {
    const sub = args[0];
    if (sub === "set" && args[1] === "image") {
      ensureFlag(state, "rollingUpdated");
      return { ok: true, output: `deployment.apps/${(args[2] || "").replace("deployment/", "")} image updated`, state };
    }
    if (sub === "rollout") {
      const action = args[1];
      if (action === "status") {
        ensureFlag(state, "verifiedRollout");
        return { ok: true, output: `deployment "${(args[2] || "app").replace("deployment/", "")}" successfully rolled out`, state };
      }
      if (action === "history") {
        ensureFlag(state, "checkedRolloutHistory");
        return { ok: true, output: "REVISION  CHANGE-CAUSE\n1         shopsphere/app:v1\n2         shopsphere/app:v2", state };
      }
      if (action === "undo") {
        ensureFlag(state, "rolledBackApp");
        return { ok: true, output: `deployment.apps/${(args[2] || "app").replace("deployment/", "")} rolled back`, state };
      }
    }
    if (sub === "patch" && trimmed.includes("green")) {
      ensureFlag(state, "switchedBlueGreen");
      return { ok: true, output: "service/shopsphere-svc patched (selector version=green)", state };
    }
    if (sub === "canary") {
      ensureFlag(state, "configuredCanary");
      return { ok: true, output: "Canary weights applied: v1=95%, v2=5%", state };
    }
    if (sub === "create" && (args[1] === "namespace" || args[1] === "ns") && args[2]) {
      if (!Array.isArray(state.namespaces)) state.namespaces = ["default"];
      state.namespaces.push(args[2]);
      return { ok: true, output: `namespace/${args[2]} created`, state };
    }
    if (sub === "apply") {
      if (trimmed.includes("argocd")) ensureFlag(state, "installedArgocd");
      if (trimmed.includes("backend-deployment")) ensureFlag(state, "appliedBackendDeployment");
      return { ok: true, output: "resources configured/created", state };
    }
    if (sub === "get") {
      if (trimmed.includes("argocd") && args[1] === "pods") {
        ensureFlag(state, "verifiedArgocdPods");
        return {
          ok: true,
          output: "NAME                                  READY   STATUS    RESTARTS\nargocd-server-6b9d8f4c-x12            1/1     Running   0\nargocd-repo-server-7c4d2a-y34         1/1     Running   0\nargocd-application-controller-0       1/1     Running   0",
          state,
        };
      }
      if (args[1] === "pods") {
        ensureFlag(state, "checkedKubePods");
        return { ok: true, output: "NAME                       READY   STATUS    RESTARTS   AGE\nbackend-6d7f8b9c4-a101     1/1     Running   0          2m\nbackend-6d7f8b9c4-b202     1/1     Running   0          2m", state };
      }
      if (args[1] === "deployments" || args[1] === "deploy") {
        ensureFlag(state, "checkedKubeDeploys");
        return { ok: true, output: "NAME      READY   UP-TO-DATE   AVAILABLE   AGE\nbackend   2/2     2            2           2m", state };
      }
    }
    if (sub === "scale") {
      ensureFlag(state, "simulatedDrift");
      return { ok: true, output: "deployment.apps/web-app scaled (replicas=5; Argo CD status: OutOfSync)", state };
    }
    if (sub === "describe" && args[1] === "pod") {
      ensureFlag(state, "describedKubePod");
      return { ok: true, output: "Name: backend-6d7f8b9c4-a101\nStatus: Running\nPort: 5000/TCP", state };
    }
    if (sub === "logs") {
      ensureFlag(state, "checkedKubeLogs");
      return { ok: true, output: "ShopSphere backend listening on port 5000\nMongoDB connected", state };
    }
  }

  // Argo CD
  if (cmd === "argocd" && args[0] === "app") {
    const action = args[1];
    const appName = args[2];
    if (action === "create" && appName) {
      if (!Array.isArray(state.argoApps)) state.argoApps = [];
      state.argoApps.push({ name: appName, status: "OutOfSync" });
      return { ok: true, output: `application '${appName}' created`, state };
    }
    if (action === "sync" && appName) {
      if (state.flags?.simulatedDrift) ensureFlag(state, "resolvedDrift");
      if (state.flags?.gitReverted) ensureFlag(state, "syncedRollback");
      if (appName === "backend") ensureFlag(state, "syncedBackend");
      ensureFlag(state, "syncedArgoApp");
      return { ok: true, output: `Synchronizing ${appName}...\nSync Status: Synced\nHealth Status: Healthy`, state };
    }
    if (action === "get" && appName) {
      if (state.flags?.simulatedDrift && !state.flags?.resolvedDrift) {
        ensureFlag(state, "inspectedDrift");
        return { ok: true, output: `Name: ${appName}\nSync Status: OutOfSync (Live replicas=5, Desired=3)\nHealth Status: Healthy`, state };
      }
      ensureFlag(state, "inspectedArgoApp");
      return { ok: true, output: `Name: ${appName}\nSync Status: Synced\nHealth Status: Healthy`, state };
    }
  }

  return { ok: false, output: `Unsupported command '${trimmed}' in this CI/CD simulator.`, state };
}

function applyCicdEditorSubmission(assignmentId, prevState, filePath, content) {
  const state = cloneState(prevState);
  if (!state.files) state.files = {};
  const text = typeof content === "string" ? content : "";

  if (assignmentId === "cicd-assignment-02" && filePath === "Jenkinsfile") {
    const req = ["pipeline", "agent", "stages", "stage", "steps", "environment", "post"];
    const missing = req.filter((k) => !text.includes(k));
    if (missing.length) {
      return { ok: false, message: `Jenkinsfile must include declarative blocks: ${missing.join(", ")}.` };
    }
    state.files["Jenkinsfile"] = text;
    ensureFlag(state, "savedJenkinsfile");
    return { ok: true, message: "Jenkinsfile validated and saved.", state };
  }

  if (assignmentId === "cicd-assignment-03" && filePath === ".github/workflows/basic-ci.yml") {
    if (text.includes("actions/upload-artifact@v4") && text.includes("frontend-build") && text.includes("dist")) {
      state.files[filePath] = text;
      ensureFlag(state, "wfTriggers");
      ensureFlag(state, "wfJob");
      ensureFlag(state, "wfNode");
      ensureFlag(state, "wfSecrets");
      ensureFlag(state, "wfArtifact");
      return { ok: true, message: "Workflow artifact upload validated.", state };
    }
    if (text.includes("secrets.DEPLOYMENT_TOKEN")) {
      state.files[filePath] = text;
      ensureFlag(state, "wfTriggers");
      ensureFlag(state, "wfJob");
      ensureFlag(state, "wfNode");
      ensureFlag(state, "wfSecrets");
      return { ok: true, message: "GitHub Secret reference validated.", state };
    }
    if (text.includes("actions/setup-node@v4") && text.includes("22") && text.includes("npm ci") && text.includes("npm test") && text.includes("npm run build")) {
      state.files[filePath] = text;
      ensureFlag(state, "wfTriggers");
      ensureFlag(state, "wfJob");
      ensureFlag(state, "wfNode");
      return { ok: true, message: "Node.js 22 CI steps validated.", state };
    }
    if (text.includes("ubuntu-latest") && text.includes("actions/checkout@v4")) {
      state.files[filePath] = text;
      ensureFlag(state, "wfTriggers");
      ensureFlag(state, "wfJob");
      return { ok: true, message: "GitHub Actions job configuration validated.", state };
    }
    if (text.includes("push") && text.includes("pull_request") && text.includes("workflow_dispatch")) {
      state.files[filePath] = text;
      ensureFlag(state, "wfTriggers");
      return { ok: true, message: "Workflow triggers validated.", state };
    }
    return { ok: false, message: "Check the current task requirements for .github/workflows/basic-ci.yml." };
  }

  if (assignmentId === "cicd-assignment-04" && filePath === "tests/order.test.js") {
    if (!text.includes("describe") || !text.includes("test") || !text.includes("expect")) {
      return { ok: false, message: "Write Jest unit tests using describe, test, and expect." };
    }
    state.files[filePath] = text;
    ensureFlag(state, "savedUnitTests");
    return { ok: true, message: "Jest unit tests validated and saved.", state };
  }

  if (assignmentId === "cicd-assignment-06" && filePath === "manifests/deployment.yaml") {
    if (!text.includes("Deployment") || !text.includes("replicas: 3") || !text.includes("containerPort")) {
      return { ok: false, message: "Manifest must define kind: Deployment, replicas: 3, selector/labels, image, and containerPort." };
    }
    state.files[filePath] = text;
    ensureFlag(state, "savedK8sManifest");
    return { ok: true, message: "Deployment manifest validated and saved.", state };
  }

  if (assignmentId === "cicd-assignment-07" && filePath === "Dockerfile") {
    if (!text.includes("node:22-alpine") || !text.includes("/app") || !text.includes("npm ci") || !text.includes("5000")) {
      return { ok: false, message: "Dockerfile must use FROM node:22-alpine, WORKDIR /app, RUN npm ci, EXPOSE 5000, and CMD." };
    }
    state.files[filePath] = text;
    ensureFlag(state, "savedProdDockerfile");
    return { ok: true, message: "Production Dockerfile validated and saved.", state };
  }

  if (assignmentId === "cicd-assignment-07" && filePath === ".github/workflows/prod-ci.yml") {
    if (!text.includes("push") || !text.includes("22") || !text.includes("npm ci") || !text.includes("npm test") || !text.includes("npm run build") || !text.includes("github.sha")) {
      return { ok: false, message: "Workflow must trigger on push to main, use Node 22, run npm ci/test/build, and tag Docker with ${{ github.sha }}." };
    }
    state.files[filePath] = text;
    ensureFlag(state, "savedProdCiWorkflow");
    return { ok: true, message: "Production CI workflow validated and saved.", state };
  }

  if (assignmentId === "cicd-assignment-07" && filePath === "k8s/backend-deployment.yaml") {
    if (!text.includes("backend") || !text.includes("replicas: 2") || !text.includes("5000")) {
      return { ok: false, message: "Manifest must define Deployment 'backend' with replicas: 2 and containerPort: 5000." };
    }
    state.files[filePath] = text;
    ensureFlag(state, "savedBackendManifest");
    return { ok: true, message: "Backend Kubernetes manifest validated and saved.", state };
  }

  return { ok: false, message: "Unsupported file submission for this task." };
}

function applyCicdKnowledgeAnswer(assignment, prevState, taskId, selectedOption) {
  const state = cloneState(prevState);
  const task = assignment.tasks.find((t) => t.id === taskId && t.type === "knowledge");
  if (!task) return { ok: false, message: "Knowledge task not found." };
  if (typeof selectedOption !== "number" || selectedOption !== task.correctOption) {
    return { ok: false, message: "Not quite right. Review the scenario and try again." };
  }
  ensureFlag(state, `knowledge_${taskId}`);
  return { ok: true, message: "Correct answer recorded.", state };
}

function evaluateCicdAssignmentTasks(assignmentId, state) {
  const f = state?.flags || {};
  const files = state?.files || {};
  const dirs = state?.dirs || [];
  let checks = [];

  if (assignmentId === "cicd-assignment-01") {
    checks = [
      ["task-1", Boolean(f["knowledge_task-1"])],
      ["task-2", Boolean(f["knowledge_task-2"])],
      ["task-3", Boolean(f["knowledge_task-3"])],
      ["task-4", Boolean(f["knowledge_task-4"])],
      ["task-5", Boolean(f.npmInstalled && f.npmTested && f.npmBuilt)],
    ];
  } else if (assignmentId === "cicd-assignment-02") {
    const jobCreated = (state?.jenkinsJobs || []).some((j) => j.name === "shopsphere-backend-build");
    checks = [
      ["task-1", Boolean(f["knowledge_task-1"])],
      ["task-2", Boolean(f.checkedJava && f.checkedJenkins)],
      ["task-3", Boolean(jobCreated && f.ranJenkinsBuild)],
      ["task-4", Boolean(f.configuredJenkinsTriggers)],
      ["task-5", Boolean(f.savedJenkinsfile)],
      ["task-6", Boolean(f.ranJenkinsPipeline)],
    ];
  } else if (assignmentId === "cicd-assignment-03") {
    checks = [
      ["task-1", Boolean(dirs.includes(".github/workflows") && files[".github/workflows/basic-ci.yml"] !== undefined)],
      ["task-2", Boolean(f.wfTriggers)],
      ["task-3", Boolean(f.wfJob)],
      ["task-4", Boolean(f.wfNode)],
      ["task-5", Boolean(f.wfSecrets)],
      ["task-6", Boolean(f.wfArtifact)],
    ];
  } else if (assignmentId === "cicd-assignment-04") {
    checks = [
      ["task-1", Boolean(f.savedUnitTests)],
      ["task-2", Boolean(f.integrationTested)],
      ["task-3", Boolean(f.e2eTested)],
      ["task-4", Boolean(f.coverageGenerated)],
      ["task-5", Boolean(f["knowledge_task-5"])],
      ["task-6", Boolean(f.sonarScanned)],
      ["task-7", Boolean(f.npmAudited && f.npmAuditFixed && f.npmAuditGate)],
    ];
  } else if (assignmentId === "cicd-assignment-05") {
    checks = [
      ["task-1", Boolean(f["knowledge_task-1"])],
      ["task-2", Boolean(f.rollingUpdated && f.verifiedRollout)],
      ["task-3", Boolean(f.switchedBlueGreen)],
      ["task-4", Boolean(f.configuredCanary)],
      ["task-5", Boolean(f.checkedRolloutHistory && f.rolledBackApp)],
      ["task-6", Boolean(f["knowledge_task-6"])],
    ];
  } else if (assignmentId === "cicd-assignment-06") {
    const argoCreated = (state?.argoApps || []).some((a) => a.name === "web-app");
    checks = [
      ["task-1", Boolean(dirs.includes("shopsphere-gitops") && state?.git?.initialized)],
      ["task-2", Boolean(f.savedK8sManifest)],
      ["task-3", Boolean(f["knowledge_task-3"])],
      ["task-4", Boolean((state?.namespaces || []).includes("argocd") && f.installedArgocd && f.verifiedArgocdPods)],
      ["task-5", Boolean(argoCreated)],
      ["task-6", Boolean(f.syncedArgoApp && f.inspectedArgoApp)],
      ["task-7", Boolean(f.simulatedDrift && f.inspectedDrift && f.resolvedDrift)],
      ["task-8", Boolean(f.gitReverted && f.gitPushed && f.syncedRollback)],
    ];
  } else if (assignmentId === "cicd-assignment-07") {
    checks = [
      ["task-1", Boolean(f["knowledge_task-1"])],
      ["task-2", Boolean(f.savedProdDockerfile)],
      ["task-3", Boolean(f.builtDockerImage && f.ranBackendContainer)],
      ["task-4", Boolean(f.dockerLoggedIn && f.taggedDockerImage && f.pushedDockerImage)],
      ["task-5", Boolean(f.savedProdCiWorkflow)],
      ["task-6", Boolean(f.savedBackendManifest)],
      ["task-7", Boolean(f.appliedBackendDeployment && f.syncedBackend)],
      ["task-8", Boolean(f.checkedDockerPs && f.checkedDockerImages && f.checkedKubePods && f.checkedKubeDeploys && f.describedKubePod && f.checkedKubeLogs && f.verifiedRollout)],
    ];
  }

  const completedTaskIds = checks.filter(([, ok]) => ok).map(([id]) => id);
  const firstIncomplete = checks.find(([, ok]) => !ok);
  return {
    completedTaskIds,
    currentTaskId: firstIncomplete ? firstIncomplete[0] : checks[checks.length - 1]?.[0] || "task-1",
    isCompleted: checks.length > 0 && completedTaskIds.length === checks.length,
  };
}

module.exports = {
  executeVirtualCicdCommand,
  applyCicdEditorSubmission,
  applyCicdKnowledgeAnswer,
  evaluateCicdAssignmentTasks,
};
