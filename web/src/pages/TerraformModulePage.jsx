import React, { useState, useEffect, useCallback } from "react";
import { useParams, Navigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { terraformCurriculum } from "../data/terraformCurriculum";
import {
  isModuleCompleted,
  isPathwayUnlocked,
  fetchUserProgress,
} from "../services/progressService";
import { activityAPI } from "../services/api";
import { useLessonCompletion } from "../hooks/useLessonCompletion";
import { LessonHeader } from "../components/pathway/LessonHeader";
import { LessonFooter } from "../components/pathway/LessonFooter";
import TerraformAnimation from "../components/animations/TerraformAnimation";

/**
 * Renders inline markdown-style bold (**text**) and inline code (`code`) safely.
 */
function renderFormattedText(text) {
  if (!text || typeof text !== "string") return text;
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={i} className="content-inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

export const TerraformModulePage = () => {
  const { moduleId } = useParams();
  const { user } = useAuth();

  const userId = user?._id || user?.id || user?.email || "guest";

  // Find module in curriculum
  const moduleIndex = terraformCurriculum.findIndex(
    (m) =>
      m.id === moduleId ||
      m.number === moduleId ||
      String(m.order) === moduleId
  );
  const validIndex = moduleIndex >= 0 ? moduleIndex : 0;
  const currentModule = terraformCurriculum[validIndex];

  // Route Guard: learners cannot access locked modules via direct URLs
  const isPathwayLocked = !isPathwayUnlocked(userId, "terraform");
  const isLocked =
    isPathwayLocked ||
    (validIndex > 0 &&
      !isModuleCompleted(
        userId,
        "terraform",
        terraformCurriculum[validIndex - 1].id
      ));

  const [, setProgressVersion] = useState(0);
  const completed = isModuleCompleted(userId, "terraform", currentModule.id);
  const [copiedSnippet, setCopiedSnippet] = useState(null);

  // Sync latest user progress on mount
  useEffect(() => {
    if (userId && userId !== "guest") {
      fetchUserProgress(userId, "terraform");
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
          pathwayId: "terraform",
          stopSlug: currentModule.id,
        })
        .then((res) => {
          if (res && res.logged) {
            window.dispatchEvent(
              new CustomEvent("devops_activity_updated", {
                detail: { type: "lesson_viewed", pathwayId: "terraform" },
              })
            );
          }
        })
        .catch(() => {});
    }
  }, [user, currentModule?.id]);

  // Synchronize if progress is updated elsewhere
  useEffect(() => {
    const handleProgressUpdate = () => {
      setProgressVersion((v) => v + 1);
    };
    window.addEventListener("devops_progress_updated", handleProgressUpdate);
    return () =>
      window.removeEventListener("devops_progress_updated", handleProgressUpdate);
  }, []);

  const prevModule =
    validIndex > 0 ? terraformCurriculum[validIndex - 1] : null;
  const nextModule =
    validIndex < terraformCurriculum.length - 1
      ? terraformCurriculum[validIndex + 1]
      : null;

  const refreshProgress = useCallback(() => setProgressVersion((v) => v + 1), []);
  const { isSaving, toggleError, handleToggleComplete, handleCompleteAndContinue } =
    useLessonCompletion({
      userId,
      pathwayId: "terraform",
      moduleId: currentModule.id,
      curriculum: terraformCurriculum,
      nextModule,
      completed,
      onProgressChange: refreshProgress,
    });

  if (isLocked) {
    return <Navigate to="/pathways/terraform" replace />;
  }

  const handleCopyCode = (code, snippetKey) => {
    if (!navigator?.clipboard) return;
    navigator.clipboard.writeText(code).then(() => {
      setCopiedSnippet(snippetKey);
      setTimeout(() => setCopiedSnippet(null), 2000);
    });
  };

  return (
    <div className="module-page-wrapper" key={currentModule.id}>
      <div className="module-page-container">
        <LessonHeader
          pathwayId="terraform"
          pathwayLabel="Terraform IaC"
          currentModule={currentModule}
          curriculum={terraformCurriculum}
          userId={userId}
          completed={completed}
        />

        {/* Module Content Sections */}
        <main className="module-content-article">

          {currentModule.sections.map((section) => {
            const sectionKey = `${currentModule.id}-sec-${section.number}`;

            return (
              <section key={sectionKey} className="content-section-block">
                <h3 className="section-title-heading">{section.title}</h3>

                {Array.isArray(section.blocks) &&
                  section.blocks.map((block, bIdx) => {
                    const blockKey = `${sectionKey}-blk-${bIdx}`;

                    if (block.type === "paragraph") {
                      return (
                        <p key={blockKey} className="content-paragraph">
                          {renderFormattedText(block.text)}
                        </p>
                      );
                    }

                    if (block.type === "subheading") {
                      return (
                        <h4
                          key={blockKey}
                          className="content-subheading"
                          style={{
                            fontSize: "1.05rem",
                            fontWeight: 700,
                            margin: "1.25rem 0 0.5rem",
                            color: "var(--color-text-primary, #171521)",
                          }}
                        >
                          {block.text}
                        </h4>
                      );
                    }

                    if (block.type === "list") {
                      return (
                        <ul key={blockKey} className="content-bullet-list">
                          {block.items.map((item, lIdx) => (
                            <li key={lIdx} className="content-list-item">
                              {renderFormattedText(item)}
                            </li>
                          ))}
                        </ul>
                      );
                    }

                    if (block.type === "orderedList") {
                      return (
                        <ol key={blockKey} className="content-bullet-list">
                          {block.items.map((item, lIdx) => (
                            <li key={lIdx} className="content-list-item">
                              {renderFormattedText(item)}
                            </li>
                          ))}
                        </ol>
                      );
                    }

                    if (block.type === "table") {
                      return (
                        <div key={blockKey} className="content-table-wrapper">
                          <table className="content-table">
                            <thead>
                              <tr>
                                {block.headers.map((h, hIdx) => (
                                  <th key={hIdx}>{h}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {block.rows.map((row, rIdx) => (
                                <tr key={rIdx}>
                                  {row.map((cell, cIdx) => (
                                    <td key={cIdx}>
                                      {renderFormattedText(cell)}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      );
                    }

                    if (block.type === "code") {
                      const snippetId = `${sectionKey}-code-${bIdx}`;
                      return (
                        <div key={blockKey} className="code-block-container">
                          <div className="code-block-header">
                            <span className="code-lang-label">
                              {block.language || "text"}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyCode(block.code, snippetId)
                              }
                              className="btn-copy-code"
                              aria-label="Copy code to clipboard"
                            >
                              {copiedSnippet === snippetId ? (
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
                            <code>{block.code}</code>
                          </pre>
                        </div>
                      );
                    }

                    return null;
                  })}

                {/* Step-by-Step Interactive Animation */}
                <div className="section-animation-container">
                  <TerraformAnimation
                    key={`${currentModule.id}-anim-${section.number}`}
                    id={
                      section.animationId ||
                      `${currentModule.number}.${section.number}`
                    }
                    fallbackTitle={
                      section.title
                        ? section.title.replace(/^\d+\.\s*/, "").trim()
                        : undefined
                    }
                  />
                </div>
              </section>
            );
          })}
        </main>

        <LessonFooter
          pathwayId="terraform"
          pathwayLabel="Terraform IaC"
          currentModule={currentModule}
          totalStops={terraformCurriculum.length}
          prevModule={prevModule}
          nextModule={nextModule}
          completed={completed}
          isSaving={isSaving}
          toggleError={toggleError}
          assignmentSubtitle="Apply what you learned in this subtopic using interactive Nexora Terraform cells."
          onCompleteAndContinue={handleCompleteAndContinue}
          onToggleComplete={handleToggleComplete}
        />
      </div>
    </div>
  );
};

export default TerraformModulePage;
