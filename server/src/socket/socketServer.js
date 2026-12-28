const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { createCorsOriginValidator } = require("../config/corsConfig");
const {
  hashToken,
  isTokenRevoked,
  isTokenRevokedInMemory,
} = require("../utils/tokenRevocation");
const User = require("../models/User");
const ApprovedTester = require("../models/ApprovedTester");
const { isInviteOnlyMode } = require("../config/authMode");
const { Battle } = require("../models/Battle");
const {
  finalizeBattleIfReady,
  getBattleStateForUser,
} = require("../services/battle/battleEngineService");
const {
  markSocketConnected,
  markSocketDisconnected,
  isUserOnline,
  clearOnlinePresence,
} = require("./presenceRegistry");

let ioInstance = null;
let deadlineSweepHandle = null;

function getIO() {
  return ioInstance;
}

function emitToUser(userId, event, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${String(userId)}`).emit(event, payload);
}

function emitToBattle(battleId, event, payload) {
  if (!ioInstance || !battleId) return;
  ioInstance.to(`battle:${String(battleId)}`).emit(event, payload);
}

async function broadcastBattleFinalized(battle) {
  if (!battle || !ioInstance) return;
  const battleId = String(battle._id || battle.id);
  const challengerId = String(battle.challenger);
  const opponentId = String(battle.opponent);

  emitToBattle(battleId, "battle:completed", {
    battleId,
    result: battle.result,
    winnerId: battle.winnerId ? String(battle.winnerId) : null,
  });

  try {
    const [cState, oState] = await Promise.all([
      getBattleStateForUser(battleId, challengerId),
      getBattleStateForUser(battleId, opponentId),
    ]);
    emitToUser(challengerId, "battle:result", cState);
    emitToUser(opponentId, "battle:result", oState);
  } catch (err) {
    console.error("[Socket] Failed to broadcast battle:result:", err.message);
  }
}

async function sweepExpiredBattles() {
  try {
    const now = new Date();
    const expired = await Battle.find({
      battleStatus: "active",
      deadline: { $lte: now },
      rewardsProcessed: false,
    })
      .select("_id")
      .lean();

    for (const b of expired) {
      const finalized = await finalizeBattleIfReady(b._id, { forceExpired: true });
      if (finalized && finalized.battleStatus === "completed") {
        emitToBattle(String(b._id), "battle:timer-expired", {
          battleId: String(b._id),
        });
        await broadcastBattleFinalized(finalized);
      }
    }
  } catch (err) {
    console.error("[Socket] sweepExpiredBattles error:", err.message);
  }
}

function initSocketServer(httpServer) {
  if (ioInstance) return ioInstance;

  ioInstance = new Server(httpServer, {
    cors: {
      origin: createCorsOriginValidator(),
      methods: ["GET", "POST", "PATCH", "DELETE"],
      allowedHeaders: ["Content-Type", "Authorization"],
      credentials: false,
    },
  });

  // Authenticate every socket connection via platform JWT
  ioInstance.use(async (socket, next) => {
    try {
      const rawToken =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || "").replace(/^Bearer\s+/i, "");

      if (!rawToken) {
        return next(new Error("Authentication token required"));
      }

      const decoded = jwt.verify(rawToken, process.env.JWT_SECRET, {
        algorithms: ["HS256"],
      });
      if (
        !decoded ||
        typeof decoded !== "object" ||
        typeof decoded.id !== "string" ||
        !mongoose.Types.ObjectId.isValid(decoded.id)
      ) {
        return next(new Error("Invalid or expired authentication token"));
      }
      if (await isTokenRevoked(rawToken)) {
        return next(new Error("Authentication token has been revoked"));
      }
      const user = await User.findById(decoded.id)
        .select("_id name username email role isEmailVerified")
        .lean();

      if (!user || !user.isEmailVerified) {
        return next(new Error("Unauthorized user"));
      }

      if (isInviteOnlyMode() && user.role !== "admin") {
        const normalizedEmail = String(user.email || "").toLowerCase().trim();
        const isApproved =
          normalizedEmail &&
          (await ApprovedTester.exists({
            email: normalizedEmail,
            status: "active",
          }));
        if (!isApproved) {
          return next(new Error("Invite access has been revoked"));
        }
      }

      if (isTokenRevokedInMemory(rawToken)) {
        return next(new Error("Authentication token has been revoked"));
      }

      socket.user = {
        id: String(user._id),
        name: user.name,
        username: user.username || null,
      };
      socket.data = {
        ...(socket.data || {}),
        tokenHash: hashToken(rawToken.trim()),
      };
      return next();
    } catch (err) {
      if (err && err.code === "REVOCATION_STORE_UNAVAILABLE") {
        return next(new Error("Authentication service temporarily unavailable"));
      }
      return next(new Error("Invalid or expired authentication token"));
    }
  });

  ioInstance.on("connection", (socket) => {
    const userId = socket.user.id;
    socket.join(`user:${userId}`);
    markSocketConnected(userId, socket.id);

    socket.on("battle:join", async ({ battleId } = {}, ack) => {
      try {
        if (!battleId) {
          if (typeof ack === "function") ack({ ok: false, message: "battleId required" });
          return;
        }
        const state = await getBattleStateForUser(battleId, userId);
        socket.join(`battle:${battleId}`);
        socket.emit("battle:reconnected", state);
        if (typeof ack === "function") ack({ ok: true, state });
      } catch (err) {
        if (typeof ack === "function") {
          ack({ ok: false, message: err.message || "Unable to join battle" });
        }
      }
    });

    socket.on("battle:leave", ({ battleId } = {}) => {
      if (battleId) {
        socket.leave(`battle:${battleId}`);
      }
    });

    socket.on("disconnect", () => {
      markSocketDisconnected(userId, socket.id);
    });
  });

  if (!deadlineSweepHandle) {
    deadlineSweepHandle = setInterval(() => {
      sweepExpiredBattles();
    }, 2000);
    if (typeof deadlineSweepHandle.unref === "function") {
      deadlineSweepHandle.unref();
    }
  }

  return ioInstance;
}

function disconnectSocketsByTokenHash(tokenHash) {
  if (!ioInstance || !tokenHash) return 0;
  let disconnected = 0;
  for (const sock of ioInstance.sockets.sockets.values()) {
    if (sock?.data?.tokenHash === tokenHash) {
      sock.disconnect(true);
      disconnected += 1;
    }
  }
  return disconnected;
}

function disconnectSocketsByUserId(userId) {
  if (!ioInstance || !userId) return 0;
  const targetId = String(userId);
  let disconnected = 0;
  for (const sock of ioInstance.sockets.sockets.values()) {
    if (sock?.user?.id === targetId) {
      sock.disconnect(true);
      disconnected += 1;
    }
  }
  return disconnected;
}

function closeSocketServer() {
  if (deadlineSweepHandle) {
    clearInterval(deadlineSweepHandle);
    deadlineSweepHandle = null;
  }
  clearOnlinePresence();
  if (ioInstance) {
    ioInstance.close();
    ioInstance = null;
  }
}

module.exports = {
  initSocketServer,
  closeSocketServer,
  disconnectSocketsByTokenHash,
  disconnectSocketsByUserId,
  isUserOnline,
  getIO,
  emitToUser,
  emitToBattle,
  broadcastBattleFinalized,
  sweepExpiredBattles,
};
