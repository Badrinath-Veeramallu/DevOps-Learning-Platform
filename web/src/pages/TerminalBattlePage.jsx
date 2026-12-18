import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { battleAPI } from "../services/api";
import { getBattleSocket } from "../services/socket";
import { BattleIntroOverlay } from "../components/battle/BattleIntroOverlay";

function formatClock(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatDurationMs(ms) {
  if (ms === null || ms === undefined) return "—";
  const sec = Math.max(0, Math.round(ms / 1000));
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return mins > 0 ? `${mins}m ${rem}s` : `${rem}s`;
}

function formatPromptPath(cwd = "/home/player") {
  if (cwd === "/home/player") return "~";
  if (cwd.startsWith("/home/player/")) return `~/${cwd.slice("/home/player/".length)}`;
  return cwd || "~";
}

function PlayerAvatar({ player, sizeClass = "esports-avatar" }) {
  if (player?.avatar) {
    return <img src={player.avatar} alt={player.name || "Player"} className={sizeClass} />;
  }
  return (
    <div className={`${sizeClass}-ph`} aria-hidden="true">
      {player?.name ? player.name.charAt(0).toUpperCase() : "P"}
    </div>
  );
}

export const TerminalBattlePage = () => {
  const { battleId } = useParams();
  const navigate = useNavigate();

  // Lobby state
  const [searchQuery, setSearchQuery] = useState("");
  const [opponents, setOpponents] = useState([]);
  const [myRating, setMyRating] = useState(null);
  const [invitations, setInvitations] = useState({ received: [], sent: [] });
  const [activeBattle, setActiveBattle] = useState(null);
  const [lobbyLoading, setLobbyLoading] = useState(false);

  // Active/completed battle state
  const [battle, setBattle] = useState(null);
  const [battleLoading, setBattleLoading] = useState(false);
  const [showIntro, setShowIntro] = useState(false);
  const [remainingMs, setRemainingMs] = useState(300000);
  const [clientDeadlineMs, setClientDeadlineMs] = useState(null);
  const [commandInput, setCommandInput] = useState("");
  const [executing, setExecuting] = useState(false);
  const [historyCursor, setHistoryCursor] = useState(-1);
  const [showChallengeDetails, setShowChallengeDetails] = useState(false);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [busyActionId, setBusyActionId] = useState(null);

  const terminalEndRef = useRef(null);
  const inputRef = useRef(null);
  const searchQueryRef = useRef(searchQuery);

  useEffect(() => {
    searchQueryRef.current = searchQuery;
  }, [searchQuery]);

  const syncRemainingFromBattle = useCallback((b) => {
    if (!b) return;
    const maxMs = (b.durationSeconds || 300) * 1000;
    const serverLeft =
      typeof b.remainingMs === "number"
        ? Math.min(maxMs, Math.max(0, b.remainingMs))
        : b.deadline
        ? Math.min(maxMs, Math.max(0, new Date(b.deadline).getTime() - Date.now()))
        : maxMs;
    setRemainingMs(serverLeft);
    setClientDeadlineMs(b.battleStatus === "active" && b.deadline ? Date.now() + serverLeft : null);
  }, []);

  const loadLobby = useCallback(async (q = searchQueryRef.current) => {
    setLobbyLoading(true);
    setError("");
    try {
      const [oppRes, invRes, activeRes] = await Promise.all([
        battleAPI.getOpponents(q),
        battleAPI.getInvitations(),
        battleAPI.getActiveBattle(),
      ]);
      setOpponents(oppRes.opponents || []);
      setMyRating(oppRes.myRating || null);
      setInvitations({
        received: (invRes.received || []).filter((i) => i.battleMode === "terminal_battle"),
        sent: (invRes.sent || []).filter((i) => i.battleMode === "terminal_battle"),
      });
      setActiveBattle(activeRes.activeBattle || null);
    } catch (err) {
      setError(err.message || "Failed to load Terminal Battle lobby.");
    } finally {
      setLobbyLoading(false);
    }
  }, []);

  const loadBattle = useCallback(
    async (id) => {
      if (!id) return;
      setBattleLoading(true);
      setError("");
      try {
        const res = await battleAPI.getBattle(id);
        const b = res.battle;
        if (b?.battleMode === "quick_battle") {
          navigate(`/arena/quick-battle/${b.id}`, { replace: true });
          return;
        }
        setBattle(b);
        syncRemainingFromBattle(b);

        if (b?.battleStatus === "active" && b?.startTime) {
          let alreadySeen = false;
          try {
            alreadySeen = sessionStorage.getItem(`battle_intro_seen_${b.id}`) === "1";
          } catch {
            alreadySeen = false;
          }
          const myStateObj = b.role === "challenger" ? b.challengerState : b.opponentState;
          const hasProgress = (myStateObj?.commandsExecuted ?? 0) > 0;
          const serverLeft =
            typeof b.remainingMs === "number"
              ? b.remainingMs
              : Math.max(0, new Date(b.deadline).getTime() - Date.now());
          const elapsedMs = (b.durationSeconds || 300) * 1000 - serverLeft;
          if (!alreadySeen && !hasProgress && elapsedMs < 6000) {
            setShowIntro(true);
          }
        }
      } catch (err) {
        setError(err.message || "Unable to load terminal battle.");
      } finally {
        setBattleLoading(false);
      }
    },
    [navigate, syncRemainingFromBattle]
  );

  useEffect(() => {
    if (!battleId) {
      setBattle(null);
      setClientDeadlineMs(null);
      setShowIntro(false);
      const timer = setTimeout(() => {
        loadLobby(searchQuery);
      }, searchQuery ? 250 : 0);
      return () => clearTimeout(timer);
    }
    loadBattle(battleId);
    return undefined;
  }, [battleId, loadLobby, loadBattle, searchQuery]);

  // Warn before accidental tab close / refresh during an active battle
  useEffect(() => {
    if (battle?.battleStatus !== "active") return undefined;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [battle?.battleStatus]);

  // Auto-scroll terminal output to bottom when history updates
  useEffect(() => {
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [battle?.terminalSession?.commandHistory?.length]);

  // Server-authoritative 5-minute countdown ticker (offset against server remainingMs)
  const activeBattleId = battle?.id;
  const activeBattleStatus = battle?.battleStatus;
  const activeDurationSec = battle?.durationSeconds;
  useEffect(() => {
    if (!activeBattleId || activeBattleStatus !== "active" || !clientDeadlineMs) return undefined;
    const maxDurationMs = (activeDurationSec || 300) * 1000;

    const interval = setInterval(() => {
      const left = Math.min(maxDurationMs, Math.max(0, clientDeadlineMs - Date.now()));
      setRemainingMs(left);
      if (left <= 0) {
        clearInterval(interval);
        loadBattle(activeBattleId);
      }
    }, 250);
    return () => clearInterval(interval);
  }, [activeBattleId, activeBattleStatus, activeDurationSec, clientDeadlineMs, loadBattle]);

  // Socket.IO real-time synchronization
  useEffect(() => {
    const socket = getBattleSocket();
    if (!socket) return undefined;

    const joinRoom = () => {
      if (battleId) {
        socket.emit("battle:join", { battleId });
      }
    };
    joinRoom();

    const onAccepted = ({ battleId: acceptedId, battleMode }) => {
      if (acceptedId && acceptedId !== battleId) {
        const path =
          battleMode === "terminal_battle"
            ? `/arena/terminal-battle/${acceptedId}`
            : `/arena/quick-battle/${acceptedId}`;
        navigate(path);
      }
    };

    const onInvitationEvent = () => {
      if (!battleId) {
        loadLobby(searchQueryRef.current);
      } else {
        loadBattle(battleId);
      }
    };

    const onLiveProgress = (payload) => {
      if (!battleId || payload?.battleId !== battleId) return;
      if (payload.challengerState || payload.opponentState) {
        setBattle((prev) =>
          prev
            ? {
                ...prev,
                challengerState: payload.challengerState || prev.challengerState,
                opponentState: payload.opponentState || prev.opponentState,
              }
            : prev
        );
      } else {
        loadBattle(battleId);
      }
    };

    const onBattleFinalized = (payload) => {
      if (battleId && payload?.battleId === battleId) {
        loadBattle(battleId);
      }
    };

    const onBattleResult = (resultState) => {
      if (battleId && resultState?.id === battleId) {
        setBattle(resultState);
        syncRemainingFromBattle(resultState);
      }
    };

    const onReconnected = (state) => {
      if (battleId && state?.id === battleId) {
        setBattle(state);
        syncRemainingFromBattle(state);
      }
    };

    socket.on("connect", joinRoom);
    socket.on("battle:invitation", onInvitationEvent);
    socket.on("battle:invitation-declined", onInvitationEvent);
    socket.on("battle:invitation-accepted", onAccepted);
    socket.on("battle:terminal-progress", onLiveProgress);
    socket.on("battle:player-completed", onLiveProgress);
    socket.on("battle:timer-expired", onBattleFinalized);
    socket.on("battle:completed", onBattleFinalized);
    socket.on("battle:result", onBattleResult);
    socket.on("battle:reconnected", onReconnected);

    return () => {
      if (battleId) socket.emit("battle:leave", { battleId });
      socket.off("connect", joinRoom);
      socket.off("battle:invitation", onInvitationEvent);
      socket.off("battle:invitation-declined", onInvitationEvent);
      socket.off("battle:invitation-accepted", onAccepted);
      socket.off("battle:terminal-progress", onLiveProgress);
      socket.off("battle:player-completed", onLiveProgress);
      socket.off("battle:timer-expired", onBattleFinalized);
      socket.off("battle:completed", onBattleFinalized);
      socket.off("battle:result", onBattleResult);
      socket.off("battle:reconnected", onReconnected);
    };
  }, [battleId, loadLobby, loadBattle, navigate, syncRemainingFromBattle]);

  const handleIntroComplete = useCallback(() => {
    setShowIntro(false);
    if (inputRef.current) inputRef.current.focus();
  }, []);

  const handleChallenge = async (opponentId) => {
    setBusyActionId(`challenge:${opponentId}`);
    setError("");
    setStatusMsg("");
    try {
      await battleAPI.sendInvitation(opponentId, "terminal_battle");
      setStatusMsg("Terminal Battle invitation sent! Waiting for your friend to accept.");
      if (!battleId) {
        await loadLobby(searchQueryRef.current);
      }
    } catch (err) {
      setError(err.message || "Could not send Terminal Battle challenge.");
    } finally {
      setBusyActionId(null);
    }
  };

  const handleAcceptInvite = async (id) => {
    setBusyActionId(`accept:${id}`);
    setError("");
    try {
      await battleAPI.acceptInvitation(id);
      navigate(`/arena/terminal-battle/${id}`);
    } catch (err) {
      setError(err.message || "Failed to accept invitation.");
      await loadLobby(searchQuery);
    } finally {
      setBusyActionId(null);
    }
  };

  const handleDeclineInvite = async (id) => {
    setBusyActionId(`decline:${id}`);
    setError("");
    try {
      await battleAPI.declineInvitation(id);
      await loadLobby(searchQuery);
    } catch (err) {
      setError(err.message || "Failed to decline invitation.");
    } finally {
      setBusyActionId(null);
    }
  };

  const handleCancelInvite = async (id) => {
    setBusyActionId(`cancel:${id}`);
    setError("");
    try {
      await battleAPI.cancelInvitation(id);
      await loadLobby(searchQuery);
    } catch (err) {
      setError(err.message || "Failed to cancel invitation.");
    } finally {
      setBusyActionId(null);
    }
  };

  const handleExecuteCommand = async (e) => {
    e.preventDefault();
    const cmd = commandInput.trim();
    if (!cmd || executing || !battle) return;

    setExecuting(true);
    setError("");
    try {
      const res = await battleAPI.executeTerminalCommand(battle.id, cmd);
      const t = res.terminal;
      setCommandInput("");
      setHistoryCursor(-1);

      if (t?.battleCompleted) {
        await loadBattle(battle.id);
      } else {
        setBattle((prev) => {
          if (!prev) return prev;
          const prevHist = prev.terminalSession?.commandHistory || [];
          const nextHist = t.clearTerminal
            ? []
            : [
                ...prevHist,
                {
                  command: cmd,
                  output: t.output,
                  exitCode: t.exitCode,
                  cwd: t.cwd,
                },
              ];
          return {
            ...prev,
            challengerState: t.challengerState || prev.challengerState,
            opponentState: t.opponentState || prev.opponentState,
            terminalSession: {
              ...prev.terminalSession,
              cwd: t.cwd,
              commandHistory: nextHist,
              commandsExecuted: t.commandsExecuted,
              completionPct: t.completionPct,
              score: t.score,
              ruleProgress: t.ruleProgress,
            },
          };
        });
      }
    } catch (err) {
      if (err.battleExpired) {
        await loadBattle(battle.id);
      } else {
        setError(err.message || "Failed to execute command.");
      }
    } finally {
      setExecuting(false);
      if (inputRef.current) inputRef.current.focus();
    }
  };

  const handleResetEnv = async () => {
    if (!battle || executing) return;
    setExecuting(true);
    setError("");
    try {
      const res = await battleAPI.resetTerminalSession(battle.id);
      const t = res.terminal;
      setBattle((prev) =>
        prev
          ? {
              ...prev,
              challengerState: t.challengerState || prev.challengerState,
              opponentState: t.opponentState || prev.opponentState,
              terminalSession: {
                ...prev.terminalSession,
                cwd: t.cwd,
                commandHistory: t.commandHistory,
                commandsExecuted: t.commandsExecuted,
                completionPct: t.completionPct,
                score: t.score,
                ruleProgress: t.ruleProgress,
              },
            }
          : prev
      );
    } catch (err) {
      setError(err.message || "Failed to reset terminal environment.");
    } finally {
      setExecuting(false);
    }
  };

  const handleKeyDown = (e) => {
    const cmds = (battle?.terminalSession?.commandHistory || [])
      .map((h) => h.command)
      .filter((c) => c && c !== "[environment reset]");
    if (cmds.length === 0) return;

    if (e.key === "ArrowUp") {
      e.preventDefault();
      const nextCursor = historyCursor < 0 ? cmds.length - 1 : Math.max(0, historyCursor - 1);
      setHistoryCursor(nextCursor);
      setCommandInput(cmds[nextCursor] || "");
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (historyCursor < 0) return;
      if (historyCursor >= cmds.length - 1) {
        setHistoryCursor(-1);
        setCommandInput("");
      } else {
        const nextCursor = historyCursor + 1;
        setHistoryCursor(nextCursor);
        setCommandInput(cmds[nextCursor] || "");
      }
    }
  };

  // =========================================================================
  // VIEW 1: TERMINAL BATTLE LOBBY
  // =========================================================================
  if (!battleId) {
    return (
      <div className="arena-page-wrapper">
        <div className="arena-page-container">
          <div className="profile-back-nav">
            <Link to="/arena" className="back-link">
              &larr; Back to Arena
            </Link>
          </div>

          <section className="arena-hero-card">
            <div className="arena-title-row">
              <h1>Terminal Battle — 1v1 Linux Challenge</h1>
              <span className="arena-league-badge league-gold">5 Minutes · Virtual Linux</span>
            </div>
            <p className="arena-player-bio" style={{ marginTop: "0.45rem" }}>
              Compete head-to-head against a friend in isolated virtual Linux terminals. Complete
              real filesystem, permission, and text-processing tasks before the 5-minute clock expires.
            </p>
            {myRating && (
              <div className="arena-kpi-strip">
                <div className="arena-kpi-box">
                  <span className="arena-kpi-val">{myRating.currentRating}</span>
                  <span className="arena-kpi-lbl">Battle Rating</span>
                </div>
                <div className="arena-kpi-box">
                  <span className="arena-kpi-val">{myRating.wins}</span>
                  <span className="arena-kpi-lbl">Wins</span>
                </div>
                <div className="arena-kpi-box">
                  <span className="arena-kpi-val">{myRating.losses}</span>
                  <span className="arena-kpi-lbl">Losses</span>
                </div>
                <div className="arena-kpi-box">
                  <span className="arena-kpi-val">{myRating.draws}</span>
                  <span className="arena-kpi-lbl">Draws</span>
                </div>
              </div>
            )}
          </section>

          {error && (
            <div className="alert-error" role="alert" style={{ marginBottom: "1rem" }}>
              <span>{error}</span>
            </div>
          )}
          {statusMsg && (
            <div className="alert-success" role="status" style={{ marginBottom: "1rem" }}>
              <span>{statusMsg}</span>
            </div>
          )}

          {activeBattle && (
            <div className="arena-panel" style={{ marginBottom: "1.25rem", borderColor: "#f59e0b" }}>
              <div className="arena-panel-head" style={{ marginBottom: 0 }}>
                <div>
                  <h2>Active Battle in Progress</h2>
                  <p>You have an ongoing battle. Rejoin before the timer expires!</p>
                </div>
                <Link
                  to={
                    activeBattle.battleMode === "terminal_battle"
                      ? `/arena/terminal-battle/${activeBattle.id}`
                      : `/arena/quick-battle/${activeBattle.id}`
                  }
                  className="btn-friends-primary"
                >
                  Rejoin Battle &rarr;
                </Link>
              </div>
            </div>
          )}

          {(invitations.received.length > 0 || invitations.sent.length > 0) && (
            <section className="arena-panel" style={{ marginBottom: "1.25rem" }}>
              <div className="arena-panel-head">
                <div>
                  <h2>Terminal Battle Invitations</h2>
                  <p>Accept incoming challenges or manage pending invites.</p>
                </div>
              </div>
              <div className="arena-feed-list">
                {invitations.received.map((inv) => (
                  <div key={inv.id} className="arena-feed-item">
                    <div>
                      <strong>{inv.challenger?.name}</strong>{" "}
                      {inv.challenger?.username && <span>(@{inv.challenger.username})</span>}
                      <div className="lb-sub">
                        Rating: {inv.challenger?.rating ?? 1000} · Terminal Battle (5 min)
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      <button
                        type="button"
                        className="btn-friends-primary"
                        disabled={busyActionId === `accept:${inv.id}`}
                        onClick={() => handleAcceptInvite(inv.id)}
                      >
                        {busyActionId === `accept:${inv.id}` ? "Joining..." : "Accept"}
                      </button>
                      <button
                        type="button"
                        className="btn-friends-danger"
                        disabled={busyActionId === `decline:${inv.id}`}
                        onClick={() => handleDeclineInvite(inv.id)}
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
                {invitations.sent.map((inv) => (
                  <div key={inv.id} className="arena-feed-item">
                    <div>
                      Waiting on <strong>{inv.opponent?.name}</strong>{" "}
                      {inv.opponent?.username && <span>(@{inv.opponent.username})</span>}
                      <div className="lb-sub">Terminal Battle invitation pending</div>
                    </div>
                    <button
                      type="button"
                      className="btn-friends-secondary"
                      disabled={busyActionId === `cancel:${inv.id}`}
                      onClick={() => handleCancelInvite(inv.id)}
                    >
                      Cancel
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="arena-panel">
            <div className="arena-panel-head">
              <div>
                <h2>Challenge a Friend</h2>
                <p>Select an accepted friend to start a 5-minute Terminal Battle.</p>
              </div>
              <input
                type="search"
                className="friends-search-input"
                placeholder="Search friends..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ maxWidth: "260px" }}
              />
            </div>

            {lobbyLoading ? (
              <div className="friends-empty-state">Loading friends...</div>
            ) : opponents.length === 0 ? (
              <div className="friends-empty-state">
                <p style={{ margin: "0 0 0.75rem" }}>
                  No accepted friends found. Add friends first to start a Terminal Battle!
                </p>
                <Link to="/friends" className="btn-friends-primary">
                  Go to Friends
                </Link>
              </div>
            ) : (
              <div className="arena-feed-list">
                {opponents.map((opp) => (
                  <div key={opp.userId} className="arena-feed-item">
                    <div>
                      <strong>{opp.name}</strong>{" "}
                      {opp.username && <span style={{ color: "#64748b" }}>(@{opp.username})</span>}
                      <div className="lb-sub">
                        {opp.league} · Level {opp.level} · Rating {opp.rating} ·{" "}
                        {opp.isOnline ? "Online" : "Offline"}
                      </div>
                    </div>
                    {opp.inActiveBattle ? (
                      <span className="rel-status-pill rel-muted">In Battle</span>
                    ) : opp.hasPendingInviteFromMe ? (
                      <span className="rel-status-pill rel-pending">Invite Sent</span>
                    ) : (
                      <button
                        type="button"
                        className="btn-friends-primary"
                        disabled={Boolean(activeBattle) || busyActionId === `challenge:${opp.userId}`}
                        onClick={() => handleChallenge(opp.userId)}
                      >
                        {busyActionId === `challenge:${opp.userId}` ? "Sending..." : "Challenge"}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: LOADING / NOT FOUND
  // =========================================================================
  if (battleLoading && !battle) {
    return (
      <div className="esports-arena-shell">
        <div className="arena-page-container">
          <div className="esports-empty-card">Provisioning Isolated Terminal...</div>
        </div>
      </div>
    );
  }

  if (!battle) {
    return (
      <div className="esports-arena-shell">
        <div className="arena-page-container">
          <Link to="/arena/terminal-battle" className="esports-back-link">
            &larr; Back to Terminal Battle Lobby
          </Link>
          <div className="alert-error" role="alert" style={{ marginTop: "1rem" }}>
            <span>{error || "Terminal battle not found."}</span>
          </div>
        </div>
      </div>
    );
  }

  const myState = battle.role === "challenger" ? battle.challengerState : battle.opponentState;
  const oppState = battle.role === "challenger" ? battle.opponentState : battle.challengerState;
  const mePlayer = battle.role === "challenger" ? battle.challenger : battle.opponent;
  const oppPlayer = battle.role === "challenger" ? battle.opponent : battle.challenger;
  const challenge = battle.challenge || {};
  const session = battle.terminalSession || {};

  // =========================================================================
  // VIEW 3: RESULTS SCREEN
  // =========================================================================
  if (battle.battleStatus === "completed") {
    const isDraw = battle.result === "draw";
    const didWin =
      !isDraw &&
      ((battle.role === "challenger" && battle.result === "challenger_win") ||
        (battle.role === "opponent" && battle.result === "opponent_win"));
    const winnerPlayer = isDraw
      ? null
      : battle.result === "challenger_win"
      ? battle.challenger
      : battle.opponent;
    const themeClass = isDraw
      ? "result-theme-draw"
      : didWin
      ? "result-theme-victory"
      : "result-theme-defeat";
    const resultBanner = isDraw ? "DRAW" : didWin ? "VICTORY" : "DEFEAT";

    return (
      <div className="esports-arena-shell">
        <div className="arena-page-container">
          <section className={`esports-result-hero ${themeClass}`}>
            <div className="result-banner-top">
              <span className="result-mode-tag">
                TERMINAL BATTLE · {challenge.category?.toUpperCase() || "LINUX"} ·{" "}
                {challenge.title?.toUpperCase() || "CHALLENGE"}
              </span>
              <h1 className="result-headline">{resultBanner}</h1>
              {winnerPlayer ? (
                <div className="winner-spotlight">
                  <PlayerAvatar player={winnerPlayer} sizeClass="winner-avatar" />
                  <span>
                    Winner: <strong>{winnerPlayer.name}</strong>
                    {winnerPlayer.username ? ` (@${winnerPlayer.username})` : ""}
                  </span>
                </div>
              ) : (
                <p className="draw-subtitle">Both engineers finished tied!</p>
              )}
            </div>

            <div className="esports-vs-scoreboard">
              <div className={`esports-result-player ${didWin ? "player-winner-glow" : ""}`}>
                <div className="erp-header">
                  <PlayerAvatar player={mePlayer} sizeClass="esports-avatar" />
                  <div>
                    <strong>{mePlayer?.name} (You)</strong>
                    <span>@{mePlayer?.username || mePlayer?.friendId}</span>
                  </div>
                </div>
                <div className="erp-score-big">{myState?.score ?? 0}/100</div>
                <div className="erp-stats-grid">
                  <div>
                    <strong className="stat-green">{myState?.completionPct ?? 0}%</strong>
                    <span>Task Done</span>
                  </div>
                  <div>
                    <strong>{myState?.commandsExecuted ?? 0}</strong>
                    <span>Commands</span>
                  </div>
                  <div>
                    <strong>{formatDurationMs(myState?.timeTakenMs)}</strong>
                    <span>Time</span>
                  </div>
                  <div>
                    <strong>{challenge.difficulty?.toUpperCase() || "LINUX"}</strong>
                    <span>Difficulty</span>
                  </div>
                </div>
                <div className="erp-rewards-row">
                  <span className="reward-xp-pill">+{myState?.xpAwarded ?? 0} XP</span>
                  <span
                    className={`reward-elo-pill ${
                      (myState?.ratingDelta ?? 0) >= 0 ? "elo-up" : "elo-down"
                    }`}
                  >
                    {(myState?.ratingDelta ?? 0) >= 0
                      ? `+${myState?.ratingDelta ?? 0}`
                      : myState?.ratingDelta}{" "}
                    Rating ({myState?.ratingAfter ?? mePlayer?.rating})
                  </span>
                </div>
              </div>

              <div className="esports-vs-divider">VS</div>

              <div
                className={`esports-result-player ${
                  !isDraw && !didWin ? "player-winner-glow" : ""
                }`}
              >
                <div className="erp-header">
                  <PlayerAvatar player={oppPlayer} sizeClass="esports-avatar" />
                  <div>
                    <strong>{oppPlayer?.name}</strong>
                    <span>@{oppPlayer?.username || oppPlayer?.friendId}</span>
                  </div>
                </div>
                <div className="erp-score-big">{oppState?.score ?? 0}/100</div>
                <div className="erp-stats-grid">
                  <div>
                    <strong className="stat-green">{oppState?.completionPct ?? 0}%</strong>
                    <span>Task Done</span>
                  </div>
                  <div>
                    <strong>{oppState?.commandsExecuted ?? 0}</strong>
                    <span>Commands</span>
                  </div>
                  <div>
                    <strong>{formatDurationMs(oppState?.timeTakenMs)}</strong>
                    <span>Time</span>
                  </div>
                  <div>
                    <strong>{challenge.difficulty?.toUpperCase() || "LINUX"}</strong>
                    <span>Difficulty</span>
                  </div>
                </div>
                <div className="erp-rewards-row">
                  <span className="reward-xp-pill">+{oppState?.xpAwarded ?? 0} XP</span>
                  <span
                    className={`reward-elo-pill ${
                      (oppState?.ratingDelta ?? 0) >= 0 ? "elo-up" : "elo-down"
                    }`}
                  >
                    {(oppState?.ratingDelta ?? 0) >= 0
                      ? `+${oppState?.ratingDelta ?? 0}`
                      : oppState?.ratingDelta}{" "}
                    Rating ({oppState?.ratingAfter ?? oppPlayer?.rating})
                  </span>
                </div>
              </div>
            </div>

            <div className="esports-result-actions">
              <button
                type="button"
                className="btn-esports-secondary"
                onClick={() => setShowChallengeDetails((v) => !v)}
              >
                {showChallengeDetails ? "Hide Challenge Details" : "View Challenge Details"}
              </button>
              <button
                type="button"
                className="btn-esports-primary"
                disabled={busyActionId === `challenge:${oppPlayer?.id}`}
                onClick={() => oppPlayer?.id && handleChallenge(oppPlayer.id)}
              >
                {busyActionId === `challenge:${oppPlayer?.id}` ? "Sending..." : "Rematch"}
              </button>
              <Link to="/arena" className="btn-esports-ghost">
                Return to Arena
              </Link>
            </div>
          </section>

          {showChallengeDetails && (
            <section className="esports-review-panel">
              <h2>
                {challenge.title} ({challenge.category})
              </h2>
              <p style={{ color: "#cbd5e1", marginBottom: "0.9rem" }}>{challenge.description}</p>
              <ul className="tb-instruction-list">
                {(challenge.instructions || []).map((inst, idx) => (
                  <li key={idx}>{inst}</li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 3B: WAITING / CANCELLED INVITATION VIEW
  // =========================================================================
  if (battle.battleStatus === "waiting" || battle.battleStatus === "cancelled") {
    const isWaiting = battle.battleStatus === "waiting";
    const isChallenger = battle.role === "challenger";
    return (
      <div className="esports-arena-shell">
        <div className="arena-page-container">
          <Link to="/arena/terminal-battle" className="esports-back-link">
            &larr; Back to Terminal Battle Lobby
          </Link>
          {error && (
            <div className="alert-error" role="alert" style={{ marginTop: "1rem" }}>
              <span>{error}</span>
            </div>
          )}
          <section className="esports-question-card" style={{ marginTop: "1rem", textAlign: "center" }}>
            <span className="esports-vs-pill">
              {isWaiting ? "WAITING IN LOBBY" : "BATTLE CANCELLED"}
            </span>
            <h2 style={{ color: "#f8fafc", marginTop: "0.75rem" }}>
              {isWaiting
                ? isChallenger
                  ? `Waiting for ${oppPlayer?.name || "opponent"} to accept...`
                  : `${oppPlayer?.name || "Your friend"} challenged you to a Terminal Battle`
                : "This battle invitation was declined, cancelled, or expired."}
            </h2>
            <p style={{ color: "#94a3b8", marginBottom: "1.25rem" }}>
              {isWaiting
                ? "Real DevOps command challenge · 5 minutes · Live 1v1"
                : "Head back to the Terminal Battle lobby to start a new match."}
            </p>
            <div className="esports-result-actions" style={{ justifyContent: "center" }}>
              {isWaiting && !isChallenger && (
                <>
                  <button
                    type="button"
                    className="btn-esports-primary"
                    disabled={busyActionId === `accept:${battle.id}`}
                    onClick={async () => {
                      await handleAcceptInvite(battle.id);
                      await loadBattle(battle.id);
                    }}
                  >
                    {busyActionId === `accept:${battle.id}` ? "Starting..." : "Accept Battle"}
                  </button>
                  <button
                    type="button"
                    className="btn-esports-ghost"
                    disabled={busyActionId === `decline:${battle.id}`}
                    onClick={async () => {
                      await handleDeclineInvite(battle.id);
                      navigate("/arena/terminal-battle");
                    }}
                  >
                    Decline
                  </button>
                </>
              )}
              {isWaiting && isChallenger && (
                <button
                  type="button"
                  className="btn-esports-ghost"
                  disabled={busyActionId === `cancel:${battle.id}`}
                  onClick={async () => {
                    await handleCancelInvite(battle.id);
                    navigate("/arena/terminal-battle");
                  }}
                >
                  {busyActionId === `cancel:${battle.id}` ? "Cancelling..." : "Cancel Invite"}
                </button>
              )}
              <Link to="/arena/terminal-battle" className="btn-esports-secondary">
                Back to Lobby
              </Link>
            </div>
          </section>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 4: ACTIVE TERMINAL BATTLE SCREEN
  // =========================================================================
  const isLowTime = remainingMs > 0 && remainingMs <= 15000;
  const iFinished = Boolean(myState?.completedAt);

  return (
    <div className="esports-arena-shell">
      {showIntro && (
        <BattleIntroOverlay
          battleId={battle.id}
          challenger={battle.challenger}
          opponent={battle.opponent}
          onComplete={handleIntroComplete}
        />
      )}

      <div className="arena-page-container">
        {/* Live Scoreboard & 5-Minute Timer */}
        <section className="esports-scoreboard-card">
          <div className="esports-player-slot">
            <PlayerAvatar player={mePlayer} sizeClass="esports-avatar" />
            <div className="esports-player-info">
              <span className="esports-tag-you">YOU</span>
              <strong>{mePlayer?.name}</strong>
              <span className="esports-sub-handle">
                {myState?.completionPct ?? 0}% complete · {myState?.commandsExecuted ?? 0} cmds
              </span>
            </div>
            <div className="esports-live-score">{myState?.score ?? 0}/100</div>
          </div>

          <div className={`esports-timer-center ${isLowTime ? "timer-warning-pulse" : ""}`}>
            <span className="esports-vs-pill">TERMINAL BATTLE</span>
            <span className="esports-timer-clock">{formatClock(remainingMs)}</span>
            <span className="esports-timer-sub">
              {isLowTime ? "HURRY!" : "TIME REMAINING"}
            </span>
          </div>

          <div className="esports-player-slot esports-player-right">
            <div className="esports-live-score">{oppState?.score ?? 0}/100</div>
            <div className="esports-player-info" style={{ textAlign: "right" }}>
              <span className="esports-tag-opp">OPPONENT</span>
              <strong>{oppPlayer?.name}</strong>
              <span className="esports-sub-handle">
                {oppState?.completedAt
                  ? "Finished!"
                  : `${oppState?.completionPct ?? 0}% complete`}
              </span>
            </div>
            <PlayerAvatar player={oppPlayer} sizeClass="esports-avatar" />
          </div>
        </section>

        {error && (
          <div className="alert-error" role="alert" style={{ marginBottom: "1rem" }}>
            <span>{error}</span>
          </div>
        )}

        <div className="tb-workspace-grid">
          {/* Left Panel: Challenge Instructions & Live Check Status */}
          <aside className="tb-challenge-panel">
            <div className="esports-q-topbar">
              <span className="esports-q-counter">{challenge.category || "LINUX"}</span>
              <span className={`esports-diff-pill diff-${challenge.difficulty || "easy"}`}>
                {(challenge.difficulty || "easy").toUpperCase()}
              </span>
            </div>
            <h2 className="tb-challenge-title">{challenge.title}</h2>
            <p className="tb-challenge-desc">{challenge.description}</p>

            <h3 className="tb-section-label">Mission Instructions</h3>
            <ol className="tb-instruction-list">
              {(challenge.instructions || []).map((inst, idx) => (
                <li key={idx}>{inst}</li>
              ))}
            </ol>

            <h3 className="tb-section-label">
              Evaluation Progress ({session.completionPct ?? 0}%)
            </h3>
            <div className="esports-progress-track" style={{ marginBottom: "0.75rem" }}>
              <div
                className="esports-progress-fill"
                style={{ width: `${session.completionPct ?? 0}%` }}
              />
            </div>
            <ul className="tb-checks-list">
              {(session.ruleProgress || []).map((rule) => (
                <li key={rule.id} className={rule.passed ? "check-passed" : "check-pending"}>
                  <span>{rule.passed ? "✓" : "○"}</span>
                  <span>{rule.label}</span>
                </li>
              ))}
            </ul>

            <h3 className="tb-section-label">Supported Commands</h3>
            <div className="tb-commands-chips">
              {(challenge.allowedCommands || []).map((c) => (
                <code key={c}>{c}</code>
              ))}
            </div>
          </aside>

          {/* Right Panel: Isolated Virtual Linux Terminal */}
          <section className="tb-terminal-panel">
            <div className="tb-terminal-header">
              <div className="tb-terminal-dots" aria-hidden="true">
                <span className="dot-red" />
                <span className="dot-yellow" />
                <span className="dot-green" />
              </div>
              <span className="tb-terminal-title">
                player@devops: {formatPromptPath(session.cwd)}
              </span>
              <div className="tb-terminal-actions">
                <button
                  type="button"
                  className="btn-esports-ghost tb-btn-sm"
                  disabled={executing || iFinished}
                  onClick={handleResetEnv}
                >
                  Reset Env
                </button>
              </div>
            </div>

            {iFinished && (
              <div className="tb-completed-banner">
                Task 100% completed! Waiting for {oppPlayer?.name} or timer expiry...
              </div>
            )}

            <div
              className="tb-terminal-body"
              onClick={() => inputRef.current && inputRef.current.focus()}
            >
              <div className="tb-welcome-line">
                Connected to isolated DevOps Arena Linux Sandbox. Type <code>help</code> for
                commands.
              </div>
              {(session.commandHistory || []).map((entry, idx) => (
                <div key={idx} className="tb-history-entry">
                  <div className="tb-cmd-line">
                    <span className="tb-prompt">
                      player@devops:{formatPromptPath(entry.cwd)}$
                    </span>{" "}
                    <span className="tb-cmd-text">{entry.command}</span>
                  </div>
                  {entry.output && (
                    <pre
                      className={`tb-cmd-output ${entry.exitCode !== 0 ? "tb-output-err" : ""}`}
                    >
                      {entry.output}
                    </pre>
                  )}
                </div>
              ))}
              <div ref={terminalEndRef} />
            </div>

            <form className="tb-input-row" onSubmit={handleExecuteCommand}>
              <span className="tb-prompt">
                player@devops:{formatPromptPath(session.cwd)}$
              </span>
              <input
                ref={inputRef}
                type="text"
                className="tb-cmd-input"
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={iFinished ? "Challenge completed!" : "Enter Linux command..."}
                disabled={executing || iFinished}
                autoFocus
                spellCheck={false}
                autoComplete="off"
              />
              <button
                type="submit"
                className="btn-esports-primary tb-run-btn"
                disabled={executing || iFinished || !commandInput.trim()}
              >
                {executing ? "..." : "Run"}
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
};

export default TerminalBattlePage;
