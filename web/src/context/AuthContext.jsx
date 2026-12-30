import { useState, useEffect, useCallback, useMemo } from "react";
import { authAPI, tokenStorage } from "../services/api";
import { disconnectBattleSocket } from "../services/socket";
import { AuthContext } from "./authContextInstance";


function resolveDefaultAuthMode() {
  const configured = String(import.meta.env.VITE_AUTH_MODE || "")
    .trim()
    .toLowerCase();
  if (configured === "invite_only" || configured === "normal") {
    return configured;
  }
  // Fail closed in production so offline/unreachable /api/auth/mode never exposes open signup
  return import.meta.env.PROD ? "invite_only" : "normal";
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [authMode, setAuthMode] = useState(resolveDefaultAuthMode);
  const [authModeLoaded, setAuthModeLoaded] = useState(false);
  const [authModeError, setAuthModeError] = useState(null);

  const refreshAuthMode = useCallback(async () => {
    try {
      const res = await authAPI.getMode();
      if (res?.authMode) {
        setAuthMode(res.authMode === "invite_only" ? "invite_only" : "normal");
      }
      setAuthModeError(null);
      return res?.authMode || resolveDefaultAuthMode();
    } catch {
      // Fail closed to invite_only in production or once invite_only was observed
      setAuthMode((prev) =>
        import.meta.env.PROD || prev === "invite_only" ? "invite_only" : prev
      );
      setAuthModeError(
        "Unable to reach the LearnOps server. Check your internet connection and retry."
      );
      return null;
    } finally {
      setAuthModeLoaded(true);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    authAPI
      .getMode()
      .then((res) => {
        if (isMounted && res?.authMode) {
          setAuthMode(res.authMode === "invite_only" ? "invite_only" : "normal");
          setAuthModeError(null);
        }
      })
      .catch(() => {
        if (isMounted) {
          setAuthMode((prev) =>
            import.meta.env.PROD || prev === "invite_only" ? "invite_only" : prev
          );
          setAuthModeError(
            "Unable to reach the LearnOps server. Check your internet connection and retry."
          );
        }
      })
      .finally(() => {
        if (isMounted) {
          setAuthModeLoaded(true);
        }
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Restore authenticated session on application startup
  const checkAuthStatus = useCallback(async () => {
    const token = tokenStorage.get();

    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const response = await authAPI.getMe();
      if (response && response.user) {
        setUser(response.user);
      } else {
        tokenStorage.remove();
        setUser(null);
      }
    } catch {
      // Token is invalid, expired, or server returned 401
      tokenStorage.remove();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    (async () => {
      const token = tokenStorage.get();
      if (!token) {
        if (isMounted) {
          setUser(null);
          setLoading(false);
        }
        return;
      }

      try {
        const response = await authAPI.getMe();
        if (isMounted && response?.user) {
          setUser(response.user);
        }
      } catch {
        tokenStorage.remove();
        if (isMounted) {
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    })();

    return () => {
      isMounted = false;
    };
  }, []);

  // Login action
  const login = useCallback(async (email, password) => {
    setAuthError(null);
    try {
      const response = await authAPI.login({ email, password });
      if (response.token && response.user) {
        tokenStorage.set(response.token);
        setUser(response.user);
        return { success: true, user: response.user };
      }
      throw new Error("Invalid response from server");
    } catch (err) {
      const message = err.message || "Failed to log in";
      setAuthError(message);
      throw err;
    }
  }, []);

  // Register action (creates unverified account & triggers OTP dispatch)
  const register = useCallback(async (name, email, password, username) => {
    setAuthError(null);
    try {
      const payload = { name, email, password };
      if (username && username.trim()) {
        payload.username = username.trim().toLowerCase();
      }
      const response = await authAPI.register(payload);
      return {
        success: true,
        requireOtp: response.requireOtp ?? true,
        email: response.email || email,
        message: response.message,
      };
    } catch (err) {
      const message = err.message || "Registration failed";
      setAuthError(message);
      throw err;
    }
  }, []);

  // Verify Email action (verifies OTP, saves token, authenticates session)
  const verifyEmail = useCallback(async (email, otp) => {
    setAuthError(null);
    try {
      const response = await authAPI.verifyEmail({ email, otp });
      if (response.token && response.user) {
        tokenStorage.set(response.token);
        setUser(response.user);
        return { success: true, user: response.user, message: response.message };
      }
      return response;
    } catch (err) {
      const message = err.message || "Verification failed";
      setAuthError(message);
      throw err;
    }
  }, []);

  // Resend OTP action
  const resendOtp = useCallback(async (email) => {
    setAuthError(null);
    try {
      const response = await authAPI.resendOtp({ email });
      return response;
    } catch (err) {
      const message = err.message || "Failed to resend verification code";
      setAuthError(message);
      throw err;
    }
  }, []);

  // Google Login action
  const googleLogin = useCallback(async (idToken) => {
    setAuthError(null);
    try {
      const response = await authAPI.googleLogin(idToken);
      if (response.token && response.user) {
        tokenStorage.set(response.token);
        setUser(response.user);
        return { success: true, user: response.user };
      }
      throw new Error("Invalid response from server during Google sign-in");
    } catch (err) {
      const message = err.message || "Google sign-in failed";
      setAuthError(message);
      throw err;
    }
  }, []);

  // Logout action
  const logout = useCallback(() => {
    if (tokenStorage.get()) {
      authAPI.logout().catch(() => {});
    }
    disconnectBattleSocket();
    tokenStorage.remove();
    setUser(null);
    setAuthError(null);
  }, []);

  // Update Profile action (supports string name or { name, bio, privacy })
  const updateProfile = useCallback(async (payloadOrName) => {
    setAuthError(null);
    try {
      const payload =
        typeof payloadOrName === "string" ? { name: payloadOrName } : payloadOrName;
      const response = await authAPI.updateProfile(payload);
      if (response.user) {
        setUser((prev) => ({ ...prev, ...response.user }));
        return response.user;
      }
      throw new Error("Invalid response from server");
    } catch (err) {
      const message = err.message || "Failed to update profile";
      setAuthError(message);
      throw err;
    }
  }, []);

  // Complete one-time username setup
  const setUsername = useCallback(async (username) => {
    setAuthError(null);
    try {
      const response = await authAPI.setUsername(username);
      if (response.user) {
        setUser((prev) => ({ ...prev, ...response.user }));
        return response.user;
      }
      throw new Error("Invalid response from server");
    } catch (err) {
      const message = err.message || "Failed to save username";
      setAuthError(message);
      throw err;
    }
  }, []);

  // Invite-only OTP actions
  const requestInviteOtp = useCallback(async (email) => {
    setAuthError(null);
    try {
      return await authAPI.requestInviteOtp(email);
    } catch (err) {
      const message = err.message || "Failed to request verification code";
      setAuthError(message);
      throw err;
    }
  }, []);

  const verifyInviteOtp = useCallback(async (email, otp) => {
    setAuthError(null);
    try {
      const response = await authAPI.verifyInviteOtp(email, otp);
      if (!response.requiresPasswordSetup && response.token && response.user) {
        tokenStorage.set(response.token);
        setUser(response.user);
      }
      return response;
    } catch (err) {
      const message = err.message || "Verification failed";
      setAuthError(message);
      throw err;
    }
  }, []);

  const completeInviteAuth = useCallback(async (payload) => {
    setAuthError(null);
    try {
      const response = await authAPI.completeInviteAuth(payload);
      if (response.token && response.user) {
        tokenStorage.set(response.token);
        setUser(response.user);
        return response;
      }
      throw new Error("Invalid response from server");
    } catch (err) {
      const message = err.message || "Failed to complete account setup";
      setAuthError(message);
      throw err;
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      authError,
      authMode,
      authModeLoaded,
      authModeError,
      refreshAuthMode,
      isInviteOnly: authMode === "invite_only",
      isAuthenticated: !!user,
      login,
      register,
      verifyEmail,
      resendOtp,
      googleLogin,
      logout,
      updateProfile,
      setUsername,
      checkAuthStatus,
      requestInviteOtp,
      verifyInviteOtp,
      completeInviteAuth,
    }),
    [
      user,
      loading,
      authError,
      authMode,
      authModeLoaded,
      authModeError,
      refreshAuthMode,
      login,
      register,
      verifyEmail,
      resendOtp,
      googleLogin,
      logout,
      updateProfile,
      setUsername,
      checkAuthStatus,
      requestInviteOtp,
      verifyInviteOtp,
      completeInviteAuth,
    ]
  );


  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
