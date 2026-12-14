import React, { useState, useEffect, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { assignmentsAPI } from "../services/api";

function renderInlineCode(text) {
  if (!text || typeof text !== "string") return text;
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, idx) =>
    part.startsWith("`") && part.endsWith("`") ? (
      <code key={idx} className="content-inline-code">
        {part.slice(1, -1)}
      </code>
    ) : (
      part
    )
  );
}

export const DockerAssignmentPage = () => {
  const { assignmentId } = useParams();

  const [loading, setLoading] = useState(true);
  const [lockedInfo, setLockedInfo] = useState(null);
  const [error, setError] = useState(null);
  const [assignment, setAssignment] = useState(null);
  const [progress, setProgress] = useState(null);

  const [cellInputs, setCellInputs] = useState({});
  const [runningTaskId, setRunningTaskId] = useState(null);
  const [hiddenOutputsBefore, setHiddenOutputsBefore] = useState({});
  const [hintLevels, setHintLevels] = useState({});
  const [solutions, setSolutions] = useState({});
  const [loadingSolutionTaskId, setLoadingSolutionTaskId] = useState(null);

  // Editor buffers (including dual-file server.js + package.json)
  const [editorBuffers, setEditorBuffers] = useState({});
  const [editorFeedback, setEditorFeedback] = useState({});
  const [savingTaskId, setSavingTaskId] = useState(null);

  // Knowledge selection state
  const [knowledgeSelections, setKnowledgeSelections] = useState({});
  const [knowledgeFeedback, setKnowledgeFeedback] = useState({});
  const [submittingKnowledgeTaskId, setSubmittingKnowledgeTaskId] = useState(null);

  // Confirmation checkbox state
  const [confirmChecks, setConfirmChecks] = useState({});
  const [confirmFeedback, setConfirmFeedback] = useState({});
  const [submittingConfirmTaskId, setSubmittingConfirmTaskId] = useState(null);

  const [resetting, setResetting] = useState(false);

  const hydrateFromServer = useCallback((prog) => {
    const files = prog?.repoState?.files || {};
    if (Object.keys(files).length > 0) {
      setEditorBuffers((prev) => ({ ...files, ...prev }));
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      setLockedInfo(null);
      try {
        const res = await assignmentsAPI.getDockerAssignment(assignmentId);
        if (!active) return;
        setAssignment(res.assignment);
        setProgress(res.progress);
        hydrateFromServer(res.progress);
      } catch (err) {
        if (!active) return;
        if (err.status === 403 && err.data?.isLocked) {
          setLockedInfo(err.data);
        } else {
          setError(err.message || "Failed to load assignment.");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [assignmentId, hydrateFromServer]);

  const handleRunCell = async (e, taskId) => {
    e.preventDefault();
    const cmd = (cellInputs[taskId] || "").trim();
    if (!cmd || runningTaskId) return;
    setRunningTaskId(taskId);
    try {
      const res = await assignmentsAPI.runDockerCommand(assignmentId, cmd, taskId);
      setProgress(res.progress);
      hydrateFromServer(res.progress);
      setCellInputs((prev) => ({ ...prev, [taskId]: "" }));
    } catch (err) {
      setError(err.message || "Failed to execute command.");
    } finally {
      setRunningTaskId(null);
    }
  };

  const handleClearCellOutput = (taskId) => {
    const count = (progress?.terminalHistory || []).filter((h) => h.taskId === taskId).length;
    setHiddenOutputsBefore((prev) => ({ ...prev, [taskId]: count }));
  };

  const handleShowNextHint = (taskId, totalHints) => {
    setHintLevels((prev) => {
      const curr = prev[taskId] || 0;
      return { ...prev, [taskId]: curr < totalHints ? curr + 1 : curr };
    });
  };

  const handleRevealSolution = async (taskId) => {
    if (solutions[taskId] || loadingSolutionTaskId) return;
    setLoadingSolutionTaskId(taskId);
    try {
      const res = await assignmentsAPI.revealDockerSolution(assignmentId, taskId);
      setSolutions((prev) => ({ ...prev, [taskId]: res }));
    } catch (err) {
      setError(err.message || "Unable to load solution.");
    } finally {
      setLoadingSolutionTaskId(null);
    }
  };

  const handleSaveEditor = async (e, task) => {
    e.preventDefault();
    if (savingTaskId) return;
    setSavingTaskId(task.id);
    setEditorFeedback((prev) => ({ ...prev, [task.id]: null }));
    try {
      const res = await assignmentsAPI.submitDockerEditor(
        assignmentId,
        task.targetFile,
        editorBuffers[task.targetFile] || "",
        task.secondaryFile || null,
        task.secondaryFile ? editorBuffers[task.secondaryFile] || "" : null
      );
      setProgress(res.progress);
      setEditorFeedback((prev) => ({ ...prev, [task.id]: { ok: true, message: res.message } }));
    } catch (err) {
      setEditorFeedback((prev) => ({
        ...prev,
        [task.id]: { ok: false, message: err.message || "Validation failed." },
      }));
    } finally {
      setSavingTaskId(null);
    }
  };

  const handleSubmitKnowledge = async (e, task) => {
    e.preventDefault();
    if (submittingKnowledgeTaskId) return;
    const selected = knowledgeSelections[task.id];
    if (typeof selected !== "number") {
      setKnowledgeFeedback((prev) => ({
        ...prev,
        [task.id]: { ok: false, message: "Please select an option before submitting." },
      }));
      return;
    }
    setSubmittingKnowledgeTaskId(task.id);
    setKnowledgeFeedback((prev) => ({ ...prev, [task.id]: null }));
    try {
      const res = await assignmentsAPI.submitDockerKnowledge(assignmentId, task.id, selected);
      setProgress(res.progress);
      setKnowledgeFeedback((prev) => ({ ...prev, [task.id]: { ok: true, message: res.message } }));
    } catch (err) {
      setKnowledgeFeedback((prev) => ({
        ...prev,
        [task.id]: { ok: false, message: err.message || "Incorrect answer. Please try again." },
      }));
    } finally {
      setSubmittingKnowledgeTaskId(null);
    }
  };

  const handleSubmitConfirm = async (e, task) => {
    e.preventDefault();
    if (submittingConfirmTaskId) return;
    setSubmittingConfirmTaskId(task.id);
    setConfirmFeedback((prev) => ({ ...prev, [task.id]: null }));
    try {
      const res = await assignmentsAPI.submitDockerConfirm(
        assignmentId,
        task.id,
        Boolean(confirmChecks[task.id])
      );
      setProgress(res.progress);
      setConfirmFeedback((prev) => ({ ...prev, [task.id]: { ok: true, message: res.message } }));
    } catch (err) {
      setConfirmFeedback((prev) => ({
        ...prev,
        [task.id]: { ok: false, message: err.message || "Please confirm to continue." },
      }));
    } finally {
      setSubmittingConfirmTaskId(null);
    }
  };

  const handleReset = async () => {
    if (resetting) return;
    setResetting(true);
    setCellInputs({});
    setHiddenOutputsBefore({});
    setHintLevels({});
    setSolutions({});
    setEditorBuffers({});
    setEditorFeedback({});
    setKnowledgeSelections({});
    setKnowledgeFeedback({});
    setConfirmChecks({});
    setConfirmFeedback({});
    try {
      const res = await assignmentsAPI.resetDockerAssignment(assignmentId);
      setProgress(res.progress);
    } catch (err) {
      setError(err.message || "Failed to reset assignment.");
    } finally {
      setResetting(false);
    }
  };

  if (loading) {
    return (
      <div className="module-page-wrapper">
        <div className="module-page-container">
          <div className="pathway-locked-card" style={{ textAlign: "center" }}>
            <p>Loading Docker notebook assignment...</p>
          </div>
        </div>
      </div>
    );
  }

  if (lockedInfo) {
    return (
      <div className="pathway-page-wrapper">
        <div className="pathway-page-container">
          <div className="pathway-back-nav">
            <Link to="/pathways/docker" className="back-link">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              <span>Back to Docker Pathway</span>
            </Link>
          </div>
          <div className="pathway-locked-container">
            <div className="pathway-locked-card">
              <div className="locked-icon-bubble">
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </div>
              <span className="badge-pill badge-locked">Assignment Locked</span>
              <h1 className="locked-card-title">Complete Prerequisite Subtopic First</h1>
              <p className="locked-card-desc">{lockedInfo.message}</p>
              <div className="locked-card-actions">
                {lockedInfo.subtopicId && (
                  <Link to={`/pathways/docker/${lockedInfo.subtopicId}`} className="btn-locked-action-primary">
                    Go to Docker Subtopic
                  </Link>
                )}
                <Link to="/pathways/docker" className="btn-locked-action-secondary">
                  Return to Docker Pathway
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !assignment) {
    return (
      <div className="module-page-wrapper">
        <div className="module-page-container">
          <Link to="/pathways/docker" className="back-link">
            <span>Back to Docker Pathway</span>
          </Link>
          <div className="pathway-locked-card" style={{ marginTop: "1.5rem" }}>
            <h2>Unable to Load Assignment</h2>
            <p>{error || "Assignment not found."}</p>
          </div>
        </div>
      </div>
    );
  }

  const completedSet = new Set(progress?.completedTaskIds || []);
  const totalTasks = assignment.tasks.length;
  const completedCount = completedSet.size;
  const isAssignmentCompleted = progress?.status === "completed";
  const cwdDisplay = progress?.repoState?.cwd || "~";
  const overallStatusLabel = isAssignmentCompleted
    ? "Completed"
    : progress?.status === "in_progress"
    ? "In Progress"
    : "Not Started";

  return (
    <div className="notebook-page-wrapper">
      <div className="notebook-page-container">
        <header className="notebook-header-card">
          <div className="notebook-header-top">
            <Link to={`/pathways/docker/${assignment.subtopicId}`} className="back-link">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              <span>Back to Subtopic {assignment.subtopicNumber}</span>
            </Link>

            <div className="notebook-header-actions">
              <span className="notebook-task-progress">
                {completedCount} of {totalTasks} tasks completed
              </span>
              <span
                className={`stop-status-pill ${
                  isAssignmentCompleted ? "pill-completed" : progress?.status === "in_progress" ? "pill-current" : ""
                }`}
              >
                {overallStatusLabel}
              </span>
              <button
                type="button"
                onClick={handleReset}
                disabled={resetting}
                className="btn-assignment-reset"
              >
                {resetting ? "Resetting..." : "Reset Assignment"}
              </button>
            </div>
          </div>

          <div className="assignment-header-meta" style={{ marginTop: "1rem" }}>
            <span className="badge-pill badge-foundational">{assignment.level}</span>
            <span className="assignment-subtopic-chip">
              Docker Subtopic {assignment.subtopicNumber} · {assignment.subtopicTitle}
            </span>
          </div>

          <h1 className="notebook-title">{assignment.title}</h1>

          <div className="notebook-intro-grid">
            <div className="notebook-intro-block">
              <h3>Scenario</h3>
              {assignment.scenario.split("\n\n").map((p, idx) => (
                <p key={idx}>{renderInlineCode(p)}</p>
              ))}
            </div>
            <div className="notebook-intro-block">
              <h3>Mission &amp; Environment</h3>
              <p>{assignment.objective}</p>
              <div className="notebook-env-bar">
                <span>Current directory: <code>{cwdDisplay}</code></span>
                <span>All commands execute safely in an isolated virtual Docker environment.</span>
              </div>
            </div>
          </div>
        </header>

        {isAssignmentCompleted && (
          <section className="assignment-completion-banner" aria-label="Assignment Completed">
            <div className="assignment-completion-content">
              <div className="assignment-completion-badge">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="16 10 11 15 8 12" />
                </svg>
                <span>Assignment Completed</span>
              </div>
              <h2>All {totalTasks} tasks in {assignment.shortTitle} passed validation.</h2>
              <ul className="assignment-completed-summary-list">
                {assignment.tasks.map((t) => (
                  <li key={t.id}>✓ {t.title}</li>
                ))}
              </ul>
              <Link to={`/pathways/docker/${assignment.subtopicId}`} className="btn-stop-action btn-stop-primary">
                Return to Subtopic {assignment.subtopicNumber}
              </Link>
            </div>
          </section>
        )}

        <main className="notebook-cells-stack" aria-label="Docker Assignment Execution Cells">
          {assignment.tasks.map((task, idx) => {
            const isCompleted = completedSet.has(task.id);
            const isPrevDone = idx === 0 || completedSet.has(assignment.tasks[idx - 1].id);
            const isLocked = !isCompleted && !isPrevDone;

            const allTaskHistory = (progress?.terminalHistory || []).filter((h) => h.taskId === task.id);
            const hiddenCount = hiddenOutputsBefore[task.id] || 0;
            const visibleHistory = allTaskHistory.slice(hiddenCount);

            const hints = task.hints || [];
            const shownHintCount = hintLevels[task.id] || 0;
            const revealedSolution = solutions[task.id];

            return (
              <section
                key={task.id}
                className={`colab-cell ${isCompleted ? "cell-completed" : isLocked ? "cell-locked" : "cell-active"}`}
              >
                <div className="colab-cell-header">
                  <div className="colab-cell-title-row">
                    <span className="colab-cell-badge">
                      {isCompleted ? "Completed" : isLocked ? "Locked" : "Active"}
                    </span>
                    <h2 className="colab-cell-title">{task.title}</h2>
                  </div>
                </div>

                <div className="colab-cell-body">
                  <p className="colab-cell-problem">{renderInlineCode(task.problem)}</p>
                  <p className="colab-cell-instruction">
                    <strong>Your task:</strong> {renderInlineCode(task.instruction)}
                  </p>

                  {!isLocked && task.type === "terminal" && (
                    <div className="colab-terminal-block">
                      <form onSubmit={(e) => handleRunCell(e, task.id)} className="colab-input-row">
                        <span className="colab-prompt" aria-hidden="true">[{idx + 1}]</span>
                        <input
                          type="text"
                          value={cellInputs[task.id] || ""}
                          onChange={(e) => setCellInputs((prev) => ({ ...prev, [task.id]: e.target.value }))}
                          placeholder="Enter command here..."
                          aria-label={`Command input for ${task.title}`}
                          className="colab-command-input"
                          autoComplete="off"
                          spellCheck={false}
                          disabled={runningTaskId === task.id}
                        />
                        <button
                          type="submit"
                          disabled={runningTaskId === task.id || !(cellInputs[task.id] || "").trim()}
                          className="btn-colab-run"
                        >
                          {runningTaskId === task.id ? "Running..." : "Run"}
                        </button>
                        {visibleHistory.length > 0 && (
                          <button
                            type="button"
                            onClick={() => handleClearCellOutput(task.id)}
                            className="btn-colab-secondary"
                          >
                            Clear
                          </button>
                        )}
                      </form>

                      {visibleHistory.length > 0 && (
                        <div className="colab-output-area" role="region" aria-label={`Output for ${task.title}`}>
                          {visibleHistory.map((h, hIdx) => (
                            <div key={hIdx} className="colab-output-entry">
                              <div className="colab-output-cmd">
                                <span className="terminal-prompt-prefix">{h.cwd || "~"} $</span>{" "}
                                <code>{h.command}</code>
                              </div>
                              {h.output && (
                                <pre className={h.isError ? "colab-output-error" : "colab-output-text"}>
                                  {h.output}
                                </pre>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {!isLocked && task.type === "editor" && (
                    <form onSubmit={(e) => handleSaveEditor(e, task)} className="colab-editor-block">
                      <label className="colab-editor-label" htmlFor={`editor-${task.id}`}>
                        File: <code>{task.targetFile}</code>
                      </label>
                      <textarea
                        id={`editor-${task.id}`}
                        value={editorBuffers[task.targetFile] || ""}
                        onChange={(e) =>
                          setEditorBuffers((prev) => ({ ...prev, [task.targetFile]: e.target.value }))
                        }
                        rows={7}
                        className="colab-editor-textarea"
                        placeholder={`Write contents for ${task.targetFile}...`}
                        spellCheck={false}
                      />

                      {task.secondaryFile && (
                        <>
                          <label
                            className="colab-editor-label"
                            htmlFor={`editor-${task.id}-secondary`}
                            style={{ marginTop: "0.75rem", display: "block" }}
                          >
                            File: <code>{task.secondaryFile}</code>
                          </label>
                          <textarea
                            id={`editor-${task.id}-secondary`}
                            value={editorBuffers[task.secondaryFile] || ""}
                            onChange={(e) =>
                              setEditorBuffers((prev) => ({ ...prev, [task.secondaryFile]: e.target.value }))
                            }
                            rows={6}
                            className="colab-editor-textarea"
                            placeholder={`Write contents for ${task.secondaryFile}...`}
                            spellCheck={false}
                          />
                        </>
                      )}

                      <div className="colab-editor-actions">
                        <button type="submit" disabled={savingTaskId === task.id} className="btn-colab-run">
                          {savingTaskId === task.id ? "Validating..." : "Save & Validate"}
                        </button>
                      </div>

                      {editorFeedback[task.id] && (
                        <div className={editorFeedback[task.id].ok ? "colab-feedback-ok" : "colab-feedback-err"}>
                          {editorFeedback[task.id].message}
                        </div>
                      )}
                    </form>
                  )}

                  {!isLocked && task.type === "knowledge" && (
                    <form onSubmit={(e) => handleSubmitKnowledge(e, task)} className="colab-editor-block">
                      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", marginBottom: "0.75rem" }}>
                        {(task.options || []).map((opt, oIdx) => (
                          <label
                            key={oIdx}
                            style={{
                              display: "flex",
                              alignItems: "flex-start",
                              gap: "0.5rem",
                              padding: "0.6rem 0.75rem",
                              border: "1px solid #e2e8f0",
                              borderRadius: "8px",
                              cursor: "pointer",
                              background: knowledgeSelections[task.id] === oIdx ? "#f8fafc" : "#ffffff",
                            }}
                          >
                            <input
                              type="radio"
                              name={`knowledge-${task.id}`}
                              checked={knowledgeSelections[task.id] === oIdx}
                              onChange={() =>
                                setKnowledgeSelections((prev) => ({ ...prev, [task.id]: oIdx }))
                              }
                            />
                            <span>{opt}</span>
                          </label>
                        ))}
                      </div>
                      <button
                        type="submit"
                        disabled={submittingKnowledgeTaskId === task.id}
                        className="btn-colab-run"
                      >
                        {submittingKnowledgeTaskId === task.id ? "Checking..." : "Check Answer"}
                      </button>
                      {knowledgeFeedback[task.id] && (
                        <div className={knowledgeFeedback[task.id].ok ? "colab-feedback-ok" : "colab-feedback-err"}>
                          {knowledgeFeedback[task.id].message}
                        </div>
                      )}
                    </form>
                  )}

                  {!isLocked && task.type === "confirm" && (
                    <form onSubmit={(e) => handleSubmitConfirm(e, task)} className="colab-editor-block">
                      {task.externalUrl && (
                        <p style={{ marginBottom: "0.5rem" }}>
                          External resource:{" "}
                          <a href={task.externalUrl} target="_blank" rel="noopener noreferrer">
                            {task.externalUrl}
                          </a>
                        </p>
                      )}
                      <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem", cursor: "pointer" }}>
                        <input
                          type="checkbox"
                          checked={Boolean(confirmChecks[task.id])}
                          onChange={(e) =>
                            setConfirmChecks((prev) => ({ ...prev, [task.id]: e.target.checked }))
                          }
                        />
                        <span>{renderInlineCode(task.confirmLabel)}</span>
                      </label>
                      <button
                        type="submit"
                        disabled={submittingConfirmTaskId === task.id}
                        className="btn-colab-run"
                      >
                        {submittingConfirmTaskId === task.id ? "Saving..." : "Confirm"}
                      </button>
                      {confirmFeedback[task.id] && (
                        <div className={confirmFeedback[task.id].ok ? "colab-feedback-ok" : "colab-feedback-err"}>
                          {confirmFeedback[task.id].message}
                        </div>
                      )}
                    </form>
                  )}

                  {!isLocked && (
                    <div className="colab-help-bar">
                      {shownHintCount < hints.length && (
                        <button
                          type="button"
                          onClick={() => handleShowNextHint(task.id, hints.length)}
                          className="btn-colab-secondary"
                        >
                          {shownHintCount === 0 ? "Show Hint" : `Show Next Hint (${shownHintCount}/${hints.length})`}
                        </button>
                      )}
                      {!revealedSolution && (
                        <button
                          type="button"
                          onClick={() => handleRevealSolution(task.id)}
                          disabled={loadingSolutionTaskId === task.id}
                          className="btn-colab-secondary"
                        >
                          {loadingSolutionTaskId === task.id ? "Loading..." : "Show Solution"}
                        </button>
                      )}
                    </div>
                  )}

                  {shownHintCount > 0 && (
                    <div className="colab-hints-box">
                      {hints.slice(0, shownHintCount).map((hint, hIdx) => (
                        <p key={hIdx}>
                          <strong>Hint {hIdx + 1}:</strong> {renderInlineCode(hint)}
                        </p>
                      ))}
                    </div>
                  )}

                  {revealedSolution && (
                    <div className="colab-solution-box">
                      <strong>Reference Solution:</strong>
                      {revealedSolution.commands && revealedSolution.commands.length > 0 && (
                        <pre>{revealedSolution.commands.join("\n")}</pre>
                      )}
                      {typeof revealedSolution.correctOption === "number" && task.options && (
                        <p>{task.options[revealedSolution.correctOption]}</p>
                      )}
                      {!revealedSolution.commands && typeof revealedSolution.correctOption !== "number" && (
                        <p>Follow the instructions and hints above to complete this task.</p>
                      )}
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </main>
      </div>
    </div>
  );
};
