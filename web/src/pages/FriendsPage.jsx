import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { friendsAPI } from "../services/api";

const TABS = [
  { id: "friends", label: "My Friends" },
  { id: "find", label: "Find Friends" },
  { id: "received", label: "Received" },
  { id: "sent", label: "Sent" },
  { id: "blocked", label: "Blocked" },
];

const PAGE_SIZE = 12;

function UserAvatar({ user }) {
  if (user?.avatar) {
    return <img src={user.avatar} alt={user.name || "User"} className="friend-avatar-img" />;
  }
  return (
    <div className="friend-avatar-placeholder" aria-hidden="true">
      {user?.name ? user.name.charAt(0).toUpperCase() : "U"}
    </div>
  );
}

function PaginationControls({ pagination, onPageChange, loading }) {
  if (!pagination || pagination.totalPages <= 1) return null;
  const { page, totalPages, total } = pagination;
  return (
    <div className="friends-pagination">
      <button
        type="button"
        className="btn-page"
        disabled={loading || page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        &larr; Previous
      </button>
      <span className="pagination-meta">
        Page {page} of {totalPages} ({total} total)
      </span>
      <button
        type="button"
        className="btn-page"
        disabled={loading || page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        Next &rarr;
      </button>
    </div>
  );
}

export const FriendsPage = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("friends");
  const [copiedId, setCopiedId] = useState(false);

  const [banner, setBanner] = useState({ type: "", text: "" });
  const [busyKey, setBusyKey] = useState(null);

  // My Friends state
  const [friends, setFriends] = useState([]);
  const [friendsQuery, setFriendsQuery] = useState("");
  const [friendsPage, setFriendsPage] = useState(1);
  const [friendsPagination, setFriendsPagination] = useState(null);
  const [friendsLoading, setFriendsLoading] = useState(false);

  // Find Friends state
  const [searchInput, setSearchInput] = useState("");
  const [searchSubmittedQuery, setSearchSubmittedQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchPage, setSearchPage] = useState(1);
  const [searchPagination, setSearchPagination] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);

  // Received Requests state
  const [received, setReceived] = useState([]);
  const [receivedPage, setReceivedPage] = useState(1);
  const [receivedPagination, setReceivedPagination] = useState(null);
  const [receivedLoading, setReceivedLoading] = useState(false);

  // Sent Requests state
  const [sent, setSent] = useState([]);
  const [sentPage, setSentPage] = useState(1);
  const [sentPagination, setSentPagination] = useState(null);
  const [sentLoading, setSentLoading] = useState(false);

  // Blocked Users state
  const [blocked, setBlocked] = useState([]);
  const [blockedPage, setBlockedPage] = useState(1);
  const [blockedPagination, setBlockedPagination] = useState(null);
  const [blockedLoading, setBlockedLoading] = useState(false);

  const showMessage = (type, text) => {
    setBanner({ type, text });
  };

  const handleCopyFriendId = () => {
    if (!user?.friendId || !navigator?.clipboard) return;
    navigator.clipboard.writeText(user.friendId).then(() => {
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    });
  };

  const loadFriends = useCallback(async (q = friendsQuery, page = friendsPage) => {
    setFriendsLoading(true);
    try {
      const res = await friendsAPI.getMyFriends(q, page, PAGE_SIZE);
      setFriends(res.friends || []);
      setFriendsPagination(res.pagination || null);
    } catch (err) {
      showMessage("error", err.message || "Failed to load friends.");
    } finally {
      setFriendsLoading(false);
    }
  }, [friendsQuery, friendsPage]);

  const loadReceived = useCallback(async (page = receivedPage) => {
    setReceivedLoading(true);
    try {
      const res = await friendsAPI.getReceivedRequests(page, PAGE_SIZE);
      setReceived(res.requests || []);
      setReceivedPagination(res.pagination || null);
    } catch (err) {
      showMessage("error", err.message || "Failed to load received requests.");
    } finally {
      setReceivedLoading(false);
    }
  }, [receivedPage]);

  const loadSent = useCallback(async (page = sentPage) => {
    setSentLoading(true);
    try {
      const res = await friendsAPI.getSentRequests(page, PAGE_SIZE);
      setSent(res.requests || []);
      setSentPagination(res.pagination || null);
    } catch (err) {
      showMessage("error", err.message || "Failed to load sent requests.");
    } finally {
      setSentLoading(false);
    }
  }, [sentPage]);

  const loadBlocked = useCallback(async (page = blockedPage) => {
    setBlockedLoading(true);
    try {
      const res = await friendsAPI.getBlockedUsers(page, PAGE_SIZE);
      setBlocked(res.blockedUsers || []);
      setBlockedPagination(res.pagination || null);
    } catch (err) {
      showMessage("error", err.message || "Failed to load blocked users.");
    } finally {
      setBlockedLoading(false);
    }
  }, [blockedPage]);

  const runSearch = useCallback(async (q, page = 1) => {
    const clean = q.trim();
    setSearchSubmittedQuery(clean);
    if (clean.length < 2) {
      setSearchResults([]);
      setSearchPagination(null);
      return;
    }
    setSearchLoading(true);
    try {
      const res = await friendsAPI.searchUsers(clean, page, PAGE_SIZE);
      setSearchResults(res.results || []);
      setSearchPagination(res.pagination || null);
    } catch (err) {
      showMessage("error", err.message || "Search failed.");
    } finally {
      setSearchLoading(false);
    }
  }, []);

  // Load initial counts / active tab data
  useEffect(() => {
    loadFriends(friendsQuery, friendsPage);
  }, [loadFriends, friendsQuery, friendsPage]);

  useEffect(() => {
    loadReceived(receivedPage);
  }, [loadReceived, receivedPage]);

  useEffect(() => {
    if (activeTab === "sent") loadSent(sentPage);
    if (activeTab === "blocked") loadBlocked(blockedPage);
  }, [activeTab, loadSent, sentPage, loadBlocked, blockedPage]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setBanner({ type: "", text: "" });
    setSearchPage(1);
    runSearch(searchInput, 1);
  };

  const handleSendRequest = async (targetUser) => {
    setBusyKey(`send:${targetUser.id}`);
    setBanner({ type: "", text: "" });
    try {
      const res = await friendsAPI.sendRequest({ targetUserId: targetUser.id });
      showMessage("success", res.message || "Friend request sent.");
      if (searchSubmittedQuery) {
        await runSearch(searchSubmittedQuery, searchPage);
      }
      if (res.autoAccepted) {
        await Promise.all([loadFriends(), loadReceived()]);
      } else {
        await loadSent();
      }
    } catch (err) {
      showMessage("error", err.message || "Could not send friend request.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleAccept = async (requestId) => {
    setBusyKey(`accept:${requestId}`);
    setBanner({ type: "", text: "" });
    try {
      const res = await friendsAPI.acceptRequest(requestId);
      showMessage("success", res.message || "Friend request accepted.");
      await Promise.all([loadReceived(), loadFriends()]);
      if (searchSubmittedQuery) await runSearch(searchSubmittedQuery, searchPage);
    } catch (err) {
      showMessage("error", err.message || "Failed to accept request.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleReject = async (requestId) => {
    setBusyKey(`reject:${requestId}`);
    setBanner({ type: "", text: "" });
    try {
      const res = await friendsAPI.rejectRequest(requestId);
      showMessage("success", res.message || "Friend request rejected.");
      await loadReceived();
    } catch (err) {
      showMessage("error", err.message || "Failed to reject request.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleCancelSent = async (requestId) => {
    setBusyKey(`cancel:${requestId}`);
    setBanner({ type: "", text: "" });
    try {
      const res = await friendsAPI.cancelRequest(requestId);
      showMessage("success", res.message || "Friend request cancelled.");
      await loadSent();
      if (searchSubmittedQuery) await runSearch(searchSubmittedQuery, searchPage);
    } catch (err) {
      showMessage("error", err.message || "Failed to cancel request.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleRemoveFriend = async (friendUser) => {
    setBusyKey(`remove:${friendUser.id}`);
    setBanner({ type: "", text: "" });
    try {
      const res = await friendsAPI.removeFriend(friendUser.id);
      showMessage("success", res.message || `Removed ${friendUser.name} from friends.`);
      await loadFriends();
    } catch (err) {
      showMessage("error", err.message || "Failed to remove friend.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleUnblock = async (blockedUser) => {
    setBusyKey(`unblock:${blockedUser.id}`);
    setBanner({ type: "", text: "" });
    try {
      const res = await friendsAPI.unblockUser(blockedUser.id);
      showMessage("success", res.message || `Unblocked ${blockedUser.name}.`);
      await loadBlocked();
    } catch (err) {
      showMessage("error", err.message || "Failed to unblock user.");
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="friends-page-wrapper">
      <div className="friends-page-container">
        <header className="friends-header-card">
          <div>
            <span className="friends-kicker">DevOps Arena Social</span>
            <h1>Friends &amp; Connections</h1>
            <p className="friends-subtitle">
              Connect with fellow learners by username or Friend ID to prepare for DevOps Arena challenges.
            </p>
          </div>
          <div className="friends-identity-box">
            {user?.username && (
              <div className="identity-row">
                <span className="identity-label">Username</span>
                <span className="identity-value">@{user.username}</span>
              </div>
            )}
            <div className="identity-row">
              <span className="identity-label">Your Friend ID</span>
              <div className="identity-copy-wrap">
                <code className="friend-id-code">{user?.friendId || "Pending"}</code>
                {user?.friendId && (
                  <button
                    type="button"
                    className="btn-copy-id"
                    onClick={handleCopyFriendId}
                  >
                    {copiedId ? "Copied!" : "Copy"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </header>

        {banner.text && (
          <div
            className={banner.type === "error" ? "alert-error" : "alert-success"}
            role={banner.type === "error" ? "alert" : "status"}
          >
            <span>{banner.text}</span>
          </div>
        )}

        <div className="friends-tabs-bar" role="tablist" aria-label="Friends sections">
          {TABS.map((tab) => {
            const countBadge =
              tab.id === "received" && receivedPagination?.total > 0
                ? receivedPagination.total
                : tab.id === "friends" && friendsPagination?.total > 0
                ? friendsPagination.total
                : null;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`friends-tab-btn ${activeTab === tab.id ? "friends-tab-active" : ""}`}
                onClick={() => {
                  setActiveTab(tab.id);
                  setBanner({ type: "", text: "" });
                }}
              >
                <span>{tab.label}</span>
                {countBadge !== null && <span className="friends-tab-badge">{countBadge}</span>}
              </button>
            );
          })}
        </div>

        {/* TAB 1: MY FRIENDS */}
        {activeTab === "friends" && (
          <section className="friends-panel">
            <div className="friends-toolbar">
              <input
                type="search"
                className="friends-search-input"
                placeholder="Filter friends by name, @username, or Friend ID..."
                value={friendsQuery}
                onChange={(e) => {
                  setFriendsQuery(e.target.value);
                  setFriendsPage(1);
                }}
                aria-label="Filter friends"
              />
            </div>

            {friendsLoading ? (
              <div className="friends-empty-state">Loading your friends...</div>
            ) : friends.length === 0 ? (
              <div className="friends-empty-state">
                <p>
                  {friendsQuery
                    ? "No friends matched your filter."
                    : "You haven't added any friends yet."}
                </p>
                {!friendsQuery && (
                  <button
                    type="button"
                    className="btn-friends-primary"
                    onClick={() => setActiveTab("find")}
                  >
                    Find Friends
                  </button>
                )}
              </div>
            ) : (
              <div className="friends-grid">
                {friends.map((f) => (
                  <div key={f.id} className="friend-card">
                    <div className="friend-card-top">
                      <UserAvatar user={f} />
                      <div className="friend-card-meta">
                        <Link to={`/friends/${f.username || f.id}`} className="friend-name-link">
                          {f.name}
                        </Link>
                        <div className="friend-handles">
                          {f.username && <span>@{f.username}</span>}
                          {f.friendId && <code>{f.friendId}</code>}
                        </div>
                      </div>
                    </div>
                    <div className="friend-card-actions">
                      <Link to={`/friends/${f.username || f.id}`} className="btn-friends-secondary">
                        View Profile
                      </Link>
                      <button
                        type="button"
                        className="btn-friends-danger"
                        disabled={busyKey === `remove:${f.id}`}
                        onClick={() => handleRemoveFriend(f)}
                      >
                        {busyKey === `remove:${f.id}` ? "Removing..." : "Remove"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <PaginationControls
              pagination={friendsPagination}
              loading={friendsLoading}
              onPageChange={(p) => setFriendsPage(p)}
            />
          </section>
        )}

        {/* TAB 2: FIND FRIENDS */}
        {activeTab === "find" && (
          <section className="friends-panel">
            <form onSubmit={handleSearchSubmit} className="friends-search-form">
              <input
                type="search"
                className="friends-search-input"
                placeholder="Search by @username, Friend ID (e.g. DEV-8K29XQ), or name..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                aria-label="Search users by username or Friend ID"
              />
              <button
                type="submit"
                className="btn-friends-primary"
                disabled={searchLoading || searchInput.trim().length < 2}
              >
                {searchLoading ? "Searching..." : "Search"}
              </button>
            </form>

            {searchLoading ? (
              <div className="friends-empty-state">Searching users...</div>
            ) : !searchSubmittedQuery ? (
              <div className="friends-empty-state">
                Enter at least 2 characters of a username, Friend ID, or name to find learners.
              </div>
            ) : searchResults.length === 0 ? (
              <div className="friends-empty-state">
                No users found for &ldquo;{searchSubmittedQuery}&rdquo;.
              </div>
            ) : (
              <div className="friends-grid">
                {searchResults.map((u) => (
                  <div key={u.id} className="friend-card">
                    <div className="friend-card-top">
                      <UserAvatar user={u} />
                      <div className="friend-card-meta">
                        <Link to={`/friends/${u.username || u.id}`} className="friend-name-link">
                          {u.name}
                        </Link>
                        <div className="friend-handles">
                          {u.username && <span>@{u.username}</span>}
                          {u.friendId && <code>{u.friendId}</code>}
                        </div>
                      </div>
                    </div>
                    <div className="friend-card-actions">
                      <Link to={`/friends/${u.username || u.id}`} className="btn-friends-secondary">
                        Profile
                      </Link>
                      {u.relationshipStatus === "friends" && (
                        <span className="rel-status-pill rel-friends">Friends</span>
                      )}
                      {u.relationshipStatus === "request_sent" && (
                        <span className="rel-status-pill rel-pending">Request Sent</span>
                      )}
                      {u.relationshipStatus === "request_received" && (
                        <button
                          type="button"
                          className="btn-friends-primary"
                          disabled={busyKey === `accept:${u.friendshipId}`}
                          onClick={() => handleAccept(u.friendshipId)}
                        >
                          Accept Request
                        </button>
                      )}
                      {u.relationshipStatus === "rejected_cooldown" && (
                        <span className="rel-status-pill rel-muted">Declined Recently</span>
                      )}
                      {u.relationshipStatus === "none" && (
                        <button
                          type="button"
                          className="btn-friends-primary"
                          disabled={busyKey === `send:${u.id}`}
                          onClick={() => handleSendRequest(u)}
                        >
                          {busyKey === `send:${u.id}` ? "Sending..." : "Add Friend"}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <PaginationControls
              pagination={searchPagination}
              loading={searchLoading}
              onPageChange={(p) => {
                setSearchPage(p);
                runSearch(searchSubmittedQuery, p);
              }}
            />
          </section>
        )}

        {/* TAB 3: RECEIVED REQUESTS */}
        {activeTab === "received" && (
          <section className="friends-panel">
            {receivedLoading ? (
              <div className="friends-empty-state">Loading received requests...</div>
            ) : received.length === 0 ? (
              <div className="friends-empty-state">No incoming friend requests.</div>
            ) : (
              <div className="friends-grid">
                {received.map((reqItem) => (
                  <div key={reqItem.id} className="friend-card">
                    <div className="friend-card-top">
                      <UserAvatar user={reqItem.from} />
                      <div className="friend-card-meta">
                        <Link
                          to={`/friends/${reqItem.from?.username || reqItem.from?.id}`}
                          className="friend-name-link"
                        >
                          {reqItem.from?.name}
                        </Link>
                        <div className="friend-handles">
                          {reqItem.from?.username && <span>@{reqItem.from.username}</span>}
                          {reqItem.from?.friendId && <code>{reqItem.from.friendId}</code>}
                        </div>
                      </div>
                    </div>
                    <div className="friend-card-actions">
                      <button
                        type="button"
                        className="btn-friends-primary"
                        disabled={busyKey === `accept:${reqItem.id}`}
                        onClick={() => handleAccept(reqItem.id)}
                      >
                        {busyKey === `accept:${reqItem.id}` ? "Accepting..." : "Accept"}
                      </button>
                      <button
                        type="button"
                        className="btn-friends-danger"
                        disabled={busyKey === `reject:${reqItem.id}`}
                        onClick={() => handleReject(reqItem.id)}
                      >
                        {busyKey === `reject:${reqItem.id}` ? "Rejecting..." : "Reject"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <PaginationControls
              pagination={receivedPagination}
              loading={receivedLoading}
              onPageChange={(p) => setReceivedPage(p)}
            />
          </section>
        )}

        {/* TAB 4: SENT REQUESTS */}
        {activeTab === "sent" && (
          <section className="friends-panel">
            {sentLoading ? (
              <div className="friends-empty-state">Loading sent requests...</div>
            ) : sent.length === 0 ? (
              <div className="friends-empty-state">No pending outgoing friend requests.</div>
            ) : (
              <div className="friends-grid">
                {sent.map((reqItem) => (
                  <div key={reqItem.id} className="friend-card">
                    <div className="friend-card-top">
                      <UserAvatar user={reqItem.to} />
                      <div className="friend-card-meta">
                        <Link
                          to={`/friends/${reqItem.to?.username || reqItem.to?.id}`}
                          className="friend-name-link"
                        >
                          {reqItem.to?.name}
                        </Link>
                        <div className="friend-handles">
                          {reqItem.to?.username && <span>@{reqItem.to.username}</span>}
                          {reqItem.to?.friendId && <code>{reqItem.to.friendId}</code>}
                        </div>
                      </div>
                    </div>
                    <div className="friend-card-actions">
                      <span className="rel-status-pill rel-pending">Pending</span>
                      <button
                        type="button"
                        className="btn-friends-danger"
                        disabled={busyKey === `cancel:${reqItem.id}`}
                        onClick={() => handleCancelSent(reqItem.id)}
                      >
                        {busyKey === `cancel:${reqItem.id}` ? "Cancelling..." : "Cancel Request"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <PaginationControls
              pagination={sentPagination}
              loading={sentLoading}
              onPageChange={(p) => setSentPage(p)}
            />
          </section>
        )}

        {/* TAB 5: BLOCKED USERS */}
        {activeTab === "blocked" && (
          <section className="friends-panel">
            {blockedLoading ? (
              <div className="friends-empty-state">Loading blocked accounts...</div>
            ) : blocked.length === 0 ? (
              <div className="friends-empty-state">You have not blocked any users.</div>
            ) : (
              <div className="friends-grid">
                {blocked.map((b) => (
                  <div key={b.id} className="friend-card">
                    <div className="friend-card-top">
                      <UserAvatar user={b} />
                      <div className="friend-card-meta">
                        <span className="friend-name-link">{b.name}</span>
                        <div className="friend-handles">
                          {b.username && <span>@{b.username}</span>}
                          {b.friendId && <code>{b.friendId}</code>}
                        </div>
                      </div>
                    </div>
                    <div className="friend-card-actions">
                      <button
                        type="button"
                        className="btn-friends-secondary"
                        disabled={busyKey === `unblock:${b.id}`}
                        onClick={() => handleUnblock(b)}
                      >
                        {busyKey === `unblock:${b.id}` ? "Unblocking..." : "Unblock"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <PaginationControls
              pagination={blockedPagination}
              loading={blockedLoading}
              onPageChange={(p) => setBlockedPage(p)}
            />
          </section>
        )}
      </div>
    </div>
  );
};

export default FriendsPage;
