/**
 * Friends System Backend Integration & Security Test Suite
 *
 * Run via: npm --prefix server run test:friends
 */

const assert = require("assert");
const path = require("path");
const http = require("http");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const mongoose = require("mongoose");
const express = require("express");
const jwt = require("jsonwebtoken");

const User = require("../src/models/User");
const Friendship = require("../src/models/Friendship");
const Block = require("../src/models/Block");
const authRoutes = require("../src/routes/authRoutes");
const friendsRoutes = require("../src/routes/friendsRoutes");
const {
  FRIEND_ID_REGEX,
  backfillMissingFriendIds,
} = require("../src/utils/friendIdGenerator");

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
    Block.createIndexes(),
  ]);

  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRoutes);
  app.use("/api/friends", friendsRoutes);
  const server = app.listen(0);
  const port = server.address().port;

  const ts = Date.now();
  const createdUserIds = [];

  async function makeUser(suffix, opts = {}) {
    const u = await User.create({
      name: `Test ${suffix}`,
      email: `friends_${suffix}_${ts}@example.com`,
      password: "Password123!",
      isEmailVerified: true,
      ...(opts.username ? { username: opts.username } : {}),
    });
    createdUserIds.push(u._id);
    const token = jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: "1h" });
    return { user: u, token };
  }

  try {
    // 1. Unauthorized access check
    const unauth = await request(port, "GET", "/api/friends/me");
    assert.strictEqual(unauth.status, 401);

    // 2. Friend ID generation, uniqueness, and immutability
    const a = await makeUser("alpha", { username: `alpha_${ts}` });
    const b = await makeUser("beta", { username: `beta_${ts}` });
    const c = await makeUser("gamma"); // no username initially

    assert.ok(FRIEND_ID_REGEX.test(a.user.friendId), `Invalid Friend ID: ${a.user.friendId}`);
    assert.ok(FRIEND_ID_REGEX.test(b.user.friendId));
    assert.notStrictEqual(a.user.friendId, b.user.friendId);

    const originalFriendId = a.user.friendId;
    const profRes = await request(port, "PUT", "/api/auth/profile", a.token, {
      name: "Alpha Updated",
      bio: "Cloud & K8s engineer",
      privacy: { showLearningProgress: false, showStreaksAndAchievements: true },
    });
    assert.strictEqual(profRes.status, 200);
    assert.strictEqual(profRes.body.user.friendId, originalFriendId);

    // 3. Backfill missing Friend ID for legacy user
    await User.updateOne({ _id: c.user._id }, { $unset: { friendId: 1 } });
    const backfilled = await backfillMissingFriendIds(User);
    assert.ok(backfilled >= 1);
    const reloadedC = await User.findById(c.user._id);
    assert.ok(FRIEND_ID_REGEX.test(reloadedC.friendId));

    // 4. Username availability & one-time setup
    const availTaken = await request(
      port,
      "GET",
      `/api/auth/username-available?username=alpha_${ts}`
    );
    assert.strictEqual(availTaken.status, 200);
    assert.strictEqual(availTaken.body.available, false);

    const gammaUsername = `gamma_${ts}`;
    const setU = await request(port, "POST", "/api/auth/username", c.token, {
      username: gammaUsername,
    });
    assert.strictEqual(setU.status, 200);
    assert.strictEqual(setU.body.user.username, gammaUsername);

    // 5. Username search & Friend ID search + privacy (no name/email matching or leakage)
    const searchByUsername = await request(
      port,
      "GET",
      `/api/friends/search?q=beta_${ts}&page=1&limit=5`,
      a.token
    );
    assert.strictEqual(searchByUsername.status, 200);
    assert.strictEqual(searchByUsername.body.results.length, 1);
    assert.strictEqual(searchByUsername.body.results[0].username, `beta_${ts}`);
    assert.strictEqual(searchByUsername.body.results[0].email, undefined);
    assert.strictEqual(searchByUsername.body.results[0].password, undefined);

    const searchByUsernameUpper = await request(
      port,
      "GET",
      `/api/friends/search?q=BETA_${ts}&page=1&limit=5`,
      a.token
    );
    assert.strictEqual(searchByUsernameUpper.status, 200);
    assert.strictEqual(searchByUsernameUpper.body.results.length, 1);
    assert.strictEqual(searchByUsernameUpper.body.results[0].id, String(b.user._id));

    const searchByFriendId = await request(
      port,
      "GET",
      `/api/friends/search?q=${b.user.friendId}`,
      a.token
    );
    assert.strictEqual(searchByFriendId.status, 200);
    assert.strictEqual(searchByFriendId.body.results[0].id, String(b.user._id));

    const searchByFriendIdLower = await request(
      port,
      "GET",
      `/api/friends/search?q=${b.user.friendId.toLowerCase()}`,
      a.token
    );
    assert.strictEqual(searchByFriendIdLower.status, 200);
    assert.strictEqual(searchByFriendIdLower.body.results.length, 1);
    assert.strictEqual(searchByFriendIdLower.body.results[0].id, String(b.user._id));

    const searchByDisplayName = await request(
      port,
      "GET",
      `/api/friends/search?q=${encodeURIComponent("Test beta")}`,
      a.token
    );
    assert.strictEqual(searchByDisplayName.status, 200);
    assert.strictEqual(searchByDisplayName.body.results.length, 0);

    const searchByEmail = await request(
      port,
      "GET",
      `/api/friends/search?q=${encodeURIComponent(`friends_beta_${ts}@example.com`)}`,
      a.token
    );
    assert.strictEqual(searchByEmail.status, 200);
    assert.strictEqual(searchByEmail.body.results.length, 0);

    const searchSelf = await request(
      port,
      "GET",
      `/api/friends/search?q=alpha_${ts}`,
      a.token
    );
    assert.strictEqual(searchSelf.status, 200);
    assert.strictEqual(searchSelf.body.results.length, 0);

    // 6. Self-request prevention
    const selfReq = await request(port, "POST", "/api/friends/requests", a.token, {
      targetUserId: String(a.user._id),
    });
    assert.strictEqual(selfReq.status, 400);

    // 7. Concurrent duplicate requests -> only 1 succeeds, other gets 409
    const [r1, r2] = await Promise.all([
      request(port, "POST", "/api/friends/requests", a.token, {
        friendId: b.user.friendId,
      }),
      request(port, "POST", "/api/friends/requests", a.token, {
        friendId: b.user.friendId,
      }),
    ]);
    const statuses = [r1.status, r2.status].sort();
    assert.deepStrictEqual(statuses, [201, 409]);

    // 8. Sender cannot accept their own request; only recipient can
    const sentList = await request(port, "GET", "/api/friends/requests/sent", a.token);
    assert.strictEqual(sentList.status, 200);
    assert.strictEqual(sentList.body.requests.length, 1);
    const reqId = sentList.body.requests[0].id;

    const senderAccept = await request(
      port,
      "PATCH",
      `/api/friends/requests/${reqId}/accept`,
      a.token
    );
    assert.strictEqual(senderAccept.status, 403);

    // Recipient rejects -> cooldown blocks immediate spam
    const rejectRes = await request(
      port,
      "PATCH",
      `/api/friends/requests/${reqId}/reject`,
      b.token
    );
    assert.strictEqual(rejectRes.status, 200);

    const spamReq = await request(port, "POST", "/api/friends/requests", a.token, {
      targetUserId: String(b.user._id),
    });
    assert.strictEqual(spamReq.status, 429);

    // 9. Reciprocal request: C sends to A, then A sends to C -> auto-accepted!
    const cToA = await request(port, "POST", "/api/friends/requests", c.token, {
      targetUserId: String(a.user._id),
    });
    assert.strictEqual(cToA.status, 201);

    const aToC = await request(port, "POST", "/api/friends/requests", a.token, {
      targetUserId: String(c.user._id),
    });
    assert.strictEqual(aToC.status, 200);
    assert.strictEqual(aToC.body.autoAccepted, true);

    // Both see each other in /api/friends/me
    const aFriends = await request(port, "GET", "/api/friends/me?page=1&limit=10", a.token);
    const cFriends = await request(port, "GET", "/api/friends/me?page=1&limit=10", c.token);
    assert.strictEqual(aFriends.body.friends.length, 1);
    assert.strictEqual(cFriends.body.friends.length, 1);

    // Search retains existing friendship status
    const searchFriendStatus = await request(
      port,
      "GET",
      `/api/friends/search?q=${gammaUsername}`,
      a.token
    );
    assert.strictEqual(searchFriendStatus.status, 200);
    assert.strictEqual(searchFriendStatus.body.results[0].relationshipStatus, "friends");

    // 10. Public profile respects privacy settings
    const cViewsA = await request(
      port,
      "GET",
      `/api/friends/users/${a.user.friendId}`,
      c.token
    );
    assert.strictEqual(cViewsA.status, 200);
    assert.strictEqual(cViewsA.body.profile.learningProgress, null);
    assert.ok(cViewsA.body.profile.stats !== null);
    assert.strictEqual(cViewsA.body.profile.email, undefined);

    // 11. Cancel outgoing request
    const bToC = await request(port, "POST", "/api/friends/requests", b.token, {
      targetUserId: String(c.user._id),
    });
    assert.strictEqual(bToC.status, 201);

    // Search retains pending request_sent status
    const searchPendingStatus = await request(
      port,
      "GET",
      `/api/friends/search?q=${gammaUsername}`,
      b.token
    );
    assert.strictEqual(searchPendingStatus.status, 200);
    assert.strictEqual(searchPendingStatus.body.results[0].relationshipStatus, "request_sent");
    const bSent = await request(port, "GET", "/api/friends/requests/sent", b.token);
    const cancelId = bSent.body.requests[0].id;
    const cCancel = await request(
      port,
      "DELETE",
      `/api/friends/requests/${cancelId}`,
      c.token
    );
    assert.strictEqual(cCancel.status, 403);
    const bCancel = await request(
      port,
      "DELETE",
      `/api/friends/requests/${cancelId}`,
      b.token
    );
    assert.strictEqual(bCancel.status, 200);

    // 12. Remove friend removes for both users
    const remRes = await request(port, "DELETE", `/api/friends/${c.user._id}`, a.token);
    assert.strictEqual(remRes.status, 200);
    const cFriendsAfter = await request(port, "GET", "/api/friends/me", c.token);
    assert.strictEqual(cFriendsAfter.body.friends.length, 0);

    // 13. Block & Unblock policy
    const blockRes = await request(port, "POST", `/api/friends/block/${c.user._id}`, a.token);
    assert.strictEqual(blockRes.status, 200);

    // Blocked user excluded from search
    const searchBlocked = await request(
      port,
      "GET",
      `/api/friends/search?q=${gammaUsername}`,
      a.token
    );
    assert.strictEqual(searchBlocked.status, 200);
    assert.strictEqual(searchBlocked.body.results.length, 0);

    const blockedReq = await request(port, "POST", "/api/friends/requests", c.token, {
      targetUserId: String(a.user._id),
    });
    assert.strictEqual(blockedReq.status, 403);

    const blockedList = await request(port, "GET", "/api/friends/blocked", a.token);
    assert.strictEqual(blockedList.body.blockedUsers.length, 1);

    const unblockRes = await request(
      port,
      "DELETE",
      `/api/friends/block/${c.user._id}`,
      a.token
    );
    assert.strictEqual(unblockRes.status, 200);

    const aFriendsAfterUnblock = await request(port, "GET", "/api/friends/me", a.token);
    assert.strictEqual(aFriendsAfterUnblock.body.friends.length, 0);

    console.log("FRIENDS SYSTEM TEST SUITE PASSED (13/13 CHECKS)!");
  } finally {
    await Friendship.deleteMany({
      $or: [
        { userA: { $in: createdUserIds } },
        { userB: { $in: createdUserIds } },
      ],
    });
    await Block.deleteMany({
      $or: [
        { blocker: { $in: createdUserIds } },
        { blocked: { $in: createdUserIds } },
      ],
    });
    await User.deleteMany({ _id: { $in: createdUserIds } });
    server.close();
    await mongoose.disconnect();
  }
})();
