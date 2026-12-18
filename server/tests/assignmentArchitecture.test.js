/**
 * Automated Assignment Architecture & Regression Test Suite
 * Protects against HTTP 404 regressions across all registered and future modules.
 *
 * Run via: npm --prefix server run test:assignments
 */

const assert = require("assert");
const path = require("path");
const http = require("http");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const mongoose = require("mongoose");
const express = require("express");
const jwt = require("jsonwebtoken");

const User = require("../src/models/User");
const Progress = require("../src/models/Progress");
const AssignmentProgress = require("../src/models/AssignmentProgress");
const assignmentRoutes = require("../src/routes/assignmentRoutes");
const { PATHWAY_CURRICULA } = require("../src/controllers/progressController");
const { ASSIGNMENT_REGISTRY } = require("../src/data/assignmentRegistry");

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

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);

  const app = express();
  app.use(express.json());
  app.use("/api/assignments", assignmentRoutes);

  const server = app.listen(0);
  const port = server.address().port;

  const stamp = Date.now();
  const userA = await User.create({
    name: "Arch Test A",
    email: `arch-test-a-${stamp}@example.com`,
    password: "Password123!",
    isEmailVerified: true,
  });
  const userB = await User.create({
    name: "Arch Test B",
    email: `arch-test-b-${stamp}@example.com`,
    password: "Password123!",
    isEmailVerified: true,
  });

  const tokenA = jwt.sign({ id: userA._id }, process.env.JWT_SECRET, { expiresIn: "1h" });
  const tokenB = jwt.sign({ id: userB._id }, process.env.JWT_SECRET, { expiresIn: "1h" });

  try {
    // 1. Unauthenticated requests must return 401 (never 404)
    for (const pathwayId of Object.keys(ASSIGNMENT_REGISTRY)) {
      const firstId = ASSIGNMENT_REGISTRY[pathwayId].assignments[0].id;
      const res = await request(port, "GET", `/api/assignments/${pathwayId}/${firstId}`);
      assert.strictEqual(res.status, 401, `Expected 401 unauthenticated for ${pathwayId}/${firstId}, got ${res.status}`);
    }

    // 2. Unknown module -> structured 404 UNKNOWN_MODULE
    const unkMod = await request(port, "GET", "/api/assignments/nonexistent-module/some-id", tokenA);
    assert.strictEqual(unkMod.status, 404);
    assert.strictEqual(unkMod.json.errorCode, "UNKNOWN_MODULE");

    // 3. Unknown assignment in valid module -> structured 404 UNKNOWN_ASSIGNMENT
    const unkAsgn = await request(port, "GET", "/api/assignments/git/git-assignment-99", tokenA);
    assert.strictEqual(unkAsgn.status, 404);
    assert.strictEqual(unkAsgn.json.errorCode, "UNKNOWN_ASSIGNMENT");

    // 3b. Locked pathways return 403 before prerequisites are completed
    for (const lockedPathway of ["linux", "docker", "kubernetes", "cicd", "aws", "terraform"]) {
      const firstId = ASSIGNMENT_REGISTRY[lockedPathway].assignments[0].id;
      const lockedRes = await request(port, "GET", `/api/assignments/${lockedPathway}/${firstId}`, tokenA);
      assert.strictEqual(lockedRes.status, 403, `Expected 403 locked for ${lockedPathway}/${firstId}, got ${lockedRes.status}`);
      assert.strictEqual(lockedRes.json.isLocked, true);
    }

    // Unlock prerequisite pathways for userA & userB to exercise full assignment architecture
    for (const uid of [userA._id, userB._id]) {
      for (const [pId, modules] of Object.entries(PATHWAY_CURRICULA)) {
        await Progress.create({
          userId: uid,
          pathwayId: pId,
          completedModules: [...modules],
        });
      }
    }

    // 4. Every registered module & every assignment loads with 200 OK on empty progress + refresh
    const seenIds = new Set();
    for (const [pathwayId, mod] of Object.entries(ASSIGNMENT_REGISTRY)) {
      const listRes = await request(port, "GET", `/api/assignments/${pathwayId}`, tokenA);
      assert.strictEqual(listRes.status, 200, `List failed for ${pathwayId}`);
      assert.strictEqual(listRes.json.assignments.length, mod.assignments.length);

      for (const a of mod.assignments) {
        assert.strictEqual(seenIds.has(a.id), false, `Duplicate assignment ID detected: ${a.id}`);
        seenIds.add(a.id);

        // Initial load (no existing progress -> initializes safely)
        const r1 = await request(port, "GET", `/api/assignments/${pathwayId}/${a.id}`, tokenA);
        assert.strictEqual(r1.status, 200, `Initial GET failed for ${pathwayId}/${a.id}`);
        assert.strictEqual(r1.json.assignment.id, a.id);
        assert.strictEqual(r1.json.progress.status, "not_started");

        // Simulated refresh
        const r2 = await request(port, "GET", `/api/assignments/${pathwayId}/${a.id}`, tokenA);
        assert.strictEqual(r2.status, 200, `Refresh GET failed for ${pathwayId}/${a.id}`);
        assert.strictEqual(r2.json.assignment.id, a.id);
      }
    }

    // 5. Command execution & progress persistence + multi-user isolation across all 4 modules
    const checks = [
      ["git", "git-assignment-01", ["git --version"], "task-2"],
      ["linux", "linux-assignment-01", ["cd cloudnova", "pwd"], "task-1"],
      ["docker", "docker-assignment-01", ["docker run hello-world"], "task-6"],
      ["kubernetes", "kubernetes-assignment-01", ["kubectl version"], "task-1"],
      ["cicd", "cicd-assignment-01", ["npm install", "npm test", "npm run build"], "task-5"],
      ["aws", "aws-assignment-01", ["aws --version"], "task-4"],
      ["terraform", "terraform-assignment-02", ["terraform --version"], "task-1"],
    ];

    for (const [pathwayId, assignmentId, cmds, taskId] of checks) {
      let execRes;
      for (const cmd of cmds) {
        execRes = await request(port, "POST", `/api/assignments/${pathwayId}/${assignmentId}/command`, tokenA, {
          command: cmd,
          taskId,
        });
        assert.strictEqual(execRes.status, 200, `Command failed for ${pathwayId}/${assignmentId}`);
      }
      assert(execRes.json.progress.completedTaskIds.includes(taskId), `${pathwayId}/${assignmentId} did not complete ${taskId}`);

      // Existing progress restored on refresh
      const refreshRes = await request(port, "GET", `/api/assignments/${pathwayId}/${assignmentId}`, tokenA);
      assert.strictEqual(refreshRes.status, 200);
      assert(refreshRes.json.progress.completedTaskIds.includes(taskId));

      // User B remains isolated
      const bRes = await request(port, "GET", `/api/assignments/${pathwayId}/${assignmentId}`, tokenB);
      assert.strictEqual(bRes.status, 200);
      assert.strictEqual(bRes.json.progress.completedTaskIds.length, 0);
    }

    console.log(
      `ASSIGNMENT ARCHITECTURE TEST SUITE PASSED (${seenIds.size} assignments across ${Object.keys(ASSIGNMENT_REGISTRY).length} modules)!`
    );
  } finally {
    await AssignmentProgress.deleteMany({ userId: { $in: [userA._id, userB._id] } });
    await Progress.deleteMany({ userId: { $in: [userA._id, userB._id] } });
    await User.deleteMany({ _id: { $in: [userA._id, userB._id] } });
    server.close();
    await mongoose.disconnect();
  }
})().catch((err) => {
  console.error("ARCHITECTURE TEST FAILED:", err);
  process.exit(1);
});
