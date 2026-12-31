import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEB_SRC = path.join(__dirname, "..", "src");

function run() {
  console.log("=== RUNNING WEB APK INVITATION CONFIRMATION PAGE TESTS ===");

  const pageSrc = fs.readFileSync(path.join(WEB_SRC, "pages", "ApkInvitationPage.jsx"), "utf8");
  const appSrc = fs.readFileSync(path.join(WEB_SRC, "App.jsx"), "utf8");
  const apiSrc = fs.readFileSync(path.join(WEB_SRC, "services", "api.js"), "utf8");

  // 1. Verify confirmation page route & API integration
  assert(appSrc.includes('path="/apk-invitation"'), "Missing /apk-invitation route in App.jsx");
  assert(appSrc.includes("<ApkInvitationPage />"), "Missing ApkInvitationPage component in App.jsx");
  assert(apiSrc.includes("redeemApkInvitation"), "Missing redeemApkInvitation helper in api.js");
  assert(apiSrc.includes("resolveApkDownloadUrl"), "Missing resolveApkDownloadUrl helper in api.js");
  assert(apiSrc.includes("/auth/apk-invitations/redeem"), "Missing /auth/apk-invitations/redeem endpoint in api.js");

  // 2. Ensure token is NEVER redeemed automatically on mount (no useEffect)
  assert(!pageSrc.includes("useEffect("), "Confirmation page must not use useEffect auto-redemption on page load");
  assert(pageSrc.includes("onClick={handleContinueDownload}"), "Redemption must occur strictly on explicit button click");
  assert(pageSrc.includes("resolveApkDownloadUrl(res)"), "Page must resolve short LearnOps download URL from response");
  assert(pageSrc.includes("downloadUrl.length > 1024"), "Page must reject unexpectedly long download URLs");
  assert(pageSrc.includes("window.location.assign(downloadUrl)"), "Redirect must occur only after redemption returns a short downloadUrl");
  assert(!pageSrc.includes("href={redeemed.downloadUrl}"), "Page must not render a secondary clickable link for an already-consumed single-use ticket");
  assert(!pageSrc.includes("X-Amz-"), "Frontend invitation page must never expect S3 presigned URL parameters");

  // 3. Verify all required invitation failure states are handled
  assert(pageSrc.includes("INVITATION_EXPIRED"));
  assert(pageSrc.includes("INVITATION_REVOKED"));
  assert(pageSrc.includes("INVITATION_ALREADY_USED"));
  assert(pageSrc.includes("INVITATION_INVALID"));

  console.log("=== ALL WEB APK INVITATION PAGE TESTS PASSED! ===");
}

run();
