const assert = require("assert");
const mongoose = require("mongoose");
const Progress = require("./src/models/Progress");
const Activity = require("./src/models/Activity");
const arenaService = require("./src/services/arenaService");
const origHandleModuleCompleted = arenaService.handleModuleCompleted;
arenaService.handleModuleCompleted = async () => {};

const progressController = require("./src/controllers/progressController");
const activityController = require("./src/controllers/activityController");

function createRes() {
  return {
    statusCode: 200,
    data: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.data = data;
      return this;
    },
  };
}

async function runTests() {
  console.log("=== RUNNING PATHWAY SEQUENTIAL LOCKING TEST SUITE ===");
  const origProgressFindOne = Progress.findOne;
  const origProgressCreate = Progress.create;
  const origProgressSave = Progress.prototype.save;
  const origActivityAggregate = Activity.aggregate;
  const origActivityFindOne = Activity.findOne;
  const origActivityCreate = Activity.create;
  const origActivitySave = Activity.prototype.save;

  let db = {};
  const activities = [];

  Progress.findOne = async ({ userId, pathwayId }) => {
    const key = `${String(userId)}_${pathwayId}`;
    if (!db[key]) return null;
    return {
      ...db[key],
      completedModules: [...db[key].completedModules],
      save: async function () {
        db[key] = {
          _id: this._id || new mongoose.Types.ObjectId(),
          userId: this.userId,
          pathwayId: this.pathwayId,
          completedModules: [...this.completedModules],
          lastUpdated: this.lastUpdated,
        };
      },
    };
  };

  Progress.create = async ({ userId, pathwayId, completedModules = [] }) => {
    const key = `${String(userId)}_${pathwayId}`;
    const now = new Date();
    db[key] = {
      _id: new mongoose.Types.ObjectId(),
      userId,
      pathwayId,
      completedModules: [...completedModules],
      lastUpdated: now,
    };
    return {
      ...db[key],
      completedModules: [...db[key].completedModules],
      save: async function () {
        db[key] = {
          ...db[key],
          completedModules: [...this.completedModules],
          lastUpdated: this.lastUpdated,
        };
      },
    };
  };

  Progress.prototype.save = async function () {
    const key = `${String(this.userId)}_${this.pathwayId}`;
    db[key] = {
      _id: this._id || new mongoose.Types.ObjectId(),
      userId: this.userId,
      pathwayId: this.pathwayId,
      completedModules: [...(this.completedModules || [])],
      lastUpdated: this.lastUpdated || new Date(),
    };
    return this;
  };

  Activity.aggregate = async () => [];
  Activity.findOne = () => ({
    select: () => ({
      lean: async () => null,
    }),
  });
  Activity.create = async (doc) => {
    const entry = { ...doc, createdAt: doc.createdAt || new Date() };
    activities.push(entry);
    return entry;
  };
  Activity.prototype.save = async function () {
    const entry = { _id: new mongoose.Types.ObjectId(), ...this };
    activities.push(entry);
    return entry;
  };

  try {
    const userId = new mongoose.Types.ObjectId();

    // 1. Initial State: Git unlocked; Linux, Docker, Kubernetes, CI/CD, AWS, Terraform locked
    let status = await progressController.getPathwayLockStatus(userId);
    assert.strictEqual(status.git.isLocked, false, "Git must be unlocked initially");
    assert.strictEqual(status.linux.isLocked, true, "Linux must be locked initially");
    assert.strictEqual(status.docker.isLocked, true, "Docker must be locked initially");
    assert.strictEqual(status.kubernetes.isLocked, true, "Kubernetes must be locked initially");
    assert.strictEqual(status.cicd.isLocked, true, "CI/CD must be locked initially");
    assert.strictEqual(status.aws.isLocked, true, "AWS must be locked initially");
    assert.strictEqual(status.terraform.isLocked, true, "Terraform must be locked initially");
    console.log("  [PASS] Initial state: Git unlocked; all subsequent pathways locked");

    // 2. Reject GET /api/progress/linux and GET /api/progress/kubernetes when locked
    let res = createRes();
    await progressController.getProgress({ user: { _id: userId }, params: { pathwayId: "linux" } }, res);
    assert.strictEqual(res.statusCode, 403);
    assert.strictEqual(res.data.isLocked, true);

    res = createRes();
    await progressController.getProgress({ user: { _id: userId }, params: { pathwayId: "kubernetes" } }, res);
    assert.strictEqual(res.statusCode, 403, "GET Kubernetes must return 403 before Docker completion");
    assert.strictEqual(res.data.isLocked, true);
    console.log("  [PASS] Direct GET /api/progress/{linux,kubernetes} rejected with 403 before prerequisites");

    // 3. Reject POST toggle & activity for locked pathways
    res = createRes();
    await progressController.toggleProgress(
      { user: { _id: userId }, params: { pathwayId: "linux" }, body: { moduleId: "linux-01" } },
      res
    );
    assert.strictEqual(res.statusCode, 403);

    res = createRes();
    await activityController.logClientActivity(
      { user: { _id: userId }, body: { type: "lesson_viewed", pathwayId: "linux", stopSlug: "linux-01" } },
      res
    );
    assert.strictEqual(res.statusCode, 403);
    console.log("  [PASS] Toggle and activity log rejected with 403 for locked pathways");

    // 4. Complete Git 1..6 -> subsequent pathways remain locked
    for (let i = 1; i <= 6; i++) {
      res = createRes();
      await progressController.toggleProgress(
        { user: { _id: userId }, params: { pathwayId: "git" }, body: { moduleId: `git-0${i}` } },
        res
      );
      assert.strictEqual(res.statusCode, 200);
    }
    status = await progressController.getPathwayLockStatus(userId);
    assert.strictEqual(status.git.isCompleted, false);
    assert.strictEqual(status.linux.isLocked, true);
    assert.strictEqual(status.docker.isLocked, true);
    assert.strictEqual(status.kubernetes.isLocked, true);
    assert.strictEqual(status.cicd.isLocked, true);

    // 5. Complete git-07 -> Linux unlocks; Docker, Kubernetes, CI/CD, AWS, Terraform stay locked
    res = createRes();
    await progressController.toggleProgress(
      { user: { _id: userId }, params: { pathwayId: "git" }, body: { moduleId: "git-07" } },
      res
    );
    assert.strictEqual(res.statusCode, 200);
    status = await progressController.getPathwayLockStatus(userId);
    assert.strictEqual(status.git.isCompleted, true);
    assert.strictEqual(status.linux.isLocked, false);
    assert.strictEqual(status.docker.isLocked, true);
    assert.strictEqual(status.kubernetes.isLocked, true);
    assert.strictEqual(status.cicd.isLocked, true);
    assert.strictEqual(status.aws.isLocked, true);
    console.log("  [PASS] Git completed: Linux unlocked; Docker, Kubernetes, CI/CD, AWS locked");

    // 6. Complete Linux 1..6 -> Docker unlocks; Kubernetes, CI/CD, AWS stay locked
    for (let i = 1; i <= 6; i++) {
      res = createRes();
      await progressController.toggleProgress(
        { user: { _id: userId }, params: { pathwayId: "linux" }, body: { moduleId: `linux-0${i}` } },
        res
      );
      assert.strictEqual(res.statusCode, 200);
    }
    status = await progressController.getPathwayLockStatus(userId);
    assert.strictEqual(status.linux.isCompleted, true);
    assert.strictEqual(status.docker.isLocked, false);
    assert.strictEqual(status.kubernetes.isLocked, true);
    assert.strictEqual(status.cicd.isLocked, true);
    assert.strictEqual(status.aws.isLocked, true);
    console.log("  [PASS] Linux completed: Docker unlocked; Kubernetes, CI/CD, AWS locked");

    // 7. Complete Docker 1..7 -> BOTH Kubernetes AND CI/CD unlock immediately WITHOUT AWS!
    // AWS must remain locked until CI/CD completes; Terraform remains locked.
    for (let i = 1; i <= 7; i++) {
      res = createRes();
      await progressController.toggleProgress(
        { user: { _id: userId }, params: { pathwayId: "docker" }, body: { moduleId: `docker-0${i}` } },
        res
      );
      assert.strictEqual(res.statusCode, 200);
    }
    status = await progressController.getPathwayLockStatus(userId);
    assert.strictEqual(status.docker.isCompleted, true);
    assert.strictEqual(status.kubernetes.isLocked, false, "Kubernetes MUST unlock immediately after Docker without AWS");
    assert.strictEqual(status.cicd.isLocked, false, "CI/CD unlocks after Docker");
    assert.strictEqual(status.aws.isLocked, true, "AWS MUST remain locked until CI/CD is completed");
    assert.strictEqual(status.terraform.isLocked, true, "Terraform MUST remain locked");
    console.log("  [PASS] Docker completed: Kubernetes unlocked without AWS; CI/CD unlocked; AWS & Terraform locked");

    // 8. Fetch and update Kubernetes progress while AWS & CI/CD are still incomplete
    res = createRes();
    await progressController.getProgress({ user: { _id: userId }, params: { pathwayId: "kubernetes" } }, res);
    assert.strictEqual(res.statusCode, 200, "GET /api/progress/kubernetes must return 200 without AWS");

    for (let i = 1; i <= 7; i++) {
      res = createRes();
      await progressController.toggleProgress(
        { user: { _id: userId }, params: { pathwayId: "kubernetes" }, body: { moduleId: `kubernetes-0${i}` } },
        res
      );
      assert.strictEqual(res.statusCode, 200, `POST /api/progress/kubernetes/toggle kubernetes-0${i} must succeed without AWS`);
    }
    status = await progressController.getPathwayLockStatus(userId);
    assert.strictEqual(status.kubernetes.isCompleted, true);
    assert.strictEqual(status.kubernetes.completedCount, 7);
    assert.strictEqual(status.aws.isLocked, true, "AWS remains locked until CI/CD is completed");
    assert.strictEqual(status.terraform.isLocked, true, "Terraform remains locked until AWS is also completed");
    console.log("  [PASS] Kubernetes progress fetched & completed without AWS; Terraform still enforces AWS");

    // 9. Complete CI/CD 1..7 -> AWS unlocks; Terraform stays locked until AWS completes
    for (let i = 1; i <= 7; i++) {
      res = createRes();
      await progressController.toggleProgress(
        { user: { _id: userId }, params: { pathwayId: "cicd" }, body: { moduleId: `cicd-0${i}` } },
        res
      );
      assert.strictEqual(res.statusCode, 200);
    }
    status = await progressController.getPathwayLockStatus(userId);
    assert.strictEqual(status.cicd.isCompleted, true);
    assert.strictEqual(status.aws.isLocked, false, "AWS MUST unlock after CI/CD");
    assert.strictEqual(status.terraform.isLocked, true, "Terraform stays locked until AWS completes");
    console.log("  [PASS] CI/CD completed: AWS unlocked; Terraform stays locked");

    // 10. Complete AWS 1..9 -> Terraform unlocks
    for (let i = 1; i <= 9; i++) {
      res = createRes();
      await progressController.toggleProgress(
        { user: { _id: userId }, params: { pathwayId: "aws" }, body: { moduleId: `aws-0${i}` } },
        res
      );
      assert.strictEqual(res.statusCode, 200);
    }
    status = await progressController.getPathwayLockStatus(userId);
    assert.strictEqual(status.aws.isCompleted, true);
    assert.strictEqual(status.terraform.isLocked, false, "Terraform unlocks after Kubernetes and AWS");
    console.log("  [PASS] AWS completed: Terraform unlocked");

    // 11. Cascading Relocking: uncompleting git-07 dynamically re-locks all downstream pathways & preserves records
    res = createRes();
    await progressController.toggleProgress(
      { user: { _id: userId }, params: { pathwayId: "git" }, body: { moduleId: "git-07" } },
      res
    );
    assert.strictEqual(res.statusCode, 200);
    status = await progressController.getPathwayLockStatus(userId);
    assert.strictEqual(status.git.isCompleted, false);
    assert.strictEqual(status.linux.isLocked, true);
    assert.strictEqual(status.docker.isLocked, true);
    assert.strictEqual(status.kubernetes.isLocked, true);
    assert.strictEqual(status.cicd.isLocked, true);
    assert.strictEqual(status.aws.isLocked, true);
    assert.strictEqual(status.terraform.isLocked, true);
    assert.strictEqual(status.linux.completedCount, 6);
    assert.strictEqual(status.docker.completedCount, 7);
    assert.strictEqual(status.kubernetes.completedCount, 7);
    assert.strictEqual(status.cicd.completedCount, 7);
    assert.strictEqual(status.aws.completedCount, 9);

    for (const pId of ["linux", "docker", "kubernetes", "cicd", "aws", "terraform"]) {
      res = createRes();
      await progressController.getProgress({ user: { _id: userId }, params: { pathwayId: pId } }, res);
      assert.strictEqual(res.statusCode, 403, `${pId} must return 403 when Git is incomplete`);
    }
    console.log("  [PASS] Cascading relock preserved historical progress and enforced 403 across all locked pathways");

    // 12. Re-completing git-07 restores access across all pathways
    res = createRes();
    await progressController.toggleProgress(
      { user: { _id: userId }, params: { pathwayId: "git" }, body: { moduleId: "git-07" } },
      res
    );
    assert.strictEqual(res.statusCode, 200);
    status = await progressController.getPathwayLockStatus(userId);
    assert.strictEqual(status.linux.isLocked, false);
    assert.strictEqual(status.docker.isLocked, false);
    assert.strictEqual(status.kubernetes.isLocked, false);
    assert.strictEqual(status.cicd.isLocked, false);
    assert.strictEqual(status.aws.isLocked, false);
    assert.strictEqual(status.terraform.isLocked, false);
    console.log("  [PASS] Re-completing Git restored full access with preserved progress!");

    console.log("=== ALL PATHWAY LOCKING BACKEND TESTS PASSED SUCCESSFULLY! ===");
  } finally {
    Progress.findOne = origProgressFindOne;
    Progress.create = origProgressCreate;
    Progress.prototype.save = origProgressSave;
    Activity.aggregate = origActivityAggregate;
    Activity.findOne = origActivityFindOne;
    Activity.create = origActivityCreate;
    Activity.prototype.save = origActivitySave;
    arenaService.handleModuleCompleted = origHandleModuleCompleted;
  }
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
