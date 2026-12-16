import React, { useState, useEffect, useRef } from "react";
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

export const KubernetesAssignmentPage = () => {
  const { assignmentId } = useParams();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [assignment, setAssignment] = useState(null);
  const [progress, setProgress] = useState(null);

  const [activeTaskId, setActiveTaskId] = useState("task-1");
  const [showResetModal, setShowResetModal] = useState(false);

  const [cellInputs, setCellInputs] = useState({});
  const [runningTaskId, setRunningTaskId] = useState(null);
  const [hiddenOutputsBefore, setHiddenOutputsBefore] = useState({});
  const [resetting, setResetting] = useState(false);

  const leftPanelRef = useRef(null);
  const rightPanelRef = useRef(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await assignmentsAPI.getAssignment("kubernetes", assignmentId);
        if (!active) return;
        setAssignment(res.assignment);
        setProgress(res.progress);
        setActiveTaskId(
          res.progress?.currentTaskId || res.assignment?.tasks?.[0]?.id || "task-1"
        );
      } catch (err) {
        if (!active) return;
        setError(formatAssignmentError(err, { pathwayId: "kubernetes", assignmentId }));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [assignmentId]);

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
      const res = await assignmentsAPI.runKubernetesCommand(
        assignmentId,
        cmd,
        taskId
      );
      setProgress(res.progress);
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

  const handleConfirmReset = async () => {
    if (resetting) return;
    setResetting(true);
    setCellInputs({});
    setHiddenOutputsBefore({});
    try {
      const res = await assignmentsAPI.resetKubernetesAssignment(assignmentId);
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
            <p>Loading Kubernetes assignment...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !assignment) {
    return (
      <div className="module-page-wrapper">
        <div className="module-page-container">
          <Link to="/pathways/kubernetes" className="back-link">
            <span>Back to Kubernetes Pathway</span>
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
  const cwdDisplay = progress?.repoState?.cwd || "novacart";

  const leftPanel = (
    <AssignmentInstructionsPanel
      pathwayLabel="Kubernetes"
      pathwayBackUrl="/pathways/kubernetes"
      subtopicBackUrl={`/pathways/kubernetes/${assignment.subtopicId}`}
      assignment={assignment}
      completedSet={completedSet}
      status={progress?.status}
      activeTaskId={activeTaskId}
      onSelectTask={handleSelectTask}
      onRequestReset={() => setShowResetModal(true)}
      resetting={resetting}
      environmentNote={`Working directory: ${cwdDisplay}. All cells share the same virtual Kubernetes cluster.`}
      panelRef={leftPanelRef}
    />
  );

  const rightPanel = (
    <AssignmentTerminalPanel
      terminalTitle={`Kubernetes Terminal — ${assignment.shortTitle}`}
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
        else if (isRunning || taskEntries.length > 0) {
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
                  placeholder="Enter kubectl or helm command..."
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
      mobileRightLabel="Kubernetes Terminal & Cells"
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

export default KubernetesAssignmentPage;
