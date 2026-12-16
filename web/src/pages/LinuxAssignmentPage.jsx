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

export const LinuxAssignmentPage = () => {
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

  const leftPanelRef = useRef(null);
  const rightPanelRef = useRef(null);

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
        const res = await assignmentsAPI.getAssignment("linux", assignmentId);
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
          setError(formatAssignmentError(err, { pathwayId: "linux", assignmentId }));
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
    const count = (progress?.terminalHistory || []).filter(
      (h) => h.taskId === taskId
    ).length;
    setHiddenOutputsBefore((prev) => ({ ...prev, [taskId]: count }));
  };

  const handleSaveEditor = async (e, task) => {
    e.preventDefault();
    if (savingTaskId) return;
    if (
      task.editorMode === "vim" &&
      vimCmdInput.trim() !== ":wq" &&
      vimCmdInput.trim() !== ":x"
    ) {
      setEditorFeedback((prev) => ({
        ...prev,
        [task.id]: {
          ok: false,
          message: "Type :wq in the Vim command bar to write and quit.",
        },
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
      setEditorFeedback((prev) => ({
        ...prev,
        [task.id]: { ok: true, message: res.message },
      }));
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
        [task.id]: {
          ok: false,
          message: err.message || "Script validation failed.",
        },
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
      const res = await assignmentsAPI.submitLinuxNetworking(
        assignmentId,
        netAnswers
      );
      setProgress(res.progress);
      setNetFeedback({ ok: true, message: res.message });
    } catch (err) {
      setNetFeedback({
        ok: false,
        message: err.message || "Please review your answers.",
      });
    } finally {
      setSubmittingNet(false);
    }
  };

  const handleConfirmReset = async () => {
    if (resetting) return;
    setResetting(true);
    setCellInputs({});
    setHiddenOutputsBefore({});
    setEditorBuffers({});
    setEditorFeedback({});
    setVimCmdInput("");
    setNetAnswers({});
    setNetFeedback(null);
    try {
      const res = await assignmentsAPI.resetLinuxAssignment(assignmentId);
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
            <p>Loading Linux assignment...</p>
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
  const cwdDisplay = progress?.repoState?.cwd || "/home/student";

  const leftPanel = (
    <AssignmentInstructionsPanel
      pathwayLabel="Linux"
      pathwayBackUrl="/pathways/linux"
      subtopicBackUrl={`/pathways/linux/${assignment.subtopicId}`}
      assignment={assignment}
      completedSet={completedSet}
      status={progress?.status}
      activeTaskId={activeTaskId}
      onSelectTask={handleSelectTask}
      onRequestReset={() => setShowResetModal(true)}
      resetting={resetting}
      environmentNote={`Current directory: ${cwdDisplay}. All cells share the same isolated virtual Linux environment.`}
      panelRef={leftPanelRef}
    />
  );

  const rightPanel = (
    <AssignmentTerminalPanel
      terminalTitle={`Linux Terminal — ${assignment.shortTitle}`}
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
                  <span className="colab-prompt-prefix">
                    student@cloudnova:{cwdDisplay}$
                  </span>
                  <input
                    type="text"
                    value={cellInputs[task.id] || ""}
                    onChange={(e) =>
                      setCellInputs((prev) => ({
                        ...prev,
                        [task.id]: e.target.value,
                      }))
                    }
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
                    {isRunning ? "Running..." : "Execute"}
                  </button>
                </div>

                <AssignmentCellOutput
                  outputs={visibleOutputs}
                  isCompleted={isCompleted}
                  promptPrefix={`student@cloudnova:${cwdDisplay}$`}
                  onClear={() => handleClearCellOutput(task.id)}
                />
              </form>
            )}

            {task.type === "editor" && (
              <form
                onSubmit={(e) => handleSaveEditor(e, task)}
                className="colab-editor-cell-form"
              >
                <div className="colab-editor-filename">
                  Simulated {task.editorMode === "vim" ? "Vim" : "Nano"} Editor —{" "}
                  <code>{task.targetFile}</code>
                </div>
                <textarea
                  value={editorBuffers[task.targetFile] || ""}
                  onChange={(e) =>
                    setEditorBuffers((prev) => ({
                      ...prev,
                      [task.targetFile]: e.target.value,
                    }))
                  }
                  rows={7}
                  className="simulated-editor-textarea"
                  spellCheck={false}
                />
                {task.editorMode === "vim" && (
                  <div className="pr-field" style={{ marginTop: "0.65rem" }}>
                    <label htmlFor={`vim-cmd-${task.id}`}>
                      Vim Command Bar (e.g. :wq)
                    </label>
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
                  <button
                    type="submit"
                    disabled={savingTaskId === task.id}
                    className="btn-colab-run"
                  >
                    {savingTaskId === task.id
                      ? "Saving..."
                      : task.editorMode === "vim"
                      ? "Execute Vim Command"
                      : "Save & Exit (Ctrl+O, Ctrl+X)"}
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
                      "✓ File validated and saved"}
                  </div>
                )}
              </form>
            )}

            {task.type === "script" && (
              <form
                onSubmit={(e) => handleRunScript(e, task)}
                className="colab-editor-cell-form"
              >
                <div className="colab-editor-filename">
                  Bash Script Editor — <code>{task.targetFile}</code>
                </div>
                <textarea
                  value={editorBuffers[task.targetFile] || ""}
                  onChange={(e) =>
                    setEditorBuffers((prev) => ({
                      ...prev,
                      [task.targetFile]: e.target.value,
                    }))
                  }
                  rows={7}
                  className="simulated-editor-textarea"
                  placeholder="#!/bin/bash"
                  spellCheck={false}
                />
                <div className="colab-editor-actions">
                  <button
                    type="submit"
                    disabled={savingTaskId === task.id}
                    className="btn-colab-run"
                  >
                    {savingTaskId === task.id
                      ? "Executing..."
                      : `Execute ${task.targetFile}`}
                  </button>
                </div>
                {(editorFeedback[task.id] ||
                  progress?.repoState?.scripts?.[task.targetFile]) && (
                  <div
                    className={
                      editorFeedback[task.id]?.ok === false
                        ? "colab-feedback-err"
                        : "colab-feedback-ok"
                    }
                  >
                    {editorFeedback[task.id]?.message || "✓ Script validated"}
                    {(editorFeedback[task.id]?.output ||
                      progress?.repoState?.scripts?.[task.targetFile]
                        ?.output) && (
                      <pre
                        className="split-cell-output-pre"
                        style={{ marginTop: "0.45rem" }}
                      >
                        {editorFeedback[task.id]?.output ||
                          progress?.repoState?.scripts?.[task.targetFile]
                            ?.output}
                      </pre>
                    )}
                  </div>
                )}
              </form>
            )}

            {task.type === "networking_quiz" && (
              <form
                onSubmit={handleSubmitNetworking}
                className="colab-cicd-cell-form"
              >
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
                              onChange={() =>
                                setNetAnswers((prev) => ({
                                  ...prev,
                                  [q.id]: optIdx,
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
                    disabled={submittingNet}
                    className="btn-colab-run"
                  >
                    {submittingNet ? "Validating..." : "Execute Validation"}
                  </button>
                </div>
                {(netFeedback || isCompleted) && (
                  <div
                    className={
                      netFeedback?.ok === false
                        ? "colab-feedback-err"
                        : "colab-feedback-ok"
                    }
                  >
                    {netFeedback?.message || "✓ All networking checks passed"}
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
      mobileRightLabel="Linux Terminal & Cells"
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

export default LinuxAssignmentPage;
