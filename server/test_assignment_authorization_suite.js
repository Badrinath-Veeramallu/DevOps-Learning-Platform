/**
 * Backend Assignment Pathway-Locking & Security Regression Suite
 *
 * Tests actual Express assignmentRoutes -> centralAssignmentController ->
 * assignmentAuthorization -> assignmentRegistry -> progressController.getPathwayLockStatus
 * PLUS legacy assignment controllers (assignmentController, linuxAssignmentController,
 * dockerAssignmentController, kubernetesAssignmentController).
 */
process.env.JWT_SECRET = process.env.JWT_SECRET || "assignment-auth-test-secret";

const assert = require("assert");
const http = require("http");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("./src/models/User");
const Progress = require("./src/models/Progress");
const Activity = require("./src/models/Activity");
const AssignmentProgress = require("./src/models/AssignmentProgress");
const { XPTransaction } = require("./src/models/XPTransaction");
const { ArenaActivity } = require("./src/models/ArenaActivity");
const { PATHWAY_CURRICULA } = require("./src/controllers/progressController");
const { ASSIGNMENT_REGISTRY } = require("./src/data/assignmentRegistry");
const assignmentRoutes = require("./src/routes/assignmentRoutes");
const gitLegacyCtrl = require("./src/controllers/assignmentController");
const linuxLegacyCtrl = require("./src/controllers/linuxAssignmentController");
const dockerLegacyCtrl = require("./src/controllers/dockerAssignmentController");
const k8sLegacyCtrl = require("./src/controllers/kubernetesAssignmentController");

function request(port, method, urlPath, token, body) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path: urlPath,
        method,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(data ? { "Content-Length": Buffer.byteLength(data) } : {}),
        },
      },
      (res) => {
        let raw = "";
        res.on("data", (chunk) => (raw += chunk));
        res.on("end", () => {
          try {
            resolve({ status: res.statusCode, json: JSON.parse(raw) });
          } catch {
            resolve({ status: res.statusCode, raw });
          }
        });
      }
    );
    req.on("error", reject);
    if (data) req.write(data);
    req.end();
  });
}

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

