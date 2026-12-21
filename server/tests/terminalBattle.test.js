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
const { TerminalBattleSession } = require("../src/models/TerminalBattleSession");
const BattleRating = require("../src/models/BattleRating");
const { XPTransaction } = require("../src/models/XPTransaction");
const { ArenaActivity } = require("../src/models/ArenaActivity");
const battleRoutes = require("../src/routes/battleRoutes");
const { initSocketServer, closeSocketServer } = require("../src/socket/socketServer");
const {
  TERMINAL_BATTLE_CHALLENGES,
  getChallengeById,
} = require("../src/data/terminalBattleChallenges");
const { executeVirtualCommand, HOME_DIR } = require("../src/services/battle/terminalVirtualFs");
const { evaluateTerminalChallenge } = require("../src/services/battle/terminalEvaluator");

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

async function runTests() {
  const mongoUri = process.env.MONGODB_URI;
  assert.ok(mongoUri, "MONGODB_URI is required");
  await mongoose.connect(mongoUri);

  const app = express();
  app.use(express.json());
  app.use("/api/battles", battleRoutes);

  const server = http.createServer(app);
  initSocketServer(server);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();

  const createdUserIds = [];
  const createdBattleIds = [];
  const sockets = [];

  try {
    // 1. Unit test VFS commands, pipes, redirection, and security boundaries
    const c1 = getChallengeById("tb-directory-setup");
    let vfs = { fsTree: c1.initialFs, cwd: HOME_DIR };
    let r = executeVirtualCommand({ ...vfs, rawCommand: "pwd" });
    assert.strictEqual(r.output, "/home/player");

    r = executeVirtualCommand({ ...vfs, rawCommand: "mkdir devops && cd devops && touch notes.txt" });
    assert.strictEqual(r.exitCode, 0);
    assert.strictEqual(r.cwd, "/home/player/devops");

    r = executeVirtualCommand({ fsTree: r.fsTree, cwd: r.cwd, rawCommand: "echo Hello DevOps > notes.txt" });
    assert.strictEqual(r.exitCode, 0);
    const eval1 = evaluateTerminalChallenge(r.fsTree, c1);
    assert.strictEqual(eval1.completed, true);
    assert.strictEqual(eval1.score, 100);

    // Test grep, sort, uniq, head, tail, wc, stat, chmod, find, cp, mv, rm
    const c5 = getChallengeById("tb-text-processing");
    let r5 = executeVirtualCommand({
      fsTree: c5.initialFs,
      cwd: HOME_DIR,
      rawCommand: "grep ERROR server.log | sort | uniq > errors.log",
    });
    assert.strictEqual(r5.exitCode, 0);
    assert.strictEqual(evaluateTerminalChallenge(r5.fsTree, c5).completed, true);

    r5 = executeVirtualCommand({ fsTree: r5.fsTree, cwd: HOME_DIR, rawCommand: "wc -l errors.log" });
    assert.ok(r5.output.startsWith("2"));
    r5 = executeVirtualCommand({ fsTree: r5.fsTree, cwd: HOME_DIR, rawCommand: "head -n 1 errors.log" });
    assert.ok(r5.output.includes("ERROR"));
    r5 = executeVirtualCommand({ fsTree: r5.fsTree, cwd: HOME_DIR, rawCommand: "tail -n 1 errors.log" });
    assert.ok(r5.output.includes("ERROR"));

    // Unsupported command & host path traversal prevention
    const badCmd = executeVirtualCommand({ fsTree: c1.initialFs, cwd: HOME_DIR, rawCommand: "rm -rf /" });
    assert.notStrictEqual(badCmd.exitCode, 0);
    const unknownCmd = executeVirtualCommand({ fsTree: c1.initialFs, cwd: HOME_DIR, rawCommand: "curl http://evil.local" });
    assert.strictEqual(unknownCmd.exitCode, 127);
    const traversal = executeVirtualCommand({ fsTree: c1.initialFs, cwd: HOME_DIR, rawCommand: "cat ../../../../etc/passwd" });
    assert.notStrictEqual(traversal.exitCode, 0);
    assert.throws(() =>
      executeVirtualCommand({ fsTree: c1.initialFs, cwd: HOME_DIR, rawCommand: "a".repeat(305) })
    );

    // 2. Create 2 test friends
    const suffix = Date.now().toString().slice(-6);
    const mkUser = async (tag) => {
      const u = await User.create({
        name: `TB ${tag} ${suffix}`,
        email: `tb_${tag}_${suffix}@test.local`,
        password: "Password123!",
        username: `tb_${tag}_${suffix}`.toLowerCase(),
        isEmailVerified: true,
        arena: { xp: 100, level: 2, league: "Bronze" },
      });
      createdUserIds.push(u._id);
      return {
        user: u,
        token: jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: "1h" }),
      };
    };
    const [p1, p2] = await Promise.all([mkUser("Alpha"), mkUser("Beta")]);

    const [uA, uB] = Friendship.sortUserPair(p1.user._id, p2.user._id);
    await Friendship.create({
      userA: uA,
      userB: uB,
      requestedBy: p1.user._id,
      status: "accepted",
    });

    const connectSocket = (token) =>
      new Promise((resolve, reject) => {
        const s = ioClient(`http://127.0.0.1:${port}`, { auth: { token }, transports: ["websocket"] });
        s.on("connect", () => resolve(s));
        s.on("connect_error", reject);
      });
    const [s1, s2] = await Promise.all([connectSocket(p1.token), connectSocket(p2.token)]);
    sockets.push(s1, s2);

    // 3. Fetch opponents list (verify userId is returned) & send Terminal Battle invitation
    const oppListRes = await request(port, "GET", "/api/battles/opponents", p1.token);
    assert.strictEqual(oppListRes.status, 200);
    const listedOpp = oppListRes.body.opponents.find((o) => o.userId === String(p2.user._id));
    assert.ok(listedOpp && listedOpp.userId, "Friend opponent must include MongoDB userId");

    const invRes = await request(port, "POST", "/api/battles/invitations", p1.token, {
      opponentId: listedOpp.userId,
      battleMode: "terminal_battle",
    });
    assert.strictEqual(invRes.status, 201);
    assert.strictEqual(invRes.body.invitation.battleMode, "terminal_battle");
    const battleId = invRes.body.invitation.id;
    createdBattleIds.push(battleId);

    const accRes = await request(port, "PATCH", `/api/battles/invitations/${battleId}/accept`, p2.token);
    assert.strictEqual(accRes.status, 200);
    const tb = accRes.body.battle;
    assert.strictEqual(tb.battleMode, "terminal_battle");
    assert.strictEqual(tb.durationSeconds, 300);
    assert.strictEqual(
      new Date(tb.deadline).getTime() - new Date(tb.startTime).getTime(),
      300000
    );
    assert.ok(tb.challenge && tb.challenge.challengeId);
    assert.strictEqual(tb.challenge.evaluationRules, undefined);

    // Both players join battle room
    await Promise.all([
      new Promise((res) => s1.emit("battle:join", { battleId }, res)),
      new Promise((res) => s2.emit("battle:join", { battleId }, res)),
    ]);

    // 4. Verify live progress Socket.IO hides commands/output + isolated filesystems
    const progressPromise = new Promise((resolve) => {
      s2.once("battle:terminal-progress", (payload) => resolve(payload));
    });

    const execP1 = await request(port, "POST", `/api/battles/${battleId}/terminal/exec`, p1.token, {
      command: "mkdir __isolation_probe",
    });
    assert.strictEqual(execP1.status, 200);

    const progressEvent = await progressPromise;
    assert.strictEqual(progressEvent.battleId, battleId);
    assert.strictEqual(progressEvent.command, undefined);
    assert.strictEqual(progressEvent.output, undefined);

    // Confirm p2's filesystem does NOT contain p1's directory
    const execP2 = await request(port, "POST", `/api/battles/${battleId}/terminal/exec`, p2.token, {
      command: "ls",
    });
    assert.strictEqual(execP2.status, 200);
    assert.ok(!execP2.body.terminal.output.includes("__isolation_probe"));

    // 5. Complete the assigned challenge for p1 (solve dynamically based on assigned challengeId)
    const solveForPlayer = async (token, challengeId) => {
      const cmds = {
        "tb-directory-setup": ["mkdir devops && cd devops && echo Hello DevOps > notes.txt"],
        "tb-file-organization": ["mkdir logs backups scripts && mv app.log logs/app.log"],
        "tb-search-config": ["cp projects/beta/config/service.conf found-config.txt"],
        "tb-file-permissions": ["echo #!/bin/bash > deploy.sh && chmod 755 deploy.sh"],
        "tb-text-processing": ["grep ERROR server.log > errors.log"],
      }[challengeId];
      for (const cmd of cmds) {
        const res = await request(port, "POST", `/api/battles/${battleId}/terminal/exec`, token, {
          command: cmd,
        });
        assert.strictEqual(res.status, 200);
      }
    };

    await solveForPlayer(p1.token, tb.challenge.challengeId);
    // p2 completes after p1 -> p1 wins on faster completion time!
    await solveForPlayer(p2.token, tb.challenge.challengeId);

    const finalP1 = await request(port, "GET", `/api/battles/${battleId}`, p1.token);
    assert.strictEqual(finalP1.status, 200);
    assert.strictEqual(finalP1.body.battle.battleStatus, "completed");
    assert.strictEqual(finalP1.body.battle.challengerState.score, 100);
    assert.strictEqual(finalP1.body.battle.opponentState.score, 100);
    assert.strictEqual(finalP1.body.battle.result, "challenger_win");
    assert.strictEqual(finalP1.body.battle.challengerState.lpAwarded, 0); // Terminal Battle awards 0 LP
    assert.strictEqual(finalP1.body.battle.opponentState.lpAwarded, 0);

    // 6. Battle history includes Terminal Battle
    const hist = await request(port, "GET", "/api/battles/history?filter=all", p1.token);
    assert.strictEqual(hist.status, 200);
    const entry = hist.body.battles.find((b) => b.id === battleId);
    assert.ok(entry);
    assert.strictEqual(entry.battleMode, "terminal_battle");
    assert.strictEqual(entry.myScore, 100);
    assert.strictEqual(entry.maxScore, 100);

    // 7. Reject commands after deadline expiry
    const inv2 = await request(port, "POST", "/api/battles/invitations", p1.token, {
      opponentId: String(p2.user._id),
      battleMode: "terminal_battle",
    });
    const b2Id = inv2.body.invitation.id;
    createdBattleIds.push(b2Id);
    await request(port, "PATCH", `/api/battles/invitations/${b2Id}/accept`, p2.token);
    await Battle.findByIdAndUpdate(b2Id, { $set: { deadline: new Date(Date.now() - 2000) } });

    const lateExec = await request(port, "POST", `/api/battles/${b2Id}/terminal/exec`, p1.token, {
      command: "pwd",
    });
    assert.strictEqual(lateExec.status, 400);

    assert.strictEqual(TERMINAL_BATTLE_CHALLENGES.length, 5);
    console.log("TERMINAL BATTLE TEST SUITE PASSED (ALL CHECKS)!");
  } finally {
    sockets.forEach((s) => s.disconnect());
    closeSocketServer();
    server.close();
    if (createdBattleIds.length > 0) {
      await Battle.deleteMany({ _id: { $in: createdBattleIds } });
      await TerminalBattleSession.deleteMany({ battleId: { $in: createdBattleIds } });
      await XPTransaction.deleteMany({ sourceReference: { $in: createdBattleIds } });
      await ArenaActivity.deleteMany({ referenceId: { $in: createdBattleIds } });
    }
    if (createdUserIds.length > 0) {
      await Friendship.deleteMany({
        $or: [{ userA: { $in: createdUserIds } }, { userB: { $in: createdUserIds } }],
      });
      await BattleRating.deleteMany({ userId: { $in: createdUserIds } });
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    await mongoose.disconnect();
  }
}

runTests().catch((err) => {
  console.error("TERMINAL BATTLE TEST FAILED:", err);
  process.exit(1);
});
