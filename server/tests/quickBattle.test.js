/**
 * DevOps Arena — Quick Battle Integration, Security & Socket.IO Test Suite
 *
 * Run via: npm --prefix server run test:battle
 */

const assert = require("assert");
const path = require("path");
const http = require("http");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const mongoose = require("mongoose");
const express = require("express");
const jwt = require("jsonwebtoken");
const { io: ioClient } = require("../../web/node_modules/socket.io-client");

const User = require("../src/models/User");
const Friendship = require("../src/models/Friendship");
const Progress = require("../src/models/Progress");
const { Battle } = require("../src/models/Battle");
const BattleSubmission = require("../src/models/BattleSubmission");
const BattleRating = require("../src/models/BattleRating");
const { LearningPointTransaction } = require("../src/models/LearningPointTransaction");
const { ArenaActivity } = require("../src/models/ArenaActivity");
const UserAchievement = require("../src/models/UserAchievement");

const battleRoutes = require("../src/routes/battleRoutes");
const { initSocketServer, closeSocketServer } = require("../src/socket/socketServer");
const {
  selectFrozenBattleQuestions,
} = require("../src/services/battle/questionSelectionService");
const {
  finalizeBattleIfReady,
} = require("../src/services/battle/battleEngineService");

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
        res.on("data", (c) => (raw += c));
        res.on("end", () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(raw) });
          } catch {
            resolve({ status: res.statusCode, body: raw });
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
  process.env.NODE_ENV = "test";
  await mongoose.connect(process.env.MONGODB_URI || process.env.MONGO_URI);

  await Promise.all([
    User.createIndexes(),
    Friendship.createIndexes(),
    Battle.createIndexes(),
    BattleSubmission.createIndexes(),
    BattleRating.createIndexes(),
    LearningPointTransaction.createIndexes(),
  ]);

  const app = express();
  app.use(express.json());
  app.use("/api/battles", battleRoutes);
  const httpServer = http.createServer(app);
  initSocketServer(httpServer);
  await new Promise((resolve) => httpServer.listen(0, resolve));
  const port = httpServer.address().port;

  const ts = Date.now();
  const shortTs = String(ts).slice(-6);
  const createdUserIds = [];
  const createdBattleIds = [];
  const sockets = [];

  async function makeUser(suffix) {
    const u = await User.create({
      name: `QB ${suffix}`,
      email: `qb_${suffix}_${ts}@example.com`,
      username: `qb_${suffix}_${shortTs}`,
      password: "Password123!",
      isEmailVerified: true,
    });
    createdUserIds.push(u._id);
    const token = jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: "1h" });
    return { user: u, token };
  }

  try {
    const p1 = await makeUser("one");
    const p2 = await makeUser("two");
    const stranger = await makeUser("three");

    // Make p1 and p2 accepted friends
    const [uA, uB] = Friendship.sortUserPair(p1.user._id, p2.user._id);
    await Friendship.create({
      userA: uA,
      userB: uB,
      requestedBy: p1.user._id,
      status: "accepted",
    });

    // Seed p1 with git + linux + docker, p2 with git + linux -> shared should be ["git", "linux"]
    await Progress.create([
      {
        userId: p1.user._id,
        pathwayId: "git",
        completedModules: ["git-01", "git-02", "git-03", "git-04", "git-05", "git-06", "git-07"],
      },
      {
        userId: p1.user._id,
        pathwayId: "linux",
        completedModules: ["linux-01", "linux-02", "linux-03", "linux-04", "linux-05", "linux-06"],
      },
      {
        userId: p1.user._id,
        pathwayId: "docker",
        completedModules: ["docker-01"],
      },
      {
        userId: p2.user._id,
        pathwayId: "git",
        completedModules: ["git-01", "git-02", "git-03", "git-04", "git-05", "git-06", "git-07"],
      },
      {
        userId: p2.user._id,
        pathwayId: "linux",
        completedModules: ["linux-01"],
      },
    ]);

    // 1. Question Selection Engine: General DevOps fallback + 10 questions (3E/4M/3H)
    const fallbackQs = selectFrozenBattleQuestions(["general_devops"]);
    assert.strictEqual(fallbackQs.length, 10);
    assert.strictEqual(fallbackQs.filter((q) => q.difficulty === "easy").length, 3);
    assert.strictEqual(fallbackQs.filter((q) => q.difficulty === "medium").length, 4);
    assert.strictEqual(fallbackQs.filter((q) => q.difficulty === "hard").length, 3);

    // 2. Socket.IO authentication rejects missing token
    await new Promise((resolve) => {
      const badSock = ioClient(`http://127.0.0.1:${port}`, {
        transports: ["websocket"],
        reconnection: false,
      });
      badSock.on("connect_error", (err) => {
        assert.ok(err.message.includes("Authentication"));
        badSock.close();
        resolve();
      });
    });

    // Connect authenticated sockets for p1 and p2
    const connectSocket = (token) =>
      new Promise((resolve, reject) => {
        const s = ioClient(`http://127.0.0.1:${port}`, {
          auth: { token },
          transports: ["websocket"],
          reconnection: false,
        });
        s.on("connect", () => {
          sockets.push(s);
          resolve(s);
        });
        s.on("connect_error", reject);
      });

    const [s1, s2] = await Promise.all([connectSocket(p1.token), connectSocket(p2.token)]);

    // 3. Invitation validation: self-challenge & non-friend blocked
    const selfRes = await request(port, "POST", "/api/battles/invitations", p1.token, {
      opponentId: String(p1.user._id),
    });
    assert.strictEqual(selfRes.status, 400);

    const nonFriendRes = await request(port, "POST", "/api/battles/invitations", p1.token, {
      opponentId: String(stranger.user._id),
    });
    assert.strictEqual(nonFriendRes.status, 403);

    // 4. Send invitation & verify real-time socket delivery + duplicate prevention
    const invitePromise = new Promise((resolve) => {
      s2.once("battle:invitation", (payload) => resolve(payload));
    });

    const invRes = await request(port, "POST", "/api/battles/invitations", p1.token, {
      opponentId: String(p2.user._id),
    });
    assert.strictEqual(invRes.status, 201);
    const invId = invRes.body.invitation.id;
    createdBattleIds.push(invId);
    assert.deepStrictEqual(invRes.body.invitation.eligibleModules, ["git", "linux"]);

    const sockInvite = await invitePromise;
    assert.strictEqual(sockInvite.id, invId);

    // Duplicate invitation blocked
    const dupInv = await request(port, "POST", "/api/battles/invitations", p1.token, {
      opponentId: String(p2.user._id),
    });
    assert.strictEqual(dupInv.status, 409);

    // Challenger cannot accept own invitation
    const selfAccept = await request(
      port,
      "PATCH",
      `/api/battles/invitations/${invId}/accept`,
      p1.token
    );
    assert.strictEqual(selfAccept.status, 403);

    // 5. Decline & Expired invitation checks
    const decRes = await request(
      port,
      "PATCH",
      `/api/battles/invitations/${invId}/decline`,
      p2.token
    );
    assert.strictEqual(decRes.status, 200);

    // Send a second invitation and force expiry
    const expInvRes = await request(port, "POST", "/api/battles/invitations", p1.token, {
      opponentId: String(p2.user._id),
    });
    assert.strictEqual(expInvRes.status, 201);
    const expId = expInvRes.body.invitation.id;
    createdBattleIds.push(expId);
    await Battle.updateOne({ _id: expId }, { $set: { expiresAt: new Date(Date.now() - 1000) } });

    const expAccept = await request(
      port,
      "PATCH",
      `/api/battles/invitations/${expId}/accept`,
      p2.token
    );
    assert.strictEqual(expAccept.status, 400);

    // 6. Send live invitation & accept -> freezes 10 questions (3E/4M/3H) & strips answer keys
    const liveInv = await request(port, "POST", "/api/battles/invitations", p1.token, {
      opponentId: String(p2.user._id),
    });
    assert.strictEqual(liveInv.status, 201);
    const battleId = liveInv.body.invitation.id;
    createdBattleIds.push(battleId);

    const acceptRes = await request(
      port,
      "PATCH",
      `/api/battles/invitations/${battleId}/accept`,
      p2.token
    );
    assert.strictEqual(acceptRes.status, 200);
    const battleForP2 = acceptRes.body.battle;
    assert.strictEqual(battleForP2.durationSeconds, 90);
    const deadlineDiffMs =
      new Date(battleForP2.deadline).getTime() - new Date(battleForP2.startTime).getTime();
    assert.strictEqual(deadlineDiffMs, 90000);
    assert.strictEqual(battleForP2.questions.length, 10);
    assert.strictEqual(battleForP2.questions.filter((q) => q.difficulty === "easy").length, 3);
    assert.strictEqual(battleForP2.questions.filter((q) => q.difficulty === "medium").length, 4);
    assert.strictEqual(battleForP2.questions.filter((q) => q.difficulty === "hard").length, 3);
    // No answer key leakage while active!
    assert.strictEqual(battleForP2.questions[0].correctOption, undefined);
    assert.strictEqual(battleForP2.questions[0].explanation, undefined);

    // Reconnection test via socket battle:join (both players join battle room)
    const [reconnectAck, p2JoinAck] = await Promise.all([
      new Promise((resolve) => {
        s1.emit("battle:join", { battleId }, (ack) => resolve(ack));
      }),
      new Promise((resolve) => {
        s2.emit("battle:join", { battleId }, (ack) => resolve(ack));
      }),
    ]);
    assert.strictEqual(reconnectAck.ok, true);
    assert.strictEqual(p2JoinAck.ok, true);
    assert.deepStrictEqual(
      reconnectAck.state.questions.map((q) => q.questionId),
      battleForP2.questions.map((q) => q.questionId)
    );

    // Stranger cannot view or submit
    const strangerGet = await request(port, "GET", `/api/battles/${battleId}`, stranger.token);
    assert.strictEqual(strangerGet.status, 403);
    const strangerPost = await request(
      port,
      "POST",
      `/api/battles/${battleId}/answer`,
      stranger.token,
      { questionId: battleForP2.questions[0].questionId, selectedOption: 0 }
    );
    assert.strictEqual(strangerPost.status, 403);

    // Read frozen answer keys from DB only for test verification
    const rawBattle = await Battle.findById(battleId).lean();

    // 7. Submit answers: p1 gets 8/10 (80 pts), p2 gets 5/10 (50 pts) + live score socket + duplicate check
    const liveScorePromise = new Promise((resolve) => {
      s2.once("battle:answer-submitted", (payload) => resolve(payload));
    });

    const firstQ = rawBattle.questions[0];
    const subStart = Date.now();
    const sub1 = await request(port, "POST", `/api/battles/${battleId}/answer`, p1.token, {
      questionId: firstQ.questionId,
      selectedOption: firstQ.correctOption,
    });
    const subClientMs = Date.now() - subStart;
    console.log(
      `[Timing] POST /answer: client=${subClientMs}ms, server=${sub1.body.serverDurationMs}ms`
    );
    assert.strictEqual(sub1.status, 200);
    assert.strictEqual(sub1.body.submission.currentScore, 1);

    const liveScoreEvent = await liveScorePromise;
    assert.strictEqual(liveScoreEvent.battleId, battleId);
    assert.strictEqual(liveScoreEvent.challengerState.score, 1);
    assert.strictEqual(liveScoreEvent.selectedOption, undefined);

    // Duplicate submission prevented
    const dupSub = await request(port, "POST", `/api/battles/${battleId}/answer`, p1.token, {
      questionId: firstQ.questionId,
      selectedOption: (firstQ.correctOption + 1) % 4,
    });
    assert.strictEqual(dupSub.status, 409);

    // Invalid option rejected safely without locking the question
    const badOpt = await request(port, "POST", `/api/battles/${battleId}/answer`, p1.token, {
      questionId: rawBattle.questions[1].questionId,
      selectedOption: 9,
    });
    assert.strictEqual(badOpt.status, 400);

    // Refresh restores submitted state (Q1 submitted, Q2 unanswered)
    const refreshState = await request(port, "GET", `/api/battles/${battleId}`, p1.token);
    assert.strictEqual(refreshState.status, 200);
    assert.strictEqual(refreshState.body.battle.questions[0].mySubmitted, true);
    assert.strictEqual(refreshState.body.battle.questions[1].mySubmitted, false);

    // p1 completes remaining 9 questions (7 more correct, 2 wrong -> 8/10)
    let lastP1Res = null;
    for (let i = 1; i < 10; i++) {
      const q = rawBattle.questions[i];
      const pick = i < 8 ? q.correctOption : (q.correctOption + 1) % 4;
      const r = await request(port, "POST", `/api/battles/${battleId}/answer`, p1.token, {
        questionId: q.questionId,
        selectedOption: pick,
      });
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.body.submission.answeredCount, i + 1);
      lastP1Res = r.body.submission;
    }
    assert.strictEqual(lastP1Res.playerCompleted, true);
    assert.strictEqual(lastP1Res.battleCompleted, false);
    assert.ok(lastP1Res.challengerState.completedAt);

    // p1 finished independently; battle still active until p2 finishes
    const midState = await request(port, "GET", `/api/battles/${battleId}`, p1.token);
    assert.strictEqual(midState.body.battle.battleStatus, "active");
    assert.strictEqual(midState.body.battle.questions[0].correctOption, undefined);

    // p2 completes all 10 questions (5 correct, 3 wrong, 2 skipped -> 50 pts)
    for (let i = 0; i < 10; i++) {
      const q = rawBattle.questions[i];
      const pick =
        i < 5 ? q.correctOption : i < 8 ? (q.correctOption + 1) % 4 : null;
      const r = await request(port, "POST", `/api/battles/${battleId}/answer`, p2.token, {
        questionId: q.questionId,
        selectedOption: pick,
      });
      assert.strictEqual(r.status, 200);
    }

    // 8. Concurrent finalization check -> rewards & ratings processed exactly once
    await Promise.all([
      finalizeBattleIfReady(battleId),
      finalizeBattleIfReady(battleId),
    ]);

    const finalP1 = await request(port, "GET", `/api/battles/${battleId}`, p1.token);
    assert.strictEqual(finalP1.status, 200);
    const fb = finalP1.body.battle;
    assert.strictEqual(fb.battleStatus, "completed");
    assert.strictEqual(fb.result, "challenger_win");
    assert.strictEqual(fb.winnerId, String(p1.user._id));
    assert.strictEqual(fb.challengerState.score, 8);
    assert.strictEqual(fb.opponentState.score, 5);
    assert.strictEqual(fb.challengerState.lpAwarded, 10); // +10 LP for Quick Battle win
    assert.strictEqual(fb.opponentState.lpAwarded, 0); // 0 LP for loss
    assert.ok(fb.challengerState.ratingDelta > 0);
    assert.ok(fb.opponentState.ratingDelta < 0);
    // Answer review now reveals correctOption & explanation
    assert.strictEqual(fb.questions[0].correctOption, firstQ.correctOption);

    // Verify no duplicate LP transactions exist
    const p1LpTxs = await LearningPointTransaction.find({
      userId: p1.user._id,
      referenceId: battleId,
    }).lean();
    assert.strictEqual(p1LpTxs.length, 1); // win only
    assert.strictEqual(p1LpTxs[0].amount, 10);
    const p2LpTxs = await LearningPointTransaction.find({
      userId: p2.user._id,
      referenceId: battleId,
    }).lean();
    assert.strictEqual(p2LpTxs.length, 0); // loser earns 0 LP

    // 9. Deadline enforcement check
    const invDeadline = await request(port, "POST", "/api/battles/invitations", p1.token, {
      opponentId: String(p2.user._id),
    });
    assert.strictEqual(invDeadline.status, 201);
    const dId = invDeadline.body.invitation.id;
    createdBattleIds.push(dId);
    await request(port, "PATCH", `/api/battles/invitations/${dId}/accept`, p2.token);
    await Battle.updateOne(
      { _id: dId },
      { $set: { deadline: new Date(Date.now() - 2000) } }
    );
    const lateSub = await request(port, "POST", `/api/battles/${dId}/answer`, p1.token, {
      questionId: rawBattle.questions[0].questionId,
      selectedOption: 0,
    });
    assert.strictEqual(lateSub.status, 400);

    // 10. Battle History filtering
    const p1Wins = await request(port, "GET", "/api/battles/history?filter=wins", p1.token);
    assert.strictEqual(p1Wins.status, 200);
    assert.ok(p1Wins.body.battles.some((b) => b.id === battleId && b.outcome === "win"));

    const p2Losses = await request(port, "GET", "/api/battles/history?filter=losses", p2.token);
    assert.strictEqual(p2Losses.status, 200);
    assert.ok(p2Losses.body.battles.some((b) => b.id === battleId && b.outcome === "loss"));

    console.log("QUICK BATTLE TEST SUITE PASSED (10/10 CHECKS)!");
  } finally {
    sockets.forEach((s) => s.close());
    closeSocketServer();
    await Promise.all([
      BattleSubmission.deleteMany({ battleId: { $in: createdBattleIds } }),
      Battle.deleteMany({ _id: { $in: createdBattleIds } }),
      BattleRating.deleteMany({ userId: { $in: createdUserIds } }),
      Friendship.deleteMany({
        $or: [{ userA: { $in: createdUserIds } }, { userB: { $in: createdUserIds } }],
      }),
      Progress.deleteMany({ userId: { $in: createdUserIds } }),
      LearningPointTransaction.deleteMany({ userId: { $in: createdUserIds } }),
      ArenaActivity.deleteMany({ userId: { $in: createdUserIds } }),
      UserAchievement.deleteMany({ userId: { $in: createdUserIds } }),
      User.deleteMany({ _id: { $in: createdUserIds } }),
    ]);
    httpServer.close();
    await mongoose.disconnect();
  }
})();
