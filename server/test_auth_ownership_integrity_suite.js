/**
 * Phase 5 — Authentication, User Ownership (IDOR/BOLA), & Progress Integrity Regression Suite
 *
 * Uses isolated Mongoose mocks with real Express routers + middleware + controllers
 * and asserts both HTTP status codes and zero unauthorized DB mutations.
 */
process.env.JWT_SECRET = process.env.JWT_SECRET || "phase5-auth-ownership-test-secret";
process.env.NODE_ENV = "test";

const assert = require("assert");
const http = require("http");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("./src/models/User");
const OtpVerification = require("./src/models/OtpVerification");
const Progress = require("./src/models/Progress");
const QuizProgress = require("./src/models/QuizProgress");
const QuizAttempt = require("./src/models/QuizAttempt");
const Activity = require("./src/models/Activity");
const AssignmentProgress = require("./src/models/AssignmentProgress");
const DeviceToken = require("./src/models/DeviceToken");
const { NotificationPreference } = require("./src/models/NotificationPreference");
const { NotificationRecord } = require("./src/models/NotificationRecord");
const Friendship = require("./src/models/Friendship");
const Block = require("./src/models/Block");
const { Battle } = require("./src/models/Battle");
const Achievement = require("./src/models/Achievement");
const UserAchievement = require("./src/models/UserAchievement");
const { XPTransaction } = require("./src/models/XPTransaction");
const { ArenaActivity } = require("./src/models/ArenaActivity");
const emailService = require("./src/utils/emailService");

// Ensure authController binds our stubbed sendOtpEmail when required fresh or via require cache
const origSendOtpEmail = emailService.sendOtpEmail;

const authRoutes = require("./src/routes/authRoutes");
const progressRoutes = require("./src/routes/progressRoutes");
const quizRoutes = require("./src/routes/quizRoutes");
const assignmentRoutes = require("./src/routes/assignmentRoutes");
const notificationRoutes = require("./src/routes/notificationRoutes");
const friendsRoutes = require("./src/routes/friendsRoutes");
const arenaRoutes = require("./src/routes/arenaRoutes");
const battleRoutes = require("./src/routes/battleRoutes");
const activityRoutes = require("./src/routes/activityRoutes");
const { awardXpForEvent } = require("./src/services/arenaService");
const { initSocketServer } = require("./src/socket/socketServer");

