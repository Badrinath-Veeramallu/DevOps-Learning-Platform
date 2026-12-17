import { useState, useEffect } from "react";
import { useAuth } from "../context/useAuth";
import { authAPI } from "../services/api";
import { Button } from "./Button";

const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;

export const UsernameOnboardingGate = () => {
  const { user, setUsername } = useAuth();
  const [value, setValue] = useState("");
  const [availability, setAvailability] = useState({
    checking: false,
    available: null,
    message: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const normalized = value.trim().toLowerCase();
    if (!normalized) {
      setAvailability({ checking: false, available: null, message: "" });
      return;
    }
    if (!USERNAME_REGEX.test(normalized)) {
      setAvailability({
        checking: false,
        available: false,
        message: "Use 3–24 lowercase letters, numbers, or underscores.",
      });
      return;
    }

    let active = true;
    setAvailability({ checking: true, available: null, message: "Checking availability..." });
    const timer = setTimeout(async () => {
      try {
        const res = await authAPI.checkUsername(normalized);
        if (!active) return;
        setAvailability({
          checking: false,
          available: Boolean(res.available),
          message: res.message || "",
        });
      } catch {
        if (!active) return;
        setAvailability({
          checking: false,
          available: null,
          message: "",
        });
      }
    }, 350);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [value]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const normalized = value.trim().toLowerCase();
    if (!USERNAME_REGEX.test(normalized)) {
      setError("Use 3–24 lowercase letters, numbers, or underscores.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      await setUsername(normalized);
    } catch (err) {
      setError(err.message || "Failed to save username.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="username-onboarding-wrapper">
      <div className="username-onboarding-card">
        <span className="friends-kicker">One-Time Setup</span>
        <h1>Choose Your DevOps Username</h1>
        <p className="username-onboarding-desc">
          Hi {user?.name || "there"}! Pick a unique username so friends can find you and
          connect for upcoming DevOps Arena challenges.
        </p>

        {user?.friendId && (
          <div className="friend-id-pill-box">
            <span className="friend-id-label">Your Friend ID:</span>
            <code className="friend-id-code">{user.friendId}</code>
          </div>
        )}

        {error && (
          <div className="alert-error" role="alert">
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="username-onboarding-form" noValidate>
          <div className="form-group">
            <label htmlFor="onboarding-username" className="form-label">
              Username
            </label>
            <input
              id="onboarding-username"
              type="text"
              className="form-input"
              placeholder="e.g. devops_alex"
              value={value}
              onChange={(e) => {
                setValue(e.target.value.toLowerCase());
                if (error) setError("");
              }}
              autoComplete="username"
              maxLength={24}
            />
            {availability.message && (
              <span
                className={
                  availability.checking
                    ? "username-hint-neutral"
                    : availability.available
                    ? "username-hint-ok"
                    : "username-hint-err"
                }
              >
                {availability.message}
              </span>
            )}
          </div>

          <Button
            type="submit"
            variant="primary"
            fullWidth
            isLoading={submitting}
            disabled={submitting || availability.checking || availability.available === false}
          >
            Save Username &amp; Continue
          </Button>
        </form>
      </div>
    </div>
  );
};

export default UsernameOnboardingGate;
