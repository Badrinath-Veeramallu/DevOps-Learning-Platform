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

function formatScoreTen(state, total = 10) {
  if (!state) return 0;
  if (typeof state.correctCount === "number") return state.correctCount;
  const raw = Number(state.score ?? 0);
  return raw > total ? Math.round(raw / 10) : raw;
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

export const QuickBattlePage = () => {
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
  const [currentIdx, setCurrentIdx] = useState(0);
  const [lockedOption, setLockedOption] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [remainingMs, setRemainingMs] = useState(90000);
  const [clientDeadlineMs, setClientDeadlineMs] = useState(null);
  const [showReview, setShowReview] = useState(false);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [busyActionId, setBusyActionId] = useState(null);
  const submittingRef = useRef(false);
  const searchQueryRef = useRef(searchQuery);

  useEffect(() => {
    searchQueryRef.current = searchQuery;
  }, [searchQuery]);

  const syncRemainingFromBattle = useCallback((b) => {
    if (!b) return;
    const maxMs = (b.durationSeconds || 90) * 1000;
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
        received: (invRes.received || []).filter((i) => i.battleMode === "quick_battle"),
        sent: (invRes.sent || []).filter((i) => i.battleMode === "quick_battle"),
      });
      setActiveBattle(activeRes.activeBattle || null);
    } catch (err) {
      setError(err.message || "Failed to load Quick Battle lobby.");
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
        if (b?.battleMode === "terminal_battle") {
          navigate(`/arena/terminal-battle/${b.id}`, { replace: true });
          return;
        }
        setBattle(b);
        syncRemainingFromBattle(b);

        if (b?.questions?.length) {
          const firstUnanswered = b.questions.findIndex((q) => !q.mySubmitted);
          setCurrentIdx(firstUnanswered >= 0 ? firstUnanswered : b.questions.length - 1);
        }

        // Trigger full-screen BATTLE intro ONLY on initial start (never on refresh/reconnect)
        if (b?.battleStatus === "active" && b?.startTime) {
          let alreadySeen = false;
          try {
            alreadySeen = sessionStorage.getItem(`battle_intro_seen_${b.id}`) === "1";
          } catch {
            alreadySeen = false;
          }
          const myStateObj = b.role === "challenger" ? b.challengerState : b.opponentState;
          const hasProgress = (myStateObj?.answeredCount ?? 0) > 0;
          const serverLeft =
            typeof b.remainingMs === "number"
              ? b.remainingMs
              : Math.max(0, new Date(b.deadline).getTime() - Date.now());
          const elapsedMs = (b.durationSeconds || 90) * 1000 - serverLeft;
          if (!alreadySeen && !hasProgress && elapsedMs < 6000) {
            setShowIntro(true);
          }
        }
      } catch (err) {
        setError(err.message || "Unable to load battle.");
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

  // Server-authoritative 90-second countdown ticker (offset against server remainingMs)
  const activeBattleId = battle?.id;
  const activeBattleStatus = battle?.battleStatus;
  const activeDurationSec = battle?.durationSeconds;
  useEffect(() => {
    if (!activeBattleId || activeBattleStatus !== "active" || !clientDeadlineMs) return undefined;
    const maxDurationMs = (activeDurationSec || 90) * 1000;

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

  // Socket.IO real-time synchronization (live scores + completion + reconnect)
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

    const onLiveScoreUpdate = (payload) => {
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
        if (state?.questions?.length) {
          const firstUnanswered = state.questions.findIndex((q) => !q.mySubmitted);
          setCurrentIdx(firstUnanswered >= 0 ? firstUnanswered : state.questions.length - 1);
        }
      }
    };

    socket.on("connect", joinRoom);
    socket.on("battle:invitation", onInvitationEvent);
    socket.on("battle:invitation-declined", onInvitationEvent);
    socket.on("battle:invitation-accepted", onAccepted);
    socket.on("battle:answer-submitted", onLiveScoreUpdate);
    socket.on("battle:player-completed", onLiveScoreUpdate);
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
      socket.off("battle:answer-submitted", onLiveScoreUpdate);
      socket.off("battle:player-completed", onLiveScoreUpdate);
      socket.off("battle:timer-expired", onBattleFinalized);
      socket.off("battle:completed", onBattleFinalized);
      socket.off("battle:result", onBattleResult);
      socket.off("battle:reconnected", onReconnected);
    };
  }, [battleId, loadLobby, loadBattle, navigate, syncRemainingFromBattle]);

  const handleChallenge = async (opponentId) => {
    setBusyActionId(`challenge:${opponentId}`);
    setError("");
    setStatusMsg("");
    try {
      await battleAPI.sendInvitation(opponentId, "quick_battle");
      setStatusMsg("Quick Battle invitation sent! Waiting for your friend to accept.");
      if (!battleId) {
        await loadLobby(searchQueryRef.current);
      }
    } catch (err) {
      setError(err.message || "Could not send challenge.");
    } finally {
      setBusyActionId(null);
    }
  };

  const handleAcceptInvite = async (id) => {
    setBusyActionId(`accept:${id}`);
    setError("");
    try {
      await battleAPI.acceptInvitation(id);
      navigate(`/arena/quick-battle/${id}`);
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

  const battleQuestions = battle?.questions || [];
  const firstUnansweredIdx = battleQuestions.findIndex((item) => !item.mySubmitted);
  const currentQuestion = battleQuestions[currentIdx];
  const resolvedIdx =
    !currentQuestion || (currentQuestion.mySubmitted && firstUnansweredIdx >= 0)
      ? firstUnansweredIdx >= 0
        ? firstUnansweredIdx
        : Math.max(0, battleQuestions.length - 1)
      : currentIdx;

  // Instant optimistic UI feedback + immediate backend submission (no artificial delay)
  const handleAutoSubmit = async (optionToSend) => {
    if (!battle || submittingRef.current || submitting) return;
    const q = battle.questions[resolvedIdx];
    if (!q || q.mySubmitted) return;

    submittingRef.current = true;
    setSubmitting(true);
    setLockedOption(optionToSend);
    setError("");

    const submitWithRetry = async () => {
      try {
        return await battleAPI.submitAnswer(battle.id, q.questionId, optionToSend);
      } catch (firstErr) {
        // Safe idempotent retry once on transient network/5xx error
        if (!firstErr.status || firstErr.status >= 500) {
          return battleAPI.submitAnswer(battle.id, q.questionId, optionToSend);
        }
        throw firstErr;
      }
    };

    try {
      const res = await submitWithRetry();
      const sub = res.submission;

      if (sub?.battleCompleted) {
        submittingRef.current = false;
        setLockedOption(null);
        setSubmitting(false);
        await loadBattle(battle.id);
        return;
      }

      // Compute next unanswered question synchronously before queuing React state updates
      // (React 19 batches functional updaters asynchronously, so reading a variable mutated inside setBattle stays stale).
      const currentQuestionId = q.questionId;
      const nextQuestionIdx = battle.questions.findIndex(
        (item) => item.questionId !== currentQuestionId && !item.mySubmitted
      );

      setBattle((prev) => {
        if (!prev) return prev;
        const updatedQuestions = prev.questions.map((item) =>
          item.questionId === currentQuestionId
            ? { ...item, mySubmitted: true, mySelectedOption: optionToSend }
            : item
        );
        return {
          ...prev,
          questions: updatedQuestions,
          challengerState: sub?.challengerState || prev.challengerState,
          opponentState: sub?.opponentState || prev.opponentState,
        };
      });

      if (nextQuestionIdx >= 0) {
        setCurrentIdx(nextQuestionIdx);
      }
      submittingRef.current = false;
      setLockedOption(null);
      setSubmitting(false);
    } catch (err) {
      submittingRef.current = false;
      setLockedOption(null);
      setSubmitting(false);
      // Safely sync if duplicate submission (409) or timer expired
      if (err.status === 409 || err.battleExpired || err.data?.battleExpired) {
        await loadBattle(battle.id);
      } else {
        setError(err.message || "Network error submitting answer. Tap again to retry.");
      }
    }
  };

  const handleIntroComplete = useCallback(() => {
    setShowIntro(false);
  }, []);

  // =========================================================================
  // VIEW 1: LOBBY (OPPONENT SELECTION & INVITATIONS)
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
              <h1>Quick Battle — 1v1 Quiz</h1>
              <span className="arena-league-badge league-gold">10 Questions · 90s Blitz</span>
            </div>
            <p className="arena-player-bio" style={{ marginTop: "0.45rem" }}>
              Challenge an accepted friend to a 90-second DevOps quiz using questions from your shared learning modules.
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
                  <h2>Battle Invitations</h2>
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
                        Rating: {inv.challenger?.rating ?? 1000} ·{" "}
                        {inv.isGeneralDevOpsFallback
                          ? "General DevOps"
                          : (inv.eligibleModules || []).map((m) => m.toUpperCase()).join(", ")}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      <button
                        type="button"
                        className="btn-friends-primary"
                        disabled={busyActionId === `accept:${inv.id}`}
                        onClick={() => handleAcceptInvite(inv.id)}
                      >
                        Accept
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
                      <span>Waiting for </span>
                      <strong>{inv.opponent?.name}</strong>
                      <div className="lb-sub">Pending Quick Battle invitation</div>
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
                <h2>Select Friend Opponent</h2>
                <p>Only accepted friends can be challenged in Quick Battle v1.</p>
              </div>
              <Link to="/friends" className="btn-friends-secondary">
                Manage Friends
              </Link>
            </div>

            <div className="friends-toolbar">
              <input
                type="search"
                className="friends-search-input"
                placeholder="Search friends by name, @username, or Friend ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            {lobbyLoading ? (
              <div className="friends-empty-state">Loading friends...</div>
            ) : opponents.length === 0 ? (
              <div className="friends-empty-state">
                <p style={{ margin: "0 0 0.75rem" }}>
                  {searchQuery
                    ? "No friends matched your search."
                    : "You need at least one accepted friend to start a Quick Battle."}
                </p>
                <Link to="/friends" className="btn-friends-primary">
                  Find Friends
                </Link>
              </div>
            ) : (
              <div className="friends-grid">
                {opponents.map((opp) => (
                  <div key={opp.userId} className="friend-card">
                    <div className="friend-card-top">
                      <PlayerAvatar player={opp} sizeClass="friend-avatar-img" />
                      <div className="friend-card-meta">
                        <span className="friend-name-link">{opp.name}</span>
                        <div className="friend-handles">
                          {opp.username && <span>@{opp.username}</span>}
                          <code>Rating {opp.rating}</code>
                          <span>Rating {opp.rating}</span>
                          <span
                            className={`rel-status-pill ${opp.isOnline ? "rel-friends" : "rel-muted"}`}
                          >
                            {opp.isOnline ? "Online" : "Offline"}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="friend-card-actions">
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
  // VIEW 2: BATTLE LOADING / ERROR
  // =========================================================================
  if (battleLoading && !battle) {
    return (
      <div className="esports-arena-shell">
        <div className="arena-page-container">
          <div className="esports-empty-card">Entering DevOps Arena...</div>
        </div>
      </div>
    );
  }

  if (!battle) {
    return (
      <div className="esports-arena-shell">
        <div className="arena-page-container">
          <Link to="/arena/quick-battle" className="esports-back-link">
            &larr; Back to Quick Battle Lobby
          </Link>
          <div className="alert-error" role="alert" style={{ marginTop: "1rem" }}>
            <span>{error || "Battle not found."}</span>
          </div>
        </div>
      </div>
    );
  }

  const myState = battle.role === "challenger" ? battle.challengerState : battle.opponentState;
  const oppState = battle.role === "challenger" ? battle.opponentState : battle.challengerState;
  const mePlayer = battle.role === "challenger" ? battle.challenger : battle.opponent;
  const oppPlayer = battle.role === "challenger" ? battle.opponent : battle.challenger;

  // =========================================================================
  // VIEW 3: BATTLE RESULTS & ANSWER REVIEW (ESPORTS REDESIGN)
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
                QUICK BATTLE ·{" "}
                {battle.isGeneralDevOpsFallback
                  ? "GENERAL DEVOPS"
                  : (battle.eligibleModules || []).map((m) => m.toUpperCase()).join(" · ")}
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
                <p className="draw-subtitle">Both engineers finished dead even!</p>
              )}
            </div>

            <div className="esports-vs-scoreboard">
              {/* My Card */}
              <div className={`esports-result-player ${didWin ? "player-winner-glow" : ""}`}>
                <div className="erp-header">
                  <PlayerAvatar player={mePlayer} sizeClass="esports-avatar" />
                  <div>
                    <strong>{mePlayer?.name} (You)</strong>
                    <span>@{mePlayer?.username || mePlayer?.friendId}</span>
                  </div>
                </div>
                <div className="erp-score-big">
                  {formatScoreTen(myState, battle.questions?.length || 10)}/
                  {battle.questions?.length || 10}
                </div>
                <div className="erp-stats-grid">
                  <div>
                    <strong className="stat-green">{myState?.correctCount ?? 0}</strong>
                    <span>Correct</span>
                  </div>
                  <div>
                    <strong className="stat-red">{myState?.incorrectCount ?? 0}</strong>
                    <span>Wrong</span>
                  </div>
                  <div>
                    <strong className="stat-muted">{myState?.unansweredCount ?? 0}</strong>
                    <span>Skipped</span>
                  </div>
                  <div>
                    <strong>{formatDurationMs(myState?.timeTakenMs)}</strong>
                    <span>Time</span>
                  </div>
                </div>
                <div className="erp-rewards-row">
                  <span className="reward-xp-pill">+{myState?.lpAwarded ?? 0} LP</span>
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

              {/* Opponent Card */}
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
                <div className="erp-score-big">
                  {formatScoreTen(oppState, battle.questions?.length || 10)}/
                  {battle.questions?.length || 10}
                </div>
                <div className="erp-stats-grid">
                  <div>
                    <strong className="stat-green">{oppState?.correctCount ?? 0}</strong>
                    <span>Correct</span>
                  </div>
                  <div>
                    <strong className="stat-red">{oppState?.incorrectCount ?? 0}</strong>
                    <span>Wrong</span>
                  </div>
                  <div>
                    <strong className="stat-muted">{oppState?.unansweredCount ?? 0}</strong>
                    <span>Skipped</span>
                  </div>
                  <div>
                    <strong>{formatDurationMs(oppState?.timeTakenMs)}</strong>
                    <span>Time</span>
                  </div>
                </div>
                <div className="erp-rewards-row">
                  <span className="reward-xp-pill">+{oppState?.lpAwarded ?? 0} LP</span>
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
                className="btn-esports-primary"
                onClick={() => setShowReview((v) => !v)}
              >
                {showReview ? "Hide Answer Review" : "View Answer Review"}
              </button>
              <button
                type="button"
                className="btn-esports-accent"
                disabled={!oppPlayer?.id || busyActionId === `challenge:${oppPlayer?.id}`}
                onClick={() => oppPlayer?.id && handleChallenge(oppPlayer.id)}
              >
                {busyActionId === `challenge:${oppPlayer?.id}` ? "Sending..." : "Rematch"}
              </button>
              <Link to="/arena" className="btn-esports-ghost">
                Return to Arena
              </Link>
            </div>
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

          {showReview && (
            <section className="esports-question-card" style={{ marginTop: "1.25rem" }}>
              <div className="arena-panel-head">
                <div>
                  <h2 style={{ color: "#f8fafc" }}>Answer Review (All 10 Questions)</h2>
                  <p style={{ color: "#94a3b8" }}>
                    Solution key and both players&apos; answers revealed.
                  </p>
                </div>
              </div>
              <div className="arena-feed-list">
                {battle.questions.map((q) => (
                  <div key={q.questionId} className="esports-review-item">
                    <div className="battle-review-head">
                      <strong style={{ color: "#f8fafc" }}>
                        Q{q.questionNumber}. {q.question}
                      </strong>
                      <span
                        className={`rel-status-pill ${q.myIsCorrect ? "rel-friends" : "rel-muted"}`}
                      >
                        {q.myIsCorrect ? "+1 pt" : "0 pts"}
                      </span>
                    </div>
                    <div className="battle-review-options">
                      {q.options.map((opt, idx) => {
                        const isCorrectOpt = idx === q.correctOption;
                        const isMyPick = idx === q.mySelectedOption;
                        const isOppPick = idx === q.opponentSelectedOption;
                        return (
                          <div
                            key={idx}
                            className={`esports-review-opt ${
                              isCorrectOpt ? "opt-correct" : isMyPick ? "opt-wrong" : ""
                            }`}
                          >
                            <span>{opt}</span>
                            <span className="opt-tags">
                              {isCorrectOpt && <em className="tag-correct">Correct</em>}
                              {isMyPick && <em className="tag-you">You</em>}
                              {isOppPick && <em className="tag-opp">Opponent</em>}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    {q.explanation && <p className="esports-review-exp">{q.explanation}</p>}
                  </div>
                ))}
              </div>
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
          <Link to="/arena/quick-battle" className="esports-back-link">
            &larr; Back to Quick Battle Lobby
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
                  : `${oppPlayer?.name || "Your friend"} challenged you to a Quick Battle`
                : "This battle invitation was declined, cancelled, or expired."}
            </h2>
            <p style={{ color: "#94a3b8", marginBottom: "1.25rem" }}>
              {isWaiting
                ? "10 DevOps questions · 90 seconds · Live 1v1"
                : "Head back to the Quick Battle lobby to start a new match."}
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
                      navigate("/arena/quick-battle");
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
                    navigate("/arena/quick-battle");
                  }}
                >
                  {busyActionId === `cancel:${battle.id}` ? "Cancelling..." : "Cancel Invite"}
                </button>
              )}
              <Link to="/arena/quick-battle" className="btn-esports-secondary">
                Back to Lobby
              </Link>
            </div>
          </section>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 4: ACTIVE BATTLE SCREEN (ESPORTS REDESIGN + AUTO SUBMIT + LIVE SCORES)
  // =========================================================================
  const totalQuestions = battle.questions.length || 10;
  const iFinished = Boolean(myState?.completedAt) || (myState?.answeredCount ?? 0) >= totalQuestions;
  const activeQuestion = battleQuestions[resolvedIdx];
  const isLowTime = remainingMs > 0 && remainingMs <= 15000;
  const progressPct = Math.round(((myState?.answeredCount ?? 0) / totalQuestions) * 100);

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
        {/* Top Live Scoreboard & 90s Timer */}
        <section className="esports-scoreboard-card">
          <div className="esports-player-slot">
            <PlayerAvatar player={mePlayer} sizeClass="esports-avatar" />
            <div className="esports-player-info">
              <span className="esports-tag-you">YOU</span>
              <strong>{mePlayer?.name}</strong>
              <span className="esports-sub-handle">
                @{mePlayer?.username || mePlayer?.friendId} ·{" "}
                {myState?.answeredCount ?? 0}/{totalQuestions} done
              </span>
            </div>
            <div className="esports-live-score">
              {formatScoreTen(myState, totalQuestions)}/{totalQuestions}
            </div>
          </div>

          <div className={`esports-timer-center ${isLowTime ? "timer-warning-pulse" : ""}`}>
            <span className="esports-vs-pill">VS</span>
            <span className="esports-timer-clock">{formatClock(remainingMs)}</span>
            <span className="esports-timer-sub">
              {isLowTime ? "HURRY!" : "TIME REMAINING"}
            </span>
          </div>

          <div className="esports-player-slot esports-player-right">
            <div className="esports-live-score">
              {formatScoreTen(oppState, totalQuestions)}/{totalQuestions}
            </div>
            <div className="esports-player-info" style={{ textAlign: "right" }}>
              <span className="esports-tag-opp">OPPONENT</span>
              <strong>{oppPlayer?.name}</strong>
              <span className="esports-sub-handle">
                @{oppPlayer?.username || oppPlayer?.friendId} ·{" "}
                {oppState?.completedAt
                  ? "Finished"
                  : `${oppState?.answeredCount ?? 0}/${totalQuestions} done`}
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

        {iFinished ? (
          <section className="esports-question-card" style={{ textAlign: "center" }}>
            <span className="esports-diff-pill diff-medium">ALL QUESTIONS COMPLETED</span>
            <h2 style={{ color: "#ffffff", margin: "0.75rem 0 0.4rem" }}>
              Your Final Score: {formatScoreTen(myState, totalQuestions)} / {totalQuestions}
            </h2>
            <p style={{ color: "#94a3b8", marginBottom: "1.25rem" }}>
              Waiting for <strong>{oppPlayer?.name}</strong> to finish (or for the 90s timer to expire)...
            </p>
            <button
              type="button"
              className="btn-esports-ghost"
              onClick={() => loadBattle(battle.id)}
            >
              Refresh Status
            </button>
          </section>
        ) : activeQuestion ? (
          <section key={activeQuestion.questionId} className="esports-question-card">
            <div className="esports-q-topbar">
              <span className="esports-q-counter">
                Question {activeQuestion.questionNumber} / {totalQuestions}
              </span>
              <span className={`esports-diff-pill diff-${activeQuestion.difficulty}`}>
                {activeQuestion.difficulty.toUpperCase()}
              </span>
            </div>

            <div className="esports-progress-track">
              <div className="esports-progress-fill" style={{ width: `${progressPct}%` }} />
            </div>

            <h2 className="esports-question-text">{activeQuestion.question}</h2>

            <div className="esports-options-grid">
              {activeQuestion.options.map((opt, idx) => {
                const isLockedPick = lockedOption === idx;
                return (
                  <button
                    key={`${activeQuestion.questionId}-${idx}`}
                    type="button"
                    disabled={submitting || activeQuestion.mySubmitted}
                    className={`esports-option-tile ${isLockedPick ? "tile-locked" : ""}`}
                    onClick={() => handleAutoSubmit(idx)}
                  >
                    <span className="esports-opt-key">{String.fromCharCode(65 + idx)}</span>
                    <span className="esports-opt-label">{opt}</span>
                    {isLockedPick && (
                      <span className="esports-locked-tag">
                        {submitting ? "Saving..." : "Submitted"}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="esports-q-footer">
              <span className="esports-hint-text">Tap an option to lock in immediately</span>
              <button
                type="button"
                className="btn-esports-ghost"
                disabled={submitting || activeQuestion.mySubmitted}
                onClick={() => handleAutoSubmit(null)}
              >
                Skip Question (0 pts) &rarr;
              </button>
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
};

export default QuickBattlePage;
