import React, { useState, useEffect, useCallback } from "react";
import { useParams, Navigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { awsCurriculum } from "../data/awsCurriculum";
import {
  isModuleCompleted,
  isPathwayUnlocked,
  fetchUserProgress,
  recordPathwayActivity,
} from "../services/progressService";
import { activityAPI } from "../services/api";
import { useLessonCompletion } from "../hooks/useLessonCompletion";
import { LessonHeader } from "../components/pathway/LessonHeader";
import { LessonFooter } from "../components/pathway/LessonFooter";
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

  const prevModule = validIndex > 0 ? awsCurriculum[validIndex - 1] : null;
  const nextModule =
    validIndex < awsCurriculum.length - 1 ? awsCurriculum[validIndex + 1] : null;

  const refreshProgress = useCallback(() => setProgressVersion((v) => v + 1), []);
  const { isSaving, toggleError, handleToggleComplete, handleCompleteAndContinue } =
    useLessonCompletion({
      userId,
      pathwayId: "aws",
      moduleId: currentModule.id,
      curriculum: awsCurriculum,
      nextModule,
      completed,
      onProgressChange: refreshProgress,
    });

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
        <LessonHeader
          pathwayId="aws"
          pathwayLabel="AWS Cloud"
          currentModule={currentModule}
          curriculum={awsCurriculum}
          userId={userId}
          completed={completed}
        />

        {/* Module Content Sections */}
        <main className="module-content-article">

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

        <LessonFooter
          pathwayId="aws"
          pathwayLabel="AWS Cloud"
          currentModule={currentModule}
          totalStops={awsCurriculum.length}
          prevModule={prevModule}
          nextModule={nextModule}
          completed={completed}
          isSaving={isSaving}
          toggleError={toggleError}
          assignmentSubtitle="Apply what you learned in this subtopic using interactive CloudNova AWS cells."
          onCompleteAndContinue={handleCompleteAndContinue}
          onToggleComplete={handleToggleComplete}
        />
      </div>
    </div>
  );
};

export default AwsModulePage;
