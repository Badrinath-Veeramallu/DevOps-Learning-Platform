require("dotenv").config();
const assert = require("assert");
const http = require("http");
const mongoose = require("mongoose");
const express = require("express");
const jwt = require("jsonwebtoken");
const { io: ioClient } = require("../../web/node_modules/socket.io-client");

const User = require("../src/models/User");
const Friendship = require("../src/models/Friendship");
const { Battle } = require("../src/models/Battle");
const IncidentResponseSession = require("../src/models/IncidentResponseSession");
const BattleRating = require("../src/models/BattleRating");
const { LearningPointTransaction } = require("../src/models/LearningPointTransaction");
const { ArenaActivity } = require("../src/models/ArenaActivity");
const battleRoutes = require("../src/routes/battleRoutes");
const { initSocketServer, closeSocketServer } = require("../src/socket/socketServer");
const { finalizeBattleIfReady } = require("../src/services/battle/battleEngineService");
const {
  INCIDENT_SCENARIOS,
  getIncidentById,
  sanitizeIncidentForClient,
} = require("../src/data/incidentScenarios");
const {
  createInitialIncidentSessionState,
  computeGuidanceAndChecklist,
  investigateProbe,
  submitDiagnosis,
  applyConfigFix,
  executeRecoveryStageAction,
  verifyServiceHealth,
} = require("../src/services/battle/incidentEngine");

function request(port, method, path, token, body) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path,
        method,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(payload ? { "Content-Length": Buffer.byteLength(payload) } : {}),
        },
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => {
          data += chunk;
        });
        res.on("end", () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(data || "{}") });
          } catch {
            resolve({ status: res.statusCode, body: data });
          }
        });
      }
    );
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function getValidConfigForScenario(scenarioId) {
  switch (scenarioId) {
    case "inc-docker-db-network":
      return `services:\n  payments-api:\n    networks:\n      - app-backend-net`;
    case "inc-docker-oom-restart":
      return `services:\n  analytics-worker:\n    mem_limit: 1024m\n    environment:\n      BATCH_SIZE: 500`;
    case "inc-k8s-selector-mismatch":
      return `apiVersion: v1\nkind: Service\nmetadata:\n  name: orders-svc\nspec:\n  selector:\n    app: orders-api`;
    case "inc-k8s-imagepullbackoff":
      return `apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: auth-service\nspec:\n  replicas: 3\n  template:\n    spec:\n      containers:\n        - name: auth\n          image: ghcr.io/devops/auth:v2.4.8`;
    case "inc-linux-disk-full":
      return `PORT=8080\nLOG_LEVEL=INFO\nLOG_ROTATE=daily`;
    case "inc-cicd-bad-env-deploy":
      return `jobs:\n  test:\n    runs-on: ubuntu-latest\n  build:\n    env:\n      VITE_API_URL: https://api.devops.example.com/api\n  deploy_prod:\n    needs: [test, build]`;
    case "inc-aws-alb-sg":
      return JSON.stringify({
        securityGroupId: "sg-ecs-tasks",
        ingressRules: [
          { protocol: "tcp", fromPort: 8080, toPort: 8080, sourceSecurityGroup: "sg-alb-public" },
        ],
      });
    default:
      throw new Error(`No test config fixture for ${scenarioId}`);
  }
}

