import { io } from "socket.io-client";
import { tokenStorage } from "./api";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const SOCKET_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");

let socketInstance = null;

export function getBattleSocket() {
  const token = tokenStorage.get();
  if (!token) return null;

  if (socketInstance) {
    if (!socketInstance.connected) {
      socketInstance.auth = { token };
      socketInstance.connect();
    }
    return socketInstance;
  }

  socketInstance = io(SOCKET_ORIGIN, {
    auth: { token },
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
  });

  return socketInstance;
}

export function disconnectBattleSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
