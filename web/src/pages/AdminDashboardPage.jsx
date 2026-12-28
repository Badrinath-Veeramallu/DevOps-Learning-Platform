import { useState, useEffect, useCallback, useMemo, useDeferredValue } from "react";
import { adminAPI } from "../services/api";
import { BackgroundGrid } from "../components/BackgroundGrid";
import { Card } from "../components/Card";
import { Button } from "../components/Button";
import { Badge } from "../components/Badge";
import {
  EMAIL_REGEX,
  SAMPLE_TESTER_CSV,
  parseTesterInput,
  summarizeBulkAgainstExisting,
  formatTestersCsv,
} from "../utils/testerCsv";
import "../styles/admin.css";

function formatDate(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "—";
  }
}

function downloadBlob(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const AdminDashboardPage = () => {
  const [activeSection, setActiveSection] = useState("overview"); // "overview" | "testers" | "bulk"
  const [testers, setTesters] = useState([]);
  const [serverStats, setServerStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedback, setFeedback] = useState(null); // { type: "success" | "error", text: string }

  // Single add state
  const [singleEmail, setSingleEmail] = useState("");
  const [singleNotes, setSingleNotes] = useState("");
  const [addingSingle, setAddingSingle] = useState(false);

  // List search, filter, and pagination (keeps 500+ testers smooth)
  const [searchQuery, setSearchQuery] = useState("");
  const deferredSearch = useDeferredValue(searchQuery);
  const [statusFilter, setStatusFilter] = useState("all"); // "all" | "active" | "revoked"
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // Revoke confirmation modal & per-row mutation state
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [mutatingEmail, setMutatingEmail] = useState("");

  // Bulk import & CSV state
  const [bulkText, setBulkText] = useState("");
  const [bulkNotes, setBulkNotes] = useState("");
  const [bulkFileName, setBulkFileName] = useState("");
  const [reactivateRevoked, setReactivateRevoked] = useState(false);
  const [confirmBulkOpen, setConfirmBulkOpen] = useState(false);
  const [importingBulk, setImportingBulk] = useState(false);
  const [bulkResult, setBulkResult] = useState(null);

  const [recentCutoffMs, setRecentCutoffMs] = useState(
    () => Date.now() - 7 * 24 * 60 * 60 * 1000
  );

  const loadTesters = useCallback(async ({ showSpinner = true } = {}) => {
    if (showSpinner) {
      setLoading(true);
    }
    setErrorMessage("");
    try {
      const res = await adminAPI.getApprovedTesters();
      setTesters(Array.isArray(res?.testers) ? res.testers : []);
      setServerStats(res?.stats || null);
      setRecentCutoffMs(Date.now() - 7 * 24 * 60 * 60 * 1000);
    } catch (err) {
      setErrorMessage(err?.message || "Failed to load approved testers.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    adminAPI
      .getApprovedTesters()
      .then((res) => {
        if (!active) return;
        setTesters(Array.isArray(res?.testers) ? res.testers : []);
        setServerStats(res?.stats || null);
        setRecentCutoffMs(Date.now() - 7 * 24 * 60 * 60 * 1000);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(err?.message || "Failed to load approved testers.");
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    let active = 0;
    let revoked = 0;
    let recent = 0;
    for (const t of testers) {
      if (t.status === "revoked") revoked += 1;
      else active += 1;
      if (t.createdAt && new Date(t.createdAt).getTime() >= recentCutoffMs) {
        recent += 1;
      }
    }
    return {
      total: serverStats?.total ?? testers.length,
      active: serverStats?.active ?? active,
      revoked: serverStats?.revoked ?? revoked,
      recentCount: serverStats?.recentCount ?? recent,
    };
  }, [testers, serverStats, recentCutoffMs]);

  const filteredTesters = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return testers.filter((t) => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (!q) return true;
      const emailMatch = String(t.email || "").toLowerCase().includes(q);
      const notesMatch = String(t.notes || "").toLowerCase().includes(q);
      return emailMatch || notesMatch;
    });
  }, [testers, statusFilter, deferredSearch]);

  const totalPages = Math.max(1, Math.ceil(filteredTesters.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedTesters = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredTesters.slice(start, start + pageSize);
  }, [filteredTesters, safePage, pageSize]);

  const recentTesters = useMemo(() => testers.slice(0, 8), [testers]);

  const parsedBulk = useMemo(() => parseTesterInput(bulkText), [bulkText]);
  const bulkPreview = useMemo(
    () => summarizeBulkAgainstExisting(parsedBulk.validEmails, testers),
    [parsedBulk.validEmails, testers]
  );
  const bulkImportCount =
    bulkPreview.toAdd.length + (reactivateRevoked ? bulkPreview.revokedExisting.length : 0);

  const handleAddSingle = async (e) => {
    e.preventDefault();
    setFeedback(null);
    const normalized = singleEmail.trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalized)) {
      setFeedback({ type: "error", text: "Please enter a valid email address." });
      return;
    }

    setAddingSingle(true);
    try {
      const res = await adminAPI.addApprovedTester(normalized, singleNotes.trim());
      setSingleEmail("");
      setSingleNotes("");
      setFeedback({
        type: "success",
        text: res?.message || `${normalized} added to approved testers.`,
      });
      await loadTesters();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err?.message || "Unable to add approved tester.",
      });
    } finally {
      setAddingSingle(false);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!revokeTarget) return;
    const targetEmail = revokeTarget.email;
    setMutatingEmail(targetEmail);
    setFeedback(null);
    try {
      const res = await adminAPI.revokeApprovedTester(targetEmail);
      setRevokeTarget(null);
      setFeedback({
        type: "success",
        text: res?.message || `Access revoked for ${targetEmail}.`,
      });
      await loadTesters();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err?.message || `Failed to revoke access for ${targetEmail}.`,
      });
    } finally {
      setMutatingEmail("");
    }
  };

  const handleRestoreTester = async (email) => {
    setMutatingEmail(email);
    setFeedback(null);
    try {
      const res = await adminAPI.restoreApprovedTester(email);
      setFeedback({
        type: "success",
        text: res?.message || `Access restored for ${email}.`,
      });
      await loadTesters();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err?.message || `Failed to restore access for ${email}.`,
      });
    } finally {
      setMutatingEmail("");
    }
  };

  const handleCsvUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBulkResult(null);
    setFeedback(null);
    try {
      const text = await file.text();
      setBulkFileName(file.name);
      setBulkText(text);
    } catch {
      setFeedback({ type: "error", text: "Unable to read the selected CSV file." });
    } finally {
      e.target.value = "";
    }
  };

  const handleConfirmBulkImport = async () => {
    if (parsedBulk.validEmails.length === 0) return;
    setImportingBulk(true);
    setFeedback(null);
    try {
      const res = await adminAPI.bulkImportApprovedTesters(parsedBulk.validEmails, {
        notes: bulkNotes.trim(),
        reactivateRevoked,
      });
      setBulkResult(res);
      setConfirmBulkOpen(false);
      setFeedback({
        type: "success",
        text: res?.message || "Bulk import completed successfully.",
      });
      if ((res?.summary?.insertedCount || 0) > 0 || (res?.summary?.restoredCount || 0) > 0) {
        setBulkText("");
        setBulkFileName("");
      }
      await loadTesters();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err?.message || "Bulk import failed.",
      });
    } finally {
      setImportingBulk(false);
    }
  };

  const handleExportCsv = () => {
    const listToExport = statusFilter === "all" && !deferredSearch.trim() ? testers : filteredTesters;
    const csv = formatTestersCsv(listToExport);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadBlob(csv, `approved-testers-${stamp}.csv`, "text/csv;charset=utf-8;");
    setFeedback({
      type: "success",
      text: `Exported ${listToExport.length} tester record(s) to CSV.`,
    });
  };

  return (
    <BackgroundGrid>
      <div className="admin-shell">
        {/* Sidebar Navigation */}
        <aside className="admin-sidebar" aria-label="Admin Dashboard Navigation">
          <div className="admin-sidebar-header">
            <span className="admin-sidebar-eyebrow">Admin Console</span>
            <h1>Invite Allowlist</h1>
            <p>Manage approved beta testers directly in MongoDB.</p>
          </div>

          <nav className="admin-nav-list">
            <button
              type="button"
              className={`admin-nav-btn ${
                activeSection === "overview" ? "admin-nav-btn-active" : ""
              }`}
              onClick={() => setActiveSection("overview")}
            >
              <span>Overview</span>
              <span className="admin-nav-count">{stats.total}</span>
            </button>

            <button
              type="button"
              className={`admin-nav-btn ${
                activeSection === "testers" ? "admin-nav-btn-active" : ""
              }`}
              onClick={() => setActiveSection("testers")}
            >
              <span>Approved Testers</span>
              <span className="admin-nav-count">{stats.active}</span>
            </button>

            <button
              type="button"
              className={`admin-nav-btn ${
                activeSection === "bulk" ? "admin-nav-btn-active" : ""
              }`}
              onClick={() => setActiveSection("bulk")}
            >
              <span>Bulk Import / CSV</span>
              <span className="admin-nav-count">+</span>
            </button>
          </nav>

          <div className="admin-sidebar-footer">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              disabled={loading || testers.length === 0}
            >
              Export CSV ({testers.length})
            </Button>
          </div>
        </aside>

        {/* Main Workspace */}
        <section className="admin-main">
          <div className="admin-page-topbar">
            <div>
              <h2>
                {activeSection === "overview" && "Allowlist Overview"}
                {activeSection === "testers" && "Approved Testers"}
                {activeSection === "bulk" && "Bulk Import & CSV Upload"}
              </h2>
              <p>
                Real-time MongoDB tester access management &mdash; updates apply
                immediately without redeploying backend or frontend.
              </p>
            </div>

            <div className="admin-topbar-actions">
              <Button variant="outline" size="sm" onClick={loadTesters} disabled={loading}>
                Refresh
              </Button>
              {activeSection !== "bulk" && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setActiveSection("bulk")}
                >
                  Bulk Import CSV
                </Button>
              )}
            </div>
          </div>

          {feedback && (
            <div
              className={`admin-alert ${
                feedback.type === "error" ? "admin-alert-error" : "admin-alert-success"
              }`}
              role="status"
            >
              <span>{feedback.text}</span>
              <button
                type="button"
                className="admin-alert-close"
                onClick={() => setFeedback(null)}
                aria-label="Dismiss message"
              >
                &times;
              </button>
            </div>
          )}

          {errorMessage && (
            <div className="admin-alert admin-alert-error" role="alert">
              <span>{errorMessage}</span>
              <Button variant="outline" size="sm" onClick={loadTesters}>
                Retry
              </Button>
            </div>
          )}

          {/* OVERVIEW SECTION */}
          {activeSection === "overview" && (
            <>
              <div className="admin-kpi-grid">
                <Card className="admin-kpi-card">
                  <span className="admin-kpi-label">Total Testers</span>
                  <span className="admin-kpi-value">{loading ? "—" : stats.total}</span>
                  <span className="admin-kpi-sub">Tracked in MongoDB</span>
                </Card>

                <Card className="admin-kpi-card">
                  <span className="admin-kpi-label">Active Testers</span>
                  <span className="admin-kpi-value">{loading ? "—" : stats.active}</span>
                  <span className="admin-kpi-sub">Allowed in invite-only mode</span>
                </Card>

                <Card className="admin-kpi-card">
                  <span className="admin-kpi-label">Revoked Testers</span>
                  <span className="admin-kpi-value">{loading ? "—" : stats.revoked}</span>
                  <span className="admin-kpi-sub">Blocked from OTP, API &amp; Socket</span>
                </Card>

                <Card className="admin-kpi-card">
                  <span className="admin-kpi-label">Added (Last 7d)</span>
                  <span className="admin-kpi-value">{loading ? "—" : stats.recentCount}</span>
                  <span className="admin-kpi-sub">New tester onboarding</span>
                </Card>
              </div>

              <div className="admin-alert admin-alert-info">
                <span>
                  <strong>MongoDB Source of Truth:</strong> Adding, revoking, or restoring
                  testers updates MongoDB immediately. AWS Secrets Manager{" "}
                  <code>APPROVED_TESTERS</code> acts only as a non-overwriting initial
                  bootstrap seed.
                </span>
              </div>

              <Card>
                <div className="admin-card-title-row">
                  <h3>Recently Added Testers</h3>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setActiveSection("testers")}
                  >
                    Manage All Testers
                  </Button>
                </div>

                {loading ? (
                  <p>Loading recent approved testers...</p>
                ) : recentTesters.length === 0 ? (
                  <div className="admin-empty-state">
                    No approved testers found in MongoDB yet.
                  </div>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Email</th>
                          <th>Status</th>
                          <th>Notes</th>
                          <th>Added</th>
                          <th>Last Verified</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentTesters.map((t) => (
                          <tr key={t._id || t.email}>
                            <td className="admin-email-cell">{t.email}</td>
                            <td>
                              {t.status === "revoked" ? (
                                <span className="admin-status-revoked">Revoked</span>
                              ) : (
                                <Badge variant="success" dot size="sm">
                                  Active
                                </Badge>
                              )}
                            </td>
                            <td className="admin-notes-cell" title={t.notes || ""}>
                              {t.notes || "—"}
                            </td>
                            <td>{formatDate(t.createdAt)}</td>
                            <td>{formatDate(t.lastVerifiedAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </>
          )}

          {/* APPROVED TESTERS MANAGEMENT SECTION */}
          {activeSection === "testers" && (
            <>
              <Card>
                <div className="admin-card-title-row">
                  <h3>Add Approved Tester</h3>
                </div>
                <form className="admin-single-form" onSubmit={handleAddSingle} noValidate>
                  <div className="admin-field">
                    <label htmlFor="single-tester-email">Email Address</label>
                    <input
                      id="single-tester-email"
                      type="email"
                      className="admin-input"
                      placeholder="tester@company.com"
                      value={singleEmail}
                      onChange={(e) => setSingleEmail(e.target.value)}
                      disabled={addingSingle}
                      required
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="single-tester-notes">Notes (optional)</label>
                    <input
                      id="single-tester-notes"
                      type="text"
                      className="admin-input"
                      placeholder="e.g. Cohort 1 QA"
                      maxLength={200}
                      value={singleNotes}
                      onChange={(e) => setSingleNotes(e.target.value)}
                      disabled={addingSingle}
                    />
                  </div>
                  <Button type="submit" variant="primary" loading={addingSingle}>
                    Add Tester
                  </Button>
                </form>
              </Card>

              <Card>
                <div className="admin-toolbar">
                  <div className="admin-search-box">
                    <label htmlFor="tester-search" className="admin-field">
                      <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}>
                        Search testers by email or notes
                      </span>
                    </label>
                    <input
                      id="tester-search"
                      type="search"
                      className="admin-input"
                      placeholder="Search by email or notes..."
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setPage(1);
                      }}
                    />
                  </div>

                  <div className="admin-filter-pills" role="group" aria-label="Filter testers by status">
                    <button
                      type="button"
                      className={`admin-pill ${statusFilter === "all" ? "admin-pill-active" : ""}`}
                      onClick={() => {
                        setStatusFilter("all");
                        setPage(1);
                      }}
                    >
                      All ({testers.length})
                    </button>
                    <button
                      type="button"
                      className={`admin-pill ${statusFilter === "active" ? "admin-pill-active" : ""}`}
                      onClick={() => {
                        setStatusFilter("active");
                        setPage(1);
                      }}
                    >
                      Active ({stats.active})
                    </button>
                    <button
                      type="button"
                      className={`admin-pill ${statusFilter === "revoked" ? "admin-pill-active" : ""}`}
                      onClick={() => {
                        setStatusFilter("revoked");
                        setPage(1);
                      }}
                    >
                      Revoked ({stats.revoked})
                    </button>
                  </div>
                </div>

                {loading ? (
                  <div className="admin-empty-state">Loading approved testers...</div>
                ) : filteredTesters.length === 0 ? (
                  <div className="admin-empty-state">
                    No testers match the current search or filter criteria.
                  </div>
                ) : (
                  <>
                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Email</th>
                            <th>Status</th>
                            <th>Notes</th>
                            <th>Added</th>
                            <th>Last Verified</th>
                            <th>Added By</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {paginatedTesters.map((t) => {
                            const isBusy = mutatingEmail === t.email;
                            return (
                              <tr key={t._id || t.email}>
                                <td className="admin-email-cell">{t.email}</td>
                                <td>
                                  {t.status === "revoked" ? (
                                    <span className="admin-status-revoked">Revoked</span>
                                  ) : (
                                    <Badge variant="success" dot size="sm">
                                      Active
                                    </Badge>
                                  )}
                                </td>
                                <td className="admin-notes-cell" title={t.notes || ""}>
                                  {t.notes || "—"}
                                </td>
                                <td>{formatDate(t.createdAt)}</td>
                                <td>{formatDate(t.lastVerifiedAt)}</td>
                                <td>{t.addedBy?.email || t.addedBy?.name || "System"}</td>
                                <td>
                                  {t.status === "revoked" ? (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      loading={isBusy}
                                      onClick={() => handleRestoreTester(t.email)}
                                    >
                                      Restore
                                    </Button>
                                  ) : (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      disabled={isBusy}
                                      onClick={() => setRevokeTarget(t)}
                                    >
                                      Revoke
                                    </Button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className="admin-pagination">
                      <span>
                        Showing {(safePage - 1) * pageSize + 1}&ndash;
                        {Math.min(safePage * pageSize, filteredTesters.length)} of{" "}
                        {filteredTesters.length} tester(s)
                      </span>

                      <div className="admin-pagination-controls">
                        <label htmlFor="admin-page-size">Per page:</label>
                        <select
                          id="admin-page-size"
                          className="admin-select"
                          style={{ width: "auto", padding: "0.35rem 0.6rem" }}
                          value={pageSize}
                          onChange={(e) => {
                            setPageSize(Number(e.target.value));
                            setPage(1);
                          }}
                        >
                          <option value={25}>25</option>
                          <option value={50}>50</option>
                          <option value={100}>100</option>
                        </select>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={safePage <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                        >
                          Prev
                        </Button>
                        <span>
                          Page {safePage} / {totalPages}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={safePage >= totalPages}
                          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  </>
                )}
              </Card>
            </>
          )}

          {/* BULK IMPORT SECTION */}
          {activeSection === "bulk" && (
            <div className="admin-bulk-grid">
              <Card>
                <div className="admin-card-title-row">
                  <h3>Upload CSV or Paste Emails</h3>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      downloadBlob(SAMPLE_TESTER_CSV, "approved-testers-sample.csv", "text/csv;charset=utf-8;")
                    }
                  >
                    Download Sample CSV
                  </Button>
                </div>

                <div className="admin-upload-box">
                  <div>
                    <strong>CSV File Upload</strong>
                    <p style={{ margin: 0, fontSize: "0.82rem" }}>
                      {bulkFileName
                        ? `Loaded: ${bulkFileName}`
                        : "Supports .csv or .txt lists (tested for 500+ emails)."}
                    </p>
                  </div>
                  <label className="devops-btn devops-btn-outline devops-btn-sm" style={{ cursor: "pointer" }}>
                    <span>Choose CSV File</span>
                    <input
                      type="file"
                      accept=".csv,.txt,text/csv"
                      onChange={handleCsvUpload}
                      style={{ display: "none" }}
                    />
                  </label>
                </div>

                <div className="admin-field" style={{ marginBottom: "0.85rem" }}>
                  <label htmlFor="bulk-email-textarea">
                    Paste Email Addresses (one per line, comma-separated, or CSV)
                  </label>
                  <textarea
                    id="bulk-email-textarea"
                    className="admin-textarea"
                    placeholder={SAMPLE_TESTER_CSV}
                    value={bulkText}
                    onChange={(e) => {
                      setBulkText(e.target.value);
                      setBulkResult(null);
                    }}
                  />
                </div>

                <div className="admin-field">
                  <label htmlFor="bulk-notes-input">Batch Notes (optional)</label>
                  <input
                    id="bulk-notes-input"
                    type="text"
                    className="admin-input"
                    placeholder="e.g. Batch 2 University Testers"
                    maxLength={200}
                    value={bulkNotes}
                    onChange={(e) => setBulkNotes(e.target.value)}
                  />
                </div>

                <label className="admin-checkbox-row">
                  <input
                    type="checkbox"
                    checked={reactivateRevoked}
                    onChange={(e) => setReactivateRevoked(e.target.checked)}
                  />
                  <span>
                    Re-approve previously revoked testers if they appear in this import
                  </span>
                </label>

                <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
                  <Button
                    variant="primary"
                    disabled={parsedBulk.validEmails.length === 0 || importingBulk}
                    onClick={() => setConfirmBulkOpen(true)}
                  >
                    Review &amp; Import ({bulkImportCount} to apply)
                  </Button>
                  {bulkText && (
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setBulkText("");
                        setBulkFileName("");
                        setBulkResult(null);
                      }}
                    >
                      Clear Input
                    </Button>
                  )}
                </div>

                {bulkResult && (
                  <div className="admin-alert admin-alert-success" style={{ marginTop: "1rem", display: "block" }}>
                    <strong>Import Complete:</strong> {bulkResult.summary?.insertedCount || 0}{" "}
                    added, {bulkResult.summary?.restoredCount || 0} restored,{" "}
                    {bulkResult.summary?.skippedActiveCount || 0} already active skipped,{" "}
                    {bulkResult.summary?.skippedRevokedCount || 0} revoked skipped,{" "}
                    {bulkResult.summary?.invalidCount || 0} invalid,{" "}
                    {bulkResult.summary?.failedCount || 0} failed.
                  </div>
                )}
              </Card>

              <Card>
                <div className="admin-card-title-row">
                  <h3>Validation &amp; Preview</h3>
                </div>

                <div className="admin-summary-grid">
                  <div className="admin-summary-chip">
                    <strong>{bulkPreview.toAdd.length}</strong>
                    <span>New emails to add</span>
                  </div>
                  <div className="admin-summary-chip">
                    <strong>{bulkPreview.alreadyActive.length}</strong>
                    <span>Already active (skip)</span>
                  </div>
                  <div className="admin-summary-chip">
                    <strong>{bulkPreview.revokedExisting.length}</strong>
                    <span>Existing revoked</span>
                  </div>
                  <div className="admin-summary-chip">
                    <strong>
                      {parsedBulk.invalidEntries.length} / {parsedBulk.duplicatesRemoved}
                    </strong>
                    <span>Invalid / Duplicates removed</span>
                  </div>
                </div>

                {parsedBulk.invalidEntries.length > 0 && (
                  <div style={{ marginBottom: "1rem" }}>
                    <strong style={{ fontSize: "0.84rem", color: "#b91c1c" }}>
                      Invalid Entries ({parsedBulk.invalidEntries.length})
                    </strong>
                    <div className="admin-preview-list" style={{ marginTop: "0.35rem" }}>
                      {parsedBulk.invalidEntries.slice(0, 100).map((entry, idx) => (
                        <div key={`${entry.row}-${idx}`}>
                          Line {entry.row}: {entry.raw} &mdash; {entry.reason}
                        </div>
                      ))}
                      {parsedBulk.invalidEntries.length > 100 && (
                        <div>...and {parsedBulk.invalidEntries.length - 100} more invalid entries</div>
                      )}
                    </div>
                  </div>
                )}

                {bulkPreview.toAdd.length > 0 && (
                  <div style={{ marginBottom: "1rem" }}>
                    <strong style={{ fontSize: "0.84rem" }}>
                      New Records Preview ({bulkPreview.toAdd.length})
                    </strong>
                    <div className="admin-preview-list" style={{ marginTop: "0.35rem" }}>
                      {bulkPreview.toAdd.slice(0, 100).map((email) => (
                        <div key={email}>{email}</div>
                      ))}
                      {bulkPreview.toAdd.length > 100 && (
                        <div>...and {bulkPreview.toAdd.length - 100} more valid emails</div>
                      )}
                    </div>
                  </div>
                )}

                <div>
                  <strong style={{ fontSize: "0.84rem" }}>Supported CSV Format Example</strong>
                  <pre className="admin-csv-sample">{SAMPLE_TESTER_CSV.trim()}</pre>
                </div>
              </Card>
            </div>
          )}
        </section>
      </div>

      {/* REVOKE CONFIRMATION MODAL */}
      {revokeTarget && (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="revoke-dialog-title">
          <div className="admin-modal">
            <h3 id="revoke-dialog-title">Revoke Tester Access?</h3>
            <p>
              Revoking <strong>{revokeTarget.email}</strong> immediately blocks them from
              requesting new invite OTPs, signing in during invite-only mode, calling
              authenticated APIs, and holding active Socket.IO connections.
            </p>
            <div className="admin-modal-actions">
              <Button
                variant="outline"
                onClick={() => setRevokeTarget(null)}
                disabled={mutatingEmail === revokeTarget.email}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                loading={mutatingEmail === revokeTarget.email}
                onClick={handleConfirmRevoke}
              >
                Confirm Revoke Access
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* BULK IMPORT CONFIRMATION MODAL */}
      {confirmBulkOpen && (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="bulk-confirm-title">
          <div className="admin-modal">
            <h3 id="bulk-confirm-title">Confirm Bulk Tester Import</h3>
            <p>
              You are about to import <strong>{bulkPreview.toAdd.length}</strong> new tester
              email(s) into MongoDB
              {reactivateRevoked && bulkPreview.revokedExisting.length > 0
                ? ` and restore ${bulkPreview.revokedExisting.length} revoked tester(s)`
                : ""}
              . Existing active records ({bulkPreview.alreadyActive.length}) will not be
              overwritten, and {parsedBulk.invalidEntries.length} invalid entries will be
              excluded.
            </p>
            <div className="admin-modal-actions">
              <Button
                variant="outline"
                onClick={() => setConfirmBulkOpen(false)}
                disabled={importingBulk}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                loading={importingBulk}
                onClick={handleConfirmBulkImport}
              >
                Confirm &amp; Import
              </Button>
            </div>
          </div>
        </div>
      )}
    </BackgroundGrid>
  );
};

export default AdminDashboardPage;