async function runTests() {
  const mongoUri = process.env.MONGODB_URI;
  assert.ok(mongoUri, "MONGODB_URI is required");
  await mongoose.connect(mongoUri);

  const app = express();
  app.use(express.json());
  app.use("/api/battles", battleRoutes);

  const httpServer = http.createServer(app);
  initSocketServer(httpServer);

  await new Promise((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
  const { port } = httpServer.address();

  const createdUserIds = [];
  const createdBattleIds = [];
  const sockets = [];

  try {
    // 1. Unit tests across all 7 deep scenarios (5-stage engine + guided experience)
    assert.strictEqual(INCIDENT_SCENARIOS.length, 7);
    const categories = new Set(INCIDENT_SCENARIOS.map((s) => s.category));
    for (const cat of ["Docker", "Kubernetes", "Linux", "CI/CD", "AWS"]) {
      assert.ok(categories.has(cat), `Missing category ${cat}`);
    }

    // Verify EVERY scenario has unique investigation probes, valid actions, and hidden rootCauseSummary
    for (const sc of INCIDENT_SCENARIOS) {
      const san = sanitizeIncidentForClient(sc, false);
      assert.ok(Array.isArray(san.investigationProbes) && san.investigationProbes.length >= 3, `${sc.id} missing probes`);
      const probeIds = new Set(san.investigationProbes.map((p) => p.id));
      assert.strictEqual(probeIds.size, san.investigationProbes.length, `${sc.id} duplicate probe IDs`);
      assert.strictEqual(san.rootCauseSummary, undefined, `${sc.id} leaked rootCauseSummary`);
      const initSess = createInitialIncidentSessionState(sc);
      const badProbe = investigateProbe(initSess, sc, "non_existent_probe");
      assert.strictEqual(badProbe.ok, false);
      assert.strictEqual(badProbe.statusCode, 400);
    }

    // Verify INC-101 (Docker Payment API / PostgreSQL) has all 5 required tools
    const inc101 = getIncidentById("inc-docker-db-network");
    const inc101San = sanitizeIncidentForClient(inc101, false);
    assert.deepStrictEqual(
      inc101San.investigationProbes.map((p) => p.label),
      [
        "Inspect Running Containers",
        "Inspect Container Logs",
        "Inspect Docker Networks",
        "Inspect Container Environment",
        "Inspect PostgreSQL Health",
      ]
    );
    const inc101Init = createInitialIncidentSessionState(inc101);
    const inc101Probe = investigateProbe(inc101Init, inc101, "probe_docker_logs");
    assert.strictEqual(inc101Probe.ok, true);
    assert.ok(inc101Probe.probe.summary.includes("ENOTFOUND db-postgres"));

    const k8sImageScen = getIncidentById("inc-k8s-imagepullbackoff");
    assert.ok(k8sImageScen, "K8s ImagePullBackOff scenario must exist");
    const k8sInit = createInitialIncidentSessionState(k8sImageScen);
    const k8sGuide0 = computeGuidanceAndChecklist(k8sImageScen, k8sInit);
    assert.strictEqual(k8sGuide0.guidance.actionType, "probe");
    assert.strictEqual(k8sGuide0.guidance.targetId, "probe_k8s_get_pods");
    assert.ok(k8sGuide0.checklist.every((c) => !c.completed));

    // Verify AWS ALB 502/504 has all 5 investigation tools & Target Group Health guidance
    const awsScen = getIncidentById("inc-aws-alb-sg");
    const awsSanitized = sanitizeIncidentForClient(awsScen, false);
    assert.deepStrictEqual(
      awsSanitized.investigationProbes.map((p) => p.label),
      [
        "Target Group Health",
        "Security Group Rules",
        "ALB Health Check Configuration",
        "ECS Task Status",
        "Application Logs",
      ]
    );
    const awsInit = createInitialIncidentSessionState(awsScen);
    const awsGuide0 = computeGuidanceAndChecklist(awsScen, awsInit);
    assert.strictEqual(awsGuide0.guidance.targetId, "probe_alb_tg");
    const awsProbeRes = investigateProbe(awsInit, awsScen, "probe_alb_tg");
    assert.strictEqual(awsProbeRes.ok, true);
    assert.ok(awsProbeRes.probe.summary.includes("RequestTimedOut"));
    const awsGuide1 = computeGuidanceAndChecklist(awsScen, { ...awsInit, ...awsProbeRes }, awsProbeRes.probe);
    assert.strictEqual(awsGuide1.guidance.targetId, "probe_vpc_sg");

    // Verify Kubernetes INC-201 has all 5 investigation tools & Inspect Endpoints recommended first
    const k8sSelScen = getIncidentById("inc-k8s-selector-mismatch");
    const k8sSelSanitized = sanitizeIncidentForClient(k8sSelScen, false);
    assert.deepStrictEqual(
      k8sSelSanitized.investigationProbes.map((p) => p.label),
      [
        "Inspect Endpoints",
        "Inspect Pods",
        "Inspect Service",
        "Inspect Pod Labels",
        "Inspect Deployment",
      ]
    );
    const k8sSelInit = createInitialIncidentSessionState(k8sSelScen);
    const k8sSelGuide0 = computeGuidanceAndChecklist(k8sSelScen, k8sSelInit);
    assert.strictEqual(k8sSelGuide0.guidance.targetId, "probe_k8s_endpoints");
    const k8sSelProbe = investigateProbe(k8sSelInit, k8sSelScen, "probe_k8s_endpoints");
    assert.strictEqual(k8sSelProbe.ok, true);
    assert.ok(k8sSelProbe.probe.summary.includes("<none>"));

    const dockerScen = getIncidentById("inc-docker-oom-restart");
    const hiddenView = sanitizeIncidentForClient(dockerScen, false);
    assert.strictEqual(hiddenView.rootCauseSummary, undefined);
    assert.strictEqual(hiddenView.whatYouLearned, undefined);

    let unit = createInitialIncidentSessionState(dockerScen);
    // Config blocked before diagnosis
    const earlyCfg = applyConfigFix(unit, dockerScen, getValidConfigForScenario("inc-docker-oom-restart"));
    assert.strictEqual(earlyCfg.ok, false);
    assert.strictEqual(earlyCfg.statusCode, 400);

    // Investigate + Diagnose + Partial Config check
    for (const p of dockerScen.requiredProbes) {
      const r = investigateProbe(unit, dockerScen, p);
      assert.strictEqual(r.ok, true);
      unit = { ...unit, ...r };
    }
    const badDiag = submitDiagnosis(unit, dockerScen, {
      affectedComponent: "kafka-broker",
      failureCategory: "Network / DNS Isolation",
      rootCauseId: "rc_kafka_down",
      supportingProbeIds: [],
    });
    assert.strictEqual(badDiag.valid, false);

    const goodDiag = submitDiagnosis(unit, dockerScen, dockerScen.diagnosisOptions.correct ? {
      ...dockerScen.diagnosisOptions.correct,
      supportingProbeIds: dockerScen.diagnosisOptions.correct.requiredEvidence,
    } : {});
    assert.strictEqual(goodDiag.valid, true);
    unit = { ...unit, ...goodDiag };

    // Partial config (raises memory but leaves BATCH_SIZE=5000) must fail
    const partialCfg = applyConfigFix(unit, dockerScen, "mem_limit: 1024m\nBATCH_SIZE: 5000");
    assert.strictEqual(partialCfg.valid, false);
    const fullCfg = applyConfigFix(unit, dockerScen, getValidConfigForScenario("inc-docker-oom-restart"));
    assert.strictEqual(fullCfg.valid, true);
    unit = { ...unit, ...fullCfg };

    // Verification before recovery fails
    const earlyVerify = verifyServiceHealth(unit, dockerScen);
    assert.strictEqual(earlyVerify.valid, false);

    // Distractor recovery fails & worsens metrics; valid recovery + verify succeeds
    const badRec = executeRecoveryStageAction(unit, dockerScen, "restart_only");
    assert.strictEqual(badRec.valid, false);
    const goodRec = executeRecoveryStageAction(unit, dockerScen, "recreate_worker");
    assert.strictEqual(goodRec.valid, true);
    unit = { ...unit, ...goodRec };
    const goodVerify = verifyServiceHealth(unit, dockerScen);
    assert.strictEqual(goodVerify.valid, true);
    assert.strictEqual(goodVerify.recovered, true);

    // 2. Create 3 test users (p1, p2 friends; outsider non-participant)
    const stamp = Date.now();
    const mkUser = async (tag) => {
      const u = await User.create({
        name: `IR ${tag}`,
        email: `ir_${tag}_${stamp}@test.example.com`,
        password: "TestPassword123!",
        username: `ir_${tag}_${stamp}`,
        friendId: `DEV-IR${tag.toUpperCase()}${String(stamp).slice(-4)}`,
        isEmailVerified: true,
        learningPoints: { balance: 15, totalEarned: 15, totalSpent: 0 },
      });
      createdUserIds.push(u._id);
      const token = jwt.sign({ id: String(u._id) }, process.env.JWT_SECRET, {
        algorithm: "HS256",
        expiresIn: "1h",
      });
      return { user: u, token };
    };

    const [p1, p2, outsider] = await Promise.all([mkUser("p1"), mkUser("p2"), mkUser("out")]);
    const [uA, uB] =
      String(p1.user._id) < String(p2.user._id)
        ? [p1.user._id, p2.user._id]
        : [p2.user._id, p1.user._id];
    await Friendship.create({
      userA: uA,
      userB: uB,
      requestedBy: p1.user._id,
      status: "accepted",
      acceptedAt: new Date(),
    });

    const connectSocket = (token) =>
      new Promise((resolve, reject) => {
        const s = ioClient(`http://127.0.0.1:${port}`, {
          auth: { token },
          transports: ["websocket"],
        });
        s.on("connect", () => resolve(s));
        s.on("connect_error", reject);
      });
    const [s1, s2] = await Promise.all([connectSocket(p1.token), connectSocket(p2.token)]);
    sockets.push(s1, s2);

    // 3. Reject legacy bug_hunter + accept incident_response invitation
    const legacyMode = await request(port, "POST", "/api/battles/invitations", p1.token, {
      opponentId: String(p2.user._id),
      battleMode: "bug_hunter",
    });
    assert.strictEqual(legacyMode.status, 400);

    const invRes = await request(port, "POST", "/api/battles/invitations", p1.token, {
      opponentId: String(p2.user._id),
      battleMode: "incident_response",
    });
    assert.strictEqual(invRes.status, 201);
    const battleId = invRes.body.invitation.id;
    createdBattleIds.push(battleId);

    const accRes = await request(port, "PATCH", `/api/battles/invitations/${battleId}/accept`, p2.token);
    assert.strictEqual(accRes.status, 200);
    const ir = accRes.body.battle;
    assert.strictEqual(ir.battleMode, "incident_response");
    assert.strictEqual(ir.durationSeconds, 300);
    assert.strictEqual(ir.challenge.rootCauseSummary, undefined);

    const unauth = await request(port, "GET", `/api/battles/${battleId}`, outsider.token);
    assert.strictEqual(unauth.status, 403);

    s1.emit("battle:join", { battleId });
    s2.emit("battle:join", { battleId });
    await new Promise((r) => setTimeout(r, 150));

    // 4. Full 5-stage HTTP flow for p1 while p2 stays at 0%
    const scenario = getIncidentById(ir.challenge.challengeId);
    const progressPromise = new Promise((resolve) => {
      s2.once("battle:incident-progress", resolve);
    });

    for (const pId of scenario.requiredProbes) {
      const pr = await request(port, "POST", `/api/battles/${battleId}/incident/investigate`, p1.token, { probeId: pId });
      assert.strictEqual(pr.status, 200);
      assert.ok(pr.body.incident.guidance, "Guidance must be returned after probe");
      assert.ok(Array.isArray(pr.body.incident.checklist), "Checklist must be returned after probe");
    }
    const progressEv = await progressPromise;
    assert.strictEqual(progressEv.battleId, battleId);

    // Reconnect check: p2 remains at 0% with initial guidance
    const p2View = await request(port, "GET", `/api/battles/${battleId}`, p2.token);
    assert.strictEqual(p2View.body.battle.incidentSession.completionPct, 0);
    assert.ok(p2View.body.battle.incidentSession.guidance?.objective);
    assert.ok(Array.isArray(p2View.body.battle.incidentSession.checklist));

    // Stage 2: Diagnose (wrong then right)
    const badDiagRes = await request(port, "POST", `/api/battles/${battleId}/incident/diagnose`, p1.token, {
      affectedComponent: "wrong",
      failureCategory: "wrong",
      rootCauseId: "wrong",
      supportingProbeIds: [],
    });
    assert.strictEqual(badDiagRes.status, 200);
    assert.strictEqual(badDiagRes.body.incident.valid, false);

    const diagRes = await request(port, "POST", `/api/battles/${battleId}/incident/diagnose`, p1.token, {
      affectedComponent: scenario.diagnosisOptions.correct.affectedComponent,
      failureCategory: scenario.diagnosisOptions.correct.failureCategory,
      rootCauseId: scenario.diagnosisOptions.correct.rootCauseId,
      supportingProbeIds: scenario.diagnosisOptions.correct.requiredEvidence,
    });
    assert.strictEqual(diagRes.status, 200);
    assert.strictEqual(diagRes.body.incident.valid, true);
    assert.strictEqual(diagRes.body.incident.currentStage, "troubleshoot");

    // Stage 3: Troubleshoot Config Editor
    const badCfgRes = await request(port, "POST", `/api/battles/${battleId}/incident/config`, p1.token, {
      configText: "invalid config",
    });
    assert.strictEqual(badCfgRes.status, 200);
    assert.strictEqual(badCfgRes.body.incident.valid, false);

    const goodCfgRes = await request(port, "POST", `/api/battles/${battleId}/incident/config`, p1.token, {
      configText: getValidConfigForScenario(scenario.id),
    });
    assert.strictEqual(goodCfgRes.status, 200);
    assert.strictEqual(goodCfgRes.body.incident.valid, true);
    assert.strictEqual(goodCfgRes.body.incident.currentStage, "recover");

    // Stage 4: Recover (bad action fails, good action advances to verify)
    const badAct = scenario.recoveryActions.find((a) => a.worsensOnUnfixedConfig);
    const goodAct = scenario.recoveryActions.find((a) => a.completesRecovery);
    if (badAct) {
      const rBad = await request(port, "POST", `/api/battles/${battleId}/incident/action`, p1.token, { actionId: badAct.id });
      assert.strictEqual(rBad.status, 200);
      assert.strictEqual(rBad.body.incident.valid, false);
      await new Promise((r) => setTimeout(r, 550));
    }
    const rGood = await request(port, "POST", `/api/battles/${battleId}/incident/action`, p1.token, { actionId: goodAct.id });
    assert.strictEqual(rGood.status, 200);
    assert.strictEqual(rGood.body.incident.valid, true);
    assert.strictEqual(rGood.body.incident.currentStage, "verify");

    // Stage 5: Verify -> wins battle and awards +10 LP idempotently
    const verRes = await request(port, "POST", `/api/battles/${battleId}/incident/verify`, p1.token);
    assert.strictEqual(verRes.status, 200);
    assert.strictEqual(verRes.body.incident.valid, true);
    assert.strictEqual(verRes.body.incident.recovered, true);
    assert.strictEqual(verRes.body.incident.battleCompleted, true);

    await Promise.all([
      finalizeBattleIfReady(battleId, { forceExpired: true }),
      finalizeBattleIfReady(battleId, { forceExpired: true }),
    ]);

    const finalP1 = await request(port, "GET", `/api/battles/${battleId}`, p1.token);
    assert.strictEqual(finalP1.body.battle.battleStatus, "completed");
    assert.strictEqual(finalP1.body.battle.result, "challenger_win");
    assert.strictEqual(finalP1.body.battle.challengerState.lpAwarded, 10);
    assert.strictEqual(finalP1.body.battle.opponentState.lpAwarded, 0);
    assert.strictEqual(finalP1.body.battle.myLpBalance, 25);
    assert.ok(finalP1.body.battle.challenge.rootCauseSummary);
    assert.ok(finalP1.body.battle.challenge.whatYouLearned?.prevention);

    const p1LpTxs = await LearningPointTransaction.find({ userId: p1.user._id, referenceId: battleId }).lean();
    assert.strictEqual(p1LpTxs.length, 1);
    assert.strictEqual(p1LpTxs[0].source, "incident_response_win");

    // 5. Timeout draw test
    const inv2 = await request(port, "POST", "/api/battles/invitations", p1.token, {
      opponentId: String(p2.user._id),
      battleMode: "incident_response",
    });
    const b2Id = inv2.body.invitation.id;
    createdBattleIds.push(b2Id);
    await request(port, "PATCH", `/api/battles/invitations/${b2Id}/accept`, p2.token);
    await Battle.updateOne({ _id: b2Id }, { $set: { deadline: new Date(Date.now() - 1000) } });
    const expVer = await request(port, "POST", `/api/battles/${b2Id}/incident/verify`, p1.token);
    assert.strictEqual(expVer.status, 400);
    assert.strictEqual(expVer.body.battleExpired, true);

    console.log("INCIDENT RESPONSE BATTLE TEST SUITE PASSED (ALL CHECKS)!");
  } finally {
    for (const s of sockets) s.disconnect();
    closeSocketServer();
    httpServer.close();
    if (createdBattleIds.length > 0) {
      await Promise.all([
        Battle.deleteMany({ _id: { $in: createdBattleIds } }),
        IncidentResponseSession.deleteMany({ battleId: { $in: createdBattleIds } }),
        LearningPointTransaction.deleteMany({ referenceId: { $in: createdBattleIds } }),
        ArenaActivity.deleteMany({ referenceId: { $in: createdBattleIds } }),
      ]);
    }
    if (createdUserIds.length > 0) {
      await Promise.all([
        Friendship.deleteMany({
          $or: [{ userA: { $in: createdUserIds } }, { userB: { $in: createdUserIds } }],
        }),
        BattleRating.deleteMany({ userId: { $in: createdUserIds } }),
        User.deleteMany({ _id: { $in: createdUserIds } }),
      ]);
    }
    await mongoose.disconnect();
  }
}

runTests().catch((err) => {
  console.error("INCIDENT RESPONSE BATTLE TEST FAILED:", err);
  process.exit(1);
});
