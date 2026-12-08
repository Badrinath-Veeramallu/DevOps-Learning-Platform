/**
 * Tests actual progressController & activityController exports for:
 * 1. AWS pathway lock enforcement in GET /progress/aws, POST /progress/aws/toggle, and POST /activity/log
 * 2. Cross-platform progress persistence, percentage calculation, and timestamp resolution (lastUpdated & lastActivityAt)
 */
const assert = require("assert");
const mongoose = require("mongoose");
const Progress = require("./src/models/Progress");
const Activity = require("./src/models/Activity");
const progressController = require("./src/controllers/progressController");
const activityController = require("./src/controllers/activityController");

function createMockRes() {
  const res = {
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
  return res;
}

async function runTests() {
  console.log("=== RUNNING AWS SYNC & TIMESTAMP CONTROLLER TESTS ===");

  // Save originals to restore cleanly
  const origProgressFindOne = Progress.findOne;
  const origProgressCreate = Progress.create;
  const origProgressSave = Progress.prototype.save;
  const origActivityAggregate = Activity.aggregate;
  const origActivityFindOne = Activity.findOne;
  const origActivityCreate = Activity.create;

  const progressDocs = {};
  const activities = [];
  const testUserId = new mongoose.Types.ObjectId();

  Progress.prototype.save = async function () {
    const key = `${this.userId}_${this.pathwayId}`;
    progressDocs[key] = {
      _id: this._id || new mongoose.Types.ObjectId(),
      userId: this.userId,
      pathwayId: this.pathwayId,
      completedModules: [...(this.completedModules || [])],
      lastUpdated: this.lastUpdated || new Date(),
    };
    return this;
  };

  Progress.findOne = async ({ userId, pathwayId }) => {
    const key = `${userId}_${pathwayId}`;
    const doc = progressDocs[key];
    if (!doc) return null;
    return {
      ...doc,
      save: async function () {
        progressDocs[key] = {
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
    const key = `${userId}_${pathwayId}`;
    const now = new Date();
    progressDocs[key] = {
      _id: new mongoose.Types.ObjectId(),
      userId,
      pathwayId,
      completedModules: [...completedModules],
      lastUpdated: now,
    };
    return {
      ...progressDocs[key],
      save: async function () {
        progressDocs[key] = {
          ...progressDocs[key],
          completedModules: [...this.completedModules],
          lastUpdated: this.lastUpdated,
        };
      },
    };
  };

  Activity.aggregate = async (pipeline) => {
    const matchUser = pipeline[0]?.$match?.userId;
    const grouped = {};
    for (const act of activities) {
      if (String(act.userId) !== String(matchUser)) continue;
      if (!grouped[act.pathwayId] || act.createdAt > grouped[act.pathwayId]) {
        grouped[act.pathwayId] = act.createdAt;
      }
    }
    return Object.entries(grouped).map(([pathwayId, lastActivityAt]) => ({
      _id: pathwayId,
      lastActivityAt,
    }));
  };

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

  try {
    // 1. AWS is locked initially (no prereqs completed)
    let res = createMockRes();
    await progressController.getProgress(
      { params: { pathwayId: "aws" }, user: { _id: testUserId } },
      res
    );
    assert.strictEqual(res.statusCode, 403, "GET /progress/aws should reject with 403 when locked");
    assert.strictEqual(res.body.isLocked, true);

    res = createMockRes();
    await progressController.toggleProgress(
      { params: { pathwayId: "aws" }, body: { moduleId: "aws-01" }, user: { _id: testUserId } },
      res
    );
    assert.strictEqual(res.statusCode, 403, "POST /progress/aws/toggle should reject with 403 when locked");
    assert.strictEqual(res.body.isLocked, true);

    res = createMockRes();
    await activityController.logClientActivity(
      { body: { type: "lesson_viewed", pathwayId: "aws", stopSlug: "aws-01" }, user: { _id: testUserId } },
      res
    );
    assert.strictEqual(res.statusCode, 403, "POST /activity/log for locked aws should reject with 403");

    // 2. Unlock AWS by completing git, linux, docker, cicd at earlier timestamps
    const baseTime = new Date("2026-01-01T10:00:00.000Z");
    for (const [idx, pId] of ["git", "linux", "docker", "cicd"].entries()) {
      const ts = new Date(baseTime.getTime() + idx * 3600 * 1000);
      progressDocs[`${testUserId}_${pId}`] = {
        _id: new mongoose.Types.ObjectId(),
        userId: testUserId,
        pathwayId: pId,
        completedModules: [...progressController.PATHWAY_CURRICULA[pId]],
        lastUpdated: ts,
      };
    }

    // 3. Toggle AWS module 1 & module 2 complete (e.g. from Web)
    res = createMockRes();
    await progressController.toggleProgress(
      { params: { pathwayId: "aws" }, body: { moduleId: "aws-01" }, user: { _id: testUserId } },
      res
    );
    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.body.isCompleted, true);
    assert.deepStrictEqual(res.body.completedModules, ["aws-01"]);
    assert.strictEqual(res.body.totalModules, 7);
    assert.strictEqual(res.body.completedCount, 1);
    assert.strictEqual(res.body.percentage, 14);
    assert.ok(res.body.lastUpdated, "toggleProgress must return lastUpdated ISO timestamp");

    res = createMockRes();
    await progressController.toggleProgress(
      { params: { pathwayId: "aws" }, body: { moduleId: "aws-02" }, user: { _id: testUserId } },
      res
    );
    assert.strictEqual(res.statusCode, 200);
    assert.deepStrictEqual(res.body.completedModules, ["aws-01", "aws-02"]);
    assert.strictEqual(res.body.percentage, 29);

    // 4. Verify GET /progress/pathways/status exposes exact AWS state + timestamps for Mobile sync
    res = createMockRes();
    await progressController.getPathwaysStatus({ user: { _id: testUserId } }, res);
    assert.strictEqual(res.statusCode, 200);
    const awsStatus = res.body.pathways.aws;
    assert.strictEqual(awsStatus.isLocked, false);
    assert.strictEqual(awsStatus.isCompleted, false);
    assert.strictEqual(awsStatus.completedCount, 2);
    assert.strictEqual(awsStatus.totalModules, 7);
    assert.strictEqual(awsStatus.percentage, 29);
    assert.deepStrictEqual(awsStatus.completedModules, ["aws-01", "aws-02"]);
    assert.ok(awsStatus.lastUpdated, "pathways.aws.lastUpdated should be set");
    assert.ok(awsStatus.lastActivityAt, "pathways.aws.lastActivityAt should be set");

    // 5. Log newer lesson_viewed activity on AWS & verify lastActivityAt advances
    const newerActivityTs = new Date(Date.now() + 60000);
    activities.push({
      userId: testUserId,
      type: "lesson_viewed",
      pathwayId: "aws",
      stopSlug: "aws-03",
      createdAt: newerActivityTs,
    });

    res = createMockRes();
    await progressController.getPathwaysStatus({ user: { _id: testUserId } }, res);
    assert.strictEqual(
      res.body.pathways.aws.lastActivityAt,
      newerActivityTs.toISOString(),
      "lastActivityAt should reflect newer lesson_viewed activity timestamp"
    );

    // 6. Verify GET /progress/aws returns exact modules, percentage, and lastUpdated
    res = createMockRes();
    await progressController.getProgress(
      { params: { pathwayId: "aws" }, user: { _id: testUserId } },
      res
    );
    assert.strictEqual(res.statusCode, 200);
    assert.deepStrictEqual(res.body.completedModules, ["aws-01", "aws-02"]);
    assert.strictEqual(res.body.completedCount, 2);
    assert.strictEqual(res.body.totalModules, 7);
    assert.strictEqual(res.body.percentage, 29);
    assert.ok(res.body.lastUpdated);

    console.log("  ✓ AWS pathway locking on getProgress/toggleProgress/logClientActivity verified");
    console.log("  ✓ Cross-platform AWS completedModules, percentage, lastUpdated, and lastActivityAt verified");
    console.log("=== ALL AWS SYNC & TIMESTAMP CONTROLLER TESTS PASSED ===");
  } finally {
    Progress.findOne = origProgressFindOne;
    Progress.create = origProgressCreate;
    Progress.prototype.save = origProgressSave;
    Activity.aggregate = origActivityAggregate;
    Activity.findOne = origActivityFindOne;
    Activity.create = origActivityCreate;
  }
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
