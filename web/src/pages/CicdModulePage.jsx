import React, { useState, useEffect, useCallback } from "react";
import { useParams, Navigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { cicdCurriculum } from "../data/cicdCurriculum";
import {
  isModuleCompleted,
  isPathwayUnlocked,
  fetchUserProgress,
} from "../services/progressService";
import { activityAPI } from "../services/api";
import { useLessonCompletion } from "../hooks/useLessonCompletion";
import { LessonHeader } from "../components/pathway/LessonHeader";
import { LessonFooter } from "../components/pathway/LessonFooter";
import CicdAnimation from "../components/animations/CicdAnimation";

export const CicdModulePage = () => {
  const { moduleId } = useParams();
  const { user } = useAuth();

  const userId = user?._id || user?.id || user?.email || "guest";

  // Find module in curriculum
  const moduleIndex = cicdCurriculum.findIndex(
    (m) => m.id === moduleId || m.number === moduleId || String(m.order) === moduleId
  );
  const validIndex = moduleIndex >= 0 ? moduleIndex : 0;
  const currentModule = cicdCurriculum[validIndex];

  // Route Guard: learners cannot access locked modules via direct URLs
  const isPathwayLocked = !isPathwayUnlocked(userId, "cicd");
  const isLocked =
    isPathwayLocked ||
    (validIndex > 0 &&
      !isModuleCompleted(userId, "cicd", cicdCurriculum[validIndex - 1].id));

  const [, setProgressVersion] = useState(0);
  const completed = isModuleCompleted(userId, "cicd", currentModule.id);
  const [copiedSnippet, setCopiedSnippet] = useState(null);

  // Sync latest user progress on mount
  useEffect(() => {
    if (userId && userId !== "guest") {
      fetchUserProgress(userId, "cicd");
    }
  }, [userId]);

  // Scroll to top when navigating to another module
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [currentModule.id]);

  // Record lesson_viewed activity event for authenticated user
  useEffect(() => {
    if (user && currentModule?.id) {
      activityAPI
        .logActivity({
          type: "lesson_viewed",
          pathwayId: "cicd",
          stopSlug: currentModule.id,
        })
        .then((res) => {
          if (res && res.logged) {
            window.dispatchEvent(
              new CustomEvent("devops_activity_updated", {
                detail: {
                  type: "lesson_viewed",
                  stopSlug: currentModule.id,
                },
              })
            );
          }
        })
        .catch((err) => {
          console.warn("Could not record lesson view activity:", err.message);
        });
    }
  }, [user, currentModule?.id]);

  // Synchronize if progress is updated in another tab or window
  useEffect(() => {
    const handleProgressUpdate = () => {
      setProgressVersion((v) => v + 1);
    };
    window.addEventListener("devops_progress_updated", handleProgressUpdate);
    return () =>
      window.removeEventListener(
        "devops_progress_updated",
        handleProgressUpdate
      );
  }, []);

  const handleCopyCode = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedSnippet(id);
    setTimeout(() => setCopiedSnippet(null), 2000);
  };

  const prevModule =
    validIndex > 0 ? cicdCurriculum[validIndex - 1] : null;
  const nextModule =
    validIndex < cicdCurriculum.length - 1
      ? cicdCurriculum[validIndex + 1]
      : null;

  const refreshProgress = useCallback(() => setProgressVersion((v) => v + 1), []);
  const { isSaving, toggleError, handleToggleComplete, handleCompleteAndContinue } =
    useLessonCompletion({
      userId,
      pathwayId: "cicd",
      moduleId: currentModule.id,
      curriculum: cicdCurriculum,
      nextModule,
      completed,
      onProgressChange: refreshProgress,
    });

  if (isPathwayLocked || isLocked) {
    return <Navigate to="/pathways/cicd" replace />;
  }

  return (
    <div className="module-page-wrapper" key={currentModule.id}>
      <div className="module-page-container">
        <LessonHeader
          pathwayId="cicd"
          pathwayLabel="CI/CD Pipelines"
          currentModule={currentModule}
          curriculum={cicdCurriculum}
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

                {/* Optional Official Link */}
                {section.link && (
                  <p className="content-link-wrap">
                    <a
                      href={section.link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="official-external-link"
                    >
                      {section.link.text}
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden="true"
                      >
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                        <polyline points="15 3 21 3 21 9" />
                        <line x1="10" y1="14" x2="21" y2="3" />
                      </svg>
                    </a>
                  </p>
                )}

                {/* After Link Paragraphs */}
                {section.afterLinkParagraphs &&
                  section.afterLinkParagraphs.map((p, pIdx) => (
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

                {/* Middle Paragraphs */}
                {section.middleParagraphs &&
                  section.middleParagraphs.map((p, pIdx) => (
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

                {/* After Third Snippet */}
                {section.afterThirdParagraphs &&
                  section.afterThirdParagraphs.map((p, pIdx) => (
                    <p key={pIdx} className="content-paragraph">
                      {p}
                    </p>
                  ))}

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
                <div className="section-animation-container">
                  <CicdAnimation
                    key={`${currentModule.id}-anim-${section.number}`}
                    id={`${currentModule.number}.${section.number}`}
                    fallbackTitle={
                      section.title
                        ? section.title.replace(/^\d+\.\s*(Understand\s*)?/, "").trim()
                        : undefined
                    }
                  />
                </div>
              </section>
            );
          })}
        </main>

        <LessonFooter
          pathwayId="cicd"
          pathwayLabel="CI/CD Pipelines"
          currentModule={currentModule}
          totalStops={cicdCurriculum.length}
          prevModule={prevModule}
          nextModule={nextModule}
          completed={completed}
          isSaving={isSaving}
          toggleError={toggleError}
          assignmentSubtitle="Apply what you learned in this subtopic using interactive ShopSphere CI/CD cells."
          onCompleteAndContinue={handleCompleteAndContinue}
          onToggleComplete={handleToggleComplete}
        />
      </div>
    </div>
  );
};

export default CicdModulePage;
