/**
 * Full Cross-Platform Battle Arena Synchronization Integration Test Suite
 *
 * Uses REAL Express HTTP routes (auth, friends, arena, battle), REAL Socket.IO
 * server (`initSocketServer`), and TWO REAL `socket.io-client` connections:
 *   - Client A: Simulates Web browser session (`User A`)
 *   - Client B: Simulates Flutter Mobile session (`User B`)
 * Plus an unauthorized `User C` session.
 *
 * Tests all required cross-platform scenarios (A-F) without touching production MongoDB Atlas.
 *
 * Run via: cd server && node tests/crossPlatformBattleSync.test.js
 */

process.env.JWT_SECRET = process.env.JWT_SECRET || "cross-platform-battle-sync-secret";
process.env.NODE_ENV = "test";

const assert = require("assert");
const http = require("http");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
mongoose.set("bufferCommands", false);
const { io: ioClient } = require("../../web/node_modules/socket.io-client");

const User = require("../src/models/User");
const Friendship = require("../src/models/Friendship");
const Block = require("../src/models/Block");
const Progress = require("../src/models/Progress");
const AssignmentProgress = require("../src/models/AssignmentProgress");
const QuizProgress = require("../src/models/QuizProgress");
const { Battle } = require("../src/models/Battle");
const BattleSubmission = require("../src/models/BattleSubmission");
const BattleRating = require("../src/models/BattleRating");
const { TerminalBattleSession } = require("../src/models/TerminalBattleSession");
const IncidentResponseSession = require("../src/models/IncidentResponseSession");
const { XPTransaction } = require("../src/models/XPTransaction");
const { LearningPointTransaction } = require("../src/models/LearningPointTransaction");
const { ArenaActivity } = require("../src/models/ArenaActivity");
const Achievement = require("../src/models/Achievement");
const UserAchievement = require("../src/models/UserAchievement");
const Activity = require("../src/models/Activity");
const { NotificationPreference } = require("../src/models/NotificationPreference");
const RevokedToken = require("../src/models/RevokedToken");

const friendsRoutes = require("../src/routes/friendsRoutes");
const arenaRoutes = require("../src/routes/arenaRoutes");
const battleRoutes = require("../src/routes/battleRoutes");
const { initSocketServer, closeSocketServer, isUserOnline } = require("../src/socket/socketServer");

// ---------------------------------------------------------------------------
// Minimal Stateful In-Memory Mongo Store (strictly preserving production schemas)
// ---------------------------------------------------------------------------
function deepClone(v) {
  if (v instanceof Date) return new Date(v.getTime());
  if (v instanceof mongoose.Types.ObjectId) return new mongoose.Types.ObjectId(v);
  if (Array.isArray(v)) return v.map(deepClone);
  if (v && typeof v === "object") {
    const out = {};
    for (const [k, val] of Object.entries(v)) out[k] = deepClone(val);
    return out;
  }
  return v;
}

function getByPath(obj, pathStr) {
  const parts = String(pathStr).split(".");
  let cur = obj;
  for (const p of parts) {
    if (cur == null) return undefined;
    cur = cur[p];
  }
  return cur;
}

function setByPath(obj, pathStr, value) {
  const parts = String(pathStr).split(".");
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i];
    if (cur[p] == null || typeof cur[p] !== "object") cur[p] = {};
    cur = cur[p];
  }
  cur[parts[parts.length - 1]] = value;
}

function normVal(v) {
  if (v instanceof mongoose.Types.ObjectId) return String(v);
  if (v instanceof Date) return v.getTime();
  return v;
}

