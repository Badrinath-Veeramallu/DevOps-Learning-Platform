import React, { useState, useRef } from "react";
import { Link } from "react-router-dom";
import { renderInlineCode } from "./utils";
import { AssignmentAssistancePanel } from "./AssignmentAssistancePanel";

/**
 * Displays completion-based progress (no scores, points, grades, or percentages).
 */
export const AssignmentProgressIndicator = ({
  completedCount,
  totalTasks,
  status,
}) => {
  const statusLabel =
    status === "completed"
      ? "Completed"
      : status === "in_progress" || completedCount > 0
      ? "In Progress"
      : "Not Started";

  const statusClass =
    status === "completed"
      ? "pill-completed"
      : status === "in_progress" || completedCount > 0
      ? "pill-current"
      : "";

  return (
    <div className="split-progress-indicator" aria-label="Assignment progress">
      <span className="notebook-task-progress">
        {completedCount} of {totalTasks} tasks completed
      </span>
      <span className={`stop-status-pill ${statusClass}`}>{statusLabel}</span>
    </div>
  );
};

/**
 * Confirmation modal for Reset Assignment.
 */
export const AssignmentResetModal = ({
  isOpen,
  assignmentTitle,
  resetting,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="assignment-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-assignment-modal-title"
    >
      <div className="assignment-modal-card">
        <h3 id="reset-assignment-modal-title">Reset This Assignment?</h3>
        <p>
          This will reset your progress, task outputs, and virtual environment state for{" "}
          <strong>{assignmentTitle}</strong> only.
        </p>
        <p className="assignment-modal-note">
          Other assignments, pathway progress, and other users will not be affected.
        </p>
        <div className="assignment-modal-actions">
          <button
            type="button"
            className="btn-colab-hint"
            onClick={onCancel}
            disabled={resetting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn-assignment-reset-confirm"
            onClick={onConfirm}
            disabled={resetting}
          >
            {resetting ? "Resetting..." : "Confirm Reset"}
          </button>
        </div>
      </div>
    </div>
  );
};

/**
 * Per-cell progressive Hint and explicit Show Solution controls.
 */
export const AssignmentCellActions = ({
  hintsCount = 0,
  hintsShown = 0,
  onShowNextHint,
  canRevealSolution = false,
  hasRevealedSolution = false,
  loadingSolution = false,
  onRevealSolution,
}) => {
  return (
    <div className="split-cell-actions">
      {hintsCount > 0 && (
        <button
          type="button"
          onClick={onShowNextHint}
          disabled={hintsShown >= hintsCount}
          className="btn-split-cell-action"
        >
          {hintsShown === 0
            ? "Hint"
            : hintsShown < hintsCount
            ? `Next Hint (${hintsShown}/${hintsCount})`
            : `Hints (${hintsShown}/${hintsCount})`}
        </button>
      )}
      {canRevealSolution && !hasRevealedSolution && (
        <button
          type="button"
          onClick={onRevealSolution}
          disabled={loadingSolution}
          className="btn-split-cell-action btn-split-solution"
        >
          {loadingSolution ? "Loading..." : "Show Solution"}
        </button>
      )}
    </div>
  );
};

/**
 * Per-cell terminal output block with Clear Output toolbar.
 */
export const AssignmentCellOutput = ({
  outputs = [],
  isCompleted = false,
  onClear,
  promptPrefix = "$",
}) => {
  return (
    <div className="split-cell-output">
      <div className="split-cell-output-toolbar">
        <span>Output</span>
        {outputs.length > 0 && onClear && (
          <button
            type="button"
            onClick={onClear}
            className="btn-split-clear-output"
          >
            Clear Output
          </button>
        )}
      </div>
      {outputs.length === 0 ? (
        <div className="split-cell-output-placeholder">
          {isCompleted
            ? "✓ Task completed."
            : "Output appears here after executing this cell."}
        </div>
      ) : (
        <div className="split-cell-output-entries">
          {outputs.map((entry, idx) => (
            <div key={idx} className="split-cell-output-entry">
              <div className="split-cell-output-cmd">
                <span className="split-output-prompt">{promptPrefix}</span>{" "}
                <code>{entry.command}</code>
              </div>
              {entry.output && (
                <pre
                  className={`split-cell-output-pre ${
                    entry.isError ? "is-error" : ""
                  }`}
                >
                  {entry.output}
                </pre>
              )}
            </div>
          ))}
          {isCompleted && (
            <div className="split-cell-passed-note">✓ Task completed</div>
          )}
        </div>
      )}
    </div>
  );
};

/**
 * Compact execution cell rendered inside the right-hand interactive terminal panel.
 * Contains only: Cell number, status indicator, interactive input/controls, and output.
 */
export const AssignmentTaskCell = ({
  id,
  order,
  status = "Not Started",
  isActive = false,
  onFocusCell,
  children,
}) => {
  const cellNumber = String(order).padStart(2, "0");
  const statusClass =
    status === "Completed"
      ? "cell-status-completed"
      : status === "In Progress"
      ? "cell-status-in-progress"
      : "cell-status-not-started";

  return (
    <section
      id={id}
      className={`split-task-cell split-task-cell-compact ${
        status === "Completed" ? "is-completed" : ""
      } ${isActive ? "is-active" : ""}`}
      aria-label={`Cell ${cellNumber}`}
      onFocus={onFocusCell}
      onClick={onFocusCell}
    >
      <div className="split-task-cell-header">
        <span className="split-cell-number">Cell {cellNumber}</span>
        <span className={`split-cell-status-badge ${statusClass}`}>
          {status}
        </span>
      </div>

      <div className="split-cell-interactive">{children}</div>
    </section>
  );
};

/**
 * Left panel: Assignment instructions, scenario, objective, task list, and criteria.
 */
export const AssignmentInstructionsPanel = ({
  pathwayLabel,
  pathwayBackUrl,
  subtopicBackUrl,
  assignment,
  completedSet,
  status,
  activeTaskId,
  onSelectTask,
  onRequestReset,
  resetting,
  environmentNote,
  panelRef,
}) => {
  const totalTasks = assignment.tasks.length;
  const completedCount = completedSet.size;
  const isCompleted = status === "completed";
  const inferredPathwayId = (() => {
    const m = /^\/pathways\/([a-z0-9_-]+)/i.exec(pathwayBackUrl || "");
    return m ? m[1].toLowerCase() : null;
  })();

  return (
    <aside
      ref={panelRef}
      className="split-instructions-panel"
      aria-label="Assignment instructions"
    >
      <div className="split-instructions-top-bar">
        <Link to={pathwayBackUrl} className="back-link">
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
          <span>Back to {pathwayLabel} Pathway</span>
        </Link>

        <button
          type="button"
          onClick={onRequestReset}
          disabled={resetting}
          className="btn-assignment-reset"
        >
          {resetting ? "Resetting..." : "Reset Assignment"}
        </button>
      </div>

      <div className="split-assignment-meta">
        <span className="badge-pill badge-foundational">{assignment.level}</span>
        <span className="assignment-subtopic-chip">
          {pathwayLabel} Subtopic {assignment.subtopicNumber} ·{" "}
          {assignment.subtopicTitle}
        </span>
      </div>

      <h1 className="split-assignment-title">{assignment.title}</h1>

      <AssignmentProgressIndicator
        completedCount={completedCount}
        totalTasks={totalTasks}
        status={status}
      />

      {isCompleted && (
        <section
          className="split-completion-banner"
          aria-label="Assignment Completed"
        >
          <div className="assignment-completion-badge">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <polyline points="16 10 11 15 8 12" />
            </svg>
            <span>Assignment Completed</span>
          </div>
          <p>
            All {totalTasks} tasks in <strong>{assignment.shortTitle}</strong>{" "}
            passed backend validation.
          </p>
          {subtopicBackUrl && (
            <Link
              to={subtopicBackUrl}
              className="btn-stop-action btn-stop-primary"
            >
              Return to Subtopic {assignment.subtopicNumber}
            </Link>
          )}
        </section>
      )}

      <div className="split-section-block">
        <h2>Scenario</h2>
        {assignment.scenario.split("\n\n").map((p, idx) => (
          <p key={idx}>{renderInlineCode(p)}</p>
        ))}
      </div>

      <div className="split-section-block">
        <h2>Objective &amp; Mission</h2>
        <p>{renderInlineCode(assignment.objective)}</p>
        {environmentNote && (
          <div className="split-env-note">{environmentNote}</div>
        )}
      </div>

      <div className="split-section-block">
        <h2>Practical Tasks ({totalTasks})</h2>
        <p className="split-tasks-helper">
          Select any task below to jump to its interactive cell in the terminal
          panel.
        </p>
        <ol className="split-task-overview-list">
          {assignment.tasks.map((task) => {
            const done = completedSet.has(task.id);
            const active = activeTaskId === task.id;
            const num = String(task.order).padStart(2, "0");
            return (
              <li
                key={task.id}
                className={`split-task-overview-item ${
                  done ? "is-completed" : ""
                } ${active ? "is-active" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => onSelectTask && onSelectTask(task.id)}
                  className="split-task-overview-btn"
                >
                  <div className="split-task-overview-head">
                    <span className="split-task-overview-num">Cell {num}</span>
                    <span className="split-task-overview-title">
                      {task.title}
                    </span>
                    <span
                      className={`split-task-overview-state ${
                        done ? "is-completed" : active ? "is-active" : ""
                      }`}
                    >
                      {done ? "Completed" : active ? "Active" : "Not Started"}
                    </span>
                  </div>
                  {task.problem && (
                    <span className="split-task-overview-problem">
                      {renderInlineCode(task.problem)}
                    </span>
                  )}
                  {task.instruction && (
                    <span className="split-task-overview-desc">
                      <strong>Task:</strong> {renderInlineCode(task.instruction)}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      {Array.isArray(assignment.completionCriteria) &&
        assignment.completionCriteria.length > 0 && (
          <div className="split-section-block split-criteria-block">
            <h2>Completion Criteria</h2>
            <ul className="assignment-criteria-list">
              {assignment.completionCriteria.map((criterion, idx) => (
                <li key={idx}>{renderInlineCode(criterion)}</li>
              ))}
            </ul>
          </div>
        )}

      {inferredPathwayId && assignment?.id && (
        <AssignmentAssistancePanel
          pathwayId={inferredPathwayId}
          assignmentId={assignment.id}
          refreshSignal={completedCount}
        />
      )}
    </aside>
  );
};

/**
 * Right panel: Dark terminal header + independently scrollable cell-wise task stack.
 */
export const AssignmentTerminalPanel = ({
  terminalTitle,
  cwdDisplay,
  completedCount,
  totalTasks,
  panelRef,
  children,
}) => {
  return (
    <section
      ref={panelRef}
      className="split-terminal-panel"
      aria-label="Interactive virtual terminal"
    >
      <div className="split-terminal-header">
        <div className="split-terminal-dots" aria-hidden="true">
          <span className="dot dot-red" />
          <span className="dot dot-yellow" />
          <span className="dot dot-green" />
        </div>
        <div className="split-terminal-title-wrap">
          <span className="split-terminal-title">{terminalTitle}</span>
          {cwdDisplay && (
            <code className="split-terminal-cwd">{cwdDisplay}</code>
          )}
        </div>
        <span className="split-terminal-count">
          {completedCount}/{totalTasks} done
        </span>
      </div>

      <div className="split-terminal-cells-scroll">{children}</div>
    </section>
  );
};

/**
 * Main two-column split-screen assignment wrapper (48% left / 52% right on desktop).
 */
export const AssignmentSplitLayout = ({
  leftPanel,
  rightPanel,
  mobileLeftLabel = "Instructions",
  mobileRightLabel = "Terminal & Cells",
  leftRef,
  rightRef,
  modal = null,
}) => {
  const [mobileTab, setMobileTab] = useState("instructions");
  const fallbackLeftRef = useRef(null);
  const fallbackRightRef = useRef(null);
  const lRef = leftRef || fallbackLeftRef;
  const rRef = rightRef || fallbackRightRef;

  const scrollTo = (panel) => {
    setMobileTab(panel);
    const target = panel === "instructions" ? lRef.current : rRef.current;
    if (target && typeof target.scrollIntoView === "function") {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="assignment-split-page-wrapper">
      <div className="assignment-split-mobile-nav" role="tablist" aria-label="Assignment view navigation">
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "instructions"}
          className={`btn-mobile-split-tab ${mobileTab === "instructions" ? "is-active" : ""}`}
          onClick={() => scrollTo("instructions")}
        >
          {mobileLeftLabel}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "terminal"}
          className={`btn-mobile-split-tab ${mobileTab === "terminal" ? "is-active" : ""}`}
          onClick={() => scrollTo("terminal")}
        >
          {mobileRightLabel}
        </button>
      </div>

      <div className="assignment-split-grid">
        {leftPanel}
        {rightPanel}
      </div>

      {modal}
    </div>
  );
};
