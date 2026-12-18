import { useState, useEffect, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import { battleAPI } from "../../services/api";
import { getBattleSocket, disconnectBattleSocket } from "../../services/socket";

export const BattleInvitationToast = () => {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [invitations, setInvitations] = useState([]);
  const [busyId, setBusyId] = useState(null);

  const loadPending = useCallback(async () => {
    if (!isAuthenticated || !user?.username) return;
    try {
      const res = await battleAPI.getInvitations();
      setInvitations(res.received || []);
    } catch {
      // Non-fatal background check
    }
  }, [isAuthenticated, user?.username]);

  useEffect(() => {
    if (!isAuthenticated || !user?.username) {
      disconnectBattleSocket();
      setInvitations([]);
      return;
    }

    loadPending();
    const socket = getBattleSocket();
    if (!socket) return;

    const onInvitation = (inv) => {
      if (!inv?.id) return;
      setInvitations((prev) => {
        if (prev.some((x) => x.id === inv.id)) return prev;
        return [inv, ...prev];
      });
    };

    const onDeclinedOrCancelled = ({ battleId }) => {
      setInvitations((prev) => prev.filter((x) => x.id !== battleId));
    };

    const onAccepted = ({ battleId, battleMode }) => {
      setInvitations((prev) => prev.filter((x) => x.id !== battleId));
      const baseRoute =
        battleMode === "terminal_battle" ? "/arena/terminal-battle" : "/arena/quick-battle";
      if (!location.pathname.includes(`${baseRoute}/${battleId}`)) {
        navigate(`${baseRoute}/${battleId}`);
      }
    };

    socket.on("connect", loadPending);
    socket.on("battle:invitation", onInvitation);
    socket.on("battle:invitation-declined", onDeclinedOrCancelled);
    socket.on("battle:invitation-accepted", onAccepted);

    return () => {
      socket.off("connect", loadPending);
      socket.off("battle:invitation", onInvitation);
      socket.off("battle:invitation-declined", onDeclinedOrCancelled);
      socket.off("battle:invitation-accepted", onAccepted);
    };
  }, [isAuthenticated, user?.username, loadPending, navigate, location.pathname]);

  if (!isAuthenticated || invitations.length === 0) {
    return null;
  }

  const inv = invitations[0];

  const handleAccept = async () => {
    setBusyId(inv.id);
    try {
      await battleAPI.acceptInvitation(inv.id);
      setInvitations((prev) => prev.filter((x) => x.id !== inv.id));
      const baseRoute =
        inv.battleMode === "terminal_battle" ? "/arena/terminal-battle" : "/arena/quick-battle";
      navigate(`${baseRoute}/${inv.id}`);
    } catch {
      await loadPending();
    } finally {
      setBusyId(null);
    }
  };

  const handleDecline = async () => {
    setBusyId(inv.id);
    try {
      await battleAPI.declineInvitation(inv.id);
      setInvitations((prev) => prev.filter((x) => x.id !== inv.id));
    } catch {
      await loadPending();
    } finally {
      setBusyId(null);
    }
  };

  const isTerminal = inv.battleMode === "terminal_battle";

  return (
    <div
      className="battle-invite-toast"
      role="dialog"
      aria-label={isTerminal ? "Incoming Terminal Battle Challenge" : "Incoming Quick Battle Challenge"}
    >
      <div className="battle-invite-toast-badge">
        {isTerminal ? "TERMINAL BATTLE CHALLENGE" : "QUICK BATTLE CHALLENGE"}
      </div>
      <p className="battle-invite-toast-title">
        <strong>{inv.challenger?.name || "A friend"}</strong>
        {inv.challenger?.username ? ` (@${inv.challenger.username})` : ""} challenged you!
      </p>
      <p className="battle-invite-toast-meta">
        Rating: {inv.challenger?.rating ?? 1000} &middot;{" "}
        {inv.isGeneralDevOpsFallback
          ? "General DevOps"
          : (inv.eligibleModules || []).map((m) => m.toUpperCase()).join(", ")}
      </p>
      <div className="battle-invite-toast-actions">
        <button
          type="button"
          className="btn-friends-primary"
          disabled={busyId === inv.id}
          onClick={handleAccept}
        >
          {busyId === inv.id ? "Joining..." : "Accept"}
        </button>
        <button
          type="button"
          className="btn-friends-danger"
          disabled={busyId === inv.id}
          onClick={handleDecline}
        >
          Decline
        </button>
      </div>
    </div>
  );
};

export default BattleInvitationToast;
