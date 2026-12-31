import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { authAPI } from "../services/api";
import { BackgroundGrid } from "../components/BackgroundGrid";
import { Button } from "../components/Button";

export function classifyApkInvitationError(err) {
  const code = err?.data?.code || "";
  const status = err?.status;

  if (code === "INVITATION_EXPIRED" || status === 410) {
    return {
      kind: "expired",
      title: "Invitation Expired",
      message:
        err?.message ||
        "This invitation link has expired. Please ask an administrator to resend a fresh invitation.",
    };
  }
  if (code === "INVITATION_REVOKED" || status === 403) {
    return {
      kind: "revoked",
      title: "Invitation Revoked",
      message:
        err?.message ||
        "This invitation has been revoked. Your tester access is no longer active.",
    };
  }
  if (code === "INVITATION_ALREADY_USED" || status === 409) {
    return {
      kind: "already_used",
      title: "Invitation Already Used",
      message:
        err?.message ||
        "This single-use invitation link has already been redeemed.",
    };
  }
  if (
    code === "INVITATION_INVALID" ||
    status === 400 ||
    status === 404
  ) {
    return {
      kind: "invalid",
      title: "Invalid Invitation Link",
      message:
        err?.message ||
        "This invitation link is invalid or could not be found.",
    };
  }
  return {
    kind: "unavailable",
    title: "Download Unavailable",
    message:
      err?.message ||
      "Unable to verify your invitation right now. Please try again in a moment.",
  };
}

export const ApkInvitationPage = () => {
  const [searchParams] = useSearchParams();
  const rawToken = (searchParams.get("token") || "").trim();
  const hasToken = rawToken.length >= 20;

  const [isRedeeming, setIsRedeeming] = useState(false);
  const [errorState, setErrorState] = useState(null);
  const [redeemed, setRedeemed] = useState(null);

  const handleContinueDownload = async () => {
    if (!hasToken || isRedeeming) return;
    setIsRedeeming(true);
    setErrorState(null);

    try {
      const res = await authAPI.redeemApkInvitation(rawToken);
      const downloadUrl = authAPI.resolveApkDownloadUrl(res);
      if (!downloadUrl || downloadUrl.length > 1024) {
        throw new Error("A valid short download URL was not returned by the server.");
      }

      setRedeemed({
        downloadUrl,
        expiresInSeconds: res.expiresInSeconds || 60,
        apkVersion: res.apkVersion || "1.0.0",
      });

      window.location.assign(downloadUrl);
    } catch (err) {
      setErrorState(classifyApkInvitationError(err));
    } finally {
      setIsRedeeming(false);
    }
  };

  return (
    <BackgroundGrid className="auth-page-wrapper">
      <div className="auth-card" style={{ maxWidth: "480px" }}>
        <div className="auth-header">
          <div
            style={{
              display: "inline-block",
              padding: "4px 12px",
              borderRadius: "999px",
              fontSize: "12px",
              fontWeight: 600,
              letterSpacing: "0.02em",
              background: "rgba(96, 52, 61, 0.1)",
              color: "#60343d",
              border: "1px solid rgba(96, 52, 61, 0.25)",
              marginBottom: "10px",
            }}
          >
            Private Android Release
          </div>
          <h2>LearnOps Android Invitation</h2>
          <p>
            This private download invitation is issued exclusively for your approved
            tester email address and can only be redeemed once.
          </p>
        </div>

        {!hasToken && !redeemed && (
          <div className="alert-error" role="alert">
            <span>
              This invitation link is missing or incomplete. Please open the full link
              from your LearnOps invitation email.
            </span>
          </div>
        )}

        {errorState && (
          <div className="alert-error" role="alert">
            <div>
              <strong style={{ display: "block", marginBottom: "4px" }}>
                {errorState.title}
              </strong>
              <span>{errorState.message}</span>
            </div>
          </div>
        )}

        {redeemed ? (
          <div
            style={{
              padding: "16px",
              borderRadius: "10px",
              background: "rgba(16, 185, 129, 0.08)",
              border: "1px solid rgba(16, 185, 129, 0.28)",
              color: "#065f46",
              fontSize: "14px",
              lineHeight: 1.55,
            }}
          >
            <strong style={{ display: "block", marginBottom: "6px" }}>
              Your download has been started
            </strong>
            <p style={{ margin: "0 0 8px", color: "inherit" }}>
              App version <strong>{redeemed.apkVersion}</strong>. Your one-time
              invitation and {redeemed.expiresInSeconds}-second private download
              ticket are single-use and have now been consumed.
            </p>
            <p style={{ margin: 0, color: "#3b1f24", fontSize: "13px" }}>
              Open your browser&apos;s Downloads list or Android notification bar
              to view progress and tap the APK file once complete to install. If
              the download failed or was interrupted, ask an administrator to send a
              fresh invitation.
            </p>
          </div>
        ) : (
          <>
            <div
              style={{
                padding: "14px 16px",
                borderRadius: "10px",
                background: "#fcf8f9",
                border: "1px solid #e8dde0",
                fontSize: "13px",
                lineHeight: 1.55,
                color: "#454252",
                marginBottom: "20px",
              }}
            >
              <strong style={{ display: "block", color: "#171521", marginBottom: "4px" }}>
                Before you continue
              </strong>
              Opening this page does not start the download. Click the button below
              when you are ready on your Android device to generate your temporary
              60-second download link.
            </div>

            <Button
              type="button"
              variant="primary"
              size="lg"
              loading={isRedeeming}
              disabled={!hasToken || Boolean(errorState && errorState.kind !== "unavailable")}
              onClick={handleContinueDownload}
              className="btn-full"
            >
              {isRedeeming ? "Preparing Private Download..." : "Continue & Download APK"}
            </Button>
          </>
        )}

        <div className="auth-footer">
          <p>
            Already have the app installed?{" "}
            <Link to="/login" className="auth-link">
              Sign in to LearnOps
            </Link>
          </p>
        </div>
      </div>
    </BackgroundGrid>
  );
};

export default ApkInvitationPage;
