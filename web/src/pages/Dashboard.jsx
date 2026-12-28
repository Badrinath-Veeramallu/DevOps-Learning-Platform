import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { activityAPI } from "../services/api";
import { LearningStreak } from "../components/LearningStreak";
import {
  isPathwayUnlocked,
  isPathwayCompleted,
  getPathwayLockReason,
  fetchAllPathwaysStatus,
  getContinueLearningRecommendation,
  getPathwayProgressSummary,
  recordPathwayActivity,
} from "../services/progressService";
import "../styles/dashboard-welcome.css";

export const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const userId = user?._id || user?.id || user?.email || "guest";

  const [, setProgressRevision] = useState(0);
  const [streak, setStreak] = useState(null);
  const [loadingStreak, setLoadingStreak] = useState(true);
  const [syncingProgress, setSyncingProgress] = useState(
    () => Boolean(userId && userId !== "guest")
  );
  const [syncError, setSyncError] = useState("");

  const fetchStreak = useCallback(async () => {
    try {
      const tz =
        typeof Intl !== "undefined" && Intl.DateTimeFormat
          ? Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
          : "UTC";
      const res = await activityAPI.getStreak(tz);
      if (res && res.streak) {
        setStreak(res.streak);
      }
    } catch {
      // Quiet fallback if offline or backend route pending
    } finally {
      setLoadingStreak(false);
    }
  }, []);

  const syncDashboardData = useCallback(async () => {
    fetchStreak();
    if (userId && userId !== "guest") {
      try {
        setSyncError("");
        await fetchAllPathwaysStatus(userId);
      } catch {
        setSyncError("Unable to sync latest learning progress. Showing cached data.");
      } finally {
        setSyncingProgress(false);
        setProgressRevision((v) => v + 1);
      }
    } else {
      setSyncingProgress(false);
    }
  }, [fetchStreak, userId]);

  useEffect(() => {
    syncDashboardData();

    const handleUpdate = () => {
      setProgressRevision((v) => v + 1);
      fetchStreak();
    };

    const handleFocus = () => {
      syncDashboardData();
    };

    window.addEventListener("devops_progress_updated", handleUpdate);
    window.addEventListener("devops_activity_updated", handleUpdate);
    window.addEventListener("focus", handleFocus);

    return () => {
      window.removeEventListener("devops_progress_updated", handleUpdate);
      window.removeEventListener("devops_activity_updated", handleUpdate);
      window.removeEventListener("focus", handleFocus);
    };
  }, [syncDashboardData, fetchStreak]);

  const firstName = user?.name ? user.name.trim().split(" ")[0] : "Learner";

  // Authoritative display order: Git -> Linux -> Docker -> Kubernetes -> CI/CD -> AWS -> Terraform
  const learningPaths = [
    {
      id: "git",
      title: "Git & Collaborative Workflows",
      level: "Foundational",
      modules: "7 Modules · Interactive Pathway",
      description:
        "Version control strategies, GitOps branch patterns, interactive rebasing, merge conflict resolution, and commit workflows.",
      hasPathway: true,
    },
    {
      id: "linux",
      title: "Linux Essentials",
      level: "Foundational",
      modules: "6 Lessons · Interactive Pathway",
      description:
        "File system navigation, permissions, process management, networking, package management, and shell scripting automation.",
      hasPathway: true,
    },
    {
      id: "docker",
      title: "Docker & Container Engineering",
      level: "Intermediate",
      modules: "7 Modules · Interactive Pathway",
      description:
        "Container isolation, multi-stage Dockerfile architecture, layer caching, container networking, and security best practices.",
      hasPathway: true,
    },
    {
      id: "kubernetes",
      title: "Kubernetes",
      level: "Advanced",
      modules: "7 Lessons · Interactive Pathway",
      description:
        "Learn Kubernetes from container orchestration fundamentals to deploying, managing, scaling and monitoring containerized applications.",
      hasPathway: true,
    },
    {
      id: "cicd",
      title: "CI/CD & GitOps Delivery",
      level: "Intermediate",
      modules: "7 Modules · Interactive Pathway",
      description:
        "Automated deployment pipelines using GitHub Actions, container registries, test automation, and GitOps synchronization with Argo CD.",
      hasPathway: true,
    },
    {
      id: "aws",
      title: "AWS Essentials for Docker",
      level: "Advanced",
      modules: "9 Modules · Interactive Pathway",
      description:
        "AWS cloud infrastructure, IAM security, EC2 container hosting, VPC networking, ECR image registry, ECS orchestration, CloudWatch monitoring, Amazon S3, and AWS Lambda.",
      hasPathway: true,
    },
    {
      id: "terraform",
      title: "Terraform — Infrastructure as Code",
      level: "Advanced",
      modules: "7 Lessons · Interactive Pathway",
      description:
        "Infrastructure as Code: declarative HCL configurations, AWS provider setup, variables and outputs, state management, reusable modules, workspaces, and real-world deployment.",
      hasPathway: true,
    },
  ];

  const handleSelectTrack = (trackId) => {
    const isUnlocked = isPathwayUnlocked(userId, trackId);
    if (!isUnlocked) {
      const lockReason = getPathwayLockReason(userId, trackId);
      alert(lockReason || "This pathway is currently locked. Complete prerequisite pathways to unlock.");
      return;
    }

    recordPathwayActivity(userId, trackId);
    localStorage.setItem("devops_active_track", trackId);
    setProgressRevision((v) => v + 1);
    if (trackId === "git") {
      navigate("/pathways/git");
    } else if (trackId === "linux") {
      navigate("/pathways/linux");
    } else if (trackId === "docker") {
      navigate("/pathways/docker");
    } else if (trackId === "cicd") {
      navigate("/pathways/cicd");
    } else if (trackId === "aws") {
      navigate("/pathways/aws");
    } else if (trackId === "kubernetes") {
      navigate("/pathways/kubernetes");
    } else if (trackId === "terraform") {
      navigate("/pathways/terraform");
    }
  };

  const handleContinue = (path, targetModuleId = null) => {
    const isUnlocked = isPathwayUnlocked(userId, path.id);
    if (!isUnlocked) {
      const lockReason = getPathwayLockReason(userId, path.id);
      alert(lockReason || "This pathway is currently locked. Complete prerequisite pathways to unlock.");
      return;
    }

    recordPathwayActivity(userId, path.id);
    const suffix = targetModuleId ? `/${targetModuleId}` : "";
    if (path.id === "git") {
      navigate(`/pathways/git${suffix}`);
    } else if (path.id === "linux") {
      navigate(`/pathways/linux${suffix}`);
    } else if (path.id === "docker") {
      navigate(`/pathways/docker${suffix}`);
    } else if (path.id === "cicd") {
      navigate(`/pathways/cicd${suffix}`);
    } else if (path.id === "aws") {
      navigate(`/pathways/aws${suffix}`);
    } else if (path.id === "kubernetes") {
      navigate(`/pathways/kubernetes${suffix}`);
    } else if (path.id === "terraform") {
      navigate(`/pathways/terraform${suffix}`);
    } else {
      alert(`Continuing ${path.title}`);
    }
  };

  const recommendation = getContinueLearningRecommendation(userId);
  const hasStreakActivity = Boolean(
    streak && (streak.currentStreak > 0 || streak.totalActiveDays > 0)
  );
  const isNewUser =
    recommendation.state === "not_started" && !hasStreakActivity;

  const activeTrackId =
    isNewUser || recommendation.state === "all_completed"
      ? null
      : recommendation.pathwayId;
  const activePath =
    learningPaths.find((p) => p.id === recommendation.pathwayId) ||
    learningPaths[0];
  const isActivePathUnlocked = activePath
    ? isPathwayUnlocked(userId, activePath.id)
    : false;

  const handleStartFirstLearning = () => {
    navigate("/pathways/git");
  };

  return (
    <div className="dashboard-wrapper">
      <div className="dashboard-content-container">
        {syncError && (
          <div className="dashboard-sync-banner" role="alert">
            {syncError}
          </div>
        )}

        {syncingProgress && isNewUser ? (
          <header className="dashboard-welcome-header">
            <div className="dashboard-welcome-content">
              <h1>Welcome, {firstName}!</h1>
              <p className="dashboard-subtitle">Loading your learning progress...</p>
            </div>
          </header>
        ) : isNewUser ? (
          /* New User Experience: zero completed modules and zero learning activity */
          <>
            <header className="dashboard-welcome-header">
              <div className="dashboard-welcome-content">
                <h1>Welcome, {firstName}!</h1>
              </div>
            </header>

            <section className="dashboard-new-hero" aria-label="Start your DevOps journey">
              <div className="dashboard-new-hero-copy">
                <p className="dashboard-new-hero-greeting">Get Started</p>
                <h2 className="dashboard-new-hero-title">
                  Ready to start your DevOps journey?
                </h2>
                <p className="dashboard-new-hero-desc">
                  Explore practical learning paths, build real-world skills and progress one step at a time.
                </p>
                <div className="dashboard-new-hero-actions">
                  <button
                    type="button"
                    className="btn-dashboard-start"
                    onClick={handleStartFirstLearning}
                  >
                    <span>Start Learning</span>
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      aria-hidden="true"
                    >
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>
                  </button>
                  <a href="#available-paths" className="btn-dashboard-browse">
                    Browse Learning Paths
                  </a>
                </div>
              </div>
            </section>
          </>
        ) : (
          /* Returning User Experience */
          <>
            <header className="dashboard-welcome-header">
              <div className="dashboard-welcome-content">
                <h1>Welcome back, {firstName}!</h1>
                <p className="dashboard-subtitle">
                  Continue learning or choose a learning path to get started.
                </p>
              </div>
              <LearningStreak
                streak={streak}
                loading={loadingStreak}
                variant="pill"
              />
            </header>

            {/* Continue Learning Section */}
            <section className="dashboard-continue-section" aria-label="Current Learning Progress">
              <h2 className="section-heading">Continue Learning</h2>

              {recommendation.state === "all_completed" ? (
                <div className="continue-learning-card">
                  <div className="continue-card-body">
                    <div className="continue-card-meta">
                      <span className="badge-pill badge-advanced">All Core Pathways Completed</span>
                      <span className="continue-module-label">100% Mastered</span>
                    </div>
                    <h3 className="continue-track-title">All Interactive Pathways Completed!</h3>
                    <p className="continue-track-desc">
                      You have completed every module across Git, Linux, Docker, CI/CD, AWS, Kubernetes, and Terraform. Revisit any pathway below to review concepts or animations.
                    </p>
                  </div>
                  <div className="continue-card-actions">
                    <button
                      type="button"
                      className="btn-continue-primary"
                      onClick={() => handleContinue(activePath)}
                    >
                      <span>Review {activePath?.title || "Terraform"} Pathway</span>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                        <polyline points="9 18 15 12 9 6" />
                      </svg>
                    </button>
                  </div>
                </div>
              ) : activePath ? (
                <div className={`continue-learning-card ${!isActivePathUnlocked ? "path-card-locked" : ""}`}>
                  <div className="continue-card-body">
                    <div className="continue-card-meta">
                      <span className={`badge-pill badge-${activePath.level.toLowerCase()}`}>
                        {activePath.level}
                      </span>
                      {!isActivePathUnlocked ? (
                        <span className="badge-pill badge-locked">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                          </svg>
                          Locked
                        </span>
                      ) : (
                        <span className="continue-module-label">
                          {recommendation.completedCount}/{recommendation.totalModules} Modules ({recommendation.percentage}%)
                          {recommendation.nextModuleNumber ? ` · Next: Stop ${recommendation.nextModuleNumber}` : ""}
                        </span>
                      )}
                    </div>
                    <h3 className="continue-track-title">{activePath.title}</h3>
                    <p className="continue-track-desc">{activePath.description}</p>
                    {!isActivePathUnlocked && (
                      <div className="path-card-lock-hint">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <circle cx="12" cy="12" r="10" />
                          <line x1="12" y1="8" x2="12" y2="12" />
                          <line x1="12" y1="16" x2="12.01" y2="16" />
                        </svg>
                        <span>{getPathwayLockReason(userId, activePath.id)}</span>
                      </div>
                    )}
                  </div>

                  <div className="continue-card-actions">
                    <button
                      type="button"
                      className={isActivePathUnlocked ? "btn-continue-primary" : "btn-continue-primary btn-path-locked"}
                      onClick={() => handleContinue(activePath, recommendation.nextModuleId)}
                    >
                      <span>
                        {!isActivePathUnlocked
                          ? "Locked"
                          : activePath.hasPathway
                          ? "Continue Pathway"
                          : "Continue"}
                      </span>
                      {isActivePathUnlocked ? (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                          <polyline points="9 18 15 12 9 6" />
                        </svg>
                      ) : (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>
              ) : null}
            </section>
          </>
        )}

        {/* Available Learning Paths */}
        <section className="dashboard-tracks-section" id="available-paths" aria-label="Available Learning Paths">
          <div className="tracks-header">
            <h2 className="section-heading">Available Learning Paths</h2>
            <p className="tracks-subtext">
              Complete each foundational track sequentially to unlock subsequent intermediate and advanced technologies.
            </p>
          </div>

          <div className="dashboard-paths-grid">
            {learningPaths.map((path) => {
              const isActive = path.id === activeTrackId;
              const hasPathway = Boolean(path.hasPathway);
              const isUnlocked = isPathwayUnlocked(userId, path.id);
              const isCompleted = hasPathway && isPathwayCompleted(userId, path.id);
              const lockReason = getPathwayLockReason(userId, path.id);

              return (
                <div
                  key={path.id}
                  className={`dashboard-path-card ${isActive ? "active-path-card" : ""} ${!isUnlocked ? "path-card-locked" : ""}`}
                >
                  <div className="path-card-body">
                    <div className="path-card-header">
                      <h3 className="path-card-title">{path.title}</h3>
                      <div style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
                        {isCompleted && (
                          <span className="badge-pill" style={{ background: "#dcfce7", color: "#15803d" }}>
                            Completed
                          </span>
                        )}
                        {!isUnlocked && (
                          <span className="badge-pill badge-locked">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                            </svg>
                            Locked
                          </span>
                        )}
                        <span className={`badge-pill badge-${path.level.toLowerCase()}`}>
                          {path.level}
                        </span>
                      </div>
                    </div>

                    <p className="path-card-desc">{path.description}</p>

                    {!isUnlocked && lockReason && (
                      <div className="path-card-lock-hint">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <circle cx="12" cy="12" r="10" />
                          <line x1="12" y1="8" x2="12" y2="12" />
                          <line x1="12" y1="16" x2="12.01" y2="16" />
                        </svg>
                        <span>{lockReason}</span>
                      </div>
                    )}
                  </div>

                  <div className="path-card-footer">
                    <span className="meta-item">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <rect width="18" height="18" x="3" y="3" rx="2" />
                        <line x1="9" y1="9" x2="15" y2="9" />
                        <line x1="9" y1="13" x2="15" y2="13" />
                      </svg>
                      {path.hasPathway && isUnlocked
                        ? (() => {
                            const s = getPathwayProgressSummary(userId, path.id);
                            return `${s.completedCount}/${s.totalModules} Completed (${s.percentage}%)`;
                          })()
                        : path.modules}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleSelectTrack(path.id)}
                      className={`btn-path-action ${!isUnlocked ? "btn-path-locked" : hasPathway ? "btn-path-highlight" : ""} ${isActive && isUnlocked ? "btn-active-track" : ""}`}
                    >
                      {!isUnlocked ? (
                        <>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                          </svg>
                          <span>Locked</span>
                        </>
                      ) : (
                        <>
                          <span>
                            {hasPathway ? "View Pathway" : isActive ? "Active Path" : "Start Learning"}
                          </span>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                            <polyline points="9 18 15 12 9 6" />
                          </svg>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};

export default Dashboard;
