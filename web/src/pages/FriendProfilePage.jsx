import { useState, useEffect, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { friendsAPI } from "../services/api";

const PATHWAY_LABELS = {
  git: "Git & GitHub",
  linux: "Linux Essentials",
  docker: "Docker & Containers",
  cicd: "CI/CD & GitOps",
  aws: "AWS Cloud",
  kubernetes: "Kubernetes",
  terraform: "Terraform IaC",
};

export const FriendProfilePage = () => {
  const { identifier } = useParams();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await friendsAPI.getPublicProfile(identifier);
      setProfile(res.profile);
    } catch (err) {
      setError(err.message || "Unable to load profile.");
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, [identifier]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleCopyFriendId = () => {
    if (!profile?.friendId || !navigator?.clipboard) return;
    navigator.clipboard.writeText(profile.friendId).then(() => {
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    });
  };

  const runAction = async (fn, fallbackMsg) => {
    setBusy(true);
    setActionMessage({ type: "", text: "" });
    try {
      const res = await fn();
      setActionMessage({ type: "success", text: res?.message || fallbackMsg });
      await loadProfile();
    } catch (err) {
      setActionMessage({ type: "error", text: err.message || "Action failed." });
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="friends-page-wrapper">
        <div className="friends-page-container">
          <div className="friends-empty-state">Loading user profile...</div>
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="friends-page-wrapper">
        <div className="friends-page-container">
          <Link to="/friends" className="back-link">
            &larr; Back to Friends
          </Link>
          <div className="alert-error" role="alert" style={{ marginTop: "1rem" }}>
            <span>{error || "User profile not found."}</span>
          </div>
        </div>
      </div>
    );
  }

  const rel = profile.relationshipStatus;

  return (
    <div className="friends-page-wrapper">
      <div className="friends-page-container">
        <div className="profile-back-nav">
          <Link to="/friends" className="back-link">
            &larr; Back to Friends
          </Link>
        </div>

        {actionMessage.text && (
          <div
            className={actionMessage.type === "error" ? "alert-error" : "alert-success"}
            role={actionMessage.type === "error" ? "alert" : "status"}
          >
            <span>{actionMessage.text}</span>
          </div>
        )}

        <div className="friend-profile-card">
          <div className="friend-profile-header">
            <div className="friend-profile-avatar">
              {profile.avatar ? (
                <img src={profile.avatar} alt={profile.name} className="profile-avatar-img" />
              ) : (
                <div className="profile-avatar-placeholder" aria-hidden="true">
                  {profile.name ? profile.name.charAt(0).toUpperCase() : "U"}
                </div>
              )}
            </div>

            <div className="friend-profile-identity">
              <h1>{profile.name}</h1>
              <div className="profile-social-badges">
                {profile.username && (
                  <span className="profile-username-badge">@{profile.username}</span>
                )}
                {profile.friendId && (
                  <button
                    type="button"
                    className="friend-id-copy-btn"
                    onClick={handleCopyFriendId}
                  >
                    <span>{profile.friendId}</span>
                    <span className="copy-badge-tag">{copiedId ? "Copied!" : "Copy"}</span>
                  </button>
                )}
              </div>
              {profile.bio && <p className="friend-profile-bio">{profile.bio}</p>}
              {rel !== "self" && !profile.isBlockedByMe && (
                <span className="mutual-friends-meta">
                  {profile.mutualFriendsCount} mutual friend
                  {profile.mutualFriendsCount === 1 ? "" : "s"}
                </span>
              )}
            </div>

            {rel !== "self" && (
              <div className="friend-profile-actions">
                {rel === "none" && (
                  <button
                    type="button"
                    className="btn-friends-primary"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        () => friendsAPI.sendRequest({ targetUserId: profile.id }),
                        "Friend request sent."
                      )
                    }
                  >
                    Add Friend
                  </button>
                )}
                {rel === "request_sent" && (
                  <>
                    <span className="rel-status-pill rel-pending">Request Sent</span>
                    <button
                      type="button"
                      className="btn-friends-secondary"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          () => friendsAPI.cancelRequest(profile.friendshipId),
                          "Request cancelled."
                        )
                      }
                    >
                      Cancel Request
                    </button>
                  </>
                )}
                {rel === "request_received" && (
                  <>
                    <button
                      type="button"
                      className="btn-friends-primary"
                      disabled={busy}
                      onClick={() =>
                        runAction(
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
                        runAction(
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
                      runAction(
                        () => friendsAPI.removeFriend(profile.id),
                        "Friend removed."
                      )
                    }
                  >
                    Remove Friend
                  </button>
                )}
                {rel === "rejected_cooldown" && (
                  <span className="rel-status-pill rel-muted">Declined Recently</span>
                )}

                {profile.isBlockedByMe ? (
                  <button
                    type="button"
                    className="btn-friends-secondary"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        () => friendsAPI.unblockUser(profile.id),
                        "User unblocked."
                      )
                    }
                  >
                    Unblock User
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-friends-danger-outline"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        () => friendsAPI.blockUser(profile.id),
                        "User blocked."
                      )
                    }
                  >
                    Block User
                  </button>
                )}
              </div>
            )}
          </div>

          {profile.isBlockedByMe ? (
            <div className="friends-empty-state" style={{ marginTop: "1.25rem" }}>
              You have blocked this user. Unblock them to view public learning details or send friend requests.
            </div>
          ) : (
            <div className="friend-profile-sections">
              {/* Streaks & Learning Points */}
              <section className="friend-detail-section">
                <h3>Streaks &amp; Achievements</h3>
                {profile.privacy?.showStreaksAndAchievements && profile.stats ? (
                  <div className="friend-stats-row">
                    <div className="friend-stat-box">
                      <span className="stat-num">{profile.stats.learningPointsEarned ?? 0} LP</span>
                      <span className="stat-lbl">Total Earned</span>
                    </div>
                    <div className="friend-stat-box">
                      <span className="stat-num">{profile.stats.currentStreak}</span>
                      <span className="stat-lbl">Current Streak</span>
                    </div>
                    <div className="friend-stat-box">
                      <span className="stat-num">{profile.stats.longestStreak}</span>
                      <span className="stat-lbl">Longest Streak</span>
                    </div>
                    <div className="friend-stat-box">
                      <span className="stat-num">{profile.stats.completedPathwaysCount}</span>
                      <span className="stat-lbl">Pathways Done</span>
                    </div>
                  </div>
                ) : (
                  <p className="privacy-hidden-note">
                    This learner keeps their streaks and achievements private.
                  </p>
                )}
              </section>

              {/* Learning Progress */}
              <section className="friend-detail-section">
                <h3>Learning Progress</h3>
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
                    This learner keeps their learning progress private.
                  </p>
                )}
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default FriendProfilePage;
