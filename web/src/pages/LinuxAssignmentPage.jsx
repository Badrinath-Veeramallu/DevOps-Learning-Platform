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

export const LinuxAssignmentPage = () => {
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

  // Editor & Script buffers
  const [editorBuffers, setEditorBuffers] = useState({});
  const [editorFeedback, setEditorFeedback] = useState({});
  const [savingTaskId, setSavingTaskId] = useState(null);
  const [vimCmdInput, setVimCmdInput] = useState("");

  // Networking knowledge quiz state (Assignment 04 Task 1)
  const [netAnswers, setNetAnswers] = useState({});
  const [netFeedback, setNetFeedback] = useState(null);
  const [submittingNet, setSubmittingNet] = useState(false);

  const [resetting, setResetting] = useState(false);

  const hydrateFromServer = useCallback((asgn, prog) => {
    const state = prog?.repoState || {};
    if (asgn?.id === "linux-assignment-05") {
      setEditorBuffers((prev) => ({
        ...prev,
        "app.conf": state.files?.["app.conf"] || prev["app.conf"] || "",
      }));
    } else if (asgn?.id === "linux-assignment-06") {
      const next = {};
      for (const [k, v] of Object.entries(state.scripts || {})) {
        next[k] = v.content || "";
      }
      setEditorBuffers((prev) => ({ ...next, ...prev }));
    } else if (asgn?.id === "linux-assignment-04" && state.networkingAnswers) {
      setNetAnswers(state.networkingAnswers);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      setLockedInfo(null);
      try {
        const res = await assignmentsAPI.getLinuxAssignment(assignmentId);
        if (!active) return;
        setAssignment(res.assignment);
        setProgress(res.progress);
        hydrateFromServer(res.assignment, res.progress);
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
      const res = await assignmentsAPI.runLinuxCommand(assignmentId, cmd, taskId);
      setProgress(res.progress);
      hydrateFromServer(assignment, res.progress);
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
      const res = await assignmentsAPI.revealLinuxSolution(assignmentId, taskId);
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
    if (task.editorMode === "vim" && vimCmdInput.trim() !== ":wq" && vimCmdInput.trim() !== ":x") {
      setEditorFeedback((prev) => ({
        ...prev,
        [task.id]: { ok: false, message: "Type :wq in the Vim command bar to write and quit." },
      }));
      return;
    }
    setSavingTaskId(task.id);
    setEditorFeedback((prev) => ({ ...prev, [task.id]: null }));
    try {
      const res = await assignmentsAPI.submitLinuxEditor(
        assignmentId,
        task.editorMode,
        task.targetFile,
        editorBuffers[task.targetFile] || ""
      );
      setProgress(res.progress);
      setEditorFeedback((prev) => ({ ...prev, [task.id]: { ok: true, message: res.message } }));
      if (task.editorMode === "vim") setVimCmdInput("");
    } catch (err) {
      setEditorFeedback((prev) => ({
        ...prev,
        [task.id]: { ok: false, message: err.message || "Validation failed." },
      }));
    } finally {
      setSavingTaskId(null);
    }
  };

  const handleRunScript = async (e, task) => {
    e.preventDefault();
    if (savingTaskId) return;
    setSavingTaskId(task.id);
    setEditorFeedback((prev) => ({ ...prev, [task.id]: null }));
    try {
      const res = await assignmentsAPI.submitLinuxScript(
        assignmentId,
        task.targetFile,
        editorBuffers[task.targetFile] || ""
      );
      setProgress(res.progress);
      setEditorFeedback((prev) => ({
        ...prev,
        [task.id]: { ok: true, message: res.message, output: res.output },
      }));
    } catch (err) {
      setEditorFeedback((prev) => ({
        ...prev,
        [task.id]: { ok: false, message: err.message || "Script validation failed." },
      }));
    } finally {
      setSavingTaskId(null);
    }
  };

  const handleSubmitNetworking = async (e) => {
    e.preventDefault();
    if (submittingNet) return;
    setSubmittingNet(true);
    setNetFeedback(null);
    try {
      const res = await assignmentsAPI.submitLinuxNetworking(assignmentId, netAnswers);
      setProgress(res.progress);
      setNetFeedback({ ok: true, message: res.message });
    } catch (err) {
      setNetFeedback({ ok: false, message: err.message || "Please review your answers." });
    } finally {
      setSubmittingNet(false);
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
    setVimCmdInput("");
    setNetAnswers({});
    setNetFeedback(null);
    try {
      const res = await assignmentsAPI.resetLinuxAssignment(assignmentId);
      setProgress(res.progress);
      hydrateFromServer(assignment, res.progress);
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
            <p>Loading Linux notebook assignment...</p>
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
            <Link to="/pathways/linux" className="back-link">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              <span>Back to Linux Pathway</span>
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
                  <Link to={`/pathways/linux/${lockedInfo.subtopicId}`} className="btn-locked-action-primary">
                    Go to Linux Subtopic
                  </Link>
                )}
                <Link to="/pathways/linux" className="btn-locked-action-secondary">
                  Return to Linux Pathway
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
          <Link to="/pathways/linux" className="back-link">
            <span>Back to Linux Pathway</span>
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
  const cwdDisplay = progress?.repoState?.cwd || "/home/student";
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
            <Link to={`/pathways/linux/${assignment.subtopicId}`} className="back-link">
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
              Linux Subtopic {assignment.subtopicNumber} · {assignment.subtopicTitle}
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
                <span>All commands execute safely in an isolated virtual Linux environment.</span>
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
              <Link to={`/pathways/linux/${assignment.subtopicId}`} className="btn-stop-action btn-stop-primary">
                Return to Subtopic {assignment.subtopicNumber}
              </Link>
            </div>
          </section>
        )}

        <main className="notebook-cells-stack" aria-label="Linux Assignment Execution Cells">
          {assignment.tasks.map((task, idx) => {
            const isCompleted = completedSet.has(task.id);
            const isPrevDone = idx === 0 || completedSet.has(assignment.tasks[idx - 1].id);
            const isLocked = !isCompleted && !isPrevDone;
            const isRunning = runningTaskId === task.id;

            const taskEntries = (progress?.terminalHistory || []).filter((h) => h.taskId === task.id);
            const hideBefore = hiddenOutputsBefore[task.id] || 0;
            const visibleOutputs = taskEntries.slice(hideBefore);
            const lastEntry = visibleOutputs[visibleOutputs.length - 1];
            const hasError =
              !isCompleted &&
              ((lastEntry && lastEntry.isError) ||
                editorFeedback[task.id]?.ok === false ||
                (task.type === "networking_quiz" && netFeedback?.ok === false));

            let cellStatus = "Not Run";
            let statusClass = "status-not-run";
            if (isLocked) { cellStatus = "Locked"; statusClass = "status-locked"; }
            else if (isRunning) { cellStatus = "Running"; statusClass = "status-running"; }
            else if (isCompleted) { cellStatus = "Completed"; statusClass = "status-completed"; }
            else if (hasError) { cellStatus = "Error"; statusClass = "status-error"; }

            const hintsShown = hintLevels[task.id] || 0;
            const availableHints = task.hints || [];
            const revealedSol = solutions[task.id];

            return (
              <section
                key={task.id}
                className={`colab-cell ${isCompleted ? "is-completed" : ""} ${isLocked ? "is-locked" : ""} ${hasError ? "is-error" : ""}`}
              >
                <div className="colab-cell-header">
                  <div className="colab-cell-title-group">
                    <span className="colab-cell-index">[{task.order}]</span>
                    <h2 className="colab-cell-title">{task.title}</h2>
                  </div>

                  <div className="colab-cell-status-group">
                    <span className={`colab-status-badge ${statusClass}`}>{cellStatus}</span>
                    {!isLocked && availableHints.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleShowNextHint(task.id, availableHints.length)}
                        disabled={hintsShown >= availableHints.length}
                        className="btn-colab-hint"
                      >
                        {hintsShown === 0 ? "Hint" : `Hint (${hintsShown}/${availableHints.length})`}
                      </button>
                    )}
                    {!isLocked && task.type === "terminal" && !revealedSol && (
                      <button
                        type="button"
                        onClick={() => handleRevealSolution(task.id)}
                        disabled={loadingSolutionTaskId === task.id}
                        className="btn-colab-solution"
                      >
                        {loadingSolutionTaskId === task.id ? "Loading..." : "Show Solution"}
                      </button>
                    )}
                  </div>
                </div>

                <div className="colab-cell-prompt">
                  {task.problem && <p className="colab-problem-text">{renderInlineCode(task.problem)}</p>}
                  <p className="colab-instruction-text">
                    <strong>Your task:</strong> {renderInlineCode(task.instruction)}
                  </p>
                </div>

                {hintsShown > 0 && (
                  <div className="colab-hints-box">
                    {availableHints.slice(0, hintsShown).map((h, hIdx) => (
                      <p key={hIdx} className="colab-hint-item">
                        <strong>Hint {hIdx + 1}:</strong> {renderInlineCode(h)}
                      </p>
                    ))}
                  </div>
                )}

                {revealedSol && Array.isArray(revealedSol.commands) && (
                  <div className="colab-solution-box">
                    <strong>Solution:</strong>
                    <pre><code>{revealedSol.commands.join("\n")}</code></pre>
                  </div>
                )}

                {isLocked ? (
                  <div className="colab-locked-notice">
                    Complete Cell [{task.order - 1}] first to unlock this task.
                  </div>
                ) : (
                  <>
                    {task.type === "terminal" && (
                      <form onSubmit={(e) => handleRunCell(e, task.id)} className="colab-code-cell-form">
                        <div className="colab-code-editor-row">
                          <span className="colab-prompt-prefix">student@cloudnova:{cwdDisplay}$</span>
                          <input
                            type="text"
                            value={cellInputs[task.id] || ""}
                            onChange={(e) => setCellInputs((prev) => ({ ...prev, [task.id]: e.target.value }))}
                            placeholder="Type your Linux command..."
                            className="colab-code-input"
                            aria-label={`Command input for ${task.title}`}
                            disabled={isRunning}
                            autoComplete="off"
                            spellCheck={false}
                          />
                          <button
                            type="submit"
                            disabled={isRunning || !(cellInputs[task.id] || "").trim()}
                            className="btn-colab-run"
                          >
                            {isRunning ? "Running..." : "▶ Run"}
                          </button>
                        </div>
                        <div className="colab-output-area">
                          <div className="colab-output-toolbar">
                            <span>Output</span>
                            {visibleOutputs.length > 0 && (
                              <button type="button" onClick={() => handleClearCellOutput(task.id)} className="btn-colab-clear-output">
                                Clear Output
                              </button>
                            )}
                          </div>
                          {visibleOutputs.length === 0 ? (
                            <div className="colab-output-placeholder">
                              {isCompleted ? "✓ Task completed" : "Output appears here after execution."}
                            </div>
                          ) : (
                            <div className="colab-output-entries">
                              {visibleOutputs.map((entry, eIdx) => (
                                <div key={eIdx} className="colab-output-entry">
                                  <div className="colab-output-cmd"><code>$ {entry.command}</code></div>
                                  <pre className={`colab-output-pre ${entry.isError ? "is-error" : ""}`}>{entry.output}</pre>
                                </div>
                              ))}
                              {isCompleted && <div className="colab-task-passed-note">✓ Task completed</div>}
                            </div>
                          )}
                        </div>
                      </form>
                    )}

                    {task.type === "editor" && (
                      <form onSubmit={(e) => handleSaveEditor(e, task)} className="colab-editor-cell-form">
                        <div className="colab-editor-filename">
                          Simulated {task.editorMode === "vim" ? "Vim" : "Nano"} Editor — <code>{task.targetFile}</code>
                        </div>
                        <textarea
                          value={editorBuffers[task.targetFile] || ""}
                          onChange={(e) => setEditorBuffers((prev) => ({ ...prev, [task.targetFile]: e.target.value }))}
                          rows={7}
                          className="simulated-editor-textarea"
                          spellCheck={false}
                        />
                        {task.editorMode === "vim" && (
                          <div className="pr-field" style={{ marginTop: "0.75rem" }}>
                            <label htmlFor={`vim-cmd-${task.id}`}>Vim Command Bar (e.g. :wq)</label>
                            <input
                              id={`vim-cmd-${task.id}`}
                              type="text"
                              value={vimCmdInput}
                              onChange={(e) => setVimCmdInput(e.target.value)}
                              placeholder="Type :wq to write and quit"
                            />
                          </div>
                        )}
                        <div className="colab-editor-actions">
                          <button type="submit" disabled={savingTaskId === task.id} className="btn-colab-run">
                            {savingTaskId === task.id
                              ? "Saving..."
                              : task.editorMode === "vim"
                              ? "Execute Vim Command"
                              : "Save & Exit (Ctrl+O, Ctrl+X)"}
                          </button>
                        </div>
                        {(editorFeedback[task.id] || isCompleted) && (
                          <div className={`simulated-feedback ${editorFeedback[task.id]?.ok === false ? "is-error" : "is-success"}`}>
                            {editorFeedback[task.id]?.message || "✓ File validated and saved"}
                          </div>
                        )}
                      </form>
                    )}

                    {task.type === "script" && (
                      <form onSubmit={(e) => handleRunScript(e, task)} className="colab-editor-cell-form">
                        <div className="colab-editor-filename">
                          Bash Script Editor — <code>{task.targetFile}</code>
                        </div>
                        <textarea
                          value={editorBuffers[task.targetFile] || ""}
                          onChange={(e) => setEditorBuffers((prev) => ({ ...prev, [task.targetFile]: e.target.value }))}
                          rows={8}
                          className="simulated-editor-textarea"
                          placeholder="#!/bin/bash"
                          spellCheck={false}
                        />
                        <div className="colab-editor-actions">
                          <button type="submit" disabled={savingTaskId === task.id} className="btn-colab-run">
                            {savingTaskId === task.id ? "Executing..." : `▶ Save & Run ${task.targetFile}`}
                          </button>
                        </div>
                        {(editorFeedback[task.id] || progress?.repoState?.scripts?.[task.targetFile]) && (
                          <div className={`simulated-feedback ${editorFeedback[task.id]?.ok === false ? "is-error" : "is-success"}`}>
                            {editorFeedback[task.id]?.message || "✓ Script validated"}
                            {(editorFeedback[task.id]?.output || progress?.repoState?.scripts?.[task.targetFile]?.output) && (
                              <pre className="colab-output-pre" style={{ marginTop: "0.5rem" }}>
                                {editorFeedback[task.id]?.output || progress?.repoState?.scripts?.[task.targetFile]?.output}
                              </pre>
                            )}
                          </div>
                        )}
                      </form>
                    )}

                    {task.type === "networking_quiz" && (
                      <form onSubmit={handleSubmitNetworking} className="colab-cicd-cell-form">
                        <div className="cicd-decisions-list">
                          {task.questions.map((q) => (
                            <fieldset key={q.id} className="cicd-decision-fieldset">
                              <legend>{q.prompt}</legend>
                              <div className="cicd-decision-options">
                                {q.options.map((opt, optIdx) => (
                                  <label key={optIdx} className="cicd-option-label">
                                    <input
                                      type="radio"
                                      name={q.id}
                                      checked={netAnswers[q.id] === optIdx}
                                      onChange={() => setNetAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                                    />
                                    <span>{opt}</span>
                                  </label>
                                ))}
                              </div>
                            </fieldset>
                          ))}
                        </div>
                        <div className="colab-editor-actions">
                          <button type="submit" disabled={submittingNet} className="btn-colab-run">
                            {submittingNet ? "Validating..." : "Validate Answers"}
                          </button>
                        </div>
                        {(netFeedback || isCompleted) && (
                          <div className={`simulated-feedback ${netFeedback?.ok === false ? "is-error" : "is-success"}`}>
                            {netFeedback?.message || "✓ All networking checks passed"}
                          </div>
                        )}
                      </form>
                    )}
                  </>
                )}
              </section>
            );
          })}
        </main>

        <footer className="notebook-criteria-footer">
          <h3>Completion Criteria</h3>
          <ul className="assignment-criteria-list">
            {assignment.completionCriteria.map((c, idx) => (
              <li key={idx}>{c}</li>
            ))}
          </ul>
        </footer>
      </div>
    </div>
  );
};

export default LinuxAssignmentPage;
