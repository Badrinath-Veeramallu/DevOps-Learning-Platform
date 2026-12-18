import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, "..");

const arenaSrc = fs.readFileSync(
  path.join(webRoot, "src/pages/ArenaPage.jsx"),
  "utf8"
);
const quickSrc = fs.readFileSync(
  path.join(webRoot, "src/pages/QuickBattlePage.jsx"),
  "utf8"
);
const terminalSrc = fs.readFileSync(
  path.join(webRoot, "src/pages/TerminalBattlePage.jsx"),
  "utf8"
);
const socketSrc = fs.readFileSync(
  path.join(webRoot, "src/services/socket.js"),
  "utf8"
);
const toastSrc = fs.readFileSync(
  path.join(webRoot, "src/components/battle/BattleInvitationToast.jsx"),
  "utf8"
);

// 1. ArenaPage battle XP labels, activity formatting & retry fix
assert(arenaSrc.includes("quick_battle_win"), "ArenaPage missing quick_battle_win label");
assert(arenaSrc.includes("terminal_battle_win"), "ArenaPage missing terminal_battle_win label");
assert(arenaSrc.includes('case "battle_completed"'), "ArenaPage missing battle_completed formatter");
assert(
  arenaSrc.includes('if (activeTab === "battles") loadBattleHistory'),
  "ArenaPage Retry button missing battles tab reload"
);

// 2. QuickBattlePage audit fixes
assert(!quickSrc.includes("+10 pts"), "QuickBattlePage still displays incorrect +10 pts");
assert(quickSrc.includes("+1 pt"), "QuickBattlePage missing +1 pt scoring label");
assert(
  quickSrc.includes('battle.battleStatus === "waiting" || battle.battleStatus === "cancelled"'),
  "QuickBattlePage missing waiting/cancelled view"
);
assert(
  quickSrc.includes("syncRemainingFromBattle"),
  "QuickBattlePage missing server remainingMs offset synchronization"
);
assert(
  quickSrc.includes('socket.on("connect", joinRoom)'),
  "QuickBattlePage missing socket connect room re-join"
);
assert(
  quickSrc.includes('window.addEventListener("beforeunload"'),
  "QuickBattlePage missing active battle beforeunload guard"
);

// 3. TerminalBattlePage audit fixes
assert(
  terminalSrc.includes('battle.battleStatus === "waiting" || battle.battleStatus === "cancelled"'),
  "TerminalBattlePage missing waiting/cancelled view"
);
assert(
  terminalSrc.includes("syncRemainingFromBattle"),
  "TerminalBattlePage missing server remainingMs offset synchronization"
);
assert(
  terminalSrc.includes('socket.on("connect", joinRoom)'),
  "TerminalBattlePage missing socket connect room re-join"
);
assert(
  terminalSrc.includes('window.addEventListener("beforeunload"'),
  "TerminalBattlePage missing active battle beforeunload guard"
);

// 4. Socket singleton always refreshes token before returning existing socket
assert(
  /if \(socketInstance\)\s*\{\s*socketInstance\.auth = \{ token \};/.test(socketSrc),
  "socket.js must refresh socketInstance.auth token on getBattleSocket()"
);

// 5. Cross-mode redirects, online indicators, and toast reconnect refresh
assert(quickSrc.includes("opp.isOnline"), "QuickBattlePage missing online presence pill");
assert(terminalSrc.includes("opp.isOnline"), "TerminalBattlePage missing online presence");
assert(
  toastSrc.includes('socket.on("connect", loadPending)'),
  "BattleInvitationToast missing connect invitation resync"
);

console.log("[PASS] Web Battle Arena regression checks passed.");

