import React, { useState, useEffect, useCallback, useRef } from "react";
import { useParams, Link } from "react-router-dom";
import { assignmentsAPI, formatAssignmentError } from "../services/api";
import {
  AssignmentSplitLayout,
  AssignmentInstructionsPanel,
  AssignmentTerminalPanel,
  AssignmentTaskCell,
  AssignmentCellOutput,
  AssignmentResetModal,
} from "../components/assignments";

export const GitAssignmentPage = () => {
  const { assignmentId } = useParams();

  const [loading, setLoading] = useState(true);
  const [lockedInfo, setLockedInfo] = useState(null);
  const [error, setError] = useState(null);
  const [assignment, setAssignment] = useState(null);
  const [progress, setProgress] = useState(null);

  const [activeTaskId, setActiveTaskId] = useState("task-1");
  const [showResetModal, setShowResetModal] = useState(false);

  // Per-cell terminal input & UI state keyed by taskId
  const [cellInputs, setCellInputs] = useState({});
  const [runningTaskId, setRunningTaskId] = useState(null);
  const [hiddenOutputsBefore, setHiddenOutputsBefore] = useState({});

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

  const leftPanelRef = useRef(null);
  const rightPanelRef = useRef(null);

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
        const res = await assignmentsAPI.getAssignment("git", assignmentId);
        if (!active) return;
        setAssignment(res.assignment);
        setProgress(res.progress);
        setActiveTaskId(
          res.progress?.currentTaskId || res.assignment?.tasks?.[0]?.id || "task-1"
        );
        hydrateFromServer(res.assignment, res.progress);
      } catch (err) {
        if (!active) return;
        if (err.status === 403 && err.data?.isLocked) {
          setLockedInfo(err.data);
        } else {
          setError(formatAssignmentError(err, { pathwayId: "git", assignmentId }));
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [assignmentId, hydrateFromServer]);

  const handleSelectTask = (taskId) => {
    setActiveTaskId(taskId);
    const el = document.getElementById(`cell-${taskId}`);
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const handleRunCell = async (e, taskId) => {
    e.preventDefault();
    const cmd = (cellInputs[taskId] || "").trim();
    if (!cmd || runningTaskId) return;

    setRunningTaskId(taskId);
    setActiveTaskId(taskId);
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

  const handleConfirmReset = async () => {
    if (resetting) return;
    setResetting(true);
    setCellInputs({});
    setHiddenOutputsBefore({});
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
      setActiveTaskId(assignment?.tasks?.[0]?.id || "task-1");
      hydrateFromServer(assignment, res.progress);
      setShowResetModal(false);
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
            <p>Loading Git assignment...</p>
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
  const cwdDisplay = progress?.repoState?.cwd || "taskflow";

  const leftPanel = (
    <AssignmentInstructionsPanel
      pathwayLabel="Git"
      pathwayBackUrl="/pathways/git"
      subtopicBackUrl={`/pathways/git/${assignment.subtopicId}`}
      assignment={assignment}
      completedSet={completedSet}
      status={progress?.status}
      activeTaskId={activeTaskId}
      onSelectTask={handleSelectTask}
      onRequestReset={() => setShowResetModal(true)}
      resetting={resetting}
      environmentNote={`Working directory: ${cwdDisplay}. All cells share the same virtual Git repository.`}
      panelRef={leftPanelRef}
    />
  );

  const rightPanel = (
    <AssignmentTerminalPanel
      terminalTitle={`Git Terminal — ${assignment.shortTitle}`}
      cwdDisplay={cwdDisplay}
      completedCount={completedSet.size}
      totalTasks={assignment.tasks.length}
      panelRef={rightPanelRef}
    >
      {assignment.tasks.map((task) => {
        const isCompleted = completedSet.has(task.id);
        const isRunning = runningTaskId === task.id;
        const taskEntries = (progress?.terminalHistory || []).filter(
          (h) => h.taskId === task.id
        );
        const hideBefore = hiddenOutputsBefore[task.id] || 0;
        const visibleOutputs = taskEntries.slice(hideBefore);

        let cellStatus = "Not Started";
        if (isCompleted) cellStatus = "Completed";
        else if (isRunning || taskEntries.length > 0 || editorFeedback[task.id]) {
          cellStatus = "In Progress";
        }

        return (
          <AssignmentTaskCell
            key={task.id}
            id={`cell-${task.id}`}
            order={task.order}
            status={cellStatus}
            isActive={activeTaskId === task.id}
            onFocusCell={() => setActiveTaskId(task.id)}
          >
            {task.type === "terminal" && (
              <form
                onSubmit={(e) => handleRunCell(e, task.id)}
                className="colab-code-cell-form"
              >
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
                    {isRunning ? "Running..." : "Execute"}
                  </button>
                </div>

                <AssignmentCellOutput
                  outputs={visibleOutputs}
                  isCompleted={isCompleted}
                  promptPrefix={`${cwdDisplay} $`}
                  onClear={() => handleClearCellOutput(task.id)}
                />
              </form>
            )}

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
                  rows={8}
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
                      : `Execute & Validate ${task.targetFile}`}
                  </button>
                </div>
                {(editorFeedback[task.id] || isCompleted) && (
                  <div
                    className={
                      editorFeedback[task.id]?.ok === false
                        ? "colab-feedback-err"
                        : "colab-feedback-ok"
                    }
                  >
                    {editorFeedback[task.id]?.message ||
                      "✓ File validated and task completed"}
                  </div>
                )}
              </form>
            )}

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
                    className={
                      prFeedback?.ok === false
                        ? "colab-feedback-err"
                        : "colab-feedback-ok"
                    }
                  >
                    {prFeedback?.message ||
                      "✓ Pull Request created and validated"}
                  </div>
                )}
              </form>
            )}

            {task.type === "cicd_decisions" && (
              <form
                onSubmit={handleSubmitDecisions}
                className="colab-cicd-cell-form"
              >
                <ol className="simulated-pipeline-steps">
                  <li>
                    <strong>1. Pull request opened</strong> —{" "}
                    <code>feature/task-filtering → main</code>
                  </li>
                  <li>
                    <strong>2. CI workflow runs</strong> — Install dependencies ✓
                    · Run tests ✓ · Build frontend and backend ✓
                  </li>
                  <li>
                    <strong>3. Code review and approval</strong> — Teammate
                    review
                  </li>
                  <li>
                    <strong>4. Merge into main</strong>
                  </li>
                  <li>
                    <strong>5. Deployment workflow</strong> — Staging / Manual
                    production approval
                  </li>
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
                                setDecisions((prev) => ({
                                  ...prev,
                                  [d.id]: optIdx,
                                }))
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
                    {submittingDecisions
                      ? "Validating..."
                      : "Validate CI/CD Decisions"}
                  </button>
                </div>

                {(decisionFeedback || isCompleted) && (
                  <div
                    className={
                      decisionFeedback?.ok === false
                        ? "colab-feedback-err"
                        : "colab-feedback-ok"
                    }
                  >
                    {decisionFeedback?.message ||
                      "✓ All CI/CD workflow decisions validated"}
                  </div>
                )}
              </form>
            )}
          </AssignmentTaskCell>
        );
      })}
    </AssignmentTerminalPanel>
  );

  return (
    <AssignmentSplitLayout
      leftPanel={leftPanel}
      rightPanel={rightPanel}
      mobileLeftLabel="Instructions"
      mobileRightLabel="Git Terminal & Cells"
      leftRef={leftPanelRef}
      rightRef={rightPanelRef}
      modal={
        <AssignmentResetModal
          isOpen={showResetModal}
          assignmentTitle={assignment.title}
          resetting={resetting}
          onConfirm={handleConfirmReset}
          onCancel={() => setShowResetModal(false)}
        />
      }
    />
  );
};

export default GitAssignmentPage;