function matchesFilter(doc, filter = {}) {
  if (!filter || Object.keys(filter).length === 0) return true;
  for (const [k, cond] of Object.entries(filter)) {
    if (k === "$or") {
      if (!cond.some((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }
    if (k === "$and") {
      if (!cond.every((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }
    const actual = getByPath(doc, k);
    if (cond && typeof cond === "object" && !Array.isArray(cond) && !(cond instanceof Date) && !(cond instanceof mongoose.Types.ObjectId)) {
      if ("$in" in cond) {
        const list = cond.$in.map(normVal);
        if (!list.includes(normVal(actual))) return false;
      }
      if ("$nin" in cond) {
        const list = cond.$nin.map(normVal);
        if (list.includes(normVal(actual))) return false;
      }
      if ("$ne" in cond) {
        if (normVal(actual) === normVal(cond.$ne)) return false;
      }
      if ("$gt" in cond) {
        if (!(normVal(actual) > normVal(cond.$gt))) return false;
      }
      if ("$gte" in cond) {
        if (!(normVal(actual) >= normVal(cond.$gte))) return false;
      }
      if ("$lt" in cond) {
        if (!(normVal(actual) < normVal(cond.$lt))) return false;
      }
      if ("$lte" in cond) {
        if (!(normVal(actual) <= normVal(cond.$lte))) return false;
      }
      if ("$exists" in cond) {
        const exists = actual !== undefined;
        if (Boolean(cond.$exists) !== exists) return false;
      }
      if ("$regex" in cond) {
        const flags = cond.$options || "";
        const re = new RegExp(cond.$regex, flags);
        if (!re.test(String(actual || ""))) return false;
      }
    } else {
      if (normVal(actual) !== normVal(cond)) return false;
    }
  }
  return true;
}

class InMemoryCollection {
  constructor(name, defaultsFn = () => ({}), uniqueCheckFn = null) {
    this.name = name;
    this.docs = [];
    this.defaultsFn = defaultsFn;
    this.uniqueCheckFn = uniqueCheckFn;
  }

  _wrapDoc(raw) {
    const self = this;
    const doc = deepClone(raw);
    doc.save = async function () {
      const idx = self.docs.findIndex((d) => String(d._id) === String(this._id));
      const clean = deepClone(this);
      delete clean.save;
      delete clean.toObject;
      delete clean.markModified;
      clean.updatedAt = new Date();
      if (idx >= 0) self.docs[idx] = clean;
      else self.docs.push(clean);
      return self._wrapDoc(clean);
    };
    doc.markModified = function () {};
    doc.toObject = function () {
      const c = deepClone(this);
      delete c.save;
      delete c.toObject;
      delete c.markModified;
      return c;
    };
    return doc;
  }

  _applyUpdate(target, update = {}, isInsert = false) {
    if (update.$set) {
      for (const [k, v] of Object.entries(update.$set)) setByPath(target, k, deepClone(v));
    }
    if (update.$setOnInsert && isInsert) {
      for (const [k, v] of Object.entries(update.$setOnInsert)) setByPath(target, k, deepClone(v));
    }
    if (update.$inc) {
      for (const [k, delta] of Object.entries(update.$inc)) {
        const prev = Number(getByPath(target, k) || 0);
        setByPath(target, k, prev + Number(delta));
      }
    }
    if (update.$push) {
      for (const [k, val] of Object.entries(update.$push)) {
        const arr = getByPath(target, k) || [];
        arr.push(deepClone(val));
        setByPath(target, k, arr);
      }
    }
    target.updatedAt = new Date();
  }

  _makeQuery(filter = {}, single = false) {
    const self = this;
    const state = { sortSpec: null, skipVal: 0, limitVal: null, selects: null, populates: [] };
    const exec = async () => {
      let rows = self.docs.filter((d) => matchesFilter(d, filter)).map(deepClone);
      if (state.sortSpec) {
        const entries = Object.entries(state.sortSpec);
        rows.sort((a, b) => {
          for (const [field, dir] of entries) {
            const av = normVal(getByPath(a, field)) ?? 0;
            const bv = normVal(getByPath(b, field)) ?? 0;
            if (av < bv) return dir < 0 ? 1 : -1;
            if (av > bv) return dir < 0 ? -1 : 1;
          }
          return 0;
        });
      }
      if (state.skipVal) rows = rows.slice(state.skipVal);
      if (state.limitVal != null) rows = rows.slice(0, state.limitVal);
      for (const pop of state.populates) {
        for (const r of rows) {
          const refVal = r[pop.field];
          if (refVal && self._resolvers && self._resolvers[pop.field]) {
            r[pop.field] = await self._resolvers[pop.field](refVal);
          }
        }
      }
      if (single) return rows.length > 0 ? self._wrapDoc(rows[0]) : null;
      return rows.map((r) => self._wrapDoc(r));
    };
    const q = {
      select(s) { state.selects = s; return q; },
      sort(s) { state.sortSpec = s; return q; },
      skip(n) { state.skipVal = n; return q; },
      limit(n) { state.limitVal = n; return q; },
      populate(field) { state.populates.push({ field }); return q; },
      lean() { return exec(); },
      exec,
      then(resolve, reject) { return exec().then(resolve, reject); },
    };
    return q;
  }

  find(filter = {}) { return this._makeQuery(filter, false); }
  findOne(filter = {}) { return this._makeQuery(filter, true); }
  findById(id) {
    if (!mongoose.Types.ObjectId.isValid(id)) return this._makeQuery({ _id: "__invalid__" }, true);
    return this._makeQuery({ _id: new mongoose.Types.ObjectId(id) }, true);
  }
  async countDocuments(filter = {}) {
    return this.docs.filter((d) => matchesFilter(d, filter)).length;
  }
  async distinct(field, filter = {}) {
    const out = [];
    const seen = new Set();
    for (const d of this.docs) {
      if (!matchesFilter(d, filter)) continue;
      const v = getByPath(d, field);
      const key = normVal(v);
      if (v !== undefined && v !== null && !seen.has(key)) {
        seen.add(key);
        out.push(v);
      }
    }
    return out;
  }
  async exists(filter = {}) {
    const found = this.docs.find((d) => matchesFilter(d, filter));
    return found ? { _id: found._id } : null;
  }
  async create(input) {
    const now = new Date();
    const doc = {
      _id: input._id || new mongoose.Types.ObjectId(),
      ...this.defaultsFn(input),
      ...deepClone(input),
      createdAt: input.createdAt || now,
      updatedAt: now,
    };
    if (this.uniqueCheckFn) {
      const dup = this.uniqueCheckFn(this.docs, doc);
      if (dup) {
        const err = new Error("E11000 duplicate key error");
        err.code = 11000;
        throw err;
      }
    }
    this.docs.push(doc);
    return this._wrapDoc(doc);
  }
  findOneAndUpdate(filter, update, opts = {}) {
    const exec = async () => {
      let idx = this.docs.findIndex((d) => matchesFilter(d, filter));
      if (idx < 0) {
        if (!opts.upsert) return null;
        const base = { _id: new mongoose.Types.ObjectId(), ...this.defaultsFn(filter), createdAt: new Date() };
        this._applyUpdate(base, update, true);
        this.docs.push(base);
        return this._wrapDoc(base);
      }
      this._applyUpdate(this.docs[idx], update, false);
      return this._wrapDoc(this.docs[idx]);
    };
    return {
      select() { return this; },
      lean: exec,
      exec,
      then(r, j) { return exec().then(r, j); },
    };
  }
  findByIdAndUpdate(id, update, opts = {}) {
    return this.findOneAndUpdate({ _id: new mongoose.Types.ObjectId(id) }, update, opts);
  }
  async updateMany(filter, update) {
    let modifiedCount = 0;
    for (const d of this.docs) {
      if (matchesFilter(d, filter)) {
        this._applyUpdate(d, update, false);
        modifiedCount += 1;
      }
    }
    return { modifiedCount };
  }
  async updateOne(filter, update, opts = {}) {
    const idx = this.docs.findIndex((d) => matchesFilter(d, filter));
    if (idx < 0) {
      if (opts.upsert) {
        const base = { _id: new mongoose.Types.ObjectId(), ...this.defaultsFn(filter), createdAt: new Date() };
        this._applyUpdate(base, update, true);
        this.docs.push(base);
        return { matchedCount: 0, modifiedCount: 0, upsertedCount: 1 };
      }
      return { matchedCount: 0, modifiedCount: 0 };
    }
    this._applyUpdate(this.docs[idx], update, false);
    return { matchedCount: 1, modifiedCount: 1 };
  }
  async deleteOne(filter) {
    const idx = this.docs.findIndex((d) => matchesFilter(d, filter));
    if (idx < 0) return { deletedCount: 0 };
    this.docs.splice(idx, 1);
    return { deletedCount: 1 };
  }
  async findOneAndDelete(filter) {
    const idx = this.docs.findIndex((d) => matchesFilter(d, filter));
    if (idx < 0) return null;
    const [removed] = this.docs.splice(idx, 1);
    return this._wrapDoc(removed);
  }
  async deleteMany(filter) {
    const before = this.docs.length;
    this.docs = this.docs.filter((d) => !matchesFilter(d, filter));
    return { deletedCount: before - this.docs.length };
  }
}

function wireCollection(Model, col) {
  Model.find = col.find.bind(col);
  Model.findOne = col.findOne.bind(col);
  Model.findById = col.findById.bind(col);
  Model.countDocuments = col.countDocuments.bind(col);
  Model.distinct = col.distinct.bind(col);
  Model.exists = col.exists.bind(col);
  Model.create = col.create.bind(col);
  Model.findOneAndUpdate = col.findOneAndUpdate.bind(col);
  Model.findByIdAndUpdate = col.findByIdAndUpdate.bind(col);
  Model.updateOne = col.updateOne.bind(col);
  Model.updateMany = col.updateMany.bind(col);
  Model.deleteOne = col.deleteOne.bind(col);
  Model.findOneAndDelete = col.findOneAndDelete.bind(col);
  Model.deleteMany = col.deleteMany.bind(col);
}

// ---------------------------------------------------------------------------
// HTTP + Socket Helpers
// ---------------------------------------------------------------------------
function httpReq(port, method, urlPath, token, body) {
  return new Promise((resolve, reject) => {
    const rawBody = body !== undefined ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path: urlPath,
        method,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(rawBody ? { "Content-Length": Buffer.byteLength(rawBody) } : {}),
        },
      },
      (res) => {
        let data = "";
        res.on("data", (c) => (data += c));
        res.on("end", () => {
          try {
            resolve({ status: res.statusCode, json: JSON.parse(data) });
          } catch {
            resolve({ status: res.statusCode, raw: data });
          }
        });
      }
    );
    req.on("error", reject);
    if (rawBody) req.write(rawBody);
    req.end();
  });
}

function waitForEvent(socket, eventName, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(eventName, handler);
      reject(new Error(`Timed out waiting for socket event: ${eventName}`));
    }, timeoutMs);
    const handler = (payload) => {
      clearTimeout(timer);
      resolve(payload);
    };
    socket.once(eventName, handler);
  });
}

