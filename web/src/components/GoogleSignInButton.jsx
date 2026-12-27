import { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/useAuth";
import { useNavigate, useLocation } from "react-router-dom";
import { resolveApiBaseUrl } from "../services/api";
import {
  clearGoogleCredentialHandler,
  ensureGoogleIdentityInitialized,
  loadGoogleGsiScript,
} from "../services/googleGsi";

let cachedPublicGoogleClientId = null;
let pendingPublicConfigFetch = null;

async function fetchPublicGoogleClientId() {
  if (cachedPublicGoogleClientId) return cachedPublicGoogleClientId;
  const apiBase = resolveApiBaseUrl();
  if (!apiBase) return null;
  if (!pendingPublicConfigFetch) {
    pendingPublicConfigFetch = fetch(`${apiBase}/auth/public-config`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const id = String(data?.googleClientId || "").trim();
        cachedPublicGoogleClientId = id || null;
        return cachedPublicGoogleClientId;
      })
      .catch(() => null)
      .finally(() => {
        pendingPublicConfigFetch = null;
      });
  }
  return pendingPublicConfigFetch;
}

/**
 * Google Sign-In Component using Google Identity Services (GIS)
 * Verifies ID token on the Express backend without trusting client-side profile data.
 */
export const GoogleSignInButton = ({ text = "continue_with" }) => {
  const { googleLogin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const buttonRef = useRef(null);
  const authActionsRef = useRef({ googleLogin, navigate, from: "/dashboard" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [isWakingUp, setIsWakingUp] = useState(false);

  const envGoogleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const hasBuildClientId =
    Boolean(envGoogleClientId) && !envGoogleClientId.includes("your_google_client_id");
  const [resolvedClientId, setResolvedClientId] = useState(() =>
    hasBuildClientId ? envGoogleClientId : cachedPublicGoogleClientId || ""
  );
  const googleClientId = hasBuildClientId ? envGoogleClientId : resolvedClientId;
  const from = location.state?.from?.pathname || "/dashboard";

  useEffect(() => {
    if (hasBuildClientId || !import.meta.env.PROD || resolvedClientId) return;
    let active = true;
    fetchPublicGoogleClientId().then((id) => {
      if (active && id) setResolvedClientId(id);
    });
    return () => {
      active = false;
    };
  }, [hasBuildClientId, resolvedClientId]);

  useEffect(() => {
    authActionsRef.current = { googleLogin, navigate, from };
  }, [googleLogin, navigate, from]);

  useEffect(() => {
    // If no client ID configured yet, don't attempt to load GIS
    if (!googleClientId || googleClientId.includes("your_google_client_id")) {
      return;
    }

    let cancelled = false;

    const handleCredentialResponse = async (response) => {
      setError("");
      setLoading(true);
      const slowTimer = setTimeout(() => {
        setIsWakingUp(true);
      }, 1500);

      try {
        if (!response?.credential) {
          throw new Error("No credential received from Google");
        }
        const {
          googleLogin: doGoogleLogin,
          navigate: navigateTo,
          from: redirectPath,
        } = authActionsRef.current;
        await doGoogleLogin(response.credential);
        navigateTo(redirectPath, { replace: true });
      } catch (err) {
        setError(err.message || "Google sign-in failed");
      } finally {
        clearTimeout(slowTimer);
        setLoading(false);
        setIsWakingUp(false);
      }
    };

    loadGoogleGsiScript()
      .then(() => {
        if (cancelled || !buttonRef.current || !window.google?.accounts?.id) {
          return;
        }
        try {
          const initialized = ensureGoogleIdentityInitialized(
            googleClientId,
            handleCredentialResponse
          );
          if (!initialized) {
            return;
          }

          buttonRef.current.replaceChildren();
          window.google.accounts.id.renderButton(buttonRef.current, {
            theme: "filled_black",
            size: "large",
            width: 380,
            text,
            shape: "rectangular",
          });
        } catch (e) {
          console.error("Failed to render Google Sign-In button", e);
        }
      })
      .catch((e) => {
        if (!cancelled) {
          console.error("Failed to load Google Sign-In SDK", e);
        }
      });

    return () => {
      cancelled = true;
      clearGoogleCredentialHandler(handleCredentialResponse);
    };
  }, [googleClientId, text]);

  // If Client ID is placeholder or missing, show informative banner for the developer
  if (!googleClientId || googleClientId.includes("your_google_client_id")) {
    return (
      <div className="google-auth-notice">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
        <span>
          To enable Google Sign-In, add your <code>VITE_GOOGLE_CLIENT_ID</code> in <code>web/.env</code> and <code>server/.env</code>.
        </span>
      </div>
    );
  }

  return (
    <div className="google-auth-wrapper">
      {error && (
        <div className="alert-error" style={{ marginBottom: "0.75rem" }}>
          <span>{error}</span>
        </div>
      )}
      {loading && (
        <div className="google-loading-text">
          {isWakingUp
            ? "Connecting to secure cloud server (waking up backend)..."
            : "Verifying Google account with server..."}
        </div>
      )}
      <div ref={buttonRef} className="google-btn-container"></div>
    </div>
  );
};

export default GoogleSignInButton;
