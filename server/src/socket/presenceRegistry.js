/**
 * Leaf in-memory registry tracking live Socket.IO connected users.
 * Kept dependency-free so socketServer and matchmakingService can both import
 * it without introducing a circular require chain.
 */

const onlineUserSockets = new Map();

function markSocketConnected(userId, socketId) {
  if (!userId || !socketId) return;
  const key = String(userId);
  let set = onlineUserSockets.get(key);
  if (!set) {
    set = new Set();
    onlineUserSockets.set(key, set);
  }
  set.add(socketId);
}

function markSocketDisconnected(userId, socketId) {
  if (!userId || !socketId) return;
  const key = String(userId);
  const set = onlineUserSockets.get(key);
  if (!set) return;
  set.delete(socketId);
  if (set.size === 0) {
    onlineUserSockets.delete(key);
  }
}

function isUserOnline(userId) {
  if (!userId) return false;
  const set = onlineUserSockets.get(String(userId));
  return Boolean(set && set.size > 0);
}

function clearOnlinePresence() {
  onlineUserSockets.clear();
}

module.exports = {
  markSocketConnected,
  markSocketDisconnected,
  isUserOnline,
  clearOnlinePresence,
};

