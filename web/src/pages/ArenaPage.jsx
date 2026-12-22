import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { arenaAPI, battleAPI, getBattleRoute } from "../services/api";

const TABS = [
  { id: "leaderboard", label: "Friends Leaderboard" },
  { id: "activity", label: "Activity Feed" },
  { id: "achievements", label: "Achievements" },
  { id: "lp", label: "Learning Points History" },
  { id: "battles", label: "Battle History" },
];

const LEAGUE_CLASS = {
  Bronze: "league-bronze",
  Silver: "league-silver",
  Gold: "league-gold",
  Diamond: "league-diamond",
  Legend: "league-legend",
};

const SOURCE_LABELS = {
  lesson_completion: "Lesson Completed",
  module_completion: "Module Completed",
  assignment_completion: "Assignment Completed",
  quiz_passed: "Module Assessment Passed",
  pathway_completion: "Full Pathway Completed",
  achievement_bonus: "Achievement Bonus",
  quick_battle_participation: "Quick Battle Played",
  quick_battle_win: "Quick Battle Victory",
  terminal_battle_participation: "Terminal Battle Played",
  terminal_battle_win: "Terminal Battle Victory",
  incident_response_win: "Incident Response Victory",
};
function getBrowserTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

function formatStreakDays(days = 0) {
  const count = Number(days) || 0;
  return `${count} ${count === 1 ? "day" : "days"}`;
}

function formatActivityText(item) {
  const meta = item.metadata || {};
  switch (item.activityType) {
    case "module_completed":
      return `completed module ${meta.moduleId || item.referenceId}${item.pathwayId ? ` (${item.pathwayId.toUpperCase()})` : ""}`;
    case "assignment_completed":
      return `completed practical assignment ${meta.assignmentId || item.referenceId}`;
    case "pathway_completed":
      return `conquered the entire ${(meta.pathwayId || item.pathwayId || "").toUpperCase()} pathway`;
    case "quiz_passed":
      return `passed the ${(meta.pathwayId || item.pathwayId || "").toUpperCase()} final assessment`;
    case "achievement_earned":
      return `unlocked achievement "${meta.title || item.referenceId}"`;
    case "streak_milestone":
      return `hit a ${meta.days || ""}-day learning streak`;
    case "battle_completed": {
      const modeLabel =
        meta.battleMode === "incident_response"
          ? "Incident Response Battle"
          : meta.battleMode === "terminal_battle"
          ? "Terminal Battle"
          : "Quick Battle";
      if (meta.result === "win") return `won a 1v1 ${modeLabel}`;
      if (meta.result === "draw") return `drew a 1v1 ${modeLabel}`;
      return `completed a 1v1 ${modeLabel}`;
    }
    default:
      return "earned learning progress";
  }
}

function formatArenaError(err, context = "Arena data") {
  if (!err) return `Failed to load ${context}.`;
  if (err.status === 401) {
    return "Your session has expired. Please sign in again to view DevOps Arena.";
  }
  if (err.status === 404) {
    return `Arena endpoint unavailable (404) while loading ${context}. Ensure the backend server is up to date and running.`;
  }
  if (err.status === 0 || err.message === "Failed to fetch") {
    return "Unable to reach the backend server. Please check that the API server is running.";
  }
  return err.message || `Failed to load ${context}.`;
}

