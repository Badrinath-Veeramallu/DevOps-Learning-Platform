import React from "react";
import { Link } from "react-router-dom";

/**
 * Unified, modern lesson footer replacing the legacy "Ready to advance?" card
 * and oversized "Mark Stop as Completed" button.
 *
 * - When a next lesson exists: offers a clear "Continue to next lesson" CTA
 *   (which records completion if not yet completed and navigates forward).
 * - When on the final lesson: provides a pathway completion action and an
 *   integrated Final Quiz / Pathway Overview transition.
 * - Preserves manual undo and never auto-completes on page open.
 */
export const LessonFooter = ({
  pathwayId,
  pathwayLabel,
  currentModule,
  totalStops,
  prevModule,
  nextModule,
  completed,
  isSaving = false,
  toggleError = null,
  assignmentSubtitle,
  onCompleteAndContinue,
  onToggleComplete,
}) => {
  const assignmentUrl = `/pathways/${pathwayId}/assignments/${pathwayId}-assignment-${currentModule.number}`;
  const quizUrl = `/pathways/${pathwayId}/quiz`;
  const pathwayUrl = `/pathways/${pathwayId}`;

  return (
    <footer className="lesson-footer">
      {/* 1. Integrated Hands-On Practice Strip */}
      <div className="lesson-practice-strip">
        <div className="lesson-practice-copy">
          <div className="lesson-practice-eyebrow">
            HANDS-ON LAB {currentModule.number}
          </div>
          <h3 className="lesson-practice-title">
            Practice: {currentModule.shortTitle}
          </h3>
          <p className="lesson-practice-desc">
            {assignmentSubtitle ||
              "Apply what you learned in this lesson using interactive hands-on exercises."}
          </p>
        </div>
        <Link to={assignmentUrl} className="lesson-btn-secondary">
          <span>Start Hands-on Lab</span>
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.3"
            aria-hidden="true"
          >
            <line x1="5" y1="12" x2="19" y2="12" />
            <polyline points="12 5 19 12 12 19" />
          </svg>
        </Link>
      </div>

      {/* 2. Primary Progression & Completion Action */}
      <div
        className={`lesson-advance-bar ${
          completed ? "lesson-advance-completed" : ""
        }`}
      >
        {nextModule ? (
          <>
            <div className="lesson-advance-info">
              {completed ? (
                <div className="lesson-completed-status">
                  <span className="lesson-completed-badge">
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.8"
                      aria-hidden="true"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    Lesson completed
                  </span>
                  <button
                    type="button"
                    onClick={onToggleComplete}
                    disabled={isSaving}
                    className="lesson-undo-link"
                    title="Click to undo completion"
                  >
                    Undo
                  </button>
                </div>
              ) : (
                <span className="lesson-next-eyebrow">Up Next</span>
              )}
              <div className="lesson-next-label">
                Lesson {nextModule.order}: {nextModule.shortTitle}
              </div>
            </div>

            <button
              type="button"
              onClick={onCompleteAndContinue}
              disabled={isSaving}
              className="lesson-btn-primary"
            >
              <span>
                {isSaving
                  ? "Saving progress..."
                  : completed
                  ? "Continue to next lesson"
                  : "Complete & continue to next lesson"}
              </span>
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
          </>
        ) : (
          <>
            <div className="lesson-advance-info">
              {completed ? (
                <>
                  <div className="lesson-completed-status">
                    <span className="lesson-completed-badge">
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.8"
                        aria-hidden="true"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      All {totalStops} lessons completed
                    </span>
                    <button
                      type="button"
                      onClick={onToggleComplete}
                      disabled={isSaving}
                      className="lesson-undo-link"
                      title="Click to undo completion"
                    >
                      Undo
                    </button>
                  </div>
                  <div className="lesson-next-label">
                    You&apos;ve finished every lesson in {pathwayLabel}. Take the final assessment to test your mastery.
                  </div>
                </>
              ) : (
                <>
                  <span className="lesson-next-eyebrow">Final Lesson</span>
                  <div className="lesson-next-label">
                    Finish this lesson to unlock the {pathwayLabel} Final Quiz.
                  </div>
                </>
              )}
            </div>

            <div className="lesson-final-actions">
              {completed ? (
                <>
                  <Link to={pathwayUrl} className="lesson-btn-ghost">
                    Back to {pathwayLabel}
                  </Link>
                  <Link to={quizUrl} className="lesson-btn-primary">
                    <span>Take Final Quiz</span>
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
                  </Link>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onToggleComplete}
                  disabled={isSaving}
                  className="lesson-btn-primary"
                >
                  <span>
                    {isSaving ? "Saving progress..." : "Complete Final Lesson"}
                  </span>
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
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {toggleError && toggleError.moduleId === currentModule.id && (
        <div className="lesson-error-banner" role="alert">
          {toggleError.message}
        </div>
      )}

      {/* 3. Secondary Navigation Row (Left-Aligned directly below completion panel) */}
      <nav className="lesson-subnav" aria-label="Lesson navigation">
        <Link to={pathwayUrl} className="lesson-btn-overview">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect width="7" height="7" x="3" y="3" rx="1" />
            <rect width="7" height="7" x="14" y="3" rx="1" />
            <rect width="7" height="7" x="14" y="14" rx="1" />
            <rect width="7" height="7" x="3" y="14" rx="1" />
          </svg>
          <span>Pathway Overview</span>
        </Link>

        {prevModule && (
          <Link
            to={`/pathways/${pathwayId}/${prevModule.id}`}
            className="lesson-subnav-link"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
            <span>Previous: {prevModule.shortTitle}</span>
          </Link>
        )}
      </nav>
    </footer>
  );
};
