import { useState, useEffect, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { arenaAPI, friendsAPI } from "../services/api";

const PATHWAY_LABELS = {
  git: "Git & GitHub",
  linux: "Linux Essentials",
  docker: "Docker & Containers",
  cicd: "CI/CD & GitOps",
  aws: "AWS Cloud",
  kubernetes: "Kubernetes",
  terraform: "Terraform IaC",
};

const LEAGUE_CLASS = {
  Bronze: "league-bronze",
  Silver: "league-silver",
  Gold: "league-gold",
  Diamond: "league-diamond",
  Legend: "league-legend",
};

export const ArenaPlayerProfilePage = () => {
  const { userId } = useParams();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const tz =
        typeof Intl !== "undefined" && Intl.DateTimeFormat
          ? Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
          : "UTC";
      const res = await arenaAPI.getProfile(userId, tz);
      setProfile(res.profile);
    } catch (err) {
      setError(err.message || "Failed to load player profile.");
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const runFriendAction = async (fn, fallback) => {
    setBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await fn();
      setFeedback({ type: "success", text: res?.message || fallback });
      await loadProfile();
    } catch (err) {
      setFeedback({ type: "error", text: err.message || "Action failed." });
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="arena-page-wrapper">
        <div className="arena-page-container">
          <div className="friends-empty-state">Loading Arena player profile...</div>
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="arena-page-wrapper">
        <div className="arena-page-container">
          <Link to="/arena" className="back-link">
            &larr; Back to Arena
          </Link>
          <div className="alert-error" role="alert" style={{ marginTop: "1rem" }}>
            <span>{error || "Player profile not found."}</span>
          </div>
        </div>
      </div>
    );
  }

  const rel = profile.relationshipStatus;

  return (
    <div className="arena-page-wrapper">
      <div className="arena-page-container">
        <div className="profile-back-nav">
          <Link to="/arena" className="back-link">
            &larr; Back to Arena
          </Link>
        </div>

        {feedback.text && (
          <div
            className={feedback.type === "error" ? "alert-error" : "alert-success"}
            role={feedback.type === "error" ? "alert" : "status"}
            style={{ marginBottom: "1rem" }}
          >
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Gaming Player Header Card */}
        <section className="arena-hero-card">
          <div className="arena-player-identity">
            <div className="arena-avatar-ring">
              {profile.avatar ? (
                <img src={profile.avatar} alt={profile.name} className="arena-avatar-img" />
              ) : (
                <div className="arena-avatar-placeholder" aria-hidden="true">
                  {profile.name ? profile.name.charAt(0).toUpperCase() : "P"}
                </div>
              )}
              <span className="arena-level-chip">LVL {profile.level}</span>
            </div>

            <div className="arena-player-meta">
              <div className="arena-title-row">
                <h1>{profile.name}</h1>
                <span className={`arena-league-badge ${LEAGUE_CLASS[profile.league] || "league-bronze"}`}>
                  {profile.league} League
                </span>
              </div>
              <div className="arena-handle-row">
                {profile.username && <span>@{profile.username}</span>}
                {profile.friendId && <code>{profile.friendId}</code>}
              </div>
              {profile.bio && <p className="arena-player-bio">{profile.bio}</p>}

              <div className="arena-xp-bar-block">
                <div className="arena-xp-bar-labels">
                  <span>{profile.totalXp} Total XP</span>
                  <span>
                    {profile.xpIntoLevel} / {profile.xpRequiredForLevel} XP to Level {profile.level + 1}
                  </span>
                </div>
                <div className="arena-xp-track">
                  <div
                    className="arena-xp-fill"
                    style={{ width: `${profile.progressPercent}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {rel !== "self" && (
            <div className="arena-profile-actions">
              {rel === "none" && (
                <button
                  type="button"
                  className="btn-friends-primary"
                  disabled={busy}
                  onClick={() =>
                    runFriendAction(
                      () => friendsAPI.sendRequest({ targetUserId: profile.id }),
                      "Friend request sent."
                    )
                  }
                >
                  Add Friend
                </button>
              )}
              {rel === "request_sent" && (
                <button
                  type="button"
                  className="btn-friends-secondary"
                  disabled={busy}
                  onClick={() =>
                    runFriendAction(
                      () => friendsAPI.cancelRequest(profile.friendshipId),
                      "Request cancelled."
                    )
                  }
                >
                  Request Sent (Cancel)
                </button>
              )}
              {rel === "request_received" && (
                <>
                  <button
                    type="button"
                    className="btn-friends-primary"
                    disabled={busy}
                    onClick={() =>
                      runFriendAction(
                        () => friendsAPI.acceptRequest(profile.friendshipId),
                        "Friend request accepted."
                      )
                    }
                  >
                    Accept Request
                  </button>
                  <button
                    type="button"
                    className="btn-friends-danger"
                    disabled={busy}
                    onClick={() =>
                      runFriendAction(
                        () => friendsAPI.rejectRequest(profile.friendshipId),
                        "Friend request rejected."
                      )
                    }
                  >
                    Reject
                  </button>
                </>
              )}
              {rel === "friends" && (
                <button
                  type="button"
                  className="btn-friends-danger"
                  disabled={busy}
                  onClick={() =>
                    runFriendAction(
                      () => friendsAPI.removeFriend(profile.id),
                      "Friend removed."
                    )
                  }
                >
                  Remove Friend
                </button>
              )}
              {profile.isBlockedByMe ? (
                <button
                  type="button"
                  className="btn-friends-secondary"
                  disabled={busy}
                  onClick={() =>
                    runFriendAction(
                      () => friendsAPI.unblockUser(profile.id),
                      "User unblocked."
                    )
                  }
                >
                  Unblock
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-friends-danger-outline"
                  disabled={busy}
                  onClick={() =>
                    runFriendAction(
                      () => friendsAPI.blockUser(profile.id),
                      "User blocked."
                    )
                  }
                >
                  Block
                </button>
              )}
            </div>
          )}
        </section>

        {!profile.isBlockedByMe && (
          <div className="arena-profile-grid">
            {/* Streaks & Achievements */}
            <section className="arena-panel">
              <h2>Achievements &amp; Streak</h2>
              {profile.privacy?.showStreaksAndAchievements ? (
                <>
                  {profile.streak && (
                    <div className="friend-stats-row" style={{ marginBottom: "1rem" }}>
                      <div className="friend-stat-box">
                        <span className="stat-num">
                          {(profile.streak.currentStreak ?? 0)}{" "}
                          {(profile.streak.currentStreak ?? 0) === 1 ? "day" : "days"}
                        </span>
                        <span className="stat-lbl">Current Streak</span>
                      </div>
                      <div className="friend-stat-box">
                        <span className="stat-num">
                          {(profile.streak.longestStreak ?? 0)}{" "}
                          {(profile.streak.longestStreak ?? 0) === 1 ? "day" : "days"}
                        </span>
                        <span className="stat-lbl">Longest Streak</span>
                      </div>
                      <div className="friend-stat-box">
                        <span className="stat-num">{(profile.achievements || []).length}</span>
                        <span className="stat-lbl">Badges Earned</span>
                      </div>
                    </div>
                  )}

                  {Array.isArray(profile.achievements) && profile.achievements.length > 0 ? (
                    <div className="arena-achievements-grid">
                      {profile.achievements.map((ach) => (
                        <div key={ach.code} className="arena-achievement-card ach-unlocked">
                          <div className="ach-status-row">
                            <span className="ach-badge-icon" aria-hidden="true">★</span>
                            <span className="rel-status-pill rel-friends">Unlocked</span>
                          </div>
                          <h3>{ach.title}</h3>
                          <p>{ach.description}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="privacy-hidden-note">No achievements unlocked yet.</p>
                  )}
                </>
              ) : (
                <p className="privacy-hidden-note">
                  This player keeps their streaks and achievements private.
                </p>
              )}
            </section>

            {/* Learning Progress */}
            <section className="arena-panel">
              <h2>Learning Progress</h2>
              {profile.privacy?.showLearningProgress && Array.isArray(profile.learningProgress) ? (
                <div className="friend-progress-list">
                  {profile.learningProgress.map((p) => (
                    <div key={p.pathwayId} className="friend-progress-item">
                      <div className="friend-progress-head">
                        <span>{PATHWAY_LABELS[p.pathwayId] || p.pathwayId}</span>
                        <span>
                          {p.completedCount}/{p.totalModules} ({p.percentage}%)
                        </span>
                      </div>
                      <div className="friend-progress-track">
                        <div
                          className="friend-progress-fill"
                          style={{ width: `${p.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="privacy-hidden-note">
                  This player keeps their learning progress private.
                </p>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
};

export default ArenaPlayerProfilePage;
