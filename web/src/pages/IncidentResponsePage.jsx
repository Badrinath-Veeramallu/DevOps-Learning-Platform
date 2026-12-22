import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { battleAPI, getBattleRoute } from "../services/api";
import { getBattleSocket } from "../services/socket";
import { BattleIntroOverlay } from "../components/battle/BattleIntroOverlay";

const GUIDE_STORAGE_KEY = "devops_ir_guide_dismissed";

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

const STAGES = [
  { id: "investigate", label: "1. Investigate" },
  { id: "diagnose", label: "2. Diagnose" },
  { id: "troubleshoot", label: "3. Troubleshoot" },
  { id: "recover", label: "4. Recover" },
  { id: "verify", label: "5. Verify" },
];

const HEALTH_LABELS = {
  critical: "Critical",
  degraded: "Degraded",
  recovering: "Recovering",
  healthy: "Healthy",
};

function MetricSparkline({ data = [], dataKey, unit = "%", maxVal = 100, invertGood = false, currentVal }) {
  const values = (data.length > 0 ? data : [{ [dataKey]: currentVal ?? 0 }]).map(
    (d) => Number(d[dataKey] ?? 0)
  );
  const top = Math.max(maxVal, ...values, 1);
  const w = 220;
  const h = 48;
  const pts =
    values.length === 1
      ? `0,${h - (values[0] / top) * (h - 8) - 4} ${w},${h - (values[0] / top) * (h - 8) - 4}`
      : values
          .map((v, idx) => {
            const x = (idx / (values.length - 1)) * w;
            const y = h - 4 - (Math.min(top, Math.max(0, v)) / top) * (h - 10);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          })
          .join(" ");

  const val = Number(currentVal ?? values[values.length - 1] ?? 0);
  const isHealthy = invertGood ? val >= 95 : val <= 55;
  const stroke = isHealthy ? "#4ade80" : val > 75 && !invertGood ? "#f87171" : "#38bdf8";

  return (
    <div className="ir-chart-wrap">
      <svg viewBox={`0 0 ${w} ${h}`} className="ir-sparkline-svg" aria-hidden="true">
        <polyline fill="none" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={pts} />
      </svg>
      <span className="ir-chart-caption">
        Latest: <strong>{val}{unit}</strong>
      </span>
    </div>
  );
}