export const ArenaPage = () => {
  const [activeTab, setActiveTab] = useState("leaderboard");
  const [dashboard, setDashboard] = useState(null);
  const [loadingDash, setLoadingDash] = useState(true);
  const [dashError, setDashError] = useState("");
  const [tabError, setTabError] = useState("");

  // Leaderboard state
  const [period, setPeriod] = useState("all");
  const [leaderboard, setLeaderboard] = useState([]);
  const [lbPagination, setLbPagination] = useState(null);
  const [lbPage, setLbPage] = useState(1);
  const [lbLoading, setLbLoading] = useState(false);

  // Activity feed state
  const [activities, setActivities] = useState([]);
  const [actPagination, setActPagination] = useState(null);
  const [actPage, setActPage] = useState(1);
  const [actLoading, setActLoading] = useState(false);

  // Achievements state
  const [achievements, setAchievements] = useState([]);
  const [achLoading, setAchLoading] = useState(false);

  // Learning Points History state
  const [lpHistory, setLpHistory] = useState([]);
  const [lpFilter, setLpFilter] = useState("all");
  const [lpPagination, setLpPagination] = useState(null);
  const [lpPage, setLpPage] = useState(1);
  const [lpLoading, setLpLoading] = useState(false);

  // Battle History state
  const [battleHistory, setBattleHistory] = useState([]);
  const [battleFilter, setBattleFilter] = useState("all");
  const [battlePage, setBattlePage] = useState(1);
  const [battlePagination, setBattlePagination] = useState(null);
  const [battleLoading, setBattleLoading] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoadingDash(true);
    setDashError("");
    try {
      const res = await arenaAPI.getDashboard(getBrowserTimeZone());
      setDashboard(res);
    } catch (err) {
      setDashError(formatArenaError(err, "Arena player card"));
    } finally {
      setLoadingDash(false);
    }
  }, []);

  const loadLeaderboard = useCallback(
    async (p = period, page = lbPage) => {
      setLbLoading(true);
      setTabError("");
      try {
        const res = await arenaAPI.getLeaderboard(p, page, 20);
        setLeaderboard(res.entries || []);
        setLbPagination(res.pagination || null);
      } catch (err) {
        setTabError(formatArenaError(err, "Friends Leaderboard"));
      } finally {
        setLbLoading(false);
      }
    },
    [period, lbPage]
  );

  const loadActivity = useCallback(
    async (page = actPage) => {
      setActLoading(true);
      setTabError("");
      try {
        const res = await arenaAPI.getActivity(page, 15);
        setActivities(res.activities || []);
        setActPagination(res.pagination || null);
      } catch (err) {
        setTabError(formatArenaError(err, "Activity Feed"));
      } finally {
        setActLoading(false);
      }
    },
    [actPage]
  );

  const loadAchievements = useCallback(async () => {
    setAchLoading(true);
    setTabError("");
    try {
      const res = await arenaAPI.getAchievements();
      setAchievements(res.achievements || []);
    } catch (err) {
      setTabError(formatArenaError(err, "Achievements"));
    } finally {
      setAchLoading(false);
    }
  }, []);

  const loadLpHistory = useCallback(
    async (page = lpPage, type = lpFilter) => {
      setLpLoading(true);
      setTabError("");
      try {
        const res = await arenaAPI.getLpHistory(page, 20, type);
        setLpHistory(res.transactions || []);
        setLpPagination(res.pagination || null);
      } catch (err) {
        setTabError(formatArenaError(err, "Learning Points History"));
      } finally {
        setLpLoading(false);
      }
    },
    [lpPage, lpFilter]
  );

  const loadBattleHistory = useCallback(
    async (filter = battleFilter, page = battlePage) => {
      setBattleLoading(true);
      setTabError("");
      try {
        const res = await battleAPI.getHistory(filter, page, 15);
        setBattleHistory(res.battles || []);
        setBattlePagination(res.pagination || null);
      } catch (err) {
        setTabError(formatArenaError(err, "Battle History"));
      } finally {
        setBattleLoading(false);
      }
    },
    [battleFilter, battlePage]
  );

  useEffect(() => {
    loadDashboard();
    const handleRefresh = () => loadDashboard();
    window.addEventListener("devops_progress_updated", handleRefresh);
    window.addEventListener("devops_activity_updated", handleRefresh);
    window.addEventListener("devops_lp_updated", handleRefresh);
    window.addEventListener("focus", handleRefresh);
    return () => {
      window.removeEventListener("devops_progress_updated", handleRefresh);
      window.removeEventListener("devops_activity_updated", handleRefresh);
      window.removeEventListener("devops_lp_updated", handleRefresh);
      window.removeEventListener("focus", handleRefresh);
    };
  }, [loadDashboard]);

  useEffect(() => {
    loadLeaderboard(period, lbPage);
  }, [loadLeaderboard, period, lbPage]);

  useEffect(() => {
    if (activeTab === "activity") loadActivity(actPage);
    if (activeTab === "achievements") loadAchievements();
    if (activeTab === "lp") loadLpHistory(lpPage, lpFilter);
    if (activeTab === "battles") loadBattleHistory(battleFilter, battlePage);
  }, [
    activeTab,
    loadActivity,
    actPage,
    loadAchievements,
    loadLpHistory,
    lpPage,
    lpFilter,
    loadBattleHistory,
    battleFilter,
    battlePage,
  ]);

  const player = dashboard?.playerCard;
  const wallet = player?.wallet || {
    balance: player?.balance ?? 0,
    totalEarned: player?.totalEarned ?? 0,
    totalSpent: player?.totalSpent ?? 0,
  };
  const activeError = dashError || tabError;

  return (
    <div className="arena-page-wrapper">
      <div className="arena-page-container">
        {activeError && (
          <div
            className="alert-error"
            role="alert"
            style={{
              marginBottom: "1rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.75rem",
            }}
          >
            <span>{activeError}</span>
            <button
              type="button"
              className="btn-friends-secondary"
              onClick={() => {
                loadDashboard();
                if (activeTab === "leaderboard") loadLeaderboard(period, lbPage);
                if (activeTab === "battles") loadBattleHistory(battleFilter, battlePage);
                if (activeTab === "activity") loadActivity(actPage);
                if (activeTab === "achievements") loadAchievements();
                if (activeTab === "lp") loadLpHistory(lpPage, lpFilter);
                if (activeTab === "battles") loadBattleHistory(battleFilter, battlePage);
              }}
            >
              Retry
            </button>
          </div>
        )}

        {/* Unified Player Card & Learning Points Wallet */}
        <section className="arena-hero-card">
          {loadingDash && !player ? (
            <div className="arena-loading-box">Loading DevOps Arena profile...</div>
          ) : !player ? (
            <div className="arena-loading-box">
              <p style={{ margin: "0 0 0.75rem" }}>
                {dashError || "Unable to load your Arena player card."}
              </p>
              <button
                type="button"
                className="btn-friends-primary"
                onClick={loadDashboard}
              >
                Retry Loading Profile
              </button>
            </div>
          ) : (
            <>
              <div className="arena-player-identity">
                <div className="arena-avatar-ring">
                  {player.avatar ? (
                    <img src={player.avatar} alt={player.name} className="arena-avatar-img" />
                  ) : (
                    <div className="arena-avatar-placeholder" aria-hidden="true">
                      {player.name ? player.name.charAt(0).toUpperCase() : "P"}
                    </div>
                  )}
                </div>

                <div className="arena-player-meta">
                  <div className="arena-title-row">
                    <h1>{player.name || "DevOps Learner"}</h1>
                  </div>
                  <div className="arena-handle-row">
                    {player.username && <span>@{player.username}</span>}
                    {player.friendId && <code>{player.friendId}</code>}
                  </div>

                  {/* Learning Points Wallet Summary */}
                  <div className="lp-wallet-strip" aria-label="Learning Points Wallet">
                    <div className="lp-wallet-stat lp-wallet-primary">
                      <span className="lp-wallet-lbl">Available Learning Points</span>
                      <strong className="lp-wallet-val">{wallet.balance} LP</strong>
                    </div>
                    <div className="lp-wallet-stat">
                      <span className="lp-wallet-lbl">Total Earned</span>
                      <strong className="lp-wallet-val">{wallet.totalEarned} LP</strong>
                    </div>
                    <div className="lp-wallet-stat">
                      <span className="lp-wallet-lbl">Total Spent</span>
                      <strong className="lp-wallet-val">{wallet.totalSpent} LP</strong>
                    </div>
                  </div>
                </div>
              </div>

              <div className="arena-kpi-strip">
                <div className="arena-kpi-box">
                  <span className="arena-kpi-val">#{player.friendsRank ?? 1}</span>
                  <span className="arena-kpi-lbl">Friends Rank</span>
                </div>
                <div className="arena-kpi-box">
                  <span className="arena-kpi-val">{formatStreakDays(player.currentStreak ?? 0)}</span>
                  <span className="arena-kpi-lbl">Learning Streak</span>
                </div>
                <div className="arena-kpi-box">
                  <span className="arena-kpi-val">{player.achievementCount ?? 0}</span>
                  <span className="arena-kpi-lbl">Achievements</span>
                </div>
                <div className="arena-kpi-box">
                  <span className="arena-kpi-val">{player.friendsCount ?? 0}</span>
                  <span className="arena-kpi-lbl">Friends</span>
                </div>
              </div>
            </>
          )}
        </section>

        {/* Arena Game Modes */}
        <section className="arena-modes-grid" aria-label="Arena Game Modes">
          <div className="arena-mode-card arena-mode-live">
            <div>
              <span className="friends-kicker">LIVE · 1v1 FRIENDS</span>
              <h3>Quick Battle</h3>
              <p>10 timed DevOps questions in a 90-second blitz from shared learning modules. Win +10 LP and Elo rating.</p>
            </div>
            <Link to="/arena/quick-battle" className="btn-friends-primary">
              Start Quick Battle
            </Link>
          </div>
          <div className="arena-mode-card arena-mode-live">
            <div>
              <span className="friends-kicker">LIVE · 1v1 FRIENDS</span>
              <h3>Terminal Battle</h3>
              <p>Race head-to-head in isolated virtual Linux terminals with live evaluation and 5-minute clock.</p>
            </div>
            <Link to="/arena/terminal-battle" className="btn-friends-primary">
              Start Terminal Battle
            </Link>
          </div>
          <div className="arena-mode-card arena-mode-live">
            <div>
              <span className="friends-kicker">LIVE · 1v1 FRIENDS</span>
              <h3>Incident Response</h3>
              <p>Investigate production incidents, identify root causes, and restore service availability faster than your rival.</p>
            </div>
            <Link to="/arena/incident-response" className="btn-friends-primary">
              Start Incident Response
            </Link>
          </div>
        </section>

        {/* Arena Navigation Tabs */}
        <div className="arena-tabs-bar" role="tablist" aria-label="Arena sections">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              className={`arena-tab-btn ${activeTab === t.id ? "arena-tab-active" : ""}`}
              onClick={() => setActiveTab(t.id)}
            >
              {t.label}
            </button>
          ))}
          <Link to="/friends" className="arena-manage-friends-link">
            Manage Friends &rarr;
          </Link>
        </div>

        {/* TAB 1: FRIENDS LEADERBOARD */}
        {activeTab === "leaderboard" && (
          <section className="arena-panel">
            <div className="arena-panel-head">
              <div>
                <h2>Friends Leaderboard</h2>
                <p>Ranked by total lifetime Learning Points earned. Spending LP on hints never lowers your rank.</p>
              </div>
              <div className="arena-period-toggle" role="group" aria-label="Leaderboard period">
                <button
                  type="button"
                  className={period === "all" ? "period-btn active" : "period-btn"}
                  onClick={() => {
                    setPeriod("all");
                    setLbPage(1);
                  }}
                >
                  All-Time
                </button>
                <button
                  type="button"
                  className={period === "weekly" ? "period-btn active" : "period-btn"}
                  onClick={() => {
                    setPeriod("weekly");
                    setLbPage(1);
                  }}
                >
                  Weekly
                </button>
              </div>
            </div>

            {lbLoading ? (
              <div className="friends-empty-state">Loading leaderboard...</div>
            ) : leaderboard.length === 0 ? (
              <div className="friends-empty-state">
                <p style={{ margin: "0 0 0.75rem" }}>
                  {tabError
                    ? "Leaderboard could not be loaded."
                    : "No leaderboard entries yet."}
                </p>
                <Link to="/friends" className="btn-friends-primary">
                  Manage Friends
                </Link>
              </div>
            ) : (
              <>
                {player && player.friendsCount === 0 && (
                  <div
                    className="friends-empty-state"
                    style={{
                      padding: "0.85rem 1rem",
                      marginBottom: "1rem",
                      background: "#fcf8f9",
                      border: "1px solid #e7d4d7",
                      borderRadius: "10px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "0.5rem",
                    }}
                  >
                    <span>You haven&apos;t added any friends yet. Invite friends to compete!</span>
                    <Link to="/friends" className="btn-friends-secondary">
                      Find Friends &rarr;
                    </Link>
                  </div>
                )}
                <div className="arena-leaderboard-list">
                  {leaderboard.map((row) => (
                    <div
                      key={row.userId}
                      className={`arena-lb-row lp-lb-row ${row.isCurrentUser ? "arena-lb-self" : ""}`}
                    >
                      <div className="lb-rank">#{row.rank}</div>
                      <div className="lb-player">
                        {row.avatar ? (
                          <img src={row.avatar} alt={row.name} className="friend-avatar-img" />
                        ) : (
                          <div className="friend-avatar-placeholder" aria-hidden="true">
                            {row.name ? row.name.charAt(0).toUpperCase() : "P"}
                          </div>
                        )}
                        <div>
                          <Link to={`/arena/player/${row.username || row.userId}`} className="lb-name-link">
                            {row.name} {row.isCurrentUser && <span className="you-tag">(You)</span>}
                          </Link>
                          <div className="lb-sub">
                            {row.username ? `@${row.username}` : row.friendId}
                          </div>
                        </div>
                      </div>
                      <div className="lb-xp">{row.learningPoints ?? row.totalEarned ?? 0} LP earned</div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {lbPagination && lbPagination.totalPages > 1 && (
              <div className="friends-pagination">
                <button
                  type="button"
                  className="btn-page"
                  disabled={lbLoading || lbPage <= 1}
                  onClick={() => setLbPage((p) => p - 1)}
                >
                  &larr; Previous
                </button>
                <span className="pagination-meta">
                  Page {lbPagination.page} of {lbPagination.totalPages}
                </span>
                <button
                  type="button"
                  className="btn-page"
                  disabled={lbLoading || lbPage >= lbPagination.totalPages}
                  onClick={() => setLbPage((p) => p + 1)}
                >
                  Next &rarr;
                </button>
              </div>
            )}
          </section>
        )}

        {/* TAB 2: ACTIVITY FEED */}
        {activeTab === "activity" && (
          <section className="arena-panel">
            <div className="arena-panel-head">
              <div>
                <h2>Friends Activity Feed</h2>
                <p>Recent completions, achievements, battles, and streak milestones.</p>
              </div>
            </div>

            {actLoading ? (
              <div className="friends-empty-state">Loading activity feed...</div>
            ) : activities.length === 0 ? (
              <div className="friends-empty-state">
                No recent Arena activity from you or your friends yet.
              </div>
            ) : (
              <div className="arena-feed-list">
                {activities.map((item) => (
                  <div key={item.id} className="arena-feed-item">
                    <div className="feed-actor-avatar">
                      {item.actor?.avatar ? (
                        <img src={item.actor.avatar} alt={item.actor.name} className="friend-avatar-img" />
                      ) : (
                        <div className="friend-avatar-placeholder" aria-hidden="true">
                          {item.actor?.name ? item.actor.name.charAt(0).toUpperCase() : "P"}
                        </div>
                      )}
                    </div>
                    <div className="feed-body">
                      <p>
                        <Link
                          to={`/arena/player/${item.actor?.username || item.actor?.id}`}
                          className="lb-name-link"
                        >
                          {item.actor?.name || "Learner"}
                        </Link>{" "}
                        {formatActivityText(item)}
                      </p>
                      <span className="feed-time">
                        {new Date(item.createdAt).toLocaleString()}
                      </span>
                    </div>
                    {item.metadata?.lpEarned > 0 && (
                      <span className="feed-lp-pill is-earned">+{item.metadata.lpEarned} LP</span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {actPagination && actPagination.totalPages > 1 && (
              <div className="friends-pagination">
                <button
                  type="button"
                  className="btn-page"
                  disabled={actLoading || actPage <= 1}
                  onClick={() => setActPage((p) => p - 1)}
                >
                  &larr; Previous
                </button>
                <span className="pagination-meta">
                  Page {actPagination.page} of {actPagination.totalPages}
                </span>
                <button
                  type="button"
                  className="btn-page"
                  disabled={actLoading || actPage >= actPagination.totalPages}
                  onClick={() => setActPage((p) => p + 1)}
                >
                  Next &rarr;
                </button>
              </div>
            )}
          </section>
        )}

        {/* TAB 3: ACHIEVEMENTS */}
        {activeTab === "achievements" && (
          <section className="arena-panel">
            <div className="arena-panel-head">
              <div>
                <h2>Arena Achievements</h2>
                <p>Unlock badges automatically through verified learning milestones.</p>
              </div>
            </div>

            {achLoading ? (
              <div className="friends-empty-state">Loading achievements...</div>
            ) : (
              <div className="arena-achievements-grid">
                {achievements.map((ach) => (
                  <div
                    key={ach.code}
                    className={`arena-achievement-card ${ach.unlocked ? "ach-unlocked" : "ach-locked"}`}
                  >
                    <div className="ach-status-row">
                      <span className="ach-badge-icon" aria-hidden="true">
                        {ach.unlocked ? "★" : "☆"}
                      </span>
                      <span className={`rel-status-pill ${ach.unlocked ? "rel-friends" : "rel-muted"}`}>
                        {ach.unlocked ? "Unlocked" : "Locked"}
                      </span>
                    </div>
                    <h3>{ach.title}</h3>
                    <p>{ach.description}</p>
                    {ach.unlockedAt && (
                      <span className="ach-date">
                        Unlocked {new Date(ach.unlockedAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 4: LEARNING POINTS HISTORY */}
        {activeTab === "lp" && (
          <section className="arena-panel">
            <div className="arena-panel-head">
              <div>
                <h2>Learning Points History</h2>
                <p>Every verified earned reward and hint or solution spend.</p>
              </div>
              <div className="arena-period-toggle" role="group" aria-label="Transaction filter">
                {["all", "earned", "spent"].map((f) => (
                  <button
                    key={f}
                    type="button"
                    className={lpFilter === f ? "period-btn active" : "period-btn"}
                    onClick={() => {
                      setLpFilter(f);
                      setLpPage(1);
                    }}
                  >
                    {f.charAt(0).toUpperCase() + f.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {lpLoading ? (
              <div className="friends-empty-state">Loading Learning Points history...</div>
            ) : lpHistory.length === 0 ? (
              <div className="friends-empty-state">
                No Learning Points transactions found for this filter yet.
              </div>
            ) : (
              <div className="arena-xp-list">
                {lpHistory.map((tx) => {
                  const isSpent = tx.type === "spent";
                  return (
                    <div key={tx.id} className="arena-xp-row">
                      <div>
                        <strong>{tx.description}</strong>
                        <div className="lb-sub">
                          <span className={`lp-tx-type-badge ${isSpent ? "is-spent" : "is-earned"}`}>
                            {isSpent ? "Spent" : "Earned"}
                          </span>{" "}
                          {tx.referenceId}
                          {tx.pathwayId ? ` · ${tx.pathwayId.toUpperCase()}` : ""}
                        </div>
                      </div>
                      <div className="xp-tx-right">
                        <span className={`feed-lp-pill ${isSpent ? "is-spent" : "is-earned"}`}>
                          {isSpent ? `-${tx.amount} LP` : `+${tx.amount} LP`}
                        </span>
                        <span className="feed-time">
                          {new Date(tx.createdAt).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {lpPagination && lpPagination.totalPages > 1 && (
              <div className="friends-pagination">
                <button
                  type="button"
                  className="btn-page"
                  disabled={lpLoading || lpPage <= 1}
                  onClick={() => setLpPage((p) => p - 1)}
                >
                  &larr; Previous
                </button>
                <span className="pagination-meta">
                  Page {lpPagination.page} of {lpPagination.totalPages}
                </span>
                <button
                  type="button"
                  className="btn-page"
                  disabled={lpLoading || lpPage >= lpPagination.totalPages}
                  onClick={() => setLpPage((p) => p + 1)}
                >
                  Next &rarr;
                </button>
              </div>
            )}
          </section>
        )}

        {/* TAB 5: BATTLE HISTORY */}
        {activeTab === "battles" && (
          <section className="arena-panel">
            <div className="arena-panel-head">
              <div>
                <h2>Battle History</h2>
                <p>Review your completed Quick Battles, scores, LP earned, and rating changes.</p>
              </div>
              <div className="arena-period-toggle" role="group" aria-label="Battle history filter">
                {["all", "wins", "losses", "draws"].map((f) => (
                  <button
                    key={f}
                    type="button"
                    className={battleFilter === f ? "period-btn active" : "period-btn"}
                    onClick={() => {
                      setBattleFilter(f);
                      setBattlePage(1);
                    }}
                  >
                    {f.charAt(0).toUpperCase() + f.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {battleLoading ? (
              <div className="friends-empty-state">Loading battle history...</div>
            ) : battleHistory.length === 0 ? (
              <div className="friends-empty-state">
                <p style={{ margin: "0 0 0.75rem" }}>No completed battles found for this filter.</p>
                <Link to="/arena/quick-battle" className="btn-friends-primary">
                  Start Quick Battle
                </Link>
              </div>
            ) : (
              <div className="arena-xp-list">
                {battleHistory.map((b) => (
                  <div key={b.id} className="arena-xp-row">
                    <div>
                      <Link
                        to={getBattleRoute(b.battleMode, b.id)}
                        className="lb-name-link"
                      >
                        vs {b.opponent?.name || "Opponent"}{" "}
                        {b.opponent?.username ? `(@${b.opponent.username})` : ""}
                      </Link>
                      <div className="lb-sub">
                        Score: {b.myScore}/
                        {b.maxScore ||
                          (b.battleMode === "terminal_battle" || b.battleMode === "incident_response"
                            ? 100
                            : 10)}{" "}
                        –{" "}
                        {b.opponentScore}/
                        {b.maxScore ||
                          (b.battleMode === "terminal_battle" || b.battleMode === "incident_response"
                            ? 100
                            : 10)}{" "}
                        · {new Date(b.finalizedAt).toLocaleDateString()} ·{" "}
                        {b.battleMode === "incident_response"
                          ? `Incident Response (${b.challengeTitle || "SRE"})`
                          : b.battleMode === "terminal_battle"
                          ? `Terminal Battle (${b.challengeTitle || "Linux"})`
                          : "Quick Battle"}
                      </div>
                    </div>
                    <div className="xp-tx-right">
                      <span
                        className={`rel-status-pill ${
                          b.outcome === "win"
                            ? "rel-friends"
                            : b.outcome === "draw"
                            ? "rel-pending"
                            : "rel-muted"
                        }`}
                      >
                        {b.outcome.toUpperCase()} ({b.ratingDelta >= 0 ? `+${b.ratingDelta}` : b.ratingDelta} Elo)
                      </span>
                      <span className="feed-time">+{b.lpAwarded ?? 0} LP</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {battlePagination && battlePagination.totalPages > 1 && (
              <div className="friends-pagination">
                <button
                  type="button"
                  className="btn-page"
                  disabled={battleLoading || battlePage <= 1}
                  onClick={() => setBattlePage((p) => p - 1)}
                >
                  &larr; Previous
                </button>
                <span className="pagination-meta">
                  Page {battlePagination.page} of {battlePagination.totalPages}
                </span>
                <button
                  type="button"
                  className="btn-page"
                  disabled={battleLoading || battlePage >= battlePagination.totalPages}
                  onClick={() => setBattlePage((p) => p + 1)}
                >
                  Next &rarr;
                </button>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
};

export default ArenaPage;
