import React from "react";
import { Link } from "react-router-dom";
import { getCompletedModules } from "../../services/progressService";

/**
 * Unified, modern lesson header with breadcrumb, pathway progress bar,
 * completion status indicator, clear typography, and a clean objectives strip.
 */
export const LessonHeader = ({
  pathwayId,
  pathwayLabel,
  currentModule,
  curriculum,
  userId,
  completed,
}) => {
  const totalCount = Array.isArray(curriculum) ? curriculum.length : 0;
  const completedCount = getCompletedModules(userId, pathwayId).length;
  const progressPercent =
    totalCount > 0 ? Math.min(100, Math.round((completedCount / totalCount) * 100)) : 0;

  return (
    <>
      {/* Top Breadcrumb + Status */}
      <nav className="lesson-topbar" aria-label="Lesson breadcrumb">
        <div className="lesson-breadcrumb">
          <Link to={`/pathways/${pathwayId}`} className="lesson-breadcrumb-link">
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
              aria-hidden="true"
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
            <span>{pathwayLabel}</span>
          </Link>
          <span className="lesson-breadcrumb-sep" aria-hidden="true">
            /
          </span>
          <span className="lesson-breadcrumb-current">
            Lesson {currentModule.order} of {totalCount}
          </span>
        </div>

        <div className="lesson-status-wrap">
          {completed ? (
            <span className="lesson-status-pill lesson-status-done">
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.8"
                aria-hidden="true"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Completed
            </span>
          ) : (
            <span className="lesson-status-pill lesson-status-active">
              In Progress
            </span>
          )}
        </div>
      </nav>

      {/* Pathway Progress Track */}
      <div className="lesson-progress-strip" aria-label="Pathway progress">
        <div className="lesson-progress-meta">
          <span>{pathwayLabel} Progress</span>
          <span>
            {completedCount} of {totalCount} completed ({progressPercent}%)
          </span>
        </div>
        <div
          className="lesson-progress-track"
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="lesson-progress-fill"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Editorial Lesson Title & Summary */}
      <header className="lesson-hero-header">
        <h1 className="lesson-hero-title">{currentModule.title}</h1>
        {currentModule.summary && (
          <p className="lesson-hero-summary">{currentModule.summary}</p>
        )}
      </header>

      {/* Clean Objectives Strip */}
      {Array.isArray(currentModule.objectives) &&
        currentModule.objectives.length > 0 && (
          <section className="lesson-objectives-strip" aria-label="Learning Objectives">
            <div className="lesson-objectives-label">What you&apos;ll learn</div>
            <ul className="lesson-objectives-grid">
              {currentModule.objectives.map((obj, idx) => (
                <li key={idx} className="lesson-objective-item">
                  <svg
                    width="15"
                    height="15"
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
        )}
    </>
  );
};
