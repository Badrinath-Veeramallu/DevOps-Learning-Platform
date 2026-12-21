
const mongoose = require("mongoose");
const { markPersistentStoreActive } = require("../utils/tokenRevocation");

let listenersAttached = false;

const READY_STATE_LABELS = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

function attachConnectionListeners() {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on("error", (err) => {
    console.error("[MongoDB] Connection error:", err.message);
  });

  mongoose.connection.on("disconnected", () => {
    console.warn("[MongoDB] Connection disconnected.");
  });

  mongoose.connection.on("reconnected", () => {
    console.log("[MongoDB] Connection reconnected.");
  });
}

function getDatabaseHealth() {
  const readyState = mongoose.connection ? mongoose.connection.readyState : 0;
  return {
    readyState,
    status: READY_STATE_LABELS[readyState] || "unknown",
    connected: readyState === 1,
  };
}

async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri || typeof uri !== "string" || !uri.trim()) {
    console.error("MongoDB connection failed: MONGODB_URI environment variable is missing.");
    process.exit(1);
  }

  attachConnectionListeners();
  markPersistentStoreActive();

  try {
    await mongoose.connect(uri.trim(), {
      maxPoolSize: 20,
      minPoolSize: 2,
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
      heartbeatFrequencyMS: 10000,
    });
    console.log("MongoDB connected successfully");
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  }
}

module.exports = connectDB;
module.exports.getDatabaseHealth = getDatabaseHealth;
