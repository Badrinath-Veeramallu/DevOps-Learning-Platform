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

export const GitAssignmentPage = () => {
  const { assignmentId } = useParams();

  const [loading, setLoading] = useState(true);
  const [lockedInfo, setLockedInfo] = useState(null);
  const [error, setError] = useState(null);
  const [assignment, setAssignment] = useState(null);
  const [progress, setProgress] = useState(null);

  // Per-cell terminal input & UI state keyed by taskId
  const [cellInputs, setCellInputs] = useState({});
  const [runningTaskId, setRunningTaskId] = useState(null);
  const [hiddenOutputsBefore, setHiddenOutputsBefore] = useState({});
  const [hintLevels, setHintLevels] = useState({});
  const [solutions, setSolutions] = useState({});
  const [loadingSolutionTaskId, setLoadingSolutionTaskId] = useState(null);

  // Per-cell editor buffers keyed by targetFile
  const [editorBuffers, setEditorBuffers] = useState({});
  const [editorFeedback, setEditorFeedback] = useState({});
  const [savingEditorFile, setSavingEditorFile] = useState(null);

  // Simulated GitHub PR state
  const [prSource, setPrSource] = useState("");
  const [prTarget, setPrTarget] = useState("main");
  const [prTitle, setPrTitle] = useState("");
  const [prDescription, setPrDescription] = useState("");
  const [prFeedback, setPrFeedback] = useState(null);
  const [submittingPr, setSubmittingPr] = useState(false);

  // CI/CD decisions state (Assignment 07)
  const [decisions, setDecisions] = useState({});
  const [decisionFeedback, setDecisionFeedback] = useState(null);
  const [submittingDecisions, setSubmittingDecisions] = useState(false);

  const [resetting, setResetting] = useState(false);

  const hydrateFromServer = useCallback((asgn, prog) => {
    const state = prog?.repoState || {};
    if (asgn?.id === "git-assignment-04") {
      setEditorBuffers({
        "server/routes/auth.js":
          state.resolvedFiles?.["server/routes/auth.js"] ||
          state.conflictFiles?.["server/routes/auth.js"] ||
          '<<<<<<< HEAD\nreturn res.status(401).json({\n  message: "Invalid credentials"\n});\n=======\nreturn res.status(400).json({\n  message: "Check your login details"\n});\n>>>>>>> feature/google-login',
      });
    } else if (asgn?.id === "git-assignment-06") {
      setEditorBuffers({
        "README.md": state.readmeContent || "# TaskFlow\n",
        ".gitignore": state.gitignoreContent || "",
      });
      if (state.pullRequest) {
        setPrSource(state.pullRequest.sourceBranch || "");
        setPrTarget(state.pullRequest.targetBranch || "main");
        setPrTitle(state.pullRequest.title || "");
        setPrDescription(state.pullRequest.description || "");
      }
    } else if (asgn?.id === "git-assignment-07") {
      if (state.pullRequest) {
        setPrSource(state.pullRequest.sourceBranch || "");
        setPrTarget(state.pullRequest.targetBranch || "main");
        setPrTitle(state.pullRequest.title || "");
        setPrDescription(state.pullRequest.description || "");
      }
      if (state.cicdDecisions) {
        setDecisions(state.cicdDecisions);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      setLockedInfo(null);
      try {
        const res = await assignmentsAPI.getGitAssignment(assignmentId);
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
      const res = await assignmentsAPI.runCommand(assignmentId, cmd, taskId);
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
    const totalForTask = (progress?.terminalHistory || []).filter(
      (h) => h.taskId === taskId
    ).length;
    setHiddenOutputsBefore((prev) => ({ ...prev, [taskId]: totalForTask }));
  };

  const handleShowNextHint = (taskId, totalHints) => {
    setHintLevels((prev) => {
      const curr = prev[taskId] || 0;
      const next = curr < totalHints ? curr + 1 : curr;
      return { ...prev, [taskId]: next };
    });
  };

  const handleRevealSolution = async (taskId) => {
    if (solutions[taskId] || loadingSolutionTaskId) return;
    setLoadingSolutionTaskId(taskId);
    try {
      const res = await assignmentsAPI.revealSolution(assignmentId, taskId);
      setSolutions((prev) => ({ ...prev, [taskId]: res }));
    } catch (err) {
      setError(err.message || "Unable to load solution.");
    } finally {
      setLoadingSolutionTaskId(null);
    }
  };

  const handleSaveEditorCell = async (e, taskId, filePath) => {
    e.preventDefault();
    if (!filePath || savingEditorFile) return;
    setSavingEditorFile(filePath);
    setEditorFeedback((prev) => ({ ...prev, [taskId]: null }));
    try {
      const res = await assignmentsAPI.submitEditor(
        assignmentId,
        filePath,
        editorBuffers[filePath] || ""
      );
      setProgress(res.progress);
      setEditorFeedback((prev) => ({
        ...prev,
        [taskId]: { ok: true, message: res.message },
      }));
    } catch (err) {
      setEditorFeedback((prev) => ({
        ...prev,
        [taskId]: { ok: false, message: err.message || "Validation failed." },
      }));
    } finally {
      setSavingEditorFile(null);
    }
  };

  const handleSubmitPR = async (e) => {
    e.preventDefault();
    if (submittingPr) return;
    setSubmittingPr(true);
    setPrFeedback(null);
    try {
      const res = await assignmentsAPI.submitPullRequest(assignmentId, {
        sourceBranch: prSource.trim(),
        targetBranch: prTarget.trim(),
        title: prTitle.trim(),
        description: prDescription.trim(),
      });
      setProgress(res.progress);
      setPrFeedback({ ok: true, message: res.message });
    } catch (err) {
      setPrFeedback({
        ok: false,
        message: err.message || "Pull request validation failed.",
      });
    } finally {
      setSubmittingPr(false);
    }
  };

  const handleSubmitDecisions = async (e) => {
    e.preventDefault();
    if (submittingDecisions) return;
    setSubmittingDecisions(true);
    setDecisionFeedback(null);
    try {
      const res = await assignmentsAPI.submitCicdDecisions(assignmentId, decisions);
      setProgress(res.progress);
      setDecisionFeedback({ ok: true, message: res.message });
    } catch (err) {
      setDecisionFeedback({
        ok: false,
        message: err.message || "Review your selections and try again.",
      });
    } finally {
      setSubmittingDecisions(false);
    }
  };

  const handleReset = async () => {
    if (resetting) return;
    setResetting(true);
    setCellInputs({});
    setHiddenOutputsBefore({});
    setHintLevels({});
    setSolutions({});
    setEditorFeedback({});
    setPrSource("");
    setPrTarget("main");
    setPrTitle("");
    setPrDescription("");
    setPrFeedback(null);
    setDecisions({});
    setDecisionFeedback(null);
    try {
      const res = await assignmentsAPI.resetAssignment(assignmentId);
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
            <p>Loading notebook assignment...</p>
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
            <Link to="/pathways/git" className="back-link">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              <span>Back to Git Pathway</span>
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
                  <Link to={`/pathways/git/${lockedInfo.subtopicId}`} className="btn-locked-action-primary">
                    Go to Git Subtopic
                  </Link>
                )}
                <Link to="/pathways/git" className="btn-locked-action-secondary">
                  Return to Git Pathway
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
          <Link to="/pathways/git" className="back-link">
            <span>Back to Git Pathway</span>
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
  const cwdDisplay = progress?.repoState?.cwd || "taskflow";
  const overallStatusLabel = isAssignmentCompleted
    ? "Completed"
    : progress?.status === "in_progress"
    ? "In Progress"
    : "Not Started";

  return (
    <div className="notebook-page-wrapper">
      <div className="notebook-page-container">
        {/* Notebook Header */}
        <header className="notebook-header-card">
          <div className="notebook-header-top">
            <Link to={`/pathways/git/${assignment.subtopicId}`} className="back-link">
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
                  isAssignmentCompleted
                    ? "pill-completed"
                    : progress?.status === "in_progress"
                    ? "pill-current"
                    : ""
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
              Git Subtopic {assignment.subtopicNumber} · {assignment.subtopicTitle}
            </span>
          </div>

          <h1 className="notebook-title">{assignment.title}</h1>

          <div className="notebook-intro-grid">
            <div className="notebook-intro-block">
              <h3>Scenario</h3>
              {assignment.scenario.split("\n\n").map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
            <div className="notebook-intro-block">
              <h3>Objective &amp; Environment</h3>
              <p>{assignment.objective}</p>
              <div className="notebook-env-bar">
                <span>Working directory: <code>{cwdDisplay}</code></span>
                <span>Execute one command per cell in sequential order.</span>
              </div>
            </div>
          </div>
        </header>

        {/* Completion Banner (no scores, grades, marks, or percentages) */}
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
              <Link to={`/pathways/git/${assignment.subtopicId}`} className="btn-stop-action btn-stop-primary">
                Return to Subtopic {assignment.subtopicNumber}
              </Link>
            </div>
          </section>
        )}

        {/* Main Practice Area: Vertical Colab-Style Cells */}
        <main className="notebook-cells-stack" aria-label="Assignment Execution Cells">
          {assignment.tasks.map((task, idx) => {
            const isCompleted = completedSet.has(task.id);
            const isPrevDone = idx === 0 || completedSet.has(assignment.tasks[idx - 1].id);
            const isLocked = !isCompleted && !isPrevDone;
            const isRunning = runningTaskId === task.id;

            const taskEntries = (progress?.terminalHistory || []).filter(
              (h) => h.taskId === task.id
            );
            const hideBefore = hiddenOutputsBefore[task.id] || 0;
            const visibleOutputs = taskEntries.slice(hideBefore);
            const lastEntry = visibleOutputs[visibleOutputs.length - 1];
            const hasError =
              !isCompleted &&
              ((lastEntry && lastEntry.isError) ||
                editorFeedback[task.id]?.ok === false ||
                (task.type === "pull_request" && prFeedback?.ok === false) ||
                (task.type === "cicd_decisions" && decisionFeedback?.ok === false));

            let cellStatus = "Not Run";
            let statusClass = "status-not-run";
            if (isLocked) {
              cellStatus = "Locked";
              statusClass = "status-locked";
            } else if (isRunning) {
              cellStatus = "Running";
              statusClass = "status-running";
            } else if (isCompleted) {
              cellStatus = "Completed";
              statusClass = "status-completed";
            } else if (hasError) {
              cellStatus = "Error";
              statusClass = "status-error";
            }

            const hintsShown = hintLevels[task.id] || 0;
            const availableHints = task.hints || [];
            const revealedSol = solutions[task.id];

            return (
              <section
                key={task.id}
                className={`colab-cell ${isCompleted ? "is-completed" : ""} ${
                  isLocked ? "is-locked" : ""
                } ${hasError ? "is-error" : ""}`}
                aria-label={task.title}
              >
                {/* Cell Header */}
                <div className="colab-cell-header">
                  <div className="colab-cell-title-group">
                    <span className="colab-cell-index">[{task.order}]</span>
                    <h2 className="colab-cell-title">{task.title}</h2>
                  </div>

                  <div className="colab-cell-status-group">
                    <span className={`colab-status-badge ${statusClass}`}>
                      {cellStatus}
                    </span>
                    {!isLocked && availableHints.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleShowNextHint(task.id, availableHints.length)}
                        disabled={hintsShown >= availableHints.length}
                        className="btn-colab-hint"
                      >
                        {hintsShown === 0
                          ? "Hint"
                          : hintsShown < availableHints.length
                          ? `Next Hint (${hintsShown}/${availableHints.length})`
                          : `Hints (${hintsShown}/${availableHints.length})`}
                      </button>
                    )}
                    {!isLocked && (task.type === "terminal" || task.type === "pull_request") && !revealedSol && (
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

                {/* Problem & Task Instruction (Answer-free) */}
                <div className="colab-cell-prompt">
                  {task.problem && <p className="colab-problem-text">{renderInlineCode(task.problem)}</p>}
                  <p className="colab-instruction-text">
                    <strong>Your task:</strong> {renderInlineCode(task.instruction)}
                  </p>
                </div>

                {/* Progressive Hints */}
                {hintsShown > 0 && (
                  <div className="colab-hints-box">
                    {availableHints.slice(0, hintsShown).map((h, hIdx) => (
                      <p key={hIdx} className="colab-hint-item">
                        <strong>Hint {hIdx + 1}:</strong> {renderInlineCode(h)}
                      </p>
                    ))}
                  </div>
                )}

                {/* Deliberately Requested Solution */}
                {revealedSol && (
                  <div className="colab-solution-box">
                    <strong>Solution:</strong>
                    {Array.isArray(revealedSol.commands) && (
                      <pre><code>{revealedSol.commands.join("\n")}</code></pre>
                    )}
                    {revealedSol.expectedPR && (
                      <p>
                        Source: <code>{revealedSol.expectedPR.sourceBranch}</code> → Target:{" "}
                        <code>{revealedSol.expectedPR.targetBranch}</code> · Title:{" "}
                        <code>{revealedSol.expectedPR.title}</code>
                      </p>
                    )}
                  </div>
                )}

                {/* Locked Cell Notice */}
                {isLocked ? (
                  <div className="colab-locked-notice">
                    Complete Cell [{task.order - 1}] first to unlock this task.
                  </div>
                ) : (
                  <>
                    {/* Type A: Terminal Code Cell */}
                    {task.type === "terminal" && (
                      <form onSubmit={(e) => handleRunCell(e, task.id)} className="colab-code-cell-form">
                        <div className="colab-code-editor-row">
                          <span className="colab-prompt-prefix">{cwdDisplay} $</span>
                          <input
                            type="text"
                            value={cellInputs[task.id] || ""}
                            onChange={(e) =>
                              setCellInputs((prev) => ({
                                ...prev,
                                [task.id]: e.target.value,
                              }))
                            }
                            placeholder="Type your Git command..."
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

                        {/* Cell Output Area */}
                        <div className="colab-output-area">
                          <div className="colab-output-toolbar">
                            <span>Output</span>
                            {visibleOutputs.length > 0 && (
                              <button
                                type="button"
                                onClick={() => handleClearCellOutput(task.id)}
                                className="btn-colab-clear-output"
                              >
                                Clear Output
                              </button>
                            )}
                          </div>
                          {visibleOutputs.length === 0 ? (
                            <div className="colab-output-placeholder">
                              {isCompleted
                                ? "✓ Task completed"
                                : "Output appears here after execution."}
                            </div>
                          ) : (
                            <div className="colab-output-entries">
                              {visibleOutputs.map((entry, eIdx) => (
                                <div key={eIdx} className="colab-output-entry">
                                  <div className="colab-output-cmd">
                                    <code>$ {entry.command}</code>
                                  </div>
                                  <pre className={`colab-output-pre ${entry.isError ? "is-error" : ""}`}>
                                    {entry.output}
                                  </pre>
                                </div>
                              ))}
                              {isCompleted && (
                                <div className="colab-task-passed-note">✓ Task completed</div>
                              )}
                            </div>
                          )}
                        </div>
                      </form>
                    )}

                    {/* Type B: File Editor Cell */}
                    {task.type === "editor" && (
                      <form
                        onSubmit={(e) => handleSaveEditorCell(e, task.id, task.targetFile)}
                        className="colab-editor-cell-form"
                      >
                        <div className="colab-editor-filename">
                          File: <code>{task.targetFile}</code>
                        </div>
                        <textarea
                          value={editorBuffers[task.targetFile] || ""}
                          onChange={(e) =>
                            setEditorBuffers((prev) => ({
                              ...prev,
                              [task.targetFile]: e.target.value,
                            }))
                          }
                          rows={10}
                          className="simulated-editor-textarea"
                          aria-label={`Editor for ${task.targetFile}`}
                          spellCheck={false}
                        />
                        <div className="colab-editor-actions">
                          <button
                            type="submit"
                            disabled={savingEditorFile === task.targetFile}
                            className="btn-colab-run"
                          >
                            {savingEditorFile === task.targetFile
                              ? "Validating..."
                              : `Save & Validate ${task.targetFile}`}
                          </button>
                        </div>
                        {(editorFeedback[task.id] || isCompleted) && (
                          <div
                            className={`simulated-feedback ${
                              editorFeedback[task.id]?.ok === false ? "is-error" : "is-success"
                            }`}
                          >
                            {editorFeedback[task.id]?.message || "✓ File validated and task completed"}
                          </div>
                        )}
                      </form>
                    )}

                    {/* Type C: Simulated GitHub Pull Request Cell */}
                    {task.type === "pull_request" && (
                      <form onSubmit={handleSubmitPR} className="colab-pr-cell-form">
                        <div className="pr-branch-row">
                          <div className="pr-field">
                            <label htmlFor={`pr-src-${task.id}`}>Source Branch</label>
                            <input
                              id={`pr-src-${task.id}`}
                              type="text"
                              value={prSource}
                              onChange={(e) => setPrSource(e.target.value)}
                              placeholder="Enter source branch"
                              required
                            />
                          </div>
                          <div className="pr-field">
                            <label htmlFor={`pr-tgt-${task.id}`}>Target Branch</label>
                            <input
                              id={`pr-tgt-${task.id}`}
                              type="text"
                              value={prTarget}
                              onChange={(e) => setPrTarget(e.target.value)}
                              placeholder="Enter target branch"
                              required
                            />
                          </div>
                        </div>
                        <div className="pr-field">
                          <label htmlFor={`pr-ttl-${task.id}`}>Pull Request Title</label>
                          <input
                            id={`pr-ttl-${task.id}`}
                            type="text"
                            value={prTitle}
                            onChange={(e) => setPrTitle(e.target.value)}
                            placeholder="Enter pull request title"
                            required
                          />
                        </div>
                        <div className="pr-field">
                          <label htmlFor={`pr-dsc-${task.id}`}>Description</label>
                          <textarea
                            id={`pr-dsc-${task.id}`}
                            rows={3}
                            value={prDescription}
                            onChange={(e) => setPrDescription(e.target.value)}
                            placeholder="Explain what was added, why it is needed, and how it was tested..."
                            required
                          />
                        </div>
                        <div className="colab-editor-actions">
                          <button
                            type="submit"
                            disabled={submittingPr}
                            className="btn-colab-run"
                          >
                            {submittingPr ? "Creating PR..." : "Create Pull Request"}
                          </button>
                        </div>
                        {(prFeedback || isCompleted) && (
                          <div
                            className={`simulated-feedback ${
                              prFeedback?.ok === false ? "is-error" : "is-success"
                            }`}
                          >
                            {prFeedback?.message || "✓ Pull Request created and validated"}
                          </div>
                        )}
                      </form>
                    )}

                    {/* Type D: CI/CD Pipeline & Decision Cell */}
                    {task.type === "cicd_decisions" && (
                      <form onSubmit={handleSubmitDecisions} className="colab-cicd-cell-form">
                        <ol className="simulated-pipeline-steps">
                          <li><strong>1. Pull request opened</strong> — <code>feature/task-filtering → main</code></li>
                          <li><strong>2. CI workflow runs</strong> — Install dependencies ✓ · Run tests ✓ · Build frontend and backend ✓</li>
                          <li><strong>3. Code review and approval</strong> — Teammate review</li>
                          <li><strong>4. Merge into main</strong></li>
                          <li><strong>5. Deployment workflow</strong> — Staging / Manual production approval</li>
                        </ol>

                        <div className="cicd-decisions-list">
                          {task.decisions.map((d) => (
                            <fieldset key={d.id} className="cicd-decision-fieldset">
                              <legend>{d.label}</legend>
                              <p className="cicd-decision-prompt">{d.prompt}</p>
                              <div className="cicd-decision-options">
                                {d.options.map((opt, optIdx) => (
                                  <label key={optIdx} className="cicd-option-label">
                                    <input
                                      type="radio"
                                      name={d.id}
                                      checked={decisions[d.id] === optIdx}
                                      onChange={() =>
                                        setDecisions((prev) => ({ ...prev, [d.id]: optIdx }))
                                      }
                                    />
                                    <span>{opt}</span>
                                  </label>
                                ))}
                              </div>
                            </fieldset>
                          ))}
                        </div>

                        <div className="colab-editor-actions">
                          <button
                            type="submit"
                            disabled={submittingDecisions}
                            className="btn-colab-run"
                          >
                            {submittingDecisions ? "Validating..." : "Validate CI/CD Decisions"}
                          </button>
                        </div>

                        {(decisionFeedback || isCompleted) && (
                          <div
                            className={`simulated-feedback ${
                              decisionFeedback?.ok === false ? "is-error" : "is-success"
                            }`}
                          >
                            {decisionFeedback?.message || "✓ All CI/CD workflow decisions validated"}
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

        {/* Completion Criteria Footer */}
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

export default GitAssignmentPage;
