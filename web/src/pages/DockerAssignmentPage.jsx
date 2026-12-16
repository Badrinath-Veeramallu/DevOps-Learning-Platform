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
  renderInlineCode,
} from "../components/assignments";

export const DockerAssignmentPage = () => {
  const { assignmentId } = useParams();

  const [loading, setLoading] = useState(true);
  const [lockedInfo, setLockedInfo] = useState(null);
  const [error, setError] = useState(null);
  const [assignment, setAssignment] = useState(null);
  const [progress, setProgress] = useState(null);

  const [activeTaskId, setActiveTaskId] = useState("task-1");
  const [showResetModal, setShowResetModal] = useState(false);

  const [cellInputs, setCellInputs] = useState({});
  const [runningTaskId, setRunningTaskId] = useState(null);
  const [hiddenOutputsBefore, setHiddenOutputsBefore] = useState({});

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

  const leftPanelRef = useRef(null);
  const rightPanelRef = useRef(null);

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
        const res = await assignmentsAPI.getAssignment("docker", assignmentId);
        if (!active) return;
        setAssignment(res.assignment);
        setProgress(res.progress);
        setActiveTaskId(
          res.progress?.currentTaskId || res.assignment?.tasks?.[0]?.id || "task-1"
        );
        hydrateFromServer(res.progress);
      } catch (err) {
        if (!active) return;
        if (err.status === 403 && err.data?.isLocked) {
          setLockedInfo(err.data);
        } else {
          setError(formatAssignmentError(err, { pathwayId: "docker", assignmentId }));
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
    const count = (progress?.terminalHistory || []).filter(
      (h) => h.taskId === taskId
    ).length;
    setHiddenOutputsBefore((prev) => ({ ...prev, [taskId]: count }));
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
      setEditorFeedback((prev) => ({
        ...prev,
        [task.id]: { ok: true, message: res.message },
      }));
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
        [task.id]: {
          ok: false,
          message: "Please select an option before submitting.",
        },
      }));
      return;
    }
    setSubmittingKnowledgeTaskId(task.id);
    setKnowledgeFeedback((prev) => ({ ...prev, [task.id]: null }));
    try {
      const res = await assignmentsAPI.submitDockerKnowledge(
        assignmentId,
        task.id,
        selected
      );
      setProgress(res.progress);
      setKnowledgeFeedback((prev) => ({
        ...prev,
        [task.id]: { ok: true, message: res.message },
      }));
    } catch (err) {
      setKnowledgeFeedback((prev) => ({
        ...prev,
        [task.id]: {
          ok: false,
          message: err.message || "Incorrect answer. Please try again.",
        },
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
      setConfirmFeedback((prev) => ({
        ...prev,
        [task.id]: { ok: true, message: res.message },
      }));
    } catch (err) {
      setConfirmFeedback((prev) => ({
        ...prev,
        [task.id]: {
          ok: false,
          message: err.message || "Please confirm to continue.",
        },
      }));
    } finally {
      setSubmittingConfirmTaskId(null);
    }
  };

  const handleConfirmReset = async () => {
    if (resetting) return;
    setResetting(true);
    setCellInputs({});
    setHiddenOutputsBefore({});
    setEditorBuffers({});
    setEditorFeedback({});
    setKnowledgeSelections({});
    setKnowledgeFeedback({});
    setConfirmChecks({});
    setConfirmFeedback({});
    try {
      const res = await assignmentsAPI.resetDockerAssignment(assignmentId);
      setProgress(res.progress);
      setActiveTaskId(assignment?.tasks?.[0]?.id || "task-1");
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
            <p>Loading Docker assignment...</p>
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
  const cwdDisplay = progress?.repoState?.cwd || "~";

  const leftPanel = (
    <AssignmentInstructionsPanel
      pathwayLabel="Docker"
      pathwayBackUrl="/pathways/docker"
      subtopicBackUrl={`/pathways/docker/${assignment.subtopicId}`}
      assignment={assignment}
      completedSet={completedSet}
      status={progress?.status}
      activeTaskId={activeTaskId}
      onSelectTask={handleSelectTask}
      onRequestReset={() => setShowResetModal(true)}
      resetting={resetting}
      environmentNote={`Current directory: ${cwdDisplay}. All cells share the same isolated virtual Docker environment.`}
      panelRef={leftPanelRef}
    />
  );

  const rightPanel = (
    <AssignmentTerminalPanel
      terminalTitle={`Docker Terminal — ${assignment.shortTitle}`}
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
        else if (
          isRunning ||
          taskEntries.length > 0 ||
          editorFeedback[task.id] ||
          knowledgeFeedback[task.id] ||
          confirmFeedback[task.id]
        ) {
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
                    placeholder="Enter command here..."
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
                onSubmit={(e) => handleSaveEditor(e, task)}
                className="colab-editor-cell-form"
              >
                <label className="colab-editor-label" htmlFor={`editor-${task.id}`}>
                  File: <code>{task.targetFile}</code>
                </label>
                <textarea
                  id={`editor-${task.id}`}
                  value={editorBuffers[task.targetFile] || ""}
                  onChange={(e) =>
                    setEditorBuffers((prev) => ({
                      ...prev,
                      [task.targetFile]: e.target.value,
                    }))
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
                        setEditorBuffers((prev) => ({
                          ...prev,
                          [task.secondaryFile]: e.target.value,
                        }))
                      }
                      rows={6}
                      className="colab-editor-textarea"
                      placeholder={`Write contents for ${task.secondaryFile}...`}
                      spellCheck={false}
                    />
                  </>
                )}

                <div className="colab-editor-actions">
                  <button
                    type="submit"
                    disabled={savingTaskId === task.id}
                    className="btn-colab-run"
                  >
                    {savingTaskId === task.id
                      ? "Validating..."
                      : "Execute & Validate"}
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

            {task.type === "knowledge" && (
              <form
                onSubmit={(e) => handleSubmitKnowledge(e, task)}
                className="colab-editor-cell-form"
              >
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.5rem",
                    marginBottom: "0.75rem",
                  }}
                >
                  {(task.options || []).map((opt, oIdx) => (
                    <label
                      key={oIdx}
                      className={`split-knowledge-option ${
                        knowledgeSelections[task.id] === oIdx ? "is-selected" : ""
                      }`}
                    >
                      <input
                        type="radio"
                        name={`knowledge-${task.id}`}
                        checked={knowledgeSelections[task.id] === oIdx}
                        onChange={() =>
                          setKnowledgeSelections((prev) => ({
                            ...prev,
                            [task.id]: oIdx,
                          }))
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
                  {submittingKnowledgeTaskId === task.id
                    ? "Checking..."
                    : "Execute Check"}
                </button>
                {(knowledgeFeedback[task.id] || isCompleted) && (
                  <div
                    className={
                      knowledgeFeedback[task.id]?.ok === false
                        ? "colab-feedback-err"
                        : "colab-feedback-ok"
                    }
                  >
                    {knowledgeFeedback[task.id]?.message ||
                      "✓ Answer validated and task completed"}
                  </div>
                )}
              </form>
            )}

            {task.type === "confirm" && (
              <form
                onSubmit={(e) => handleSubmitConfirm(e, task)}
                className="colab-editor-cell-form"
              >
                {task.externalUrl && (
                  <p style={{ marginBottom: "0.5rem", fontSize: "0.83rem", color: "#cbd5e1" }}>
                    External resource:{" "}
                    <a
                      href={task.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="split-confirm-link"
                    >
                      {task.externalUrl}
                    </a>
                  </p>
                )}
                <label className="split-confirm-label">
                  <input
                    type="checkbox"
                    checked={Boolean(confirmChecks[task.id])}
                    onChange={(e) =>
                      setConfirmChecks((prev) => ({
                        ...prev,
                        [task.id]: e.target.checked,
                      }))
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
                {(confirmFeedback[task.id] || isCompleted) && (
                  <div
                    className={
                      confirmFeedback[task.id]?.ok === false
                        ? "colab-feedback-err"
                        : "colab-feedback-ok"
                    }
                  >
                    {confirmFeedback[task.id]?.message ||
                      "✓ Confirmation recorded"}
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
      mobileRightLabel="Docker Terminal & Cells"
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

export default DockerAssignmentPage;
