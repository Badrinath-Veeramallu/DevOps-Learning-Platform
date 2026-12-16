import React, { useState, useEffect } from "react";
import { useParams, Link, Navigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { awsCurriculum } from "../data/awsCurriculum";
import {
  isModuleCompleted,
  toggleModuleCompletion,
  isPathwayUnlocked,
  fetchUserProgress,
  recordPathwayActivity,
} from "../services/progressService";
import { activityAPI } from "../services/api";
import AwsAnimation from "../components/animations/AwsAnimation";

export const AwsModulePage = () => {
  const { moduleId } = useParams();
  const { user } = useAuth();

  const userId = user?._id || user?.id || user?.email || "guest";

  // Find module in curriculum
  const moduleIndex = awsCurriculum.findIndex(
    (m) => m.id === moduleId || m.number === moduleId || String(m.order) === moduleId
  );
  const validIndex = moduleIndex >= 0 ? moduleIndex : 0;
  const currentModule = awsCurriculum[validIndex];

  // Route Guard: learners cannot access locked modules via direct URLs
  const isPathwayLocked = !isPathwayUnlocked(userId, "aws");
  const isLocked =
    isPathwayLocked ||
    (validIndex > 0 &&
      !isModuleCompleted(userId, "aws", awsCurriculum[validIndex - 1].id));

  const [, setProgressVersion] = useState(0);
  const [isSyncing, setIsSyncing] = useState(
    () => userId !== "guest" && isLocked
  );
  const completed = isModuleCompleted(userId, "aws", currentModule.id);
  const [copiedSnippet, setCopiedSnippet] = useState(null);
  const [toggleError, setToggleError] = useState(null);

  // Sync latest user progress on mount and subscribe to updates
  useEffect(() => {
    let active = true;
    const sync = async () => {
      if (userId && userId !== "guest") {
        await fetchUserProgress(userId, "aws");
      }
      if (active) {
        setIsSyncing(false);
        setProgressVersion((v) => v + 1);
      }
    };
    sync();

    const handleProgressUpdate = () => {
      setProgressVersion((v) => v + 1);
    };
    window.addEventListener("devops_progress_updated", handleProgressUpdate);
    return () => {
      active = false;
      window.removeEventListener("devops_progress_updated", handleProgressUpdate);
    };
  }, [userId]);

  // Scroll to top when navigating to another module
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [currentModule.id]);

  // Record lesson_viewed activity event for authenticated user
  useEffect(() => {
    if (user && currentModule?.id && !isLocked) {
      recordPathwayActivity(userId, "aws");
      activityAPI
        .logActivity({
          type: "lesson_viewed",
          pathwayId: "aws",
          stopSlug: currentModule.id,
        })
        .then((res) => {
          if (res && res.logged) {
            window.dispatchEvent(
              new CustomEvent("devops_activity_updated", {
                detail: { type: "lesson_viewed", pathwayId: "aws" },
              })
            );
          }
        })
        .catch(() => {});
    }
  }, [user, userId, currentModule?.id, isLocked]);

  if (isLocked && isSyncing) {
    return (
      <div className="module-page-wrapper">
        <div className="module-page-container">
          <div className="module-header-card" style={{ textAlign: "center" }}>
            <h1 className="module-title">Syncing AWS Module Progress...</h1>
            <p className="module-summary">Retrieving your latest completion status from server.</p>
          </div>
        </div>
      </div>
    );
  }

  if (isLocked) {
    return <Navigate to="/pathways/aws" replace />;
  }

  const prevModule = validIndex > 0 ? awsCurriculum[validIndex - 1] : null;
  const nextModule =
    validIndex < awsCurriculum.length - 1 ? awsCurriculum[validIndex + 1] : null;

  const handleToggleComplete = async () => {
    setToggleError(null);
    await toggleModuleCompletion(
      userId,
      "aws",
      currentModule.id,
      awsCurriculum,
      {
        onError: (message) =>
          setToggleError({ moduleId: currentModule.id, message }),
      }
    );
    setProgressVersion((v) => v + 1);
  };

  const handleCopyCode = (code, snippetKey) => {
    if (!navigator?.clipboard) return;
    navigator.clipboard.writeText(code).then(() => {
      setCopiedSnippet(snippetKey);
      setTimeout(() => setCopiedSnippet(null), 2000);
    });
  };

  return (
    <div className="module-page-wrapper">
      <div className="module-page-container">
        {/* Top Breadcrumb Navigation */}
        <nav className="module-breadcrumb-nav" aria-label="Breadcrumb">
          <Link to="/pathways/aws" className="breadcrumb-link">
            AWS Pathway
          </Link>
          <span className="breadcrumb-separator" aria-hidden="true">
            /
          </span>
          <span className="breadcrumb-current">Stop {currentModule.order}</span>
        </nav>

        {/* Module Header Card */}
        <header className="module-header-card">
          <div className="module-meta-bar">
            <span className="meta-stop-label">
              STOP {currentModule.order} OF {awsCurriculum.length}
            </span>
          </div>

          <div className="module-title-wrapper">
            <h1 className="module-title">{currentModule.title}</h1>
            {completed && (
              <span className="badge-completion-status">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="16 10 11 15 8 12" />
                </svg>
                <span>Completed</span>
              </span>
            )}
          </div>
          <p className="module-summary">{currentModule.summary}</p>
        </header>

        {/* Learning Objectives Box */}
        <section
          className="module-objectives-card"
          aria-label="Learning Objectives"
        >
          <div className="objectives-header">
            <div className="objectives-icon-wrap" aria-hidden="true">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
            </div>
            <h2 className="objectives-title">Objectives</h2>
          </div>
          <ul className="objectives-list">
            {currentModule.objectives.map((obj, i) => (
              <li key={i} className="objective-item">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  aria-hidden="true"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <span>{obj}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Module Content Sections */}
        <main className="module-content-article">
          <div className="content-badge-title">Content</div>

          {currentModule.sections.map((section) => {
            const sectionKey = `${currentModule.id}-sec-${section.number}`;
            const snippetId = `${currentModule.id}-${section.number}`;

            return (
              <section key={sectionKey} className="content-section-block">
                <h3 className="section-title-heading">{section.title}</h3>

                {/* Paragraphs */}
                {section.paragraphs &&
                  section.paragraphs.map((p, pIdx) => (
                    <p key={pIdx} className="content-paragraph">
                      {p}
                    </p>
                  ))}

                {/* Code Snippet 1 */}
                {section.codeSnippet && (
                  <div className="code-block-container">
                    <div className="code-block-header">
                      <span className="code-lang-label">
                        {section.codeSnippet.language}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyCode(
                            section.codeSnippet.code,
                            `${snippetId}-1`
                          )
                        }
                        className="btn-copy-code"
                        aria-label="Copy code to clipboard"
                      >
                        {copiedSnippet === `${snippetId}-1` ? (
                          <>
                            <svg
                              width="13"
                              height="13"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="3"
                              aria-hidden="true"
                            >
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                            <span>Copied!</span>
                          </>
                        ) : (
                          <>
                            <svg
                              width="13"
                              height="13"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              aria-hidden="true"
                            >
                              <rect
                                width="14"
                                height="14"
                                x="8"
                                y="8"
                                rx="2"
                                ry="2"
                              />
                              <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                            </svg>
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="code-block-pre">
                      <code>{section.codeSnippet.code}</code>
                    </pre>
                  </div>
                )}

                {/* Post Snippet Paragraphs */}
                {section.postSnippetParagraphs &&
                  section.postSnippetParagraphs.map((p, pIdx) => (
                    <p key={pIdx} className="content-paragraph">
                      {p}
                    </p>
                  ))}

                {/* Middle Paragraphs */}
                {section.middleParagraphs &&
                  section.middleParagraphs.map((p, pIdx) => (
                    <p key={pIdx} className="content-paragraph">
                      {p}
                    </p>
                  ))}

                {/* Second Code Snippet */}
                {section.secondSnippet && (
                  <div className="code-block-container">
                    <div className="code-block-header">
                      <span className="code-lang-label">
                        {section.secondSnippet.language}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyCode(
                            section.secondSnippet.code,
                            `${snippetId}-2`
                          )
                        }
                        className="btn-copy-code"
                        aria-label="Copy code to clipboard"
                      >
                        {copiedSnippet === `${snippetId}-2` ? (
                          <>
                            <svg
                              width="13"
                              height="13"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="3"
                              aria-hidden="true"
                            >
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                            <span>Copied!</span>
                          </>
                        ) : (
                          <>
                            <svg
                              width="13"
                              height="13"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              aria-hidden="true"
                            >
                              <rect
                                width="14"
                                height="14"
                                x="8"
                                y="8"
                                rx="2"
                                ry="2"
                              />
                              <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                            </svg>
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="code-block-pre">
                      <code>{section.secondSnippet.code}</code>
                    </pre>
                  </div>
                )}

                {/* After Third Paragraphs */}
                {section.afterThirdParagraphs &&
                  section.afterThirdParagraphs.map((p, pIdx) => (
                    <p key={pIdx} className="content-paragraph">
                      {p}
                    </p>
                  ))}

                {/* Third Code Snippet */}
                {section.thirdSnippet && (
                  <div className="code-block-container">
                    <div className="code-block-header">
                      <span className="code-lang-label">
                        {section.thirdSnippet.language}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyCode(
                            section.thirdSnippet.code,
                            `${snippetId}-3`
                          )
                        }
                        className="btn-copy-code"
                        aria-label="Copy code to clipboard"
                      >
                        {copiedSnippet === `${snippetId}-3` ? (
                          <>
                            <svg
                              width="13"
                              height="13"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="3"
                              aria-hidden="true"
                            >
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                            <span>Copied!</span>
                          </>
                        ) : (
                          <>
                            <svg
                              width="13"
                              height="13"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              aria-hidden="true"
                            >
                              <rect
                                width="14"
                                height="14"
                                x="8"
                                y="8"
                                rx="2"
                                ry="2"
                              />
                              <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                            </svg>
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="code-block-pre">
                      <code>{section.thirdSnippet.code}</code>
                    </pre>
                  </div>
                )}

                {/* Fourth Snippet */}
                {section.fourthSnippet && (
                  <div className="code-block-container">
                    <div className="code-block-header">
                      <span className="code-lang-label">
                        {section.fourthSnippet.language}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyCode(
                            section.fourthSnippet.code,
                            `${snippetId}-4`
                          )
                        }
                        className="btn-copy-code"
                        aria-label="Copy code to clipboard"
                      >
                        {copiedSnippet === `${snippetId}-4` ? (
                          <>
                            <svg
                              width="13"
                              height="13"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="3"
                              aria-hidden="true"
                            >
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                            <span>Copied!</span>
                          </>
                        ) : (
                          <>
                            <svg
                              width="13"
                              height="13"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              aria-hidden="true"
                            >
                              <rect
                                width="14"
                                height="14"
                                x="8"
                                y="8"
                                rx="2"
                                ry="2"
                              />
                              <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                            </svg>
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="code-block-pre">
                      <code>{section.fourthSnippet.code}</code>
                    </pre>
                  </div>
                )}

                {/* Optional Table */}
                {section.table && (
                  <div className="content-table-wrapper">
                    <table className="content-table">
                      <thead>
                        <tr>
                          {section.table.headers.map((h, hIdx) => (
                            <th key={hIdx}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {section.table.rows.map((row, rIdx) => (
                          <tr key={rIdx}>
                            {row.map((cell, cIdx) => (
                              <td key={cIdx}>{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Bullet List Items */}
                {section.listItems && (
                  <ul className="content-bullet-list">
                    {section.listItems.map((item, lIdx) => (
                      <li key={lIdx} className="content-list-item">
                        {item}
                      </li>
                    ))}
                  </ul>
                )}

                {/* Closing Paragraphs */}
                {section.closingParagraphs &&
                  section.closingParagraphs.map((p, pIdx) => (
                    <p key={pIdx} className="content-paragraph">
                      {p}
                    </p>
                  ))}

                {/* Step-by-Step Interactive Animation */}
                {section.animationId && (
                  <div className="section-animation-container">
                    <AwsAnimation
                      key={`${currentModule.id}-anim-${section.number}`}
                      id={`${currentModule.number}.${section.number}`}
                      fallbackTitle={
                        section.title
                          ? section.title.replace(/^\d+\.\s*(Understand\s*)?/, "").trim()
                          : undefined
                      }
                    />
                  </div>
                )}
              </section>
            );
          })}
        </main>

        {/* Bottom Completion & Module Navigation Footer */}
        <footer className="module-footer-nav">
          <div className="module-footer-completion">
            <div className="completion-info">
              <h4>Ready to advance?</h4>
              <p>
                {completed
                  ? "You have completed this stop! Proceed to the next module or return to the pathway."
                  : "Mark this module as completed to record your progress along the learning pathway."}
              </p>
            </div>

            <button
              type="button"
              onClick={handleToggleComplete}
              title={completed ? "Click to undo completion" : undefined}
              aria-label={completed ? "Click to undo completion" : "Mark stop as completed"}
              className={`btn-completion-large ${
                completed ? "btn-completed-large" : "btn-mark-large"
              }`}
            >
              {completed ? (
                <>
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="16 10 11 15 8 12" />
                  </svg>
                  <span>Completed</span>
                </>
              ) : (
                <>
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    aria-hidden="true"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>Mark Stop as Completed</span>
                </>
              )}
            </button>
          </div>

          {toggleError && toggleError.moduleId === currentModule.id && (
            <div
              role="alert"
              style={{
                marginTop: "0.75rem",
                padding: "0.75rem 1rem",
                borderRadius: "8px",
                backgroundColor: "#fef2f2",
                border: "1px solid #fecaca",
                color: "#991b1b",
                fontSize: "0.9rem",
              }}
            >
              {toggleError.message}
            </div>
          )}

          {/* Subtopic Practical Assignment Card */}
          <div className="module-practice-card">
            <div className="module-practice-info">
              <span className="badge-pill badge-foundational">
                Practical Assignment {currentModule.number}
              </span>
              <h4>Practice: {currentModule.shortTitle}</h4>
              <p>
                Apply what you learned in this subtopic using interactive CloudNova AWS cells.
              </p>
            </div>
            <Link
              to={`/pathways/aws/assignments/aws-assignment-${currentModule.number}`}
              className="btn-stop-action btn-stop-primary"
            >
              <span>Practice Assignment</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </Link>
          </div>

          <div className="module-navigation-buttons">
            {prevModule ? (
              <Link
                to={`/pathways/aws/${prevModule.id}`}
                className="btn-nav-module btn-prev-module"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  aria-hidden="true"
                >
                  <polyline points="15 18 9 12 15 6" />
                </svg>
                <div className="nav-module-text">
                  <span className="nav-sub">Previous Stop</span>
                  <span className="nav-title">{prevModule.shortTitle}</span>
                </div>
              </Link>
            ) : null}

            <Link to="/pathways/aws" className="btn-return-pathway">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <rect width="7" height="7" x="3" y="3" rx="1" />
                <rect width="7" height="7" x="14" y="3" rx="1" />
                <rect width="7" height="7" x="14" y="14" rx="1" />
                <rect width="7" height="7" x="3" y="14" rx="1" />
              </svg>
              <span>Pathway Overview</span>
            </Link>

            {nextModule ? (
              completed ? (
                <Link
                  to={`/pathways/aws/${nextModule.id}`}
                  className="btn-nav-module btn-next-module"
                >
                  <div className="nav-module-text">
                    <span className="nav-sub">Next Stop</span>
                    <span className="nav-title">{nextModule.shortTitle}</span>
                  </div>
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </Link>
              ) : (
                <div
                  className="btn-nav-module btn-next-module btn-next-locked"
                  title="Complete this module to unlock the next stop"
                  style={{ opacity: 0.55, cursor: "not-allowed" }}
                >
                  <div className="nav-module-text">
                    <span className="nav-sub">Next Stop (Locked)</span>
                    <span className="nav-title">{nextModule.shortTitle}</span>
                  </div>
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                </div>
              )
            ) : (
              <Link
                to="/pathways/aws/quiz"
                className="btn-nav-module btn-finish-pathway"
                style={{
                  background: "#15803d",
                  borderColor: "#15803d",
                  color: "#ffffff",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  padding: "0.75rem 1.25rem",
                  borderRadius: "10px",
                  textDecoration: "none",
                  fontWeight: 700,
                }}
              >
                <span>Take Final Quiz</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </Link>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
};

export default AwsModulePage;
