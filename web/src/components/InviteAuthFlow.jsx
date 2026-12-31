import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { authAPI } from "../services/api";
import { Button } from "./Button";
import {
  PASSWORD_RULES,
  getPasswordError,
  isPasswordValid,
} from "../utils/passwordValidation";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;

const REQUIREMENT_LABELS = {
  length: "Minimum 8 characters",
  uppercase: "At least one uppercase letter",
  lowercase: "At least one lowercase letter",
  number: "At least one number",
  special: "At least one special character",
};

function EyeIcon({ open }) {
  if (open) {
    return (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
        <line x1="1" y1="1" x2="23" y2="23" />
      </svg>
    );
  }
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

/**
 * Invite-Only Web Authentication Flow:
 * 1. Email check -> request 6-digit OTP (only approved testers / admins)
 * 2. OTP verification -> 5-minute expiry, 60s resend cooldown
 * 3. Username + Password setup (for new testers or passwordless accounts) -> Dashboard
 * Also includes an optional password sign-in toggle for returning approved testers / admins.
 */
export const InviteAuthFlow = ({ redirectTo = "/dashboard" }) => {
  const {
    requestInviteOtp,
    verifyInviteOtp,
    completeInviteAuth,
    login,
    authModeError,
    refreshAuthMode,
  } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState("email"); // "email" | "otp" | "password" | "password_login"
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [setupToken, setSetupToken] = useState("");
  const [isExistingUser, setIsExistingUser] = useState(false);
  const [hasExistingUsername, setHasExistingUsername] = useState(false);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [usernameStatus, setUsernameStatus] = useState({
    checking: false,
    available: null,
    message: "",
  });
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  // Debounced username availability check on the password setup step
  useEffect(() => {
    if (step !== "password" || hasExistingUsername) {
      return;
    }
    const clean = username.trim().toLowerCase();
    if (!clean) {
      setUsernameStatus({ checking: false, available: null, message: "" });
      return;
    }
    if (!USERNAME_REGEX.test(clean)) {
      setUsernameStatus({
        checking: false,
        available: false,
        message: "Use 3-24 lowercase letters, numbers, or underscores",
      });
      return;
    }

    let cancelled = false;
    setUsernameStatus({ checking: true, available: null, message: "Checking availability..." });
    const timer = setTimeout(async () => {
      try {
        const res = await authAPI.checkUsername(clean);
        if (!cancelled) {
          setUsernameStatus({
            checking: false,
            available: Boolean(res?.available),
            message: res?.available ? "Username is available" : res?.message || "Username is already taken",
          });
        }
      } catch (err) {
        if (!cancelled) {
          setUsernameStatus({
            checking: false,
            available: false,
            message: err.message || "Unable to verify username availability",
          });
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username, step, hasExistingUsername]);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setError("");
    setInfoMessage("");
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await requestInviteOtp(cleanEmail);
      setEmail(cleanEmail);
      setCooldown(res.resendCooldownSeconds || 60);
      setInfoMessage(
        "A 6-digit verification code has been sent to your email (valid for 5 minutes)."
      );
      setStep("otp");
    } catch (err) {
      if (err?.data?.retryAfterSeconds) {
        setCooldown(err.data.retryAfterSeconds);
      }
      setError(err.message || "Unable to send verification code.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0 || isSubmitting) return;
    setError("");
    setInfoMessage("");
    setIsSubmitting(true);
    try {
      const res = await requestInviteOtp(email.trim().toLowerCase());
      setCooldown(res.resendCooldownSeconds || 60);
      setInfoMessage("A new 6-digit verification code has been sent.");
    } catch (err) {
      if (err?.data?.retryAfterSeconds) {
        setCooldown(err.data.retryAfterSeconds);
      }
      setError(err.message || "Unable to resend verification code.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError("");
    setInfoMessage("");
    const cleanOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setError("Please enter the 6-digit verification code.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await verifyInviteOtp(email.trim().toLowerCase(), cleanOtp);
      if (!res.requiresPasswordSetup) {
        navigate(redirectTo, { replace: true });
        return;
      }
      setSetupToken(res.setupToken);
      setIsExistingUser(Boolean(res.isExistingUser));
      if (res.name) setName(res.name);
      if (res.username) {
        setUsername(res.username);
        setHasExistingUsername(true);
      } else {
        setUsername("");
        setHasExistingUsername(false);
      }
      setInfoMessage(res.message || "Email verified. Please complete your account setup.");
      setStep("password");
    } catch (err) {
      setError(err.message || "Invalid or expired verification code.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCompleteSetup = async (e) => {
    e.preventDefault();
    setError("");
    if (!isExistingUser && name.trim().length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }
    const cleanUsername = username.trim().toLowerCase();
    if (!cleanUsername || !USERNAME_REGEX.test(cleanUsername)) {
      setError("Username must be 3-24 characters using lowercase letters, numbers, or underscores.");
      return;
    }
    if (!hasExistingUsername && usernameStatus.available === false) {
      setError(usernameStatus.message || "This username is already taken.");
      return;
    }
    const pwErr = getPasswordError(password);
    if (pwErr) {
      setError(pwErr);
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      await completeInviteAuth({
        setupToken,
        password,
        username: cleanUsername,
        name: isExistingUser ? undefined : name.trim(),
      });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message || "Unable to complete account setup.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    setError("");
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!password) {
      setError("Please enter your password.");
      return;
    }

    setIsSubmitting(true);
    try {
      await login({ email: cleanEmail, password });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message || "Invalid credentials or access restricted.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const passedRulesCount = PASSWORD_RULES.filter((rule) => rule.test(password)).length;
  const allPasswordRulesMet = isPasswordValid(password);
  const passwordsMatch = Boolean(confirmPassword) && password === confirmPassword;

  return (
    <div className="auth-card">
      <div className="auth-header">
        <div
          style={{
            display: "inline-block",
            padding: "4px 12px",
            borderRadius: "999px",
            fontSize: "12px",
            fontWeight: 600,
            letterSpacing: "0.02em",
            background: "rgba(139, 30, 63, 0.14)",
            color: "#e88ca5",
            border: "1px solid rgba(139, 30, 63, 0.35)",
            marginBottom: "10px",
          }}
        >
          Invite-Only Beta Access
        </div>
        <h2>
          {step === "email" && "Tester Sign In"}
          {step === "otp" && "Verify Your Email"}
          {step === "password" && (isExistingUser ? "Complete Your Profile" : "Create Your Account")}
          {step === "password_login" && "Password Sign In"}
        </h2>
        <p>
          {step === "email" && "Enter your invited email address to receive a one-time verification code."}
          {step === "otp" && `Enter the 6-digit code sent to ${email}`}
          {step === "password" &&
            (isExistingUser
              ? "Your email is verified. Confirm your username and create a local password."
              : "Choose your Arena username and create a strong password to enter LearnOps.")}
          {step === "password_login" && "Sign in with your invited tester or administrator password."}
        </p>
      </div>

      {authModeError && (
        <div
          role="status"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            padding: "10px 14px",
            borderRadius: "8px",
            marginBottom: "16px",
            fontSize: "13px",
            fontWeight: 500,
            lineHeight: 1.45,
            background: "#FAF3F4",
            border: "1px solid #C9A9B0",
            color: "#4A242B",
          }}
        >
          <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#60343D"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ flexShrink: 0 }}
              aria-hidden="true"
            >
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            <span>{authModeError}</span>
          </span>
          <button
            type="button"
            onClick={refreshAuthMode}
            style={{
              background: "transparent",
              border: "1px solid #60343D",
              color: "#60343D",
              borderRadius: "6px",
              padding: "4px 10px",
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            Retry
          </button>
        </div>
      )}

      {error && (
        <div
          className="alert-error"
          role="alert"
          style={{
            background: "#F5ECEE",
            border: "1px solid #B88A91",
            color: "#3B1F24",
            fontWeight: 500,
          }}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#60343D"
            strokeWidth="2"
            style={{ flexShrink: 0, marginTop: "1px" }}
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span>{error}</span>
        </div>
      )}

      {infoMessage && !error && (
        <div
          role="status"
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: "10px",
            padding: "11px 14px",
            borderRadius: "8px",
            marginBottom: "16px",
            fontSize: "13px",
            fontWeight: 500,
            lineHeight: 1.5,
            background: "#F5ECEE",
            border: "1px solid #D9C2C7",
            color: "#60343D",
          }}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#60343D"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ flexShrink: 0, marginTop: "1px" }}
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="10" />
            <polyline points="9 12 11 14 15 10" />
          </svg>
          <span>{infoMessage}</span>
        </div>
      )}

      {step === "email" && (
        <form onSubmit={handleRequestOtp} className="auth-form" noValidate>
          <div className="form-group">
            <label htmlFor="invite-email">Invited Email Address</label>
            <input
              id="invite-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError("");
              }}
              placeholder="tester@company.com"
              autoComplete="email"
              disabled={isSubmitting}
              required
            />
          </div>

          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Sending Code..." : "Continue with Email OTP"}
          </Button>

          <div style={{ marginTop: "14px", textAlign: "center" }}>
            <button
              type="button"
              onClick={() => {
                setError("");
                setInfoMessage("");
                setStep("password_login");
              }}
              style={{
                background: "none",
                border: "none",
                color: "var(--text-secondary, #9ca3af)",
                fontSize: "13px",
                cursor: "pointer",
                textDecoration: "underline",
              }}
            >
              Already have a password? Sign in with password
            </button>
          </div>
        </form>
      )}

      {step === "otp" && (
        <form onSubmit={handleVerifyOtp} className="auth-form" noValidate>
          <div className="form-group">
            <label htmlFor="invite-otp">6-Digit Verification Code</label>
            <input
              id="invite-otp"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => {
                setOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                if (error) setError("");
              }}
              autoComplete="one-time-code"
              disabled={isSubmitting}
              style={{
                letterSpacing: "0.25em",
                textAlign: "center",
                fontSize: "18px",
                fontWeight: 600,
              }}
              required
            />
          </div>

          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Verifying..." : "Verify Code"}
          </Button>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginTop: "14px",
              fontSize: "13px",
            }}
          >
            <button
              type="button"
              onClick={() => {
                setOtp("");
                setError("");
                setInfoMessage("");
                setStep("email");
              }}
              style={{
                background: "none",
                border: "none",
                color: "var(--text-secondary, #9ca3af)",
                cursor: "pointer",
                textDecoration: "underline",
              }}
            >
              Change email
            </button>
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={cooldown > 0 || isSubmitting}
              style={{
                background: "none",
                border: "none",
                color: cooldown > 0 ? "var(--text-muted, #6b7280)" : "#e88ca5",
                cursor: cooldown > 0 ? "not-allowed" : "pointer",
                fontWeight: 500,
              }}
            >
              {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
            </button>
          </div>
        </form>
      )}

      {step === "password" && (
        <form onSubmit={handleCompleteSetup} className="auth-form" noValidate>
          {!isExistingUser && (
            <div className="form-group">
              <label htmlFor="invite-name">Full Name</label>
              <input
                id="invite-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError("");
                }}
                placeholder="Alex Morgan"
                autoComplete="name"
                disabled={isSubmitting}
                required
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="invite-username">Username</label>
            <input
              id="invite-username"
              type="text"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""));
                if (error) setError("");
              }}
              placeholder="e.g. devops_alex"
              autoComplete="username"
              maxLength={24}
              disabled={isSubmitting || hasExistingUsername}
              className={!hasExistingUsername && usernameStatus.available === false ? "input-error" : ""}
              required
            />
            {hasExistingUsername ? (
              <span className="username-hint-ok">
                Preserving your existing LearnOps username
              </span>
            ) : (
              usernameStatus.message && (
                <span
                  className={
                    usernameStatus.checking
                      ? "username-hint-neutral"
                      : usernameStatus.available
                      ? "username-hint-ok"
                      : "username-hint-err"
                  }
                >
                  {usernameStatus.message}
                </span>
              )
            )}
          </div>

          <div className="form-group">
            <label htmlFor="invite-password">Create Password</label>
            <div className="input-with-toggle">
              <input
                id="invite-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError("");
                }}
                placeholder="Create a strong password"
                autoComplete="new-password"
                disabled={isSubmitting}
                required
              />
              <button
                type="button"
                className="pw-toggle-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide create password" : "Show create password"}
                aria-pressed={showPassword}
              >
                <EyeIcon open={showPassword} />
              </button>
            </div>

            {/* Dynamic 5-rule password checklist */}
            <div
              aria-live="polite"
              style={{
                marginTop: "10px",
                padding: "10px 12px",
                borderRadius: "8px",
                background: "rgba(15, 23, 42, 0.55)",
                border: `1px solid ${
                  allPasswordRulesMet
                    ? "rgba(34, 197, 94, 0.45)"
                    : "rgba(148, 163, 184, 0.2)"
                }`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontSize: "12px",
                  fontWeight: 600,
                  marginBottom: "8px",
                  color: allPasswordRulesMet ? "#4ade80" : "#cbd5e1",
                }}
              >
                <span>
                  {allPasswordRulesMet
                    ? "All password requirements satisfied"
                    : "Password requirements"}
                </span>
                <span>{passedRulesCount}/5</span>
              </div>
              <ul
                style={{
                  listStyle: "none",
                  margin: 0,
                  padding: 0,
                  display: "grid",
                  gap: "5px",
                }}
              >
                {PASSWORD_RULES.map((rule) => {
                  const satisfied = rule.test(password);
                  return (
                    <li
                      key={rule.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        fontSize: "12px",
                        color: satisfied ? "#4ade80" : "#94a3b8",
                        transition: "color 150ms ease",
                      }}
                    >
                      {satisfied ? (
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="#4ade80"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      ) : (
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="#64748b"
                          strokeWidth="2"
                          aria-hidden="true"
                        >
                          <circle cx="12" cy="12" r="7" />
                        </svg>
                      )}
                      <span>{REQUIREMENT_LABELS[rule.id] || rule.label}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="invite-confirm-password">Confirm Password</label>
            <div className="input-with-toggle">
              <input
                id="invite-confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (error) setError("");
                }}
                placeholder="Re-enter your password"
                autoComplete="new-password"
                disabled={isSubmitting}
                className={confirmPassword && !passwordsMatch ? "input-error" : ""}
                required
              />
              <button
                type="button"
                className="pw-toggle-btn"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                aria-pressed={showConfirmPassword}
              >
                <EyeIcon open={showConfirmPassword} />
              </button>
            </div>
            {confirmPassword && (
              <span className={passwordsMatch ? "username-hint-ok" : "username-hint-err"}>
                {passwordsMatch ? "Passwords match" : "Passwords do not match"}
              </span>
            )}
          </div>

          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Completing Setup..." : "Complete & Enter LearnOps"}
          </Button>
        </form>
      )}

      {step === "password_login" && (
        <form onSubmit={handlePasswordLogin} className="auth-form" noValidate>
          <div className="form-group">
            <label htmlFor="invite-pw-email">Email Address</label>
            <input
              id="invite-pw-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError("");
              }}
              placeholder="tester@company.com"
              autoComplete="email"
              disabled={isSubmitting}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="invite-pw-pass">Password</label>
            <div className="input-with-toggle">
              <input
                id="invite-pw-pass"
                type={showLoginPassword ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError("");
                }}
                placeholder="Enter your password"
                autoComplete="current-password"
                disabled={isSubmitting}
                required
              />
              <button
                type="button"
                className="pw-toggle-btn"
                onClick={() => setShowLoginPassword((prev) => !prev)}
                aria-label={showLoginPassword ? "Hide password" : "Show password"}
                aria-pressed={showLoginPassword}
              >
                <EyeIcon open={showLoginPassword} />
              </button>
            </div>
          </div>

          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Signing In..." : "Sign In"}
          </Button>

          <div style={{ marginTop: "14px", textAlign: "center" }}>
            <button
              type="button"
              onClick={() => {
                setError("");
                setPassword("");
                setStep("email");
              }}
              style={{
                background: "none",
                border: "none",
                color: "var(--text-secondary, #9ca3af)",
                fontSize: "13px",
                cursor: "pointer",
                textDecoration: "underline",
              }}
            >
              Use Email OTP instead
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
