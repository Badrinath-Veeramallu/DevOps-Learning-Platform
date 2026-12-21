import React, { useState, useEffect, useCallback } from "react";
import { assignmentsAPI } from "../../services/api";

function dispatchWalletUpdated(wallet) {
  try {
    window.dispatchEvent(new CustomEvent("devops_lp_updated", { detail: { wallet } }));
  } catch {
    // Ignore environments without CustomEvent
  }
}

/**
 * Shared, backend-authoritative Assignment Assistance Panel used by all 7 pathways.
 * - Never hardcodes hint/solution prices; always reads them from GET /assistance.
 * - Never stores locked content in client code; fetches content only after server unlock.
 * - Never automatically completes any task when unlocking hints or Complete Solution.
 */
export const AssignmentAssistancePanel = ({
  pathwayId,
  assignmentId,
  onWalletChange,
  refreshSignal = 0,
}) => {
  const [wallet, setWallet] = useState(null);
  const [tiers, setTiers] = useState([]);
  const [earningGuide, setEarningGuide] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmTier, setConfirmTier] = useState(null);
  const [unlockingTier, setUnlockingTier] = useState(null);
  const [insufficientInfo, setInsufficientInfo] = useState(null);
  const [expandedTier, setExpandedTier] = useState(null);
  const [copiedKey, setCopiedKey] = useState("");

  const loadAssistance = useCallback(async () => {
    if (!pathwayId || !assignmentId) return;
    setLoading(true);
    setError("");
    try {
      const res = await assignmentsAPI.getAssignmentAssistance(pathwayId, assignmentId);
      setWallet(res.wallet || null);
      setTiers(res.assistance || []);
      setEarningGuide(res.earningGuide || []);
      if (res.wallet && onWalletChange) onWalletChange(res.wallet);
    } catch (err) {
      setError(err.message || "Failed to load assignment assistance.");
    } finally {
      setLoading(false);
    }
  }, [pathwayId, assignmentId, onWalletChange]);

  useEffect(() => {
    loadAssistance();
  }, [loadAssistance, refreshSignal]);

  // Listen for LP updates triggered elsewhere (e.g. completing a task)
  useEffect(() => {
    const handleLpUpdated = (e) => {
      if (e?.detail?.wallet) {
        setWallet(e.detail.wallet);
      }
    };
    window.addEventListener("devops_lp_updated", handleLpUpdated);
    return () => window.removeEventListener("devops_lp_updated", handleLpUpdated);
  }, []);

  const handleRequestUnlock = (tierItem) => {
    setError("");
    setNotice("");
    setInsufficientInfo(null);

    if (tierItem.unlocked) {
      setExpandedTier((prev) => (prev === tierItem.tier ? null : tierItem.tier));
      return;
    }

    const available = wallet?.balance ?? 0;
    if (available < tierItem.price) {
      setInsufficientInfo({
        tierLabel: tierItem.label,
        requiredCost: tierItem.price,
        availableBalance: available,
        message: `You need ${tierItem.price} LP to unlock ${tierItem.label}, but you currently have ${available} LP.`,
      });
      return;
    }

    setConfirmTier(tierItem);
  };

  const handleConfirmUnlock = async () => {
    if (!confirmTier) return;
    const tierKey = confirmTier.tier;
    setUnlockingTier(tierKey);
    setError("");
    setNotice("");
    try {
      const res = await assignmentsAPI.unlockAssignmentAssistance(
        pathwayId,
        assignmentId,
        tierKey
      );
      if (res.wallet) {
        setWallet(res.wallet);
        dispatchWalletUpdated(res.wallet);
        if (onWalletChange) onWalletChange(res.wallet);
      }
      if (Array.isArray(res.assistance)) {
        setTiers(res.assistance);
      }
      setExpandedTier(tierKey);
      setNotice(res.message || `${confirmTier.label} unlocked!`);
      setConfirmTier(null);
    } catch (err) {
      if (err?.data?.errorCode === "INSUFFICIENT_BALANCE") {
        if (err.data.wallet) {
          setWallet(err.data.wallet);
          dispatchWalletUpdated(err.data.wallet);
        }
        if (Array.isArray(err.data.earningGuide)) {
          setEarningGuide(err.data.earningGuide);
        }
        setInsufficientInfo({
          tierLabel: confirmTier.label,
          requiredCost: err.data.requiredCost ?? confirmTier.price,
          availableBalance: err.data.availableBalance ?? wallet?.balance ?? 0,
          message: err.message,
        });
        setConfirmTier(null);
      } else {
        setError(err.message || "Unable to unlock assistance. Please try again.");
      }
    } finally {
      setUnlockingTier(null);
    }
  };

  const copyCommand = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(""), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const renderContent = (tierItem) => {
    const content = tierItem.content;
    if (!content) return null;

    if (
      tierItem.tier === "hint_1" ||
      tierItem.tier === "hint_2" ||
      tierItem.tier === "hint_3"
    ) {
      const hintText = content.text || content.summary || "";
      return (
        <div className="lp-assistance-content lp-assistance-compact">
          <p className="lp-assistance-hint-text">{hintText}</p>
        </div>
      );
    }

    if (tierItem.tier === "solution") {
      return (
        <div className="lp-assistance-content lp-solution-body">
          <div className="lp-solution-warning">
            Viewing the Complete Solution does not automatically complete any task. Perform and validate each task in the terminal/editor to earn +10 LP per task.
          </div>
          {content.overview && <p className="lp-assistance-summary">{content.overview}</p>}

          {Array.isArray(content.tasks) && content.tasks.length > 0 && (
            <div className="lp-solution-tasks">
              {content.tasks.map((t, idx) => {
                const cmdText = Array.isArray(t.commands) ? t.commands.join("\n") : "";
                const copyKey = `${tierItem.tier}-${t.taskId || idx}`;
                return (
                  <div key={t.taskId || idx} className="lp-solution-task-card">
                    <div className="lp-solution-task-title">{t.title}</div>
                    {cmdText && (
                      <div className="lp-code-block-wrap">
                        <button
                          type="button"
                          className="lp-copy-btn"
                          onClick={() => copyCommand(cmdText, copyKey)}
                        >
                          {copiedKey === copyKey ? "Copied" : "Copy"}
                        </button>
                        <pre className="lp-code-block"><code>{cmdText}</code></pre>
                      </div>
                    )}
                    {t.content && (
                      <div className="lp-code-block-wrap">
                        <button
                          type="button"
                          className="lp-copy-btn"
                          onClick={() => copyCommand(t.content, `${copyKey}-cfg`)}
                        >
                          {copiedKey === `${copyKey}-cfg` ? "Copied" : "Copy"}
                        </button>
                        <pre className="lp-code-block"><code>{t.content}</code></pre>
                      </div>
                    )}
                    {t.explanation && (
                      <p className="lp-solution-explain"><strong>Why:</strong> {t.explanation}</p>
                    )}
                    {t.expectedOutput && (
                      <div className="lp-solution-expected">
                        <strong>Expected:</strong> <code>{t.expectedOutput}</code>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {Array.isArray(content.verificationSteps) && content.verificationSteps.length > 0 && (
            <div className="lp-solution-section">
              <h4>Verification Steps</h4>
              <ul>
                {content.verificationSteps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          )}

          {Array.isArray(content.troubleshooting) && content.troubleshooting.length > 0 && (
            <div className="lp-solution-section">
              <h4>Troubleshooting Tips</h4>
              <ul>
                {content.troubleshooting.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      );
    }

    return null;
  };

  return (
    <section
      className="split-section-block lp-assistance-panel"
      aria-label="Assignment assistance and hints"
    >
      <div className="lp-assistance-header">
        <div>
          <h2>Need Help With This Assignment?</h2>
          <p className="lp-assistance-subtitle">
            Unlock any hint or the Complete Solution independently. Unlocks stay saved permanently across Web and Mobile.
          </p>
        </div>
        <div className="lp-balance-pill" aria-label="Available Learning Points">
          <span className="lp-balance-label">Available</span>
          <strong className="lp-balance-value">{wallet ? `${wallet.balance} LP` : "..."}</strong>
        </div>
      </div>

      {notice && (
        <div className="alert-success lp-inline-alert" role="status">
          {notice}
        </div>
      )}
      {error && (
        <div className="alert-error lp-inline-alert" role="alert">
          {error}
        </div>
      )}

      {insufficientInfo && (
        <div className="lp-insufficient-box" role="alert">
          <strong>Not enough Learning Points</strong>
          <p>{insufficientInfo.message}</p>
          {earningGuide.length > 0 && (
            <div className="lp-earning-guide">
              <span>How to earn more LP:</span>
              <ul>
                {earningGuide
                  .filter((g) => g.key !== "registration_bonus")
                  .map((item) => (
                    <li key={item.key}>
                      {item.label}: <strong>+{item.amount} LP</strong>
                    </li>
                  ))}
              </ul>
            </div>
          )}
          <button
            type="button"
            className="btn-lp-ghost"
            onClick={() => setInsufficientInfo(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      {loading ? (
        <div className="lp-assistance-loading">Loading assistance options...</div>
      ) : (
        <div className="lp-tier-list">
          {tiers.map((tierItem) => {
            const isExpanded = expandedTier === tierItem.tier && tierItem.unlocked;
            const isSolution = tierItem.tier === "solution";
            return (
              <div
                key={tierItem.tier}
                className={`lp-tier-card ${tierItem.unlocked ? "is-unlocked" : "is-locked"} ${
                  isSolution ? "is-solution-tier" : ""
                }`}
              >
                <div className="lp-tier-row">
                  <div className="lp-tier-info">
                    <div className="lp-tier-title-line">
                      <span className="lp-tier-name">{tierItem.label}</span>
                      <span
                        className={`lp-tier-status ${
                          tierItem.unlocked ? "status-unlocked" : "status-locked"
                        }`}
                      >
                        {tierItem.unlocked ? "Unlocked" : "Locked"}
                      </span>
                    </div>
                    <p className="lp-tier-desc">{tierItem.description}</p>
                  </div>

                  <div className="lp-tier-action">
                    <span className="lp-tier-price">{tierItem.price} LP</span>
                    <button
                      type="button"
                      disabled={!tierItem.available || unlockingTier === tierItem.tier}
                      onClick={() => handleRequestUnlock(tierItem)}
                      className={`btn-lp-unlock ${tierItem.unlocked ? "is-view" : ""}`}
                    >
                      {!tierItem.available
                        ? "Unavailable"
                        : tierItem.unlocked
                        ? isExpanded
                          ? "Hide"
                          : "View"
                        : unlockingTier === tierItem.tier
                        ? "Unlocking..."
                        : `Unlock (${tierItem.price} LP)`}
                    </button>
                  </div>
                </div>

                {isExpanded && renderContent(tierItem)}
              </div>
            );
          })}
        </div>
      )}

      <p className="lp-non-completion-note">
        Unlocking hints or the Complete Solution never marks tasks as completed.
      </p>

      {confirmTier && (
        <div
          className="assignment-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lp-confirm-modal-title"
        >
          <div className="assignment-modal-card">
            <h3 id="lp-confirm-modal-title">Confirm Learning Points Spend</h3>
            <p>
              Unlock <strong>{confirmTier.label}</strong> for{" "}
              <strong>{confirmTier.price} LP</strong>?
            </p>
            <p className="assignment-modal-note">
              Current balance: <strong>{wallet?.balance ?? 0} LP</strong> &rarr; After unlock:{" "}
              <strong>{Math.max(0, (wallet?.balance ?? 0) - confirmTier.price)} LP</strong>.
              <br />
              This unlock is permanent across Web and Mobile and will not auto-complete any task.
            </p>
            <div className="assignment-modal-actions">
              <button
                type="button"
                className="btn-colab-hint"
                onClick={() => setConfirmTier(null)}
                disabled={Boolean(unlockingTier)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-lp-confirm-spend"
                onClick={handleConfirmUnlock}
                disabled={Boolean(unlockingTier)}
              >
                {unlockingTier ? "Processing..." : `Spend ${confirmTier.price} LP`}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default AssignmentAssistancePanel;