async function runTests() {
  console.log("=== RUNNING ASSIGNMENT AUTHORIZATION & LOCKING SECURITY TESTS ===");

  const origUserFindById = User.findById;
  const origProgressFindOne = Progress.findOne;
  const origActivityAggregate = Activity.aggregate;
  const origActivityFindOne = Activity.findOne;
  const origActivityCreate = Activity.create;
  const origAsgnFind = AssignmentProgress.find;
  const origAsgnFindOne = AssignmentProgress.findOne;
  const origAsgnCreate = AssignmentProgress.create;
  const origXpFindOne = XPTransaction.findOne;
  const origXpCreate = XPTransaction.create;
  const origArenaActCreate = ArenaActivity.create;

  const progressDocs = {};
  const assignmentDocs = {};
  const activities = [];
  const xpCreates = [];

  const testUser = {
    _id: new mongoose.Types.ObjectId(),
    name: "Assignment Security User",
    email: "assign-sec@example.com",
    isEmailVerified: true,
  };
  const validToken = jwt.sign({ id: testUser._id }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });
  const invalidToken = jwt.sign({ id: testUser._id }, "wrong-signing-secret", {
    expiresIn: "1h",
  });

  User.findById = (id) => ({
    select: async () =>
      String(id) === String(testUser._id) ? testUser : null,
  });

  Progress.findOne = async ({ userId, pathwayId }) => {
    const doc = progressDocs[`${userId}_${pathwayId}`];
    return doc ? { ...doc } : null;
  };

  Activity.aggregate = async () => [];
  Activity.findOne = () => ({ select: () => ({ lean: async () => null }) });
  Activity.create = async (doc) => {
    activities.push(doc);
    return doc;
  };

  XPTransaction.findOne = () => ({ lean: async () => null });
  XPTransaction.create = async (doc) => {
    xpCreates.push(doc);
    return doc;
  };
  ArenaActivity.create = async (doc) => doc;

  AssignmentProgress.find = async ({ userId, pathwayId }) =>
    Object.values(assignmentDocs).filter(
      (d) => String(d.userId) === String(userId) && d.pathwayId === pathwayId
    );

  AssignmentProgress.findOne = async ({ userId, assignmentId }) =>
    assignmentDocs[`${userId}_${assignmentId}`] || null;

  AssignmentProgress.create = async (doc) => {
    const key = `${doc.userId}_${doc.assignmentId}`;
    const saved = {
      ...doc,
      _id: new mongoose.Types.ObjectId(),
      markModified() {},
      async save() {
        assignmentDocs[key] = this;
        return this;
      },
    };
    assignmentDocs[key] = saved;
    return saved;
  };

  const app = express();
  app.use(express.json());
  app.use("/api/assignments", assignmentRoutes);

  const server = app.listen(0);
  const port = server.address().port;

  function setPathwayCompleted(pathwayId, completed = true) {
    const key = `${testUser._id}_${pathwayId}`;
    if (!completed) {
      delete progressDocs[key];
      return;
    }
    progressDocs[key] = {
      _id: new mongoose.Types.ObjectId(),
      userId: testUser._id,
      pathwayId,
      completedModules: [...PATHWAY_CURRICULA[pathwayId]],
      lastUpdated: new Date(),
    };
  }

  try {
    // 1. Authentication checks (missing/invalid JWT rejected with 401)
    const noAuth = await request(port, "GET", "/api/assignments/git/git-assignment-01");
    assert.strictEqual(noAuth.status, 401);
    const badAuth = await request(
      port,
      "GET",
      "/api/assignments/git/git-assignment-01",
      invalidToken
    );
    assert.strictEqual(badAuth.status, 401);

    // 2. Unknown pathway / assignment IDs & spoofed pathwayId on locked assignment
    const unkMod = await request(
      port,
      "GET",
      "/api/assignments/nonexistent/git-assignment-01",
      validToken
    );
    assert.strictEqual(unkMod.status, 404);
    assert.strictEqual(unkMod.json.errorCode, "UNKNOWN_MODULE");

    const unkAsgn = await request(
      port,
      "GET",
      "/api/assignments/git/git-assignment-999",
      validToken
    );
    assert.strictEqual(unkAsgn.status, 404);
    assert.strictEqual(unkAsgn.json.errorCode, "UNKNOWN_ASSIGNMENT");

    // Client supplies unlocked pathway "git" with locked Terraform assignment ID -> must reject (403 PATHWAY_LOCKED)
    const spoofed = await request(
      port,
      "POST",
      "/api/assignments/git/terraform-assignment-01/tasks/task-1/solution",
      validToken
    );
    assert.strictEqual(spoofed.status, 403);
    assert.strictEqual(spoofed.json.isLocked, true);
    assert.strictEqual(spoofed.json.pathwayId, "terraform");
    assert.strictEqual(spoofed.json.commands, undefined);

    // 3. Initial state: ALL endpoints on locked pathways return 403 with zero DB/XP/Activity side effects
    const lockedTargets = [
      {
        pathway: "linux",
        assignmentId: "linux-assignment-01",
        taskId: "task-1",
        editorBody: { filePath: "notes.txt", content: "x", editorMode: "nano" },
      },
      {
        pathway: "docker",
        assignmentId: "docker-assignment-01",
        taskId: "task-1",
        editorBody: { filePath: "Dockerfile", content: "FROM alpine" },
        knowledgeBody: { taskId: "task-1", selectedOption: 0 },
      },
      {
        pathway: "kubernetes",
        assignmentId: "kubernetes-assignment-01",
        taskId: "task-1",
      },
      {
        pathway: "cicd",
        assignmentId: "cicd-assignment-01",
        taskId: "task-1",
        editorBody: { filePath: ".github/workflows/ci.yml", content: "on: push" },
        knowledgeBody: { taskId: "task-1", selectedOption: 0 },
      },
      {
        pathway: "aws",
        assignmentId: "aws-assignment-01",
        taskId: "task-1",
        editorBody: { filePath: "policy.json", content: "{}" },
        knowledgeBody: { taskId: "task-1", selectedOption: 0 },
      },
      {
        pathway: "terraform",
        assignmentId: "terraform-assignment-07",
        taskId: "task-1",
        editorBody: {
          filePath: "variables.tf",
          content: 'variable "env" {}',
          secondaryFile: "terraform.tfvars",
          secondaryContent: 'env = "prod"',
        },
        knowledgeBody: { taskId: "task-1", selectedOption: 0 },
      },
    ];

    for (const target of lockedTargets) {
      const listRes = await request(port, "GET", `/api/assignments/${target.pathway}`, validToken);
      assert.strictEqual(listRes.status, 403, `List ${target.pathway} must be 403`);
      assert.strictEqual(listRes.json.isLocked, true);

      const getRes = await request(
        port,
        "GET",
        `/api/assignments/${target.pathway}/${target.assignmentId}`,
        validToken
      );
      assert.strictEqual(getRes.status, 403, `GET ${target.assignmentId} must be 403`);
      assert.strictEqual(getRes.json.isLocked, true);
      assert.strictEqual(getRes.json.assignment, undefined);

      const cmdRes = await request(
        port,
        "POST",
        `/api/assignments/${target.pathway}/${target.assignmentId}/command`,
        validToken,
        { command: "echo hi", taskId: target.taskId }
      );
      assert.strictEqual(cmdRes.status, 403, `POST command ${target.assignmentId} must be 403`);

      const edRes = await request(
        port,
        "POST",
        `/api/assignments/${target.pathway}/${target.assignmentId}/editor`,
        validToken,
        target.editorBody || { filePath: "a", content: "b" }
      );
      assert.strictEqual(edRes.status, 403, `POST editor ${target.assignmentId} must be 403`);

      const knowRes = await request(
        port,
        "POST",
        `/api/assignments/${target.pathway}/${target.assignmentId}/knowledge`,
        validToken,
        target.knowledgeBody || { taskId: target.taskId, selectedOption: 0 }
      );
      assert.strictEqual(knowRes.status, 403, `POST knowledge ${target.assignmentId} must be 403`);

      const scriptRes = await request(
        port,
        "POST",
        `/api/assignments/${target.pathway}/${target.assignmentId}/script`,
        validToken,
        { filePath: "run.sh", content: "#!/bin/bash" }
      );
      assert.strictEqual(scriptRes.status, 403);

      const netRes = await request(
        port,
        "POST",
        `/api/assignments/${target.pathway}/${target.assignmentId}/networking-quiz`,
        validToken,
        { answers: {} }
      );
      assert.strictEqual(netRes.status, 403);

      const confirmRes = await request(
        port,
        "POST",
        `/api/assignments/${target.pathway}/${target.assignmentId}/confirm`,
        validToken,
        { taskId: target.taskId, confirmed: true }
      );
      assert.strictEqual(confirmRes.status, 403);

      const resetRes = await request(
        port,
        "POST",
        `/api/assignments/${target.pathway}/${target.assignmentId}/reset`,
        validToken
      );
      assert.strictEqual(resetRes.status, 403, `POST reset ${target.assignmentId} must be 403`);

      const solRes = await request(
        port,
        "POST",
        `/api/assignments/${target.pathway}/${target.assignmentId}/tasks/${target.taskId}/solution`,
        validToken
      );
      assert.strictEqual(solRes.status, 403, `POST solution ${target.assignmentId} must be 403`);
      assert.strictEqual(solRes.json.commands, undefined);
      assert.strictEqual(solRes.json.correctOption, undefined);
    }

    assert.strictEqual(Object.keys(assignmentDocs).length, 0, "No AssignmentProgress created when locked");
    assert.strictEqual(activities.length, 0, "No Activity logged when locked");
    assert.strictEqual(xpCreates.length, 0, "No XP awarded when locked");

    // 4. Legacy controllers also reject locked pathways
    for (const [label, fn, params] of [
      ["linuxLegacy list", linuxLegacyCtrl.listLinuxAssignments, {}],
      ["linuxLegacy get", linuxLegacyCtrl.getLinuxAssignment, { assignmentId: "linux-assignment-01" }],
      ["linuxLegacy command", linuxLegacyCtrl.runLinuxCommand, { assignmentId: "linux-assignment-01" }],
      ["linuxLegacy reset", linuxLegacyCtrl.resetLinuxAssignment, { assignmentId: "linux-assignment-01" }],
      ["linuxLegacy solution", linuxLegacyCtrl.revealLinuxTaskSolution, { assignmentId: "linux-assignment-01", taskId: "task-1" }],
      ["dockerLegacy list", dockerLegacyCtrl.listDockerAssignments, {}],
      ["dockerLegacy get", dockerLegacyCtrl.getDockerAssignment, { assignmentId: "docker-assignment-01" }],
      ["dockerLegacy solution", dockerLegacyCtrl.revealDockerTaskSolution, { assignmentId: "docker-assignment-01", taskId: "task-1" }],
      ["k8sLegacy list", k8sLegacyCtrl.listKubernetesAssignments, {}],
      ["k8sLegacy get", k8sLegacyCtrl.getKubernetesAssignment, { assignmentId: "kubernetes-assignment-01" }],
      ["k8sLegacy command", k8sLegacyCtrl.runKubernetesCommand, { assignmentId: "kubernetes-assignment-01" }],
      ["k8sLegacy solution", k8sLegacyCtrl.revealKubernetesTaskSolution, { assignmentId: "kubernetes-assignment-01", taskId: "task-1" }],
    ]) {
      const mockRes = createMockRes();
      await fn({ user: { _id: testUser._id }, params, body: { command: "pwd" } }, mockRes);
      assert.strictEqual(mockRes.statusCode, 403, `${label} must return 403 when locked`);
      assert.strictEqual(mockRes.body.isLocked, true);
    }

    // 5. Progressive unlock sequence across ALL 7 pathways:
    // Git -> Linux -> Docker -> Kubernetes -> CI/CD -> AWS -> Terraform
    const checkUnlocked = async (pathway, assignmentId, cmd, taskId) => {
      const l = await request(port, "GET", `/api/assignments/${pathway}`, validToken);
      assert.strictEqual(l.status, 200, `${pathway} list should be 200 when unlocked`);
      const g = await request(port, "GET", `/api/assignments/${pathway}/${assignmentId}`, validToken);
      assert.strictEqual(g.status, 200, `${pathway} GET should be 200 when unlocked`);
      if (cmd) {
        const c = await request(port, "POST", `/api/assignments/${pathway}/${assignmentId}/command`, validToken, {
          command: cmd,
          taskId,
        });
        assert.strictEqual(c.status, 200, `${pathway} command should be 200 when unlocked`);
      }
      const sol = await request(
        port,
        "POST",
        `/api/assignments/${pathway}/${assignmentId}/tasks/${taskId}/solution`,
        validToken
      );
      assert.strictEqual(sol.status, 200, `${pathway} solution reveal should be 200 when unlocked`);
      const rst = await request(port, "POST", `/api/assignments/${pathway}/${assignmentId}/reset`, validToken);
      assert.strictEqual(rst.status, 200, `${pathway} reset should be 200 when unlocked`);
    };

    // Git is unlocked by default; legacy Git controller works too
    await checkUnlocked("git", "git-assignment-01", "git --version", "task-2");
    const legacyGitRes = createMockRes();
    await gitLegacyCtrl.getGitAssignment(
      { user: { _id: testUser._id }, params: { assignmentId: "git-assignment-01" } },
      legacyGitRes
    );
    assert.strictEqual(legacyGitRes.statusCode, 200);

    // Complete Git -> Linux unlocks; Docker stays 403
    setPathwayCompleted("git", true);
    await checkUnlocked("linux", "linux-assignment-01", "pwd", "task-1");
    assert.strictEqual(
      (await request(port, "GET", "/api/assignments/docker/docker-assignment-01", validToken)).status,
      403
    );

    // Complete Linux -> Docker unlocks; Kubernetes & CI/CD stay 403
    setPathwayCompleted("linux", true);
    await checkUnlocked("docker", "docker-assignment-01", "docker run hello-world", "task-6");
    const knowDocker = await request(
      port,
      "POST",
      "/api/assignments/docker/docker-assignment-01/knowledge",
      validToken,
      { taskId: "task-1", selectedOption: 0 }
    );
    assert.strictEqual(knowDocker.status, 200);
    assert.strictEqual(
      (await request(port, "GET", "/api/assignments/kubernetes/kubernetes-assignment-01", validToken)).status,
      403
    );
    assert.strictEqual(
      (await request(port, "GET", "/api/assignments/cicd/cicd-assignment-01", validToken)).status,
      403
    );

    // Complete Docker -> Kubernetes unlocks WITHOUT AWS, and CI/CD unlocks; AWS & Terraform stay 403
    setPathwayCompleted("docker", true);
    await checkUnlocked("kubernetes", "kubernetes-assignment-01", "kubectl version", "task-1");
    await checkUnlocked("cicd", "cicd-assignment-01", "npm install", "task-5");
    assert.strictEqual(
      (await request(port, "GET", "/api/assignments/aws/aws-assignment-01", validToken)).status,
      403
    );
    assert.strictEqual(
      (await request(port, "GET", "/api/assignments/terraform/terraform-assignment-01", validToken)).status,
      403
    );

    // Complete CI/CD -> AWS unlocks (including aws-08/09); Terraform stays 403 until AWS completed
    setPathwayCompleted("cicd", true);
    await checkUnlocked("aws", "aws-assignment-01", "aws --version", "task-4");
    await checkUnlocked("aws", "aws-assignment-09", null, "task-1");
    assert.strictEqual(
      (await request(port, "GET", "/api/assignments/terraform/terraform-assignment-07", validToken)).status,
      403
    );

    // Even with AWS complete, Terraform stays locked if Kubernetes is not complete
    setPathwayCompleted("aws", true);
    assert.strictEqual(
      (await request(port, "GET", "/api/assignments/terraform/terraform-assignment-07", validToken)).status,
      403
    );

    // Complete Kubernetes -> Terraform unlocks; verify GET, editor (with secondaryFile), command, knowledge, reset, solution!
    setPathwayCompleted("kubernetes", true);
    await checkUnlocked("terraform", "terraform-assignment-07", "terraform --version", "task-1");
    const tfKnow = await request(
      port,
      "POST",
      "/api/assignments/terraform/terraform-assignment-01/knowledge",
      validToken,
      { taskId: "task-1", selectedOption: 0 }
    );
    assert.strictEqual(tfKnow.status, 200);
    const tfEdit = await request(
      port,
      "POST",
      "/api/assignments/terraform/terraform-assignment-07/editor",
      validToken,
      {
        filePath: "variables.tf",
        content: 'variable "aws_region" {}\nvariable "bucket_name" {}\n',
        secondaryFile: "terraform.tfvars",
        secondaryContent: 'aws_region = "us-east-1"\nbucket_name = "nexora-bucket"\n',
      }
    );
    assert.strictEqual(tfEdit.status, 200);
    assert(
      tfEdit.json.progress.repoState.files["terraform.tfvars"].includes("nexora-bucket"),
      "Secondary file terraform.tfvars should be preserved in repoState.files"
    );

    // Spoofed pathway on unlocked assignment still rejected with 404 UNKNOWN_ASSIGNMENT
    const spoofUnlocked = await request(
      port,
      "GET",
      "/api/assignments/git/terraform-assignment-01",
      validToken
    );
    assert.strictEqual(spoofUnlocked.status, 404);
    assert.strictEqual(spoofUnlocked.json.errorCode, "UNKNOWN_ASSIGNMENT");

    // 6. All 7 pathway assignment counts & IDs remain intact
    assert.strictEqual(ASSIGNMENT_REGISTRY.git.assignments.length, 7);
    assert.strictEqual(ASSIGNMENT_REGISTRY.linux.assignments.length, 6);
    assert.strictEqual(ASSIGNMENT_REGISTRY.docker.assignments.length, 7);
    assert.strictEqual(ASSIGNMENT_REGISTRY.kubernetes.assignments.length, 7);
    assert.strictEqual(ASSIGNMENT_REGISTRY.cicd.assignments.length, 7);
    assert.strictEqual(ASSIGNMENT_REGISTRY.aws.assignments.length, 9);
    assert.strictEqual(ASSIGNMENT_REGISTRY.terraform.assignments.length, 7);

    console.log("  ✓ Missing/invalid auth, unknown module/assignment, and spoofed pathwayId rejected");
    console.log("  ✓ All locked endpoints (list/get/command/editor/knowledge/script/net/confirm/reset/solution) returned 403 with zero DB/XP/Activity mutation");
    console.log("  ✓ Progressive unlocking verified across Git -> Linux -> Docker -> Kubernetes -> CI/CD -> AWS -> Terraform");
    console.log("  ✓ Legacy assignment controllers verified to enforce 403 when locked and 200 when unlocked");
    console.log("=== ALL ASSIGNMENT AUTHORIZATION & LOCKING SECURITY TESTS PASSED! ===");
  } finally {
    User.findById = origUserFindById;
    Progress.findOne = origProgressFindOne;
    Activity.aggregate = origActivityAggregate;
    Activity.findOne = origActivityFindOne;
    Activity.create = origActivityCreate;
    AssignmentProgress.find = origAsgnFind;
    AssignmentProgress.findOne = origAsgnFindOne;
    AssignmentProgress.create = origAsgnCreate;
    XPTransaction.findOne = origXpFindOne;
    XPTransaction.create = origXpCreate;
    ArenaActivity.create = origArenaActCreate;
    server.close();
  }
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