function httpReq(port, method, urlPath, token, body) {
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

function wrapQuery(val) {
  return {
    _v: val,
    select() {
      return this;
    },
    sort() {
      return this;
    },
    skip() {
      return this;
    },
    limit() {
      return this;
    },
    populate() {
      return this;
    },
    lean() {
      return Promise.resolve(this._v);
    },
    then(resolve, reject) {
      return Promise.resolve(this._v).then(resolve, reject);
    },
  };
}

async function runTests() {
  console.log("=== RUNNING PHASE 5 AUTH, OWNERSHIP & INTEGRITY TESTS ===");

  const userAId = new mongoose.Types.ObjectId();
  const userBId = new mongoose.Types.ObjectId();
  const userCId = new mongoose.Types.ObjectId();
  const unverifiedId = new mongoose.Types.ObjectId();

  const usersMap = {
    [String(userAId)]: {
      _id: userAId,
      name: "Alice Learner",
      email: "alice@example.com",
      role: "student",
      username: "alice_dev",
      friendId: "DEV-ALICE1",
      bio: "Learning DevOps",
      isEmailVerified: true,
      authProvider: "local",
      privacy: {
        showLearningProgress: true,
        showStreaksAndAchievements: true,
        showArenaActivity: true,
      },
      arena: { totalXp: 100, level: 1, league: "Bronze" },
      async save() {
        return this;
      },
    },
    [String(userBId)]: {
      _id: userBId,
      name: "Bob Private",
      email: "bob@example.com",
      role: "student",
      username: "bob_dev",
      friendId: "DEV-BOB222",
      bio: "Secretive",
      isEmailVerified: true,
      authProvider: "local",
      privacy: {
        showLearningProgress: false,
        showStreaksAndAchievements: false,
        showArenaActivity: false,
      },
      arena: { totalXp: 500, level: 3, league: "Silver" },
      async save() {
        return this;
      },
    },
    [String(userCId)]: {
      _id: userCId,
      name: "Charlie Intruder",
      email: "charlie@example.com",
      role: "student",
      username: "charlie_dev",
      friendId: "DEV-CHAR33",
      isEmailVerified: true,
      authProvider: "local",
      privacy: {
        showLearningProgress: true,
        showStreaksAndAchievements: true,
        showArenaActivity: true,
      },
      arena: { totalXp: 50, level: 1, league: "Bronze" },
      async save() {
        return this;
      },
    },
    [String(unverifiedId)]: {
      _id: unverifiedId,
      name: "Unverified",
      email: "unverified@example.com",
      role: "student",
      friendId: "DEV-UNVER4",
      isEmailVerified: false,
      authProvider: "local",
    },
  };

  // State tracking for DB mutation assertions
  const progressStore = {
    [`${userAId}:git`]: {
      userId: userAId,
      pathwayId: "git",
      completedModules: [],
      lastUpdated: new Date(),
      async save() {
        return this;
      },
    },
    [`${userBId}:git`]: {
      userId: userBId,
      pathwayId: "git",
      completedModules: ["git-01", "git-02", "git-03", "git-04", "git-05", "git-06", "git-07"],
      lastUpdated: new Date(),
      async save() {
        return this;
      },
    },
  };
  const notifBId = new mongoose.Types.ObjectId();
  const notificationRecords = [
    { _id: notifBId, userId: userBId, readAt: null },
  ];
  const pendingReqABId = new mongoose.Types.ObjectId();
  const [pairAB_A, pairAB_B] = [userAId, userBId].sort((x, y) =>
    String(x).localeCompare(String(y))
  );
  const friendships = [
    {
      _id: pendingReqABId,
      userA: pairAB_A,
      userB: pairAB_B,
      requestedBy: userAId,
      status: "pending",
    },
  ];
  const blocks = [{ blocker: userBId, blocked: userAId }]; // Bob blocked Alice
  const battleABId = new mongoose.Types.ObjectId();
  const battles = [
    {
      _id: battleABId,
      challenger: userAId,
      opponent: userBId,
      battleMode: "quick_battle",
      invitationStatus: "pending",
      battleStatus: "pending",
      questions: [],
      challengerState: {},
      opponentState: {},
    },
  ];
  const xpKeys = new Set();
  const createdActivities = [];
  const createdQuizAttempts = [];
  let userFindByIdCalls = 0;

  // Save originals
  const saved = {
    UserFindById: User.findById,
    UserFindByIdAndUpdate: User.findByIdAndUpdate,
    UserUpdateOne: User.updateOne,
    UserFindOne: User.findOne,
    UserFind: User.find,
    UserCreate: User.create,
    UserExists: User.exists,
    OtpFindOne: OtpVerification.findOne,
    OtpUpdateOne: OtpVerification.updateOne,
    OtpUpdateMany: OtpVerification.updateMany,
    OtpCreate: OtpVerification.create,
    ProgressFindOne: Progress.findOne,
    ProgressFind: Progress.find,
    ProgressCreate: Progress.create,
    QuizProgressFindOne: QuizProgress.findOne,
    QuizProgressFind: QuizProgress.find,
    QuizAttemptFindOne: QuizAttempt.findOne,
    QuizAttemptCreate: QuizAttempt.create,
    ActivityFind: Activity.find,
    ActivityAggregate: Activity.aggregate,
    ActivityFindOne: Activity.findOne,
    ActivityCreate: Activity.create,
    ActivitySave: Activity.prototype.save,
    AsgnFind: AssignmentProgress.find,
    AsgnFindOne: AssignmentProgress.findOne,
    AsgnCount: AssignmentProgress.countDocuments,
    NotifPrefFindOne: NotificationPreference.findOne,
    NotifPrefFindOneAndUpdate: NotificationPreference.findOneAndUpdate,
    NotifRecFindOneAndUpdate: NotificationRecord.findOneAndUpdate,
    NotifRecUpdateMany: NotificationRecord.updateMany,
    NotifRecCount: NotificationRecord.countDocuments,
    NotifRecFind: NotificationRecord.find,
    FriendFind: Friendship.find,
    FriendFindOne: Friendship.findOne,
    FriendFindById: Friendship.findById,
    FriendFindOneAndUpdate: Friendship.findOneAndUpdate,
    BlockFind: Block.find,
    BlockExists: Block.exists,
    BlockFindOne: Block.findOne,
    BattleFind: Battle.find,
    BattleFindOne: Battle.findOne,
    BattleFindById: Battle.findById,
    BattleUpdateMany: Battle.updateMany,
    BattleFindOneAndUpdate: Battle.findOneAndUpdate,
    AchFind: Achievement.find,
    AchFindOneAndUpdate: Achievement.findOneAndUpdate,
    UserAchFind: UserAchievement.find,
    XpCount: XPTransaction.countDocuments,
    XpCreate: XPTransaction.create,
    ArenaActFind: ArenaActivity.find,
    ArenaActCreate: ArenaActivity.create,
    ArenaActCount: ArenaActivity.countDocuments,
  };

  let server;
  try {
    User.findById = (id) => {
      userFindByIdCalls += 1;
      return wrapQuery(usersMap[String(id)] || null);
    };
    User.findByIdAndUpdate = async (id, update) => {
      const u = usersMap[String(id)];
      if (!u) return null;
      if (update?.$inc?.["arena.totalXp"]) {
        u.arena.totalXp = (u.arena.totalXp || 0) + update.$inc["arena.totalXp"];
      }
      return u;
    };
    User.updateOne = async (filter, update) => {
      const u = usersMap[String(filter._id)];
      if (u && update?.$set) {
        if (update.$set["arena.level"] !== undefined) u.arena.level = update.$set["arena.level"];
        if (update.$set["arena.league"] !== undefined) u.arena.league = update.$set["arena.league"];
      }
      return { modifiedCount: u ? 1 : 0 };
    };
    User.findOne = (query) => {
      const found = Object.values(usersMap).find(
        (u) =>
          (query.email && u.email === query.email) ||
          (query.username && u.username === query.username) ||
          (query.friendId && u.friendId === query.friendId)
      );
      return wrapQuery(found || null);
    };
    User.find = (query) => {
      const ids = query?._id?.$in ? query._id.$in.map(String) : null;
      const list = Object.values(usersMap).filter((u) => !ids || ids.includes(String(u._id)));
      return wrapQuery(list);
    };
    User.exists = async (q) => Boolean(Object.values(usersMap).find((u) => u.email === q.email));
    User.create = async (doc) => ({ _id: new mongoose.Types.ObjectId(), ...doc });
    OtpVerification.findOne = () => wrapQuery(null);
    OtpVerification.updateOne = async () => ({ modifiedCount: 1 });
    OtpVerification.updateMany = async () => ({ modifiedCount: 0 });
    OtpVerification.create = async (doc) => ({ _id: new mongoose.Types.ObjectId(), ...doc });

    Progress.findOne = async ({ userId, pathwayId }) =>
      progressStore[`${userId}:${pathwayId}`] || null;
    Progress.find = ({ userId }) =>
      wrapQuery(
        Object.values(progressStore).filter((p) => String(p.userId) === String(userId))
      );
    Progress.create = async ({ userId, pathwayId, completedModules }) => {
      const doc = {
        userId,
        pathwayId,
        completedModules: [...completedModules],
        lastUpdated: new Date(),
        async save() {
          return this;
        },
      };
      progressStore[`${userId}:${pathwayId}`] = doc;
      return doc;
    };

    QuizProgress.findOne = async () => null;
    QuizProgress.find = () => wrapQuery([]);
    QuizAttempt.findOne = () => wrapQuery(null);
    QuizAttempt.create = async (doc) => {
      createdQuizAttempts.push(doc);
      return { _id: new mongoose.Types.ObjectId(), ...doc };
    };

    Activity.find = () => wrapQuery([]);
    Activity.aggregate = async () => [];
    Activity.findOne = () => wrapQuery(null);
    Activity.create = async (doc) => {
      createdActivities.push(doc);
      return doc;
    };
    Activity.prototype.save = async function () {
      createdActivities.push(this);
      return this;
    };

    AssignmentProgress.find = () => wrapQuery([]);
    AssignmentProgress.findOne = async () => null;
    AssignmentProgress.countDocuments = async () => 0;

    NotificationPreference.findOne = () =>
      wrapQuery({
        userId: userAId,
        pushEnabled: true,
        timezone: "UTC",
        async save() {
          return this;
        },
      });
    NotificationPreference.findOneAndUpdate = async (filter) => ({
      userId: filter.userId,
      pushEnabled: true,
    });
    NotificationRecord.findOneAndUpdate = async (filter, update) => {
      const rec = notificationRecords.find(
        (r) => String(r._id) === String(filter._id) && String(r.userId) === String(filter.userId)
      );
      if (!rec) return null;
      rec.readAt = update.$set.readAt;
      return rec;
    };
    NotificationRecord.updateMany = async () => ({ modifiedCount: 0 });
    NotificationRecord.countDocuments = async () => 0;
    NotificationRecord.find = () => wrapQuery([]);

    Friendship.find = () => wrapQuery([]);
    Friendship.findOne = () => wrapQuery(null);
    Friendship.findById = async (id) =>
      friendships.find((f) => String(f._id) === String(id)) || null;
    Friendship.findOneAndUpdate = async () => null;

    Block.find = (q) =>
      wrapQuery(
        blocks.filter(
          (b) =>
            (q.blocker && String(b.blocker) === String(q.blocker)) ||
            (q.blocked && String(b.blocked) === String(q.blocked))
        )
      );
    Block.exists = async (q) =>
      Boolean(
        blocks.find(
          (b) => String(b.blocker) === String(q.blocker) && String(b.blocked) === String(q.blocked)
        )
      );
    Block.findOne = () => wrapQuery(null);

    Battle.find = () => wrapQuery([]);
    Battle.findOne = () => wrapQuery(null);
    Battle.findById = (id) =>
      wrapQuery(battles.find((b) => String(b._id) === String(id)) || null);
    Battle.updateMany = async () => ({ modifiedCount: 0 });
    Battle.findOneAndUpdate = async () => null;

    Achievement.find = () => wrapQuery([]);
    Achievement.findOneAndUpdate = async (q, u) => ({ _id: new mongoose.Types.ObjectId(), ...q });
    UserAchievement.find = () => wrapQuery([]);
    XPTransaction.countDocuments = async () => 0;
    XPTransaction.create = async (doc) => {
      if (xpKeys.has(doc.idempotencyKey)) {
        const err = new Error("E11000 duplicate key error");
        err.code = 11000;
        throw err;
      }
      xpKeys.add(doc.idempotencyKey);
      return doc;
    };
    ArenaActivity.find = () => wrapQuery([]);
    ArenaActivity.countDocuments = async () => 0;
    ArenaActivity.create = async (doc) => doc;

    const app = express();
    app.use(express.json());
    app.use("/api/auth", authRoutes);
    app.use("/api/progress", progressRoutes);
    app.use("/api/quiz", quizRoutes);
    app.use("/api/assignments", assignmentRoutes);
    app.use("/api/notifications", notificationRoutes);
    app.use("/api/friends", friendsRoutes);
    app.use("/api/arena", arenaRoutes);
    app.use("/api/battles", battleRoutes);
    app.use("/api/activity", activityRoutes);

    server = http.createServer(app);
    const io = initSocketServer(server);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = server.address().port;

    const tokenA = jwt.sign({ id: String(userAId) }, process.env.JWT_SECRET, {
      algorithm: "HS256",
      expiresIn: "1h",
    });
    const tokenB = jwt.sign({ id: String(userBId) }, process.env.JWT_SECRET, {
      algorithm: "HS256",
      expiresIn: "1h",
    });
    const tokenC = jwt.sign({ id: String(userCId) }, process.env.JWT_SECRET, {
      algorithm: "HS256",
      expiresIn: "1h",
    });
    const tokenUnverified = jwt.sign({ id: String(unverifiedId) }, process.env.JWT_SECRET, {
      algorithm: "HS256",
      expiresIn: "1h",
    });
    const expiredToken = jwt.sign({ id: String(userAId) }, process.env.JWT_SECRET, {
      algorithm: "HS256",
      expiresIn: -10,
    });
    const hs384Token = jwt.sign({ id: String(userAId) }, process.env.JWT_SECRET, {
      algorithm: "HS384",
      expiresIn: "1h",
    });
    const malformedClaimToken = jwt.sign(
      { id: "not-a-valid-object-id" },
      process.env.JWT_SECRET,
      { algorithm: "HS256", expiresIn: "1h" }
    );

    // 1. Missing / invalid / expired / unverified / HS384 / malformed-claim JWT checks
    const protectedEndpoints = [
      ["GET", "/api/progress/git"],
      ["GET", "/api/progress/pathways/status"],
      ["GET", "/api/quiz/git"],
      ["GET", "/api/assignments/git/git-assignment-01"],
      ["GET", "/api/notifications/preferences"],
      ["GET", "/api/arena/dashboard"],
      ["GET", "/api/friends/me"],
      ["GET", "/api/battles/invitations"],
      ["GET", "/api/activity"],
    ];

    for (const [method, path] of protectedEndpoints) {
      const noTok = await httpReq(port, method, path, null);
      assert.strictEqual(noTok.status, 401, `${path} without token must return 401`);

      const badTok = await httpReq(port, method, path, "invalid.jwt.token");
      assert.strictEqual(badTok.status, 401, `${path} with invalid token must return 401`);

      const expTok = await httpReq(port, method, path, expiredToken);
      assert.strictEqual(expTok.status, 401, `${path} with expired token must return 401`);

      const unver = await httpReq(port, method, path, tokenUnverified);
      assert.strictEqual(unver.status, 403, `${path} with unverified user must return 403`);
    }

    const callsBeforeAlgCheck = userFindByIdCalls;
    const algConfRes = await httpReq(port, "GET", "/api/progress/git", hs384Token);
    assert.strictEqual(algConfRes.status, 401, "HS384 token must be rejected when pinned to HS256");
    const badIdClaimRes = await httpReq(port, "GET", "/api/progress/git", malformedClaimToken);
    assert.strictEqual(badIdClaimRes.status, 401, "Malformed decoded.id token must return 401");
    assert.strictEqual(
      userFindByIdCalls,
      callsBeforeAlgCheck,
      "Rejected HS384 / malformed-claim tokens must never hit User.findById"
    );

    // 2. Socket.IO handshake middleware checks
    const runSocketMiddleware = (rawToken) =>
      new Promise((resolve) => {
        const fakeSocket = {
          handshake: { auth: rawToken ? { token: rawToken } : {}, headers: {} },
        };
        const fns = io._fns || io.of("/")._fns;
        fns[0](fakeSocket, (err) => resolve({ err, socket: fakeSocket }));
      });
    const sockNoTok = await runSocketMiddleware(null);
    assert(sockNoTok.err, "Socket without token must fail auth");
    const sockHs384 = await runSocketMiddleware(hs384Token);
    assert(sockHs384.err, "Socket HS384 token must fail auth");
    const sockBadId = await runSocketMiddleware(malformedClaimToken);
    assert(sockBadId.err, "Socket malformed decoded.id token must fail auth");
    const sockOk = await runSocketMiddleware(tokenA);
    assert.strictEqual(sockOk.err, undefined, "Socket valid HS256 token must pass");
    assert.strictEqual(sockOk.socket.user.id, String(userAId));

    // 3. Profile update mass-assignment & spoofing resistance
    const spoofProfile = await httpReq(port, "PUT", "/api/auth/profile", tokenA, {
      name: "Alice Renamed",
      role: "admin",
      isEmailVerified: false,
      arena: { totalXp: 99999, level: 99 },
      friendId: "DEV-HACKED",
    });
    assert.strictEqual(spoofProfile.status, 200);
    assert.strictEqual(usersMap[String(userAId)].role, "student", "Role cannot be escalated via profile");
    assert.strictEqual(usersMap[String(userAId)].arena.totalXp, 100, "XP cannot be inflated via profile");
    assert.strictEqual(usersMap[String(userAId)].isEmailVerified, true);
    assert.strictEqual(usersMap[String(userAId)].friendId, "DEV-ALICE1");

    // 4. Client-supplied userId in progress/activity ignored (always uses req.user._id)
    const bobInitialModules = [...progressStore[`${userBId}:git`].completedModules];
    const spoofProgress = await httpReq(port, "POST", "/api/progress/git/toggle", tokenA, {
      moduleId: "git-01",
      userId: String(userBId),
    });
    assert.strictEqual(spoofProgress.status, 200);
    assert.deepStrictEqual(progressStore[`${userAId}:git`].completedModules, ["git-01"]);
    assert.deepStrictEqual(
      progressStore[`${userBId}:git`].completedModules,
      bobInitialModules,
      "User B progress must not be modified when User A supplies userId=userBId"
    );

    // Locked pathway toggle / Fast-Track / assignment blocked with 403 & zero writes
    const actBeforeLock = createdActivities.length;
    const lockedLinuxToggle = await httpReq(port, "POST", "/api/progress/linux/toggle", tokenA, {
      moduleId: "linux-01",
    });
    assert.strictEqual(lockedLinuxToggle.status, 403);
    const lockedAsgn = await httpReq(port, "GET", "/api/assignments/linux/linux-assignment-01", tokenA);
    assert.strictEqual(lockedAsgn.status, 403);
    assert.strictEqual(createdActivities.length, actBeforeLock);

    // 5. Cross-user Quiz attemptToken binding
    const userBFastTrack = await httpReq(port, "GET", "/api/quiz/git/fast-track", tokenB);
    assert.strictEqual(userBFastTrack.status, 200);
    const stolenAnswers = {};
    for (const q of userBFastTrack.json.questions) stolenAnswers[q.id] = 0;

    const attemptsBeforeCross = createdQuizAttempts.length;
    const crossUserSubmit = await httpReq(port, "POST", "/api/quiz/git/fast-track", tokenA, {
      attemptToken: userBFastTrack.json.attemptToken,
      answers: stolenAnswers,
    });
    assert.strictEqual(crossUserSubmit.status, 400);
    assert.strictEqual(crossUserSubmit.json.code, "QUIZ_SESSION_EXPIRED");
    assert.strictEqual(createdQuizAttempts.length, attemptsBeforeCross, "No QuizAttempt saved on stolen token");

    // 6. Notification IDOR + malformed ID CastError prevention + dev-test 403
    const crossNotifRead = await httpReq(
      port,
      "PATCH",
      `/api/notifications/history/${notifBId}/read`,
      tokenA
    );
    assert.strictEqual(crossNotifRead.status, 404);
    assert.strictEqual(notificationRecords[0].readAt, null, "User B notification must stay unread");

    const badNotifId = await httpReq(
      port,
      "PATCH",
      "/api/notifications/history/not-an-objectid/read",
      tokenA
    );
    assert.strictEqual(badNotifId.status, 400, "Malformed notification ID must return 400, not 500");

    const devEndpointRes = await httpReq(port, "POST", "/api/notifications/dev/test-send", tokenA, {
      type: "streak_at_risk",
    });
    assert.strictEqual(devEndpointRes.status, 403, "Non-dev student must get 403 on dev test endpoint");

    // 7. Friend request IDOR (User C cannot accept or cancel A->B request)
    const acceptByC = await httpReq(
      port,
      "PATCH",
      `/api/friends/requests/${pendingReqABId}/accept`,
      tokenC
    );
    assert.strictEqual(acceptByC.status, 403);
    assert.strictEqual(friendships[0].status, "pending");

    const cancelByC = await httpReq(
      port,
      "DELETE",
      `/api/friends/requests/${pendingReqABId}`,
      tokenC
    );
    assert.strictEqual(cancelByC.status, 403);
    assert.strictEqual(friendships[0].status, "pending");

    // 8. Block & Privacy enforcement across Friends & Arena profiles
    // Bob (userB) blocked Alice (userA) -> Alice gets 403 on both profile endpoints
    const blockedFriendProfile = await httpReq(port, "GET", `/api/friends/users/${userBId}`, tokenA);
    assert.strictEqual(blockedFriendProfile.status, 403);
    const blockedArenaProfile = await httpReq(port, "GET", `/api/arena/profile/${userBId}`, tokenA);
    assert.strictEqual(blockedArenaProfile.status, 403);

    // Charlie (unblocked) views Bob (privacy false) -> learningProgress, stats/streak/achievements redacted
    const privateFriendProfile = await httpReq(port, "GET", `/api/friends/users/${userBId}`, tokenC);
    assert.strictEqual(privateFriendProfile.status, 200);
    assert.strictEqual(privateFriendProfile.json.profile.learningProgress, null);
    assert.strictEqual(privateFriendProfile.json.profile.stats, null);

    const privateArenaProfile = await httpReq(port, "GET", `/api/arena/profile/${userBId}`, tokenC);
    assert.strictEqual(privateArenaProfile.status, 200);
    assert.strictEqual(privateArenaProfile.json.profile.learningProgress, null);
    assert.strictEqual(privateArenaProfile.json.profile.streak, null);
    assert.strictEqual(privateArenaProfile.json.profile.achievements, null);

    // 9. Battle IDOR: User C cannot view, accept, decline, cancel, answer, or exec terminal in A<->B battle
    const battleByC = await httpReq(port, "GET", `/api/battles/${battleABId}`, tokenC);
    assert.strictEqual(battleByC.status, 403);
    const battleAcceptByC = await httpReq(
      port,
      "PATCH",
      `/api/battles/invitations/${battleABId}/accept`,
      tokenC
    );
    assert.strictEqual(battleAcceptByC.status, 403);
    const battleCancelByC = await httpReq(
      port,
      "DELETE",
      `/api/battles/invitations/${battleABId}`,
      tokenC
    );
    assert.strictEqual(battleCancelByC.status, 403);
    assert.strictEqual(battles[0].invitationStatus, "pending");

    // 10. XP idempotency: duplicate awardXpForEvent does NOT double-credit XP
    const xpBefore = usersMap[String(userAId)].arena.totalXp;
    const xpFirst = await awardXpForEvent({
      userId: userAId,
      source: "module_completion",
      sourceReference: "git-02",
      pathwayId: "git",
      evaluateAchievements: false,
    });
    const xpDup = await awardXpForEvent({
      userId: userAId,
      source: "module_completion",
      sourceReference: "git-02",
      pathwayId: "git",
      evaluateAchievements: false,
    });
    assert.strictEqual(xpFirst.awarded, true);
    assert.strictEqual(xpDup.awarded, false);
    assert.strictEqual(xpDup.duplicate, true);
    assert.strictEqual(usersMap[String(userAId)].arena.totalXp, xpBefore + 100);

    // 11. Sanitized registration SMTP error response (does not leak emailErr.message)
    emailService.sendOtpEmail = async () => {
      throw new Error("INTERNAL_SMTP_SECRET_HOST smtp-relay.internal:587 AUTH FAIL");
    };
    delete require.cache[require.resolve("./src/controllers/authController")];
    const freshAuthCtrl = require("./src/controllers/authController");
    const origUserCreate = User.create;
    User.findOne = async () => null;
    User.create = async (doc) => ({ _id: new mongoose.Types.ObjectId(), ...doc });
    const mockReq = {
      body: {
        name: "Test User",
        email: "newuser@example.com",
        password: "Password123!",
      },
    };
    const mockRes = {
      statusCode: 200,
      body: null,
      status(c) {
        this.statusCode = c;
        return this;
      },
      json(p) {
        this.body = p;
        return this;
      },
    };
    await freshAuthCtrl.register(mockReq, mockRes);
    User.create = origUserCreate;
    delete require.cache[require.resolve("./src/controllers/authController")];
    assert.strictEqual(mockRes.statusCode, 500);
    assert.strictEqual(mockRes.body.success, false);
    assert(
      !String(mockRes.body.message).includes("INTERNAL_SMTP_SECRET_HOST") &&
        !String(mockRes.body.message).includes("smtp-relay.internal"),
      "Registration error must not leak internal SMTP error message"
    );

    console.log("ALL PHASE 5 AUTH, OWNERSHIP & INTEGRITY TESTS PASSED");
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    emailService.sendOtpEmail = origSendOtpEmail;
    User.findById = saved.UserFindById;
    User.findByIdAndUpdate = saved.UserFindByIdAndUpdate;
    User.updateOne = saved.UserUpdateOne;
    User.findOne = saved.UserFindOne;
    User.find = saved.UserFind;
    User.create = saved.UserCreate;
    User.exists = saved.UserExists;
    OtpVerification.findOne = saved.OtpFindOne;
    OtpVerification.updateOne = saved.OtpUpdateOne;
    OtpVerification.updateMany = saved.OtpUpdateMany;
    OtpVerification.create = saved.OtpCreate;
    Progress.findOne = saved.ProgressFindOne;
    Progress.find = saved.ProgressFind;
    Progress.create = saved.ProgressCreate;
    QuizProgress.findOne = saved.QuizProgressFindOne;
    QuizProgress.find = saved.QuizProgressFind;
    QuizAttempt.findOne = saved.QuizAttemptFindOne;
    QuizAttempt.create = saved.QuizAttemptCreate;
    Activity.find = saved.ActivityFind;
    Activity.aggregate = saved.ActivityAggregate;
    Activity.findOne = saved.ActivityFindOne;
    Activity.create = saved.ActivityCreate;
    Activity.prototype.save = saved.ActivitySave;
    AssignmentProgress.find = saved.AsgnFind;
    AssignmentProgress.findOne = saved.AsgnFindOne;
    AssignmentProgress.countDocuments = saved.AsgnCount;
    NotificationPreference.findOne = saved.NotifPrefFindOne;
    NotificationPreference.findOneAndUpdate = saved.NotifPrefFindOneAndUpdate;
    NotificationRecord.findOneAndUpdate = saved.NotifRecFindOneAndUpdate;
    NotificationRecord.updateMany = saved.NotifRecUpdateMany;
    NotificationRecord.countDocuments = saved.NotifRecCount;
    NotificationRecord.find = saved.NotifRecFind;
    Friendship.find = saved.FriendFind;
    Friendship.findOne = saved.FriendFindOne;
    Friendship.findById = saved.FriendFindById;
    Friendship.findOneAndUpdate = saved.FriendFindOneAndUpdate;
    Block.find = saved.BlockFind;
    Block.exists = saved.BlockExists;
    Block.findOne = saved.BlockFindOne;
    Battle.find = saved.BattleFind;
    Battle.findOne = saved.BattleFindOne;
    Battle.findById = saved.BattleFindById;
    Battle.updateMany = saved.BattleUpdateMany;
    Battle.findOneAndUpdate = saved.BattleFindOneAndUpdate;
    Achievement.find = saved.AchFind;
    Achievement.findOneAndUpdate = saved.AchFindOneAndUpdate;
    UserAchievement.find = saved.UserAchFind;
    XPTransaction.countDocuments = saved.XpCount;
    XPTransaction.create = saved.XpCreate;
    ArenaActivity.find = saved.ArenaActFind;
    ArenaActivity.countDocuments = saved.ArenaActCount;
    ArenaActivity.create = saved.ArenaActCreate;
  }
}

runTests().catch((err) => {
  console.error("PHASE 5 SECURITY SUITE FAILED:", err);
  process.exit(1);
});
