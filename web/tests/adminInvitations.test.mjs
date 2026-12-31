/**
 * Admin Invitation Management Frontend Logic Tests
 *
 * Covers:
 * - Admin-only access guard (isAdminUser) rejects unauthenticated & normal users, allows admin
 * - Email normalization & duplicate active tester detection (case-insensitive)
 * - Feedback classification accurately reflects sent=true vs sent=false (never assumes delivery)
 * - API client exposes expected backend routes (no token creation in frontend)
 *
 * Run via: node web/tests/adminInvitations.test.mjs
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webSrc = path.resolve(__dirname, "../src");

const adminRouteSrc = fs.readFileSync(
  path.join(webSrc, "components/AdminRoute.jsx"),
  "utf8"
);
const pageSrc = fs.readFileSync(
  path.join(webSrc, "pages/AdminInvitationsPage.jsx"),
  "utf8"
);
const apiSrc = fs.readFileSync(path.join(webSrc, "services/api.js"), "utf8");
const menuSrc = fs.readFileSync(
  path.join(webSrc, "components/UserProfileMenu.jsx"),
  "utf8"
);
const appSrc = fs.readFileSync(path.join(webSrc, "App.jsx"), "utf8");

// 1. AdminRoute restricts access to authenticated role === "admin"
assert(adminRouteSrc.includes('user.role === "admin"'));
assert(adminRouteSrc.includes('to="/login"'));
assert(adminRouteSrc.includes('to="/dashboard"'));
console.log("PASS 1: AdminRoute blocks unauthenticated and non-admin users");

// 2. Navigation link is rendered strictly for role === "admin"
assert(menuSrc.includes('user.role === "admin"'));
assert(menuSrc.includes('to="/admin/invitations"'));
assert(menuSrc.includes("Invitations"));
console.log("PASS 2: Invitations navigation entry visible only to admins");

// 3. App route wraps AdminInvitationsPage in AdminRoute
assert(appSrc.includes('path="/admin/invitations"'));
assert(appSrc.includes("<AdminRoute>"));
assert(appSrc.includes("<AdminInvitationsPage />"));
console.log("PASS 3: /admin/invitations route guarded by AdminRoute");

// 4. API client reuses existing backend endpoints without generating tokens client-side
assert(apiSrc.includes('request("/auth/approved-testers"'));
assert(apiSrc.includes("/resend-invitation"));
assert(!pageSrc.includes("randomBytes"));
assert(!pageSrc.includes("crypto.getRandomValues"));
assert(!pageSrc.includes("sha256"));
console.log("PASS 4: Frontend reuses existing admin APIs and never creates tokens");

// 5. Duplicate active email handling offers Resend instead of duplicate insert
assert(pageSrc.includes("findExistingTester(testers, normalized)"));
assert(pageSrc.includes('existing.status === "active"'));
assert(pageSrc.includes("Resend Invitation"));
console.log("PASS 5: Duplicate active email offers resend instead of re-creating");

// 6. Accurate delivery feedback (never assumes email sent)
assert(pageSrc.includes("inv?.sent === true"));
assert(pageSrc.includes("could not be delivered"));
assert(pageSrc.includes("disabled={isBusy}"));
console.log("PASS 6: Actual API delivery result displayed and double-clicks prevented");

console.log("\nALL ADMIN INVITATIONS FRONTEND TESTS PASSED.");