export const IncidentResponsePage = () => {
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
  const [showGuide, setShowGuide] = useState(() => {
    try {
      return localStorage.getItem(GUIDE_STORAGE_KEY) !== "1";
    } catch {
      return true;
    }
  });
  const [remainingMs, setRemainingMs] = useState(300000);
  const [clientDeadlineMs, setClientDeadlineMs] = useState(null);
  const [viewStage, setViewStage] = useState("investigate");
  const [telemetryTab, setTelemetryTab] = useState("logs");
  const [logSeverityFilter, setLogSeverityFilter] = useState("ALL");
  const [logSearch, setLogSearch] = useState("");

  // Diagnosis form state
  const [diagComponent, setDiagComponent] = useState("");
  const [diagCategory, setDiagCategory] = useState("");
  const [diagRootCause, setDiagRootCause] = useState("");
  const [diagSupportIds, setDiagSupportIds] = useState([]);

  // Config editor state
  const [configDraft, setConfigDraft] = useState("");

  const [busyStageAction, setBusyStageAction] = useState(false);
  const [stageFeedback, setStageFeedback] = useState(null);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [busyActionId, setBusyActionId] = useState(null);

  const searchQueryRef = useRef(searchQuery);
  useEffect(() => {
    searchQueryRef.current = searchQuery;
  }, [searchQuery]);

  const dismissGuide = () => {
    setShowGuide(false);
    try {
      localStorage.setItem(GUIDE_STORAGE_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  };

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
        received: (invRes.received || []).filter((i) => i.battleMode === "incident_response"),
        sent: (invRes.sent || []).filter((i) => i.battleMode === "incident_response"),
      });
      setActiveBattle(activeRes.activeBattle || null);
    } catch (err) {
      setError(err.message || "Failed to load Incident Response Battle lobby.");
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
        if (b?.battleMode && b.battleMode !== "incident_response") {
          navigate(getBattleRoute(b.battleMode, b.id), { replace: true });
          return;
        }
        setBattle(b);
        syncRemainingFromBattle(b);

        if (b?.incidentSession?.currentStage) {
          setViewStage(b.incidentSession.currentStage);
        }
        if (b?.incidentSession?.configText !== undefined) {
          setConfigDraft(b.incidentSession.configText || b.challenge?.configEditor?.initialContent || "");
        }

        if (b?.battleStatus === "active" && b?.startTime) {
          let alreadySeen = false;
          try {
            alreadySeen = sessionStorage.getItem(`battle_intro_seen_${b.id}`) === "1";
          } catch {
            alreadySeen = false;
          }
          const myStateObj = b.role === "challenger" ? b.challengerState : b.opponentState;
          const hasProgress = (myStateObj?.completionPct ?? 0) > 0;
          const serverLeft =
            typeof b.remainingMs === "number"
              ? b.remainingMs
              : b.deadline
              ? new Date(b.deadline).getTime() - Date.now()
              : 0;

          if (!alreadySeen && !hasProgress && serverLeft > 10000) {
            setShowIntro(true);
          }
        }
      } catch (err) {
        setError(err.message || "Failed to load Incident Response Battle.");
      } finally {
        setBattleLoading(false);
      }
    },
    [navigate, syncRemainingFromBattle]
  );

  // Initial load & lobby debounce
  useEffect(() => {
    if (!battleId) {
      const t = setTimeout(() => {
        setBattle(null);
        setClientDeadlineMs(null);
        loadLobby(searchQuery);
      }, 180);
      return () => clearTimeout(t);
    }
    loadBattle(battleId);
    return undefined;
  }, [battleId, searchQuery, loadLobby, loadBattle]);

  // Countdown tick
  useEffect(() => {
    if (!clientDeadlineMs || battle?.battleStatus !== "active") return undefined;
    const interval = setInterval(() => {
      const left = Math.max(0, clientDeadlineMs - Date.now());
      setRemainingMs(left);
      if (left <= 0 && battleId) {
        clearInterval(interval);
        loadBattle(battleId);
      }
    }, 250);
    return () => clearInterval(interval);
  }, [clientDeadlineMs, battle?.battleStatus, battleId, loadBattle]);

  // Socket.IO real-time synchronization
  useEffect(() => {
    const socket = getBattleSocket();
    if (!socket) return undefined;

    const joinRoom = () => {
      if (battleId) socket.emit("battle:join", { battleId });
    };
    joinRoom();

    const onAccepted = ({ battleId: acceptedId, battleMode }) => {
      if (acceptedId && acceptedId !== battleId && battleMode === "incident_response") {
        navigate(`/arena/incident-response/${acceptedId}`);
      }
    };

    const onInvitationEvent = () => {
      if (!battleId) loadLobby(searchQueryRef.current);
      else loadBattle(battleId);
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
      }
    };

    const onBattleFinalized = (payload) => {
      if (battleId && payload?.battleId === battleId) loadBattle(battleId);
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
    socket.on("battle:incident-progress", onLiveProgress);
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
      socket.off("battle:incident-progress", onLiveProgress);
      socket.off("battle:player-completed", onLiveProgress);
      socket.off("battle:timer-expired", onBattleFinalized);
      socket.off("battle:completed", onBattleFinalized);
      socket.off("battle:result", onBattleResult);
      socket.off("battle:reconnected", onReconnected);
    };
  }, [battleId, loadLobby, loadBattle, navigate, syncRemainingFromBattle]);

  const handleIntroComplete = useCallback(() => setShowIntro(false), []);

  const handleChallenge = async (opponentId) => {
    setBusyActionId(`challenge:${opponentId}`);
    setError("");
    setStatusMsg("");
    try {
      await battleAPI.sendInvitation(opponentId, "incident_response");
      setStatusMsg("Incident Response Battle invitation sent! Waiting for your friend to accept.");
      if (!battleId) await loadLobby(searchQueryRef.current);
    } catch (err) {
      setError(err.message || "Could not send Incident Response challenge.");
    } finally {
      setBusyActionId(null);
    }
  };

  const handleAcceptInvite = async (id) => {
    setBusyActionId(`accept:${id}`);
    setError("");
    try {
      await battleAPI.acceptInvitation(id);
      navigate(`/arena/incident-response/${id}`);
    } catch (err) {
      setError(err.message || "Could not accept battle invitation.");
      await loadLobby(searchQueryRef.current);
    } finally {
      setBusyActionId(null);
    }
  };

  const handleDeclineInvite = async (id) => {
    setBusyActionId(`decline:${id}`);
    setError("");
    try {
      await battleAPI.declineInvitation(id);
      await loadLobby(searchQueryRef.current);
    } catch (err) {
      setError(err.message || "Could not decline invitation.");
    } finally {
      setBusyActionId(null);
    }
  };

  const handleCancelInvite = async (id) => {
    setBusyActionId(`cancel:${id}`);
    setError("");
    try {
      await battleAPI.cancelInvitation(id);
      await loadLobby(searchQueryRef.current);
    } catch (err) {
      setError(err.message || "Could not cancel invitation.");
    } finally {
      setBusyActionId(null);
    }
  };

  const mergeIncidentPatch = (inc) => {
    setBattle((prev) =>
      prev
        ? {
            ...prev,
            challengerState: inc.challengerState || prev.challengerState,
            opponentState: inc.opponentState || prev.opponentState,
            incidentSession: {
              ...(prev.incidentSession || {}),
              currentStage: inc.currentStage || prev.incidentSession?.currentStage,
              serviceHealth: inc.serviceHealth || prev.incidentSession?.serviceHealth,
              metrics: inc.metrics || prev.incidentSession?.metrics,
              metricsHistory: inc.metricsHistory || prev.incidentSession?.metricsHistory,
              statusText: inc.statusText || prev.incidentSession?.statusText,
              collectedEvidence: inc.collectedEvidence || prev.incidentSession?.collectedEvidence,
              investigationTimePenaltySec:
                inc.investigationTimePenaltySec ?? prev.incidentSession?.investigationTimePenaltySec,
              diagnosisSubmitted:
                inc.diagnosisSubmitted ?? prev.incidentSession?.diagnosisSubmitted,
              configFixed: inc.configFixed ?? prev.incidentSession?.configFixed,
              actionsApplied: inc.actionsApplied || prev.incidentSession?.actionsApplied,
              actionsCount: inc.actionsCount ?? prev.incidentSession?.actionsCount,
              runtimeLogs: inc.runtimeLogs || prev.incidentSession?.runtimeLogs,
              runtimeTimeline: inc.runtimeTimeline || prev.incidentSession?.runtimeTimeline,
              verificationResults:
                inc.verificationResults || prev.incidentSession?.verificationResults,
              completionPct: inc.completionPct ?? prev.incidentSession?.completionPct,
              score: inc.score ?? prev.incidentSession?.score,
              recovered: inc.recovered ?? prev.incidentSession?.recovered,
              guidance: inc.guidance || prev.incidentSession?.guidance,
              checklist: inc.checklist || prev.incidentSession?.checklist,
            },
          }
        : prev
    );
  };

  const handleRunProbe = async (probeId) => {
    if (!battleId || busyStageAction) return;
    setBusyStageAction(true);
    setStageFeedback(null);
    try {
      const res = await battleAPI.investigateIncidentProbe(battleId, probeId);
      const inc = res.incident;
      mergeIncidentPatch(inc);
      setStageFeedback({
        valid: true,
        message: inc.alreadyCollected
          ? `Reviewed ${inc.probe?.label}.`
          : `Collected evidence from ${inc.probe?.label} (+${inc.probe?.timeCostSec || 4}s investigation cost).`,
      });
    } catch (err) {
      setStageFeedback({ valid: false, message: err.message || "Investigation probe failed." });
    } finally {
      setBusyStageAction(false);
    }
  };

  const handleSubmitDiagnosis = async (e) => {
    e.preventDefault();
    if (!battleId || busyStageAction) return;
    setBusyStageAction(true);
    setStageFeedback(null);
    try {
      const res = await battleAPI.submitIncidentDiagnosis(battleId, {
        affectedComponent: diagComponent,
        failureCategory: diagCategory,
        rootCauseId: diagRootCause,
        supportingProbeIds: diagSupportIds,
      });
      const inc = res.incident;
      mergeIncidentPatch(inc);
      setStageFeedback({ valid: Boolean(inc.valid), message: inc.message });
      if (inc.valid) setViewStage("troubleshoot");
    } catch (err) {
      setStageFeedback({ valid: false, message: err.message || "Diagnosis submission failed." });
    } finally {
      setBusyStageAction(false);
    }
  };

  const handleApplyConfig = async () => {
    if (!battleId || busyStageAction) return;
    setBusyStageAction(true);
    setStageFeedback(null);
    try {
      const res = await battleAPI.applyIncidentConfig(battleId, configDraft);
      const inc = res.incident;
      mergeIncidentPatch(inc);
      setStageFeedback({ valid: Boolean(inc.valid), message: inc.message });
      if (inc.valid) setViewStage("recover");
    } catch (err) {
      setStageFeedback({ valid: false, message: err.message || "Configuration validation failed." });
    } finally {
      setBusyStageAction(false);
    }
  };

  const handleExecuteRecovery = async (actionId) => {
    if (!battleId || busyStageAction) return;
    setBusyStageAction(true);
    setStageFeedback(null);
    try {
      const res = await battleAPI.applyIncidentAction(battleId, actionId);
      const inc = res.incident;
      mergeIncidentPatch(inc);
      setStageFeedback({ valid: Boolean(inc.valid), message: inc.message });
      if (inc.valid) setViewStage("verify");
    } catch (err) {
      setStageFeedback({ valid: false, message: err.message || "Recovery execution failed." });
      if (err?.data?.battleExpired) await loadBattle(battleId);
    } finally {
      setBusyStageAction(false);
    }
  };

  const handleVerifyService = async () => {
    if (!battleId || busyStageAction) return;
    setBusyStageAction(true);
    setStageFeedback(null);
    try {
      const res = await battleAPI.verifyIncidentRecovery(battleId);
      const inc = res.incident;
      mergeIncidentPatch(inc);
      setStageFeedback({ valid: Boolean(inc.valid), message: inc.message });
      if (inc.battleCompleted) await loadBattle(battleId);
    } catch (err) {
      setStageFeedback({ valid: false, message: err.message || "Verification failed." });
      if (err?.data?.battleExpired) await loadBattle(battleId);
    } finally {
      setBusyStageAction(false);
    }
  };

  // =========================================================================
  // VIEW 1: INCIDENT RESPONSE LOBBY
  // =========================================================================
  if (!battleId) {
    return (
      <div className="arena-page-wrapper">
        <div className="arena-page-container">
          <div className="friends-page-header" style={{ marginBottom: "1.25rem" }}>
            <div>
              <Link to="/arena" className="esports-back-link">
                &larr; Back to DevOps Arena
              </Link>
              <span className="friends-kicker" style={{ display: "block", marginTop: "0.5rem" }}>
                LIVE · 1v1 SRE INCIDENT RESPONSE
              </span>
              <h1>Incident Response Battle</h1>
              <p>
                Investigate evidence, diagnose root causes, edit broken configurations, execute recovery, and verify service health faster than your rival.
              </p>
            </div>
            {myRating && (
              <div className="arena-kpi-strip" style={{ minWidth: "240px" }}>
                <div className="arena-kpi-box">
                  <span className="arena-kpi-val">{myRating.currentRating}</span>
                  <span className="arena-kpi-lbl">Battle Rating</span>
                </div>
                <div className="arena-kpi-box">
                  <span className="arena-kpi-val">
                    {myRating.wins}W-{myRating.losses}L
                  </span>
                  <span className="arena-kpi-lbl">Record</span>
                </div>
              </div>
            )}
          </div>

          {showGuide && (
            <section className="ir-guide-card" aria-label="Incident Response First-Time Guide">
              <div className="ir-guide-head">
                <div>
                  <span className="friends-kicker">ON-CALL BRIEFING</span>
                  <h2>How Incident Response Battle Works</h2>
                </div>
                <button type="button" className="btn-friends-secondary" onClick={dismissGuide}>
                  Got It, Hide Guide
                </button>
              </div>
              <p>
                You and your opponent act as on-call SRE engineers facing an identical production outage. You cannot win by clicking predefined buttons—you must troubleshoot through all 5 stages:
              </p>
              <div className="ir-guide-stages">
                <div><strong>1. Investigate</strong><span>Run telemetry &amp; log probes to gather evidence</span></div>
                <div><strong>2. Diagnose</strong><span>Submit component, category, root cause &amp; proof</span></div>
                <div><strong>3. Troubleshoot</strong><span>Edit the broken YAML/JSON/Conf configuration</span></div>
                <div><strong>4. Recover</strong><span>Execute the correct operational recovery step</span></div>
                <div><strong>5. Verify</strong><span>Run live health checks to prove recovery</span></div>
              </div>
            </section>
          )}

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
                <Link to={getBattleRoute(activeBattle.battleMode, activeBattle.id)} className="btn-friends-primary">
                  Rejoin Battle &rarr;
                </Link>
              </div>
            </div>
          )}

          {(invitations.received.length > 0 || invitations.sent.length > 0) && (
            <section className="arena-panel" style={{ marginBottom: "1.25rem" }}>
              <div className="arena-panel-head">
                <div>
                  <h2>Incident Response Invitations</h2>
                  <p>Accept incoming challenges or manage pending invites.</p>
                </div>
              </div>
              <div className="arena-feed-list">
                {invitations.received.map((inv) => (
                  <div key={inv.id} className="arena-feed-item">
                    <div>
                      <strong>{inv.challenger?.name}</strong>{" "}
                      {inv.challenger?.username && <span>(@{inv.challenger.username})</span>}
                      <div className="lb-sub">Rating: {inv.challenger?.rating ?? 1000} · Incident Response (5 min)</div>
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
                      <div className="lb-sub">Incident Response invitation pending</div>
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
                <p>Select an accepted friend to start a 5-minute Incident Response duel.</p>
              </div>
              <input
                type="search"
                className="friends-search-input"
                placeholder="Search accepted friends..."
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
                  No accepted friends found. Add friends first to start an Incident Response battle!
                </p>
                <Link to="/friends" className="btn-friends-primary">
                  Go to Friends
                </Link>
              </div>
            ) : (
              <div className="friends-grid">
                {opponents.map((opp) => (
                  <div key={opp.userId} className="friend-card">
                    <div className="friend-card-top">
                      <PlayerAvatar player={opp} sizeClass="friend-avatar" />
                      <div className="friend-card-meta">
                        <span className="friend-name-link">{opp.name}</span>
                        <div className="friend-handles">
                          {opp.username && <span>@{opp.username}</span>}
                          <code>Rating {opp.rating}</code>
                          <span>{opp.isOnline ? "Online" : "Offline"}</span>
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
  // VIEW 2: LOADING / NOT FOUND
  // =========================================================================
  if (battleLoading && !battle) {
    return (
      <div className="esports-arena-shell">
        <div className="arena-page-container">
          <div className="esports-empty-card">Initializing SRE Control Room...</div>
        </div>
      </div>
    );
  }

  if (!battle) {
    return (
      <div className="esports-arena-shell">
        <div className="arena-page-container">
          <Link to="/arena/incident-response" className="esports-back-link">
            &larr; Back to Incident Response Lobby
          </Link>
          <div className="alert-error" role="alert" style={{ marginTop: "1rem" }}>
            <span>{error || "Incident Response battle not found."}</span>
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
  const session = battle.incidentSession || {};
  const metrics = session.metrics || {};
  const metricsHistory = session.metricsHistory || [];

  // =========================================================================
  // VIEW 3: POSTMORTEM RESULTS SCREEN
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
    const themeClass = isDraw ? "result-theme-draw" : didWin ? "result-theme-victory" : "result-theme-defeat";
    const resultBanner = isDraw ? "DRAW" : didWin ? "VICTORY" : "DEFEAT";
    const learned = challenge.whatYouLearned;

    return (
      <div className="esports-arena-shell">
        <div className="arena-page-container">
          <section className={`esports-result-hero ${themeClass}`}>
            <div className="result-banner-top">
              <span className="result-mode-tag">
                POSTMORTEM · {challenge.incidentCode || "INC"} · {challenge.severity || "SEV-1"} ·{" "}
                {challenge.category?.toUpperCase() || "SRE"}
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
                <p className="draw-subtitle">Both SREs finished with identical troubleshooting progress!</p>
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
                    <span>Progress</span>
                  </div>
                  <div>
                    <strong>{myState?.actionsCount ?? 0}</strong>
                    <span>Actions</span>
                  </div>
                  <div>
                    <strong>{formatDurationMs(myState?.timeTakenMs)}</strong>
                    <span>Time</span>
                  </div>
                  <div>
                    <strong>{challenge.severity || "SEV-1"}</strong>
                    <span>Severity</span>
                  </div>
                </div>
                <div className="erp-rewards-row">
                  <span className="reward-xp-pill">+{myState?.lpAwarded ?? 0} LP</span>
                  {battle.myLpBalance !== null && battle.myLpBalance !== undefined && (
                    <span className="reward-xp-pill">Balance: {battle.myLpBalance} LP</span>
                  )}
                  <span className={`reward-elo-pill ${(myState?.ratingDelta ?? 0) >= 0 ? "elo-up" : "elo-down"}`}>
                    {(myState?.ratingDelta ?? 0) >= 0 ? `+${myState?.ratingDelta ?? 0}` : myState?.ratingDelta}{" "}
                    Rating ({myState?.ratingAfter ?? mePlayer?.rating})
                  </span>
                </div>
              </div>

              <div className="esports-vs-divider">VS</div>

              <div className={`esports-result-player ${!isDraw && !didWin ? "player-winner-glow" : ""}`}>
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
                    <span>Progress</span>
                  </div>
                  <div>
                    <strong>{oppState?.actionsCount ?? 0}</strong>
                    <span>Actions</span>
                  </div>
                  <div>
                    <strong>{formatDurationMs(oppState?.timeTakenMs)}</strong>
                    <span>Time</span>
                  </div>
                  <div>
                    <strong>{oppState?.recovered ? "Healthy" : "Partial"}</strong>
                    <span>Status</span>
                  </div>
                </div>
                <div className="erp-rewards-row">
                  <span className="reward-xp-pill">+{oppState?.lpAwarded ?? 0} LP</span>
                  <span className={`reward-elo-pill ${(oppState?.ratingDelta ?? 0) >= 0 ? "elo-up" : "elo-down"}`}>
                    {(oppState?.ratingDelta ?? 0) >= 0 ? `+${oppState?.ratingDelta ?? 0}` : oppState?.ratingDelta}{" "}
                    Rating ({oppState?.ratingAfter ?? oppPlayer?.rating})
                  </span>
                </div>
              </div>
            </div>

            <div className="esports-result-actions">
              <Link to="/arena/incident-response" className="btn-esports-primary">
                Play Again
              </Link>
              <Link to="/arena" className="btn-esports-secondary">
                Back to Arena
              </Link>
            </div>
          </section>

          <section className="esports-review-section">
            <h2>Incident Postmortem: {challenge.title}</h2>
            <p className="tb-challenge-desc" style={{ marginBottom: "0.9rem" }}>
              <strong>Service:</strong> {challenge.affectedService} · <strong>Category:</strong> {challenge.category} ·{" "}
              <strong>Severity:</strong> {challenge.severity}
            </p>
            {challenge.rootCauseSummary && (
              <div className="ir-postmortem-box">
                <strong>Root Cause</strong>
                <p>{challenge.rootCauseSummary}</p>
              </div>
            )}
            {Array.isArray(challenge.correctProcedure) && challenge.correctProcedure.length > 0 && (
              <div className="ir-postmortem-box" style={{ marginTop: "0.85rem" }}>
                <strong>Correct Troubleshooting &amp; Recovery Sequence</strong>
                <ol className="tb-instruction-list" style={{ marginTop: "0.4rem" }}>
                  {challenge.correctProcedure.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>
            )}
            {learned && (
              <div className="ir-learned-box" style={{ marginTop: "0.85rem" }}>
                <h3>What You Learned</h3>
                <div className="ir-learned-grid">
                  <div><strong>Why the Outage Happened</strong><p>{learned.cause}</p></div>
                  <div><strong>Evidence That Revealed It</strong><p>{learned.evidenceUsed}</p></div>
                  <div><strong>Why the Fix Worked</strong><p>{learned.whyFixWorked}</p></div>
                  <div><strong>Production Prevention</strong><p>{learned.prevention}</p></div>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 4: WAITING / CANCELLED
  // =========================================================================
  if (battle.battleStatus !== "active") {
    const isChallenger = battle.role === "challenger";
    const isWaiting = battle.battleStatus === "waiting" && battle.invitationStatus === "pending";
    return (
      <div className="esports-arena-shell">
        <div className="arena-page-container">
          <section className="esports-waiting-card">
            <span className="friends-kicker">INCIDENT RESPONSE BATTLE</span>
            <h1>
              {isWaiting
                ? isChallenger
                  ? `Waiting for ${oppPlayer?.name} to accept...`
                  : `${oppPlayer?.name} challenged you to Incident Response!`
                : `Battle ${battle.invitationStatus || battle.battleStatus}`}
            </h1>
            <p>
              {isWaiting
                ? "The 5-minute SRE troubleshooting simulation starts as soon as the invitation is accepted."
                : "This battle invitation is no longer active."}
            </p>
            <div className="esports-result-actions" style={{ marginTop: "1.5rem" }}>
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
                    Accept Incident
                  </button>
                  <button
                    type="button"
                    className="btn-esports-ghost"
                    disabled={busyActionId === `decline:${battle.id}`}
                    onClick={async () => {
                      await handleDeclineInvite(battle.id);
                      navigate("/arena/incident-response");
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
                    navigate("/arena/incident-response");
                  }}
                >
                  Cancel Invite
                </button>
              )}
              <Link to="/arena/incident-response" className="btn-esports-secondary">
                Back to Lobby
              </Link>
            </div>
          </section>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 5: ACTIVE 5-STAGE SRE TROUBLESHOOTING WORKSPACE
  // =========================================================================
  const isLowTime = remainingMs > 0 && remainingMs <= 30000;
  const serviceHealth = session.serviceHealth || "critical";
  const currentStage = session.currentStage || "investigate";
  const currentStageIdx = Math.max(0, STAGES.findIndex((s) => s.id === currentStage));
  const collectedEvidence = session.collectedEvidence || [];
  const collectedMap = new Map(collectedEvidence.map((e) => [e.probeId, e]));
  const probes = challenge.investigationProbes || [];
  const diagOpts = challenge.diagnosisOptions || {};
  const cfgEditor = challenge.configEditor || {};
  const recoveryActions = challenge.recoveryActions || [];
  const verificationResults = session.verificationResults || [];

  const filteredLogs = (session.runtimeLogs || [])
    .filter((l) => logSeverityFilter === "ALL" || (l.level || "").toUpperCase() === logSeverityFilter)
    .filter((l) => {
      if (!logSearch.trim()) return true;
      const q = logSearch.trim().toLowerCase();
      return (l.msg || "").toLowerCase().includes(q) || (l.component || "").toLowerCase().includes(q);
    });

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
        {/* Competitive Battle HUD */}
        <section className="esports-scoreboard-card">
          <div className="esports-player-slot">
            <PlayerAvatar player={mePlayer} sizeClass="esports-avatar" />
            <div className="esports-player-info">
              <span className="esports-tag-you">YOU</span>
              <strong>{mePlayer?.name}</strong>
              <span className="esports-sub-handle">
                {myState?.statusText || session.statusText || "Investigating"} · {myState?.completionPct ?? 0}%
              </span>
            </div>
            <div className="esports-live-score">{myState?.score ?? 0}/100</div>
          </div>

          <div className={`esports-timer-center ${isLowTime ? "timer-warning-pulse" : ""}`}>
            <span className="esports-vs-pill">
              {challenge.incidentCode || "INC"} · {challenge.severity || "SEV-1"} ·{" "}
              {challenge.category?.toUpperCase() || "SRE"}
            </span>
            <span className="esports-timer-clock">{formatClock(remainingMs)}</span>
            <span className={`ir-health-pill ir-health-${serviceHealth}`}>
              Service: {HEALTH_LABELS[serviceHealth] || "Critical"}
            </span>
          </div>

          <div className="esports-player-slot esports-player-right">
            <div className="esports-live-score">{oppState?.score ?? 0}/100</div>
            <div className="esports-player-info" style={{ textAlign: "right" }}>
              <span className="esports-tag-opp">OPPONENT</span>
              <strong>{oppPlayer?.name}</strong>
              <span className="esports-sub-handle">
                {oppState?.recovered
                  ? "Service recovered"
                  : `${oppState?.statusText || "Investigating"} · ${oppState?.completionPct ?? 0}%`}
              </span>
            </div>
            <PlayerAvatar player={oppPlayer} sizeClass="esports-avatar" />
          </div>
        </section>

        {/* 5-Stage Interactive Navigation */}
        <nav className="ir-workflow-stepper" aria-label="5-Stage Troubleshooting Workflow">
          {STAGES.map((st, idx) => {
            const unlocked = idx <= currentStageIdx || (idx === 1 && collectedEvidence.length >= 2);
            const isDone = idx < currentStageIdx || Boolean(session.recovered);
            const isViewing = viewStage === st.id;
            return (
              <button
                key={st.id}
                type="button"
                disabled={!unlocked}
                onClick={() => setViewStage(st.id)}
                className={`ir-stage-pill ${
                  isViewing ? "stage-active" : isDone ? "stage-done" : "stage-pending"
                }`}
              >
                {isDone ? "✓ " : ""}{st.label}
              </button>
            );
          })}
        </nav>

        {error && (
          <div className="alert-error" role="alert" style={{ marginBottom: "1rem" }}>
            <span>{error}</span>
          </div>
        )}

        {/* Incident Briefing */}
        <section className="ir-incident-banner">
          <div className="ir-briefing-top">
            <span className="ir-code-badge">{challenge.incidentCode}</span>
            <span className="ir-sev-badge">{challenge.severity}</span>
            <span className="ir-service-badge">
              {challenge.category?.toUpperCase()} · Service: {challenge.affectedService}
            </span>
          </div>
          <h1 className="ir-incident-title">{challenge.title}</h1>
          <p className="ir-incident-summary">{challenge.description}</p>
          <div className="ir-briefing-grid">
            {Array.isArray(challenge.impact) && challenge.impact.length > 0 && (
              <div className="ir-briefing-box">
                <strong>Business Impact</strong>
                <ul>{challenge.impact.map((item, i) => <li key={i}>{item}</li>)}</ul>
              </div>
            )}
            {Array.isArray(challenge.symptoms) && challenge.symptoms.length > 0 && (
              <div className="ir-briefing-box">
                <strong>Initial Symptoms</strong>
                <ul>{challenge.symptoms.map((sym, i) => <li key={i}>{sym}</li>)}</ul>
              </div>
            )}
            {challenge.objective && (
              <div className="ir-briefing-box ir-objective-box">
                <strong>Mission Objective</strong>
                <p>{challenge.objective}</p>
              </div>
            )}
          </div>
        </section>

        {/* First-Time Player Introduction (Dismissible) */}
        {showGuide && (
          <section className="ir-guide-card" aria-label="First-Time SRE Guide">
            <div className="ir-guide-head">
              <div>
                <span className="friends-kicker">FIRST-TIME GUIDE</span>
                <h2>Welcome to Incident Response Battle</h2>
              </div>
              <button type="button" className="btn-friends-secondary" onClick={dismissGuide}>
                Dismiss Guide
              </button>
            </div>
            <p>
              You are entering a simulated production incident. Your goal is to investigate the symptoms, discover the root cause, fix the problem and verify service recovery before your opponent.
            </p>
            <p className="ir-guide-example">
              <strong>Example:</strong> Start in <strong>Investigate</strong> by running the recommended probe below, review the clue it reveals, then move through <strong>Diagnose &rarr; Troubleshoot &rarr; Recover &rarr; Verify</strong>.
            </p>
          </section>
        )}

        {/* Dynamic "What Should I Do Next?" Guidance Panel */}
        {session.guidance && (
          <section className="ir-next-panel" aria-label="What Should I Do Next?">
            <div className="ir-next-main">
              <div className="ir-next-kicker">WHAT SHOULD I DO NEXT?</div>
              <div className="ir-next-objective">
                <strong>Current Objective:</strong> {session.guidance.objective}
              </div>
              <div className="ir-next-step">
                <strong>Recommended Next Step:</strong> {session.guidance.recommendedStep}
              </div>
              {session.guidance.tool && (
                <div className="ir-next-tool">
                  <span>Tool:</span> <code>{session.guidance.tool}</code>
                </div>
              )}
              <div className="ir-next-meta-grid">
                <div><span>Why this is useful:</span> {session.guidance.whyUseful}</div>
                <div><span>What to look for:</span> {session.guidance.whatToLookFor}</div>
                <div><span>Available next:</span> {session.guidance.nextAvailable}</div>
              </div>
              {session.guidance.contextualTip && (
                <div className="ir-next-tip">
                  <strong>Clue / Next:</strong> {session.guidance.contextualTip}
                </div>
              )}
              {session.guidance.termExplanation && (
                <div className="ir-next-term">
                  <strong>Concept Note:</strong> {session.guidance.termExplanation}
                </div>
              )}
            </div>
            {session.guidance.actionType !== "done" && (
              <div className="ir-next-cta">
                <button
                  type="button"
                  className="btn-esports-primary"
                  disabled={busyStageAction}
                  onClick={() => {
                    if (session.guidance.actionType === "probe" && session.guidance.targetId) {
                      setViewStage("investigate");
                      handleRunProbe(session.guidance.targetId);
                    } else if (session.guidance.actionType === "stage" && session.guidance.targetId) {
                      setViewStage(session.guidance.targetId);
                    }
                  }}
                >
                  {busyStageAction ? "Running..." : session.guidance.buttonLabel}
                </button>
              </div>
            )}
          </section>
        )}

        {/* Main 2-Column Workspace: Active Stage Left + Telemetry/Logs Right */}
        <div className="ir-control-room-2col">
          <section className="ir-panel">
            {stageFeedback && (
              <div className={`ir-feedback ${stageFeedback.valid ? "ir-fb-ok" : "ir-fb-warn"}`} role="status">
                {stageFeedback.message}
              </div>
            )}

            {/* STAGE 1: INVESTIGATE */}
            {viewStage === "investigate" && (
              <div>
                <div className="ir-panel-head-row">
                  <h2 className="tb-challenge-title" style={{ margin: 0 }}>Stage 1: Investigate Evidence</h2>
                  <span className="ir-avail-tag">
                    Evidence Time Cost: {session.investigationTimePenaltySec ?? 0}s
                  </span>
                </div>
                <p className="tb-challenge-desc">
                  Choose which diagnostic probes to run. Relevant probes reveal root-cause evidence; unrelated probes consume investigation time. Collect at least 2 relevant findings to unlock Diagnosis.
                </p>
                {probes.length === 0 ? (
                  <div className="alert-error" role="alert" style={{ marginTop: "0.75rem" }}>
                    <span>
                      No investigation tools were returned for this incident ({challenge.incidentCode || "unknown"}). Please restart your backend server and reload the battle.
                    </span>
                  </div>
                ) : (
                <div className="ir-probes-grid">
                  {probes.map((p) => {
                    const ev = collectedMap.get(p.id);
                    const isRecommended =
                      session.guidance?.actionType === "probe" &&
                      session.guidance?.targetId === p.id;
                    const recLabel =
                      collectedEvidence.length === 0
                        ? "Recommended first investigation"
                        : "Recommended next";
                    return (
                      <div
                        key={p.id}
                        className={`ir-probe-card ${ev ? "probe-collected" : "probe-clickable"} ${
                          isRecommended ? "probe-recommended" : ""
                        }`}
                        onClick={() => {
                          if (!ev && !busyStageAction) handleRunProbe(p.id);
                        }}
                      >
                        <div className="ir-action-top">
                          <strong>{p.label}</strong>
                          <span className="ir-action-cat">
                            {p.category} · {p.timeCostSec}s
                          </span>
                        </div>
                        {isRecommended && !ev && (
                          <div className="ir-rec-badge">{recLabel}</div>
                        )}
                        {(p.description || p.whyUseful) && (
                          <p className="ir-probe-desc">{p.description || p.whyUseful}</p>
                        )}
                        {p.command && (
                          <div className="ir-probe-cmd">
                            <code>{p.command}</code>
                          </div>
                        )}
                        {ev ? (
                          <div className="ir-evidence-result">
                            <p className={ev.isRelevant ? "ir-val-good" : "ir-muted"}>{ev.summary}</p>
                            <div className="ir-kv-mini">
                              {Object.entries(ev.details || {}).map(([k, v]) => (
                                <span key={k}><strong>{k}:</strong> <code>{String(v)}</code></span>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn-friends-primary"
                            style={{ marginTop: "0.5rem", padding: "0.42rem 0.8rem", fontSize: "0.78rem" }}
                            disabled={busyStageAction}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRunProbe(p.id);
                            }}
                          >
                            {p.actionLabel || `Inspect ${p.label}`}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                )}
                {collectedEvidence.length >= 2 && (
                  <div style={{ marginTop: "1rem", display: "flex", justifyContent: "flex-end" }}>
                    <button type="button" className="btn-esports-primary" onClick={() => setViewStage("diagnose")}>
                      Proceed to Stage 2: Diagnose &rarr;
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* STAGE 2: DIAGNOSE */}
            {viewStage === "diagnose" && (
              <form onSubmit={handleSubmitDiagnosis} className="ir-diagnose-form">
                <h2 className="tb-challenge-title">Stage 2: Diagnose Root Cause</h2>
                <p className="tb-challenge-desc">
                  Combine your collected evidence to submit a validated technical diagnosis and unlock the Configuration Editor.
                </p>

                <label className="ir-form-label">
                  Affected Component
                  <select value={diagComponent} onChange={(e) => setDiagComponent(e.target.value)} required>
                    <option value="">Select failing component...</option>
                    {(diagOpts.components || []).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>

                <label className="ir-form-label">
                  Failure Category
                  <select value={diagCategory} onChange={(e) => setDiagCategory(e.target.value)} required>
                    <option value="">Select failure category...</option>
                    {(diagOpts.categories || []).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>

                <label className="ir-form-label">
                  Root Cause Hypothesis
                  <select value={diagRootCause} onChange={(e) => setDiagRootCause(e.target.value)} required>
                    <option value="">Select supported root cause...</option>
                    {(diagOpts.rootCauses || []).map((rc) => (
                      <option key={rc.id} value={rc.id}>{rc.label}</option>
                    ))}
                  </select>
                </label>

                <div className="ir-form-label">
                  <span>Supporting Evidence Collected ({diagSupportIds.length} selected)</span>
                  <div className="ir-support-checks">
                    {collectedEvidence.map((ev) => {
                      const checked = diagSupportIds.includes(ev.probeId);
                      return (
                        <label key={ev.probeId} className="ir-support-chip">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setDiagSupportIds((prev) =>
                                checked ? prev.filter((x) => x !== ev.probeId) : [...prev, ev.probeId]
                              )
                            }
                          />
                          <span>{ev.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <button type="submit" className="btn-esports-primary" disabled={busyStageAction || session.diagnosisSubmitted}>
                  {session.diagnosisSubmitted ? "Diagnosis Confirmed ✓" : busyStageAction ? "Validating..." : "Submit Diagnosis"}
                </button>
              </form>
            )}

            {/* STAGE 3: TROUBLESHOOT (CONFIGURATION EDITOR) */}
            {viewStage === "troubleshoot" && (
              <div>
                <div className="ir-panel-head-row">
                  <h2 className="tb-challenge-title" style={{ margin: 0 }}>
                    Stage 3: Troubleshoot — <code>{cfgEditor.filename}</code>
                  </h2>
                  <button
                    type="button"
                    className="ir-tab-btn"
                    onClick={() => setConfigDraft(cfgEditor.initialContent || "")}
                  >
                    Reset File
                  </button>
                </div>
                <p className="tb-challenge-desc">{cfgEditor.instructions}</p>

                <div className="ir-editor-shell">
                  <textarea
                    className="ir-code-textarea"
                    spellCheck={false}
                    rows={13}
                    value={configDraft}
                    onChange={(e) => setConfigDraft(e.target.value)}
                    aria-label={`Configuration editor for ${cfgEditor.filename}`}
                  />
                </div>
                <div style={{ marginTop: "0.85rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span className="ir-avail-tag">
                    {session.configFixed ? "Configuration validated ✓" : "Edit configuration and validate"}
                  </span>
                  <button
                    type="button"
                    className="btn-esports-primary"
                    disabled={busyStageAction}
                    onClick={handleApplyConfig}
                  >
                    {busyStageAction ? "Validating..." : "Validate & Apply Configuration"}
                  </button>
                </div>
              </div>
            )}

            {/* STAGE 4: RECOVER */}
            {viewStage === "recover" && (
              <div>
                <h2 className="tb-challenge-title">Stage 4: Execute Operational Recovery</h2>
                <p className="tb-challenge-desc">
                  Select the operational action that applies your validated configuration without leaving the service in a broken state.
                </p>
                <div className="ir-actions-list">
                  {recoveryActions.map((act) => {
                    const isApplied = (session.actionsApplied || []).includes(act.id);
                    return (
                      <div key={act.id} className={`ir-remediation-card ${isApplied ? "ir-action-applied" : ""}`}>
                        <div className="ir-action-top">
                          <strong>{act.label}</strong>
                        </div>
                        <p className="ir-action-reason">{act.description}</p>
                        <div className="ir-remediation-footer">
                          <span className="ir-avail-tag">{isApplied ? "Executed" : "Ready"}</span>
                          <button
                            type="button"
                            className="btn-friends-primary"
                            style={{ padding: "0.4rem 0.85rem", fontSize: "0.78rem" }}
                            disabled={busyStageAction || session.recovered}
                            onClick={() => handleExecuteRecovery(act.id)}
                          >
                            {busyStageAction ? "Executing..." : "Execute Operation"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STAGE 5: VERIFY */}
            {viewStage === "verify" && (
              <div>
                <h2 className="tb-challenge-title">Stage 5: Verify Service Recovery</h2>
                <p className="tb-challenge-desc">
                  Confirm all production verification checks pass before closing the incident and claiming victory.
                </p>
                <ul className="tb-checks-list" style={{ marginBottom: "1rem" }}>
                  {verificationResults.map((chk) => (
                    <li key={chk.id} className={chk.passed ? "check-passed" : "check-pending"}>
                      <span>{chk.passed ? "✓" : "○"}</span>
                      <span>{chk.label}</span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  className="btn-esports-primary"
                  disabled={busyStageAction || session.recovered}
                  onClick={handleVerifyService}
                >
                  {session.recovered ? "Service Verified ✓" : busyStageAction ? "Verifying..." : "Run Service Health Verification"}
                </button>
              </div>
            )}
          </section>

          {/* Right Panel: Backend-Confirmed Checklist, Live Telemetry, Charts & Logs */}
          <aside className="ir-panel">
            {Array.isArray(session.checklist) && session.checklist.length > 0 && (
              <div className="ir-checklist-box">
                <h3 className="tb-section-label" style={{ marginTop: 0 }}>
                  Investigation &amp; Recovery Checklist
                </h3>
                <ul className="tb-checks-list">
                  {session.checklist.map((item) => (
                    <li key={item.id} className={item.completed ? "check-passed" : "check-pending"}>
                      <span>{item.completed ? "✓" : "○"}</span>
                      <span>{item.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="ir-panel-head-row">
              <h3 className="tb-section-label" style={{ margin: 0 }}>Live Telemetry</h3>
              <div className="ir-tab-strip" style={{ marginBottom: 0 }}>
                <button type="button" className={`ir-tab-btn ${telemetryTab === "logs" ? "active" : ""}`} onClick={() => setTelemetryTab("logs")}>
                  Logs
                </button>
                <button type="button" className={`ir-tab-btn ${telemetryTab === "metrics" ? "active" : ""}`} onClick={() => setTelemetryTab("metrics")}>
                  Charts
                </button>
              </div>
            </div>

            <div className="ir-metrics-mini-grid">
              <div className="ir-metric-card"><span className="ir-metric-lbl">CPU</span><strong className="ir-metric-val">{metrics.cpuPct ?? 0}%</strong></div>
              <div className="ir-metric-card"><span className="ir-metric-lbl">Memory</span><strong className="ir-metric-val">{metrics.memoryPct ?? 0}%</strong></div>
              <div className="ir-metric-card"><span className="ir-metric-lbl">Errors</span><strong className={`ir-metric-val ${(metrics.errorRatePct ?? 0) > 5 ? "ir-val-bad" : "ir-val-good"}`}>{metrics.errorRatePct ?? 0}%</strong></div>
              <div className="ir-metric-card"><span className="ir-metric-lbl">Avail</span><strong className={`ir-metric-val ${(metrics.availabilityPct ?? 0) < 99 ? "ir-val-bad" : "ir-val-good"}`}>{metrics.availabilityPct ?? 0}%</strong></div>
            </div>

            {telemetryTab === "metrics" ? (
              <div className="ir-charts-grid" style={{ marginTop: "0.75rem" }}>
                <div className="ir-chart-card"><span className="ir-metric-lbl">Error Rate</span><MetricSparkline data={metricsHistory} dataKey="errorRatePct" unit="%" currentVal={metrics.errorRatePct} /></div>
                <div className="ir-chart-card"><span className="ir-metric-lbl">Availability</span><MetricSparkline data={metricsHistory} dataKey="availabilityPct" unit="%" invertGood currentVal={metrics.availabilityPct} /></div>
                <div className="ir-chart-card"><span className="ir-metric-lbl">Memory</span><MetricSparkline data={metricsHistory} dataKey="memoryPct" unit="%" currentVal={metrics.memoryPct} /></div>
                <div className="ir-chart-card"><span className="ir-metric-lbl">Latency</span><MetricSparkline data={metricsHistory} dataKey="latencyMs" unit="ms" maxVal={3500} currentVal={metrics.latencyMs} /></div>
              </div>
            ) : (
              <div style={{ marginTop: "0.75rem" }}>
                <div className="ir-log-controls">
                  <div className="ir-tab-strip" style={{ marginBottom: 0 }}>
                    {["ALL", "ERROR", "WARN", "INFO"].map((lvl) => (
                      <button key={lvl} type="button" className={`ir-tab-btn ${logSeverityFilter === lvl ? "active" : ""}`} onClick={() => setLogSeverityFilter(lvl)}>
                        {lvl}
                      </button>
                    ))}
                  </div>
                  <input type="search" className="ir-log-search" placeholder="Filter logs..." value={logSearch} onChange={(e) => setLogSearch(e.target.value)} />
                </div>
                <div className="ir-logs-console" style={{ marginTop: "0.5rem", maxHeight: "300px" }}>
                  {filteredLogs.map((log, i) => (
                    <div key={i} className={`ir-log-line level-${(log.level || "INFO").toLowerCase()}`}>
                      <span className="ir-log-ts">{log.ts}</span>
                      <span className="ir-log-lvl">{log.level}</span>
                      <span className="ir-log-comp">[{log.component}]</span>
                      <span className="ir-log-msg">{log.msg}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
};

export default IncidentResponsePage;