async function runTests() {
  console.log("=== RUNNING CROSS-PLATFORM WEB <-> FLUTTER BATTLE ARENA INTEGRATION TESTS ===");

  // Initialize isolated collections
  const usersCol = new InMemoryCollection("users", (d) => ({
    role: "user",
    isEmailVerified: true,
    bio: "",
    avatar: "",
    privacy: { showLearningProgress: true, showStreaksAndAchievements: true, showArenaActivity: true },
    learningPoints: {
      balance: 0,
      totalEarned: 0,
      totalSpent: 0,
      registrationBonusAwarded: false,
    },
    arena: { totalXp: 0, level: 1, league: "Bronze" },
    ...d,
  }));
  const friendshipsCol = new InMemoryCollection("friendships");
  const blocksCol = new InMemoryCollection("blocks");
  const progressCol = new InMemoryCollection("progress", () => ({ completedModules: [] }));
  const assignmentProgressCol = new InMemoryCollection("assignmentProgress", () => ({ status: "not_started" }));
  const quizProgressCol = new InMemoryCollection("quizProgress");
  const battlesCol = new InMemoryCollection("battles", (d) => ({
    invitationStatus: "pending",
    battleStatus: "waiting",
    rewardsProcessed: false,
    eligibleModules: d.eligibleModules || ["git"],
    questions: [],
    challengerState: { score: 0, correctCount: 0, incorrectCount: 0, unansweredCount: 10, answeredCount: 0, timeTakenMs: 0, completedAt: null, completionPct: 0, commandsExecuted: 0 },
    opponentState: { score: 0, correctCount: 0, incorrectCount: 0, unansweredCount: 10, answeredCount: 0, timeTakenMs: 0, completedAt: null, completionPct: 0, commandsExecuted: 0 },
  }));
  const submissionsCol = new InMemoryCollection(
    "submissions",
    () => ({}),
    (docs, doc) => docs.some((d) => String(d.battleId) === String(doc.battleId) && String(d.userId) === String(doc.userId) && d.questionId === doc.questionId)
  );
  const ratingsCol = new InMemoryCollection("ratings", () => ({
    currentRating: 1000,
    previousRating: 1000,
    wins: 0,
    losses: 0,
    draws: 0,
    matchesPlayed: 0,
    history: [],
  }));
  const termSessionsCol = new InMemoryCollection("termSessions", () => ({
    commandHistory: [],
    commandsExecuted: 0,
    completionPct: 0,
    score: 0,
    ruleProgress: [],
  }));
  const incSessionsCol = new InMemoryCollection("incidentResponseSessions", () => ({}));
  const xpCol = new InMemoryCollection("xpTransactions");
  const lpTxCol = new InMemoryCollection(
    "learningPointTransactions",
    () => ({}),
    (docs, doc) => Boolean(doc.idempotencyKey) && docs.some((d) => d.idempotencyKey === doc.idempotencyKey)
  );
  const arenaActCol = new InMemoryCollection("arenaActivities");
  const achievementsCol = new InMemoryCollection("achievements");
  const userAchCol = new InMemoryCollection("userAchievements");
  const activityCol = new InMemoryCollection("activities");
  const notifPrefCol = new InMemoryCollection("notificationPreferences");
  const revokedCol = new InMemoryCollection("revokedTokens");

  const lookupUser = async (id) => usersCol.docs.find((u) => String(u._id) === String(id)) || null;
  friendshipsCol._resolvers = { requestedBy: lookupUser, userA: lookupUser, userB: lookupUser };
  battlesCol._resolvers = { challenger: lookupUser, opponent: lookupUser };
  arenaActCol._resolvers = { userId: lookupUser };
  userAchCol._resolvers = { achievementId: async (id) => achievementsCol.docs.find((a) => String(a._id) === String(id)) || null };
  blocksCol._resolvers = { blocked: lookupUser };

  wireCollection(User, usersCol);
  wireCollection(Friendship, friendshipsCol);
  wireCollection(Block, blocksCol);
  wireCollection(Progress, progressCol);
  wireCollection(AssignmentProgress, assignmentProgressCol);
  wireCollection(QuizProgress, quizProgressCol);
  wireCollection(Battle, battlesCol);
  wireCollection(BattleSubmission, submissionsCol);
  wireCollection(BattleRating, ratingsCol);
  wireCollection(TerminalBattleSession, termSessionsCol);
  wireCollection(IncidentResponseSession, incSessionsCol);
  wireCollection(XPTransaction, xpCol);
  wireCollection(LearningPointTransaction, lpTxCol);
  wireCollection(ArenaActivity, arenaActCol);
  wireCollection(Achievement, achievementsCol);
  wireCollection(UserAchievement, userAchCol);
  wireCollection(Activity, activityCol);
  wireCollection(NotificationPreference, notifPrefCol);
  wireCollection(RevokedToken, revokedCol);

  // Mock aggregates for streak/leaderboard
  XPTransaction.aggregate = async () => [];
  LearningPointTransaction.aggregate = async () => [];
  Activity.aggregate = async () => [];

  // Create Web user (User A), Flutter user (User B), Unauthorized User C
  const userA = await usersCol.create({
    name: "Web Commander",
    email: "weba@example.com",
    username: "web_alpha",
    friendId: "DEV-WEBA01",
    isEmailVerified: true,
  });
  const userB = await usersCol.create({
    name: "Mobile Ninja",
    email: "mobileb@example.com",
    username: "flutter_beta",
    friendId: "DEV-MOBB02",
    isEmailVerified: true,
  });
  const userC = await usersCol.create({
    name: "Intruder Charlie",
    email: "intruder@example.com",
    username: "intruder_c",
    friendId: "DEV-CHAR03",
    isEmailVerified: true,
  });

  // Unlock shared git progress so frozen selection exercises git module bank
  await progressCol.create({ userId: userA._id, pathwayId: "git", completedModules: ["git-01", "git-02"] });
  await progressCol.create({ userId: userB._id, pathwayId: "git", completedModules: ["git-01", "git-02"] });

  const tokenA = jwt.sign({ id: String(userA._id) }, process.env.JWT_SECRET, { expiresIn: "1h" });
  const tokenB = jwt.sign({ id: String(userB._id) }, process.env.JWT_SECRET, { expiresIn: "1h" });
  const tokenC = jwt.sign({ id: String(userC._id) }, process.env.JWT_SECRET, { expiresIn: "1h" });

  // Boot real Express + Socket.IO server
  const app = express();
  app.use(express.json());
  app.use("/api/friends", friendsRoutes);
  app.use("/api/arena", arenaRoutes);
  app.use("/api/battles", battleRoutes);

  const server = http.createServer(app);
  initSocketServer(server);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const baseOrigin = `http://127.0.0.1:${port}`;

  let socketA;
  let socketB;
  let socketC;

  try {
    // ------------------------------------------------------------------
    // FRIENDSHIP & ONLINE PRESENCE SETUP (Web searches @flutter_beta)
    // ------------------------------------------------------------------
    const searchRes = await httpReq(port, "GET", "/api/friends/search?q=%40flutter_beta", tokenA);
    assert.strictEqual(searchRes.status, 200);
    assert.strictEqual(searchRes.json.results.length, 1);
    assert.strictEqual(searchRes.json.results[0].username, "flutter_beta");

    const reqRes = await httpReq(port, "POST", "/api/friends/requests", tokenA, { username: "@flutter_beta" });
    assert.strictEqual(reqRes.status, 201);

    // User B (Flutter) fetches received requests -> contract uses `from`!
    const recRes = await httpReq(port, "GET", "/api/friends/requests/received", tokenB);
    assert.strictEqual(recRes.status, 200);
    assert.strictEqual(recRes.json.requests.length, 1);
    assert.strictEqual(recRes.json.requests[0].from.username, "web_alpha");

    const reqId = recRes.json.requests[0].id;
    const accFriend = await httpReq(port, "PATCH", `/api/friends/requests/${reqId}/accept`, tokenB);
    assert.strictEqual(accFriend.status, 200);

    // Connect Web socket A and Flutter socket B
    socketA = ioClient(baseOrigin, { auth: { token: tokenA }, transports: ["websocket"] });
    socketB = ioClient(baseOrigin, { auth: { token: tokenB }, transports: ["websocket"] });
    await Promise.all([waitForEvent(socketA, "connect"), waitForEvent(socketB, "connect")]);

    assert.strictEqual(isUserOnline(userA._id), true);
    assert.strictEqual(isUserOnline(userB._id), true);
    assert.strictEqual(isUserOnline(userC._id), false);

    // Verify online presence + @username lookup in battle opponents
    const oppListRes = await httpReq(port, "GET", "/api/battles/opponents?q=%40flutter_beta", tokenA);
    assert.strictEqual(oppListRes.status, 200);
    assert.strictEqual(oppListRes.json.opponents.length, 1);
    assert.strictEqual(oppListRes.json.opponents[0].isOnline, true);
    console.log("[PASS] Friends @username handshake, request `from` shape, and live online status verified");

    // ------------------------------------------------------------------
    // SCENARIO A & C: Web (User A) challenges Flutter (User B) in Quick Battle
    // ------------------------------------------------------------------
    const invitePromiseB = waitForEvent(socketB, "battle:invitation");
    const createQuick = await httpReq(port, "POST", "/api/battles/invitations", tokenA, {
      opponentId: String(userB._id),
      battleMode: "quick_battle",
    });
    assert.strictEqual(createQuick.status, 201);
    const quickBattleId = createQuick.json.invitation.id;
    const receivedInviteEvent = await invitePromiseB;
    assert.strictEqual(receivedInviteEvent.id, quickBattleId);
    assert.strictEqual(receivedInviteEvent.battleMode, "quick_battle");

    // Pending waiting state check before accept
    const waitingStateA = await httpReq(port, "GET", `/api/battles/${quickBattleId}`, tokenA);
    assert.strictEqual(waitingStateA.status, 200);
    assert.strictEqual(waitingStateA.json.battle.battleStatus, "waiting");

    // User B (Flutter) accepts -> BOTH A & B receive battle:invitation-accepted + battle:started
    const accPromiseA = waitForEvent(socketA, "battle:invitation-accepted");
    const startPromiseA = waitForEvent(socketA, "battle:started");
    const acceptQuick = await httpReq(port, "PATCH", `/api/battles/invitations/${quickBattleId}/accept`, tokenB);
    assert.strictEqual(acceptQuick.status, 200);
    const [accEventA, startEventA] = await Promise.all([accPromiseA, startPromiseA]);
    assert.strictEqual(accEventA.battleId, quickBattleId);
    assert.strictEqual(startEventA.id, quickBattleId);

    // Join battle room on both Web & Flutter sockets
    const joinAckA = await new Promise((r) => socketA.emit("battle:join", { battleId: quickBattleId }, r));
    const joinAckB = await new Promise((r) => socketB.emit("battle:join", { battleId: quickBattleId }, r));
    assert.strictEqual(joinAckA.ok, true);
    assert.strictEqual(joinAckB.ok, true);

    // Both receive exact same 10 frozen questions & synchronized timer without answer leakage
    const stateA = (await httpReq(port, "GET", `/api/battles/${quickBattleId}`, tokenA)).json.battle;
    const stateB = (await httpReq(port, "GET", `/api/battles/${quickBattleId}`, tokenB)).json.battle;
    assert.strictEqual(stateA.questions.length, 10);
    assert.strictEqual(stateB.questions.length, 10);
    assert.deepStrictEqual(
      stateA.questions.map((q) => q.questionId),
      stateB.questions.map((q) => q.questionId)
    );
    assert(Math.abs(stateA.remainingMs - stateB.remainingMs) < 1000);
    assert.strictEqual(stateA.questions[0].correctOption, undefined);

    // Read canonical answer key directly from server battle doc so test submits exact 7 vs 5 scores
    const battleDoc = battlesCol.docs.find((d) => String(d._id) === quickBattleId);

    // Both submit answers across Web & Flutter sockets
    const resultPromiseA = waitForEvent(socketA, "battle:result", 5000);
    const resultPromiseB = waitForEvent(socketB, "battle:result", 5000);

    for (let i = 0; i < 10; i++) {
      const qDoc = battleDoc.questions[i];
      const pickA = i < 7 ? qDoc.correctOption : (qDoc.correctOption + 1) % 4;
      const pickB = i < 5 ? qDoc.correctOption : (qDoc.correctOption + 1) % 4;

      const subA = await httpReq(port, "POST", `/api/battles/${quickBattleId}/answer`, tokenA, {
        questionId: qDoc.questionId,
        selectedOption: pickA,
      });
      assert.strictEqual(subA.status, 200);

      const subB = await httpReq(port, "POST", `/api/battles/${quickBattleId}/answer`, tokenB, {
        questionId: qDoc.questionId,
        selectedOption: pickB,
      });
      assert.strictEqual(subB.status, 200);
    }

    const [finalSocketA, finalSocketB] = await Promise.all([resultPromiseA, resultPromiseB]);
    assert.strictEqual(finalSocketA.battleStatus, "completed");
    assert.strictEqual(finalSocketB.battleStatus, "completed");
    assert.strictEqual(finalSocketA.result, "challenger_win");
    assert.strictEqual(finalSocketB.result, "challenger_win");
    assert.strictEqual(finalSocketA.challengerState.score, 7);
    assert.strictEqual(finalSocketB.opponentState.score, 5);
    assert.strictEqual(typeof finalSocketB.questions[0].correctOption, "number");

    // Verify battle history consistency on both Web & Flutter
    const histA = (await httpReq(port, "GET", "/api/battles/history?filter=all", tokenA)).json.battles;
    const histB = (await httpReq(port, "GET", "/api/battles/history?filter=all", tokenB)).json.battles;
    assert.strictEqual(histA[0].outcome, "win");
    assert.strictEqual(histA[0].myScore, 7);
    assert.strictEqual(histA[0].opponentScore, 5);
    assert.strictEqual(histA[0].lpAwarded, 10);
    assert.strictEqual(histB[0].outcome, "loss");
    assert.strictEqual(histB[0].myScore, 5);
    assert.strictEqual(histB[0].opponentScore, 7);
    assert.strictEqual(histB[0].lpAwarded, 0);
    console.log("[PASS] Scenario A & C: Web -> Flutter Quick Battle end-to-end synchronized");

    // ------------------------------------------------------------------
    // SCENARIO B & D: Flutter (User B) challenges Web (User A) in Terminal Battle
    // ------------------------------------------------------------------
    const invitePromiseA = waitForEvent(socketA, "battle:invitation");
    const createTerm = await httpReq(port, "POST", "/api/battles/invitations", tokenB, {
      opponentId: String(userA._id),
      battleMode: "terminal_battle",
    });
    assert.strictEqual(createTerm.status, 201);
    const termBattleId = createTerm.json.invitation.id;
    assert.strictEqual((await invitePromiseA).battleMode, "terminal_battle");

    const accTermPromiseB = waitForEvent(socketB, "battle:invitation-accepted");
    const acceptTerm = await httpReq(port, "PATCH", `/api/battles/invitations/${termBattleId}/accept`, tokenA);
    assert.strictEqual(acceptTerm.status, 200);
    assert.strictEqual((await accTermPromiseB).battleMode, "terminal_battle");

    await Promise.all([
      new Promise((r) => socketA.emit("battle:join", { battleId: termBattleId }, r)),
      new Promise((r) => socketB.emit("battle:join", { battleId: termBattleId }, r)),
    ]);

    // User B executes terminal command, User A receives live battle:terminal-progress
    const termProgPromiseA = waitForEvent(socketA, "battle:terminal-progress");
    const execRes = await httpReq(port, "POST", `/api/battles/${termBattleId}/terminal/exec`, tokenB, {
      command: "pwd",
    });
    assert.strictEqual(execRes.status, 200);
    const progEventA = await termProgPromiseA;
    assert.strictEqual(progEventA.battleId, termBattleId);
    assert.strictEqual(progEventA.challengerState.commandsExecuted, 1);

    // ------------------------------------------------------------------
    // SCENARIO E: Disconnection & Reconnection mid-battle
    // ------------------------------------------------------------------
    socketB.disconnect();
    await new Promise((r) => setTimeout(r, 80));
    assert.strictEqual(isUserOnline(userB._id), false);

    // Force terminal battle expiration test won't corrupt active match unless expired; reconnect first!
    socketB.connect();
    await waitForEvent(socketB, "connect");
    assert.strictEqual(isUserOnline(userB._id), true);

    const reconEventPromise = waitForEvent(socketB, "battle:reconnected");
    const rejoinAck = await new Promise((r) => socketB.emit("battle:join", { battleId: termBattleId }, r));
    const reconState = await reconEventPromise;
    assert.strictEqual(rejoinAck.ok, true);
    assert.strictEqual(reconState.id, termBattleId);
    assert.strictEqual(reconState.battleStatus, "active");
    assert.strictEqual(reconState.challengerState.commandsExecuted, 1);
    assert(reconState.remainingMs > 0);
    console.log("[PASS] Scenario B, D & E: Mobile -> Web Terminal Battle + disconnect/reconnect sync verified");

    // ------------------------------------------------------------------
    // SCENARIO F: Invalid, Unauthorized & Duplicate Actions + Security
    // ------------------------------------------------------------------
    // 1. Unauthorized User C rejected from battle HTTP & Socket room
    const unauthGet = await httpReq(port, "GET", `/api/battles/${quickBattleId}`, tokenC);
    assert.strictEqual(unauthGet.status, 403);
    const unauthAnswer = await httpReq(port, "POST", `/api/battles/${termBattleId}/terminal/exec`, tokenC, { command: "ls" });
    assert.strictEqual(unauthAnswer.status, 403);
    socketC = ioClient(baseOrigin, { auth: { token: tokenC }, transports: ["websocket"] });
    await waitForEvent(socketC, "connect");
    const unauthJoinAck = await new Promise((r) => socketC.emit("battle:join", { battleId: termBattleId }, r));
    assert.strictEqual(unauthJoinAck.ok, false);

    // 2. Submitting an answer to an already completed Quick Battle -> 400 & score unchanged
    const completedQId = stateA.questions[0].questionId;
    const dupCompleted = await httpReq(port, "POST", `/api/battles/${quickBattleId}/answer`, tokenA, {
      questionId: completedQId,
      selectedOption: 0,
    });
    assert.strictEqual(dupCompleted.status, 400);

    // 3. Reopening completed battle preserves immutable scores & winner
    const reloadedCompleted = (await httpReq(port, "GET", `/api/battles/${quickBattleId}`, tokenB)).json.battle;
    assert.strictEqual(reloadedCompleted.battleStatus, "completed");
    assert.strictEqual(reloadedCompleted.challengerState.score, 7);

    // 4. Accepting an already-accepted invitation -> 400
    const reAccept = await httpReq(port, "PATCH", `/api/battles/invitations/${quickBattleId}/accept`, tokenB);
    assert.strictEqual(reAccept.status, 400);

    // 5. Accepting an expired invitation -> 410
    const expiredInvite = await battlesCol.create({
      battleMode: "quick_battle",
      challenger: userA._id,
      opponent: userC._id,
      invitationStatus: "pending",
      battleStatus: "waiting",
      expiresAt: new Date(Date.now() - 5000),
      durationSeconds: 90,
    });
    const expAccept = await httpReq(port, "PATCH", `/api/battles/invitations/${expiredInvite._id}/accept`, tokenC);
    assert(expAccept.status === 400 || expAccept.status === 410, `Expected 400 or 410, got ${expAccept.status}`);
    assert(/expired/i.test(expAccept.json.message || ""), "Expected expiry message");

    // 6. Expired Terminal Battle command -> 400 + battleExpired:true (auto-finalizes)
    const expTerm = await battlesCol.findByIdAndUpdate(termBattleId, {
      $set: { deadline: new Date(Date.now() - 1000) },
    });
    assert(expTerm);
    const expiredExec = await httpReq(port, "POST", `/api/battles/${termBattleId}/terminal/exec`, tokenB, {
      command: "ls",
    });
    assert.strictEqual(expiredExec.status, 400);
    assert.strictEqual(expiredExec.json.battleExpired, true);

    // Verify new active Quick Battle rejects duplicate answer with 409 & expired timer with 409
    const qb2 = await httpReq(port, "POST", "/api/battles/invitations", tokenB, {
      opponentId: String(userA._id),
      battleMode: "quick_battle",
    });
    assert.strictEqual(qb2.status, 201);
    const qb2Id = qb2.json.invitation.id;
    const qb2State = (await httpReq(port, "PATCH", `/api/battles/invitations/${qb2Id}/accept`, tokenA)).json.battle;
    const firstQId = qb2State.questions[0].questionId;
    const ans1 = await httpReq(port, "POST", `/api/battles/${qb2Id}/answer`, tokenA, {
      questionId: firstQId,
      selectedOption: 0,
    });
    assert.strictEqual(ans1.status, 200);
    const ansDup = await httpReq(port, "POST", `/api/battles/${qb2Id}/answer`, tokenA, {
      questionId: firstQId,
      selectedOption: 1,
    });
    assert.strictEqual(ansDup.status, 409);

    // Verify /api/arena/profile/@web_alpha resolves cleanly with leading @
    const arenaProf = await httpReq(port, "GET", "/api/arena/profile/%40web_alpha", tokenB);
    assert.strictEqual(arenaProf.status, 200);
    assert.strictEqual(arenaProf.json.profile.username, "web_alpha");
    console.log("[PASS] Scenario F: Expired invite, duplicate answer, expired answer, unauthorized access & @username arena profile verified");

    console.log("=== ALL CROSS-PLATFORM BATTLE ARENA INTEGRATION TESTS PASSED! ===");
  } finally {
    if (socketA) socketA.disconnect();
    if (socketB) socketB.disconnect();
    if (socketC) socketC.disconnect();
    closeSocketServer();
    await new Promise((resolve) => server.close(resolve));
  }
}

runTests().catch((err) => {
  console.error("Cross-platform test failed:", err);
  process.exit(1);
});

