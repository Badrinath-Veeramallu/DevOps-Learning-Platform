import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { activityAPI } from "../services/api";
import { LearningStreak } from "../components/LearningStreak";
import { isPathwayUnlocked, getPathwayLockReason } from "../services/progressService";

export const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const userId = user?._id || user?.id || user?.email || "guest";

  const [activeTrackId, setActiveTrackId] = useState(() => {
    return localStorage.getItem("devops_active_track") || "git";
  });
  const [streak, setStreak] = useState(null);
  const [loadingStreak, setLoadingStreak] = useState(true);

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

  useEffect(() => {
    fetchStreak();

    const handleUpdate = () => {
      fetchStreak();
    };

    window.addEventListener("devops_progress_updated", handleUpdate);
    window.addEventListener("devops_activity_updated", handleUpdate);

    return () => {
      window.removeEventListener("devops_progress_updated", handleUpdate);
      window.removeEventListener("devops_activity_updated", handleUpdate);
    };
  }, [fetchStreak]);

  const firstName = user?.name ? user.name.trim().split(" ")[0] : "Learner";

  // Authoritative progression order: Git -> Linux -> Docker -> CI/CD -> AWS -> Kubernetes -> IaC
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
      modules: "7 Modules · Interactive Pathway",
      description:
        "AWS cloud infrastructure, IAM security, EC2 container hosting, VPC networking, ECR image registry, ECS orchestration, and CloudWatch monitoring.",
      hasPathway: true,
    },
    {
      id: "kubernetes",
      title: "Kubernetes Cluster Architecture",
      level: "Advanced",
      modules: "12 Modules",
      description:
        "Workload orchestration: Deployments, StatefulSets, Services, Ingress controllers, ConfigMaps, and Helm charts.",
      hasPathway: false,
    },
    {
      id: "iac",
      title: "Cloud Infrastructure & Terraform",
      level: "Advanced",
      modules: "9 Modules",
      description:
        "Infrastructure as Code: declarative cloud provisioning, modular configurations, remote state management, and cloud networking.",
      hasPathway: false,
    },
  ];

  const handleSelectTrack = (trackId) => {
    const isUnlocked = isPathwayUnlocked(userId, trackId);
    if (!isUnlocked) {
      const lockReason = getPathwayLockReason(userId, trackId);
      alert(lockReason || "This pathway is currently locked. Complete prerequisite pathways to unlock.");
      return;
    }

    setActiveTrackId(trackId);
    localStorage.setItem("devops_active_track", trackId);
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
    }
  };

  const handleContinue = (path) => {
    const isUnlocked = isPathwayUnlocked(userId, path.id);
    if (!isUnlocked) {
      const lockReason = getPathwayLockReason(userId, path.id);
      alert(lockReason || "This pathway is currently locked. Complete prerequisite pathways to unlock.");
      return;
    }

    if (path.id === "git") {
      navigate("/pathways/git");
    } else if (path.id === "linux") {
      navigate("/pathways/linux");
    } else if (path.id === "docker") {
      navigate("/pathways/docker");
    } else if (path.id === "cicd") {
      navigate("/pathways/cicd");
    } else if (path.id === "aws") {
      navigate("/pathways/aws");
    } else {
      alert(`Continuing ${path.title}`);
    }
  };

  const activePath = learningPaths.find((p) => p.id === activeTrackId);
  const isActivePathUnlocked = activePath ? isPathwayUnlocked(userId, activePath.id) : false;

  return (
    <div className="dashboard-wrapper">
      <div className="dashboard-content-container">
        {/* Welcome Section */}
        <header className="dashboard-welcome-header">
          <div className="dashboard-welcome-content">
            <h1>Welcome back, {firstName}</h1>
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

          {activePath ? (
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
                      {activePath.hasPathway ? "Interactive Pathway Active" : "Module in progress"}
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
                  onClick={() => handleContinue(activePath)}
                >
                  <span>
                    {!isActivePathUnlocked
                      ? "Locked"
                      : activePath.hasPathway
                      ? "Open Pathway"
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
          ) : (
            <div className="empty-learning-prompt">
              <p>You haven't started a learning path yet.</p>
              <a href="#available-paths" className="btn-select-path">
                Choose a learning path below
              </a>
            </div>
          )}
        </section>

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
                      {path.modules}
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
