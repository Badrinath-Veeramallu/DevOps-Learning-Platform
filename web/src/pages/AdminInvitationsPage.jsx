import { useState, useEffect, useCallback, useMemo } from "react";
import { authAPI } from "../services/api";
import { BackgroundGrid } from "../components/BackgroundGrid";
import { Button } from "../components/Button";
import { Badge } from "../components/Badge";
import "./AdminInvitationsPage.css";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeTesterEmail(email) {
  return String(email || "").trim().toLowerCase();
}

export function findExistingTester(testers, email) {
  const normalized = normalizeTesterEmail(email);
  if (!normalized || !Array.isArray(testers)) return null;
  return testers.find((t) => normalizeTesterEmail(t?.email) === normalized) || null;
}

export function classifyInvitationFeedback(response, email, action = "create") {
  const inv = response?.invitation;
  if (inv?.sent === true) {
    const metaParts = [];
    if (inv.apkVersion) metaParts.push(`APK v${inv.apkVersion}`);
    if (inv.expiresAt) {
      metaParts.push(`Expires ${new Date(inv.expiresAt).toLocaleString()}`);
    }
    return {
      variant: "success",
      message:
        response?.message ||
        (action === "resend"
          ? `A fresh invitation email was sent to ${email}.`
          : `${email} has been approved and an invitation email was sent.`),
      meta: metaParts.join(" · "),
    };
  }

  return {
    variant: "warning",
    message:
      inv?.message ||
      response?.message ||
      `${email} is approved, but the invitation email could not be delivered.`,
    meta: inv?.errorCode ? `Error code: ${inv.errorCode}` : "",
  };
}

function formatDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export const AdminInvitationsPage = () => {
  const [testers, setTesters] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState("");

  const [emailInput, setEmailInput] = useState("");
  const [notesInput, setNotesInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resendingEmail, setResendingEmail] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [duplicateTarget, setDuplicateTarget] = useState(null);

  const loadTesters = useCallback(async () => {
    setLoadingList(true);
    setListError("");
    try {
      const res = await authAPI.getApprovedTesters();
      setTesters(Array.isArray(res?.testers) ? res.testers : []);
    } catch (err) {
      setListError(
        err?.message || "Unable to load approved testers. Please try again."
      );
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    loadTesters();
  }, [loadTesters]);

  const stats = useMemo(() => {
    const active = testers.filter((t) => t.status === "active").length;
    const revoked = testers.filter((t) => t.status === "revoked").length;
    return { total: testers.length, active, revoked };
  }, [testers]);

  const handleResend = async (targetEmail) => {
    const normalized = normalizeTesterEmail(targetEmail);
    if (!normalized || submitting || resendingEmail) return;

    setResendingEmail(normalized);
    setFeedback(null);
    setDuplicateTarget(null);
    try {
      const res = await authAPI.resendTesterInvitation(normalized);
      setFeedback(classifyInvitationFeedback(res, normalized, "resend"));
      await loadTesters();
    } catch (err) {
      setFeedback({
        variant: "error",
        message:
          err?.message || `Failed to resend invitation email to ${normalized}.`,
        meta: err?.data?.code ? `Error code: ${err.data.code}` : "",
      });
    } finally {
      setResendingEmail("");
    }
  };

  const handleSendInvitation = async (e) => {
    e.preventDefault();
    if (submitting || resendingEmail) return;

    const normalized = normalizeTesterEmail(emailInput);
    setFeedback(null);
    setDuplicateTarget(null);

    if (!normalized || !EMAIL_REGEX.test(normalized)) {
      setFeedback({
        variant: "error",
        message: "Please enter a valid email address.",
        meta: "",
      });
      return;
    }

    const existing = findExistingTester(testers, normalized);
    if (existing && existing.status === "active") {
      setDuplicateTarget(existing.email);
      setFeedback({
        variant: "info",
        message: `${existing.email} is already an active approved tester.`,
        meta: "Use Resend Invitation to invalidate any previous link and send a fresh 72-hour invitation.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await authAPI.addApprovedTester(
        normalized,
        notesInput.trim()
      );
      setFeedback(classifyInvitationFeedback(res, normalized, "create"));
      setEmailInput("");
      setNotesInput("");
      await loadTesters();
    } catch (err) {
      setFeedback({
        variant: "error",
        message:
          err?.message || `Unable to approve or invite ${normalized}.`,
        meta: err?.data?.code ? `Error code: ${err.data.code}` : "",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const isBusy = submitting || Boolean(resendingEmail);

  return (
    <BackgroundGrid className="admin-invites-page">
      <div className="admin-invites-container">
        <header className="admin-invites-header">
          <div>
            <Badge variant="burgundy" size="sm">
              Admin Only
            </Badge>
            <h1 className="admin-invites-title">Invitations</h1>
            <p className="admin-invites-subtitle">
              Approve beta testers and send private Android APK invitation emails
              through LearnOps. Links are single-use, hashed with SHA-256, and
              expire after 72 hours.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={loadTesters}
            disabled={loadingList || isBusy}
          >
            Refresh List
          </Button>
        </header>

        <section className="admin-invites-stats" aria-label="Tester summary">
          <div className="admin-stat-card">
            <span className="admin-stat-label">Total Testers</span>
            <span className="admin-stat-value">{stats.total}</span>
          </div>
          <div className="admin-stat-card">
            <span className="admin-stat-label">Active</span>
            <span className="admin-stat-value">{stats.active}</span>
          </div>
          <div className="admin-stat-card">
            <span className="admin-stat-label">Revoked</span>
            <span className="admin-stat-value">{stats.revoked}</span>
          </div>
        </section>

        <section className="admin-invites-card">
          <div className="admin-card-header">
            <div>
              <h2 className="admin-card-title">Send Beta Invitation</h2>
              <p className="admin-card-description">
                Approves the email address on the allowlist and sends a single-use
                confirmation link via Brevo SMTP.
              </p>
            </div>
          </div>

          <form
            className="admin-invite-form"
            onSubmit={handleSendInvitation}
            noValidate
          >
            <div className="admin-form-grid">
              <div className="admin-field">
                <label className="admin-label" htmlFor="invite-email">
                  Tester Email
                </label>
                <input
                  id="invite-email"
                  type="email"
                  className="admin-input"
                  placeholder="tester@example.com"
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    if (duplicateTarget) setDuplicateTarget(null);
                  }}
                  disabled={isBusy}
                  autoComplete="off"
                  required
                />
              </div>

              <div className="admin-field">
                <label className="admin-label" htmlFor="invite-notes">
                  Notes (optional)
                </label>
                <input
                  id="invite-notes"
                  type="text"
                  className="admin-input"
                  placeholder="e.g. Android beta tester"
                  maxLength={200}
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  disabled={isBusy}
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={submitting}
                disabled={isBusy}
              >
                Send Invitation
              </Button>
            </div>

            {feedback && (
              <div
                className={`admin-feedback admin-feedback-${feedback.variant}`}
                role={feedback.variant === "error" ? "alert" : "status"}
              >
                <div>
                  <strong>{feedback.message}</strong>
                  {feedback.meta && (
                    <span className="admin-feedback-meta">{feedback.meta}</span>
                  )}
                </div>
                {duplicateTarget && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    loading={resendingEmail === normalizeTesterEmail(duplicateTarget)}
                    disabled={isBusy}
                    onClick={() => handleResend(duplicateTarget)}
                  >
                    Resend Invitation
                  </Button>
                )}
              </div>
            )}
          </form>
        </section>

        <section className="admin-invites-card">
          <div className="admin-card-header">
            <div>
              <h2 className="admin-card-title">Approved Testers</h2>
              <p className="admin-card-description">
                Existing allowlist entries and their verification status.
              </p>
            </div>
          </div>

          {loadingList ? (
            <div className="admin-empty-state">Loading approved testers...</div>
          ) : listError ? (
            <div className="admin-feedback admin-feedback-error" role="alert">
              <span>{listError}</span>
              <Button variant="outline" size="sm" onClick={loadTesters}>
                Retry
              </Button>
            </div>
          ) : testers.length === 0 ? (
            <div className="admin-empty-state">
              No approved testers found yet. Use the form above to send your first
              invitation.
            </div>
          ) : (
            <>
              <div className="admin-table-scroll-hint" aria-hidden="true">
                ← Swipe horizontally to view all columns →
              </div>
              <div className="admin-table-wrap">
              <table className="admin-testers-table">
                <thead>
                  <tr>
                    <th>Email</th>
                    <th>Status</th>
                    <th>Verification</th>
                    <th>Notes</th>
                    <th>Added</th>
                    <th style={{ textAlign: "right" }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {testers.map((tester) => {
                    const isActive = tester.status === "active";
                    const rowKey = normalizeTesterEmail(tester.email);
                    const isResendingRow = resendingEmail === rowKey;
                    return (
                      <tr key={tester._id || rowKey}>
                        <td>
                          <div className="admin-tester-email">{tester.email}</div>
                          {tester.addedBy?.name && (
                            <div className="admin-tester-muted">
                              by {tester.addedBy.name}
                            </div>
                          )}
                        </td>
                        <td>
                          <Badge
                            variant={isActive ? "success" : "warning"}
                            size="sm"
                            dot
                          >
                            {isActive ? "Active" : "Revoked"}
                          </Badge>
                        </td>
                        <td className="admin-tester-muted">
                          {tester.lastVerifiedAt
                            ? `Verified ${formatDate(tester.lastVerifiedAt)}`
                            : "Pending OTP"}
                        </td>
                        <td className="admin-tester-muted">
                          {tester.notes || "—"}
                        </td>
                        <td className="admin-tester-muted">
                          {formatDate(tester.createdAt)}
                        </td>
                        <td style={{ textAlign: "right" }}>
                          {isActive ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              loading={isResendingRow}
                              disabled={isBusy}
                              onClick={() => handleResend(tester.email)}
                            >
                              Resend
                            </Button>
                          ) : (
                            <span className="admin-tester-muted">Revoked</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>
            </>
          )}

          <p className="admin-security-note">
            Tokens are generated exclusively on the backend and stored as SHA-256
            hashes. Resending an invitation invalidates any previous active link
            for that email.
          </p>
        </section>
      </div>
    </BackgroundGrid>
  );
};

export default AdminInvitationsPage;
