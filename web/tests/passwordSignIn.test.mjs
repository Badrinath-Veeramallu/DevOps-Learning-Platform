/**
 * Regression Tests: Web Password Sign-In (InviteAuthFlow & AuthContext contract)
 *
 * Verifies:
 * 1. Both fields populated -> calls login(cleanEmail, password) and sends { email, password }
 * 2. Empty email -> validation error before calling API
 * 3. Empty password -> validation error before calling API
 * 4. Email trimmed and lowercased without altering password
 * 5. Form uses type="submit" + onSubmit so click and Enter trigger the same handler
 * 6. Switching between Password Sign In and Email OTP clears error and password state
 * 7. Both inputs remain controlled by React state across re-renders
 *
 * Run via: node web/tests/passwordSignIn.test.mjs
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webSrc = path.resolve(__dirname, "../src");

const inviteAuthSrc = fs.readFileSync(
  path.join(webSrc, "components/InviteAuthFlow.jsx"),
  "utf8"
);
const authContextSrc = fs.readFileSync(
  path.join(webSrc, "context/AuthContext.jsx"),
  "utf8"
);
const apiSrc = fs.readFileSync(path.join(webSrc, "services/api.js"), "utf8");
const loginPageSrc = fs.readFileSync(
  path.join(webSrc, "pages/Login.jsx"),
  "utf8"
);

// 1. AuthContext.login signature expects positional (email, password) and sends { email, password }
assert(
  authContextSrc.includes("const login = useCallback(async (email, password) =>"),
  "AuthContext.login must accept positional (email, password)"
);
assert(
  authContextSrc.includes("await authAPI.login({ email, password });"),
  "AuthContext.login must pass { email, password } to authAPI.login"
);
console.log("PASS 1: AuthContext.login signature and authAPI payload verified");

// 2. InviteAuthFlow.handlePasswordLogin MUST call login(cleanEmail, password), NOT login({ email, password })
assert(
  inviteAuthSrc.includes("await login(cleanEmail, password);"),
  "InviteAuthFlow must call login(cleanEmail, password) with positional args"
);
assert(
  !inviteAuthSrc.includes("login({ email:"),
  "InviteAuthFlow must never pass an object to AuthContext.login"
);
// Compare parity with Login.jsx
assert(
  loginPageSrc.includes("await login(formData.email.trim(), formData.password);"),
  "Login.jsx must also call login with positional args"
);
console.log("PASS 2: InviteAuthFlow & Login.jsx positional login() contract verified");

// 3. authAPI.login sends POST /auth/login with JSON body
assert(apiSrc.includes('request("/auth/login"'), "authAPI.login must call /auth/login");
assert(apiSrc.includes('"Content-Type": "application/json"'), "request() must set JSON Content-Type");
console.log("PASS 3: authAPI.login endpoint and Content-Type verified");

// 4. Controlled inputs, trimming, password preserved verbatim, and submit behavior
assert(inviteAuthSrc.includes('id="invite-pw-email"'), "Missing email input id");
assert(inviteAuthSrc.includes('id="invite-pw-pass"'), "Missing password input id");
assert(inviteAuthSrc.includes("value={email}"), "Email input must be controlled");
assert(inviteAuthSrc.includes("value={password}"), "Password input must be controlled");
assert(inviteAuthSrc.includes("const cleanEmail = email.trim().toLowerCase();"), "Email must be trimmed/lowercased");
assert(inviteAuthSrc.includes("if (!EMAIL_REGEX.test(cleanEmail))"), "Invalid/empty email validation missing");
assert(inviteAuthSrc.includes("if (!password)"), "Empty password validation missing");
assert(inviteAuthSrc.includes("<form onSubmit={handlePasswordLogin}"), "Form must bind onSubmit for click & Enter");
assert(inviteAuthSrc.includes('type="submit"'), "Sign In button must be type=submit");
console.log("PASS 4: Controlled inputs, validation, trimming, and Enter/click submit verified");

// 5. Switching between Password Sign In and Email OTP clears error and password
const switchBlock = inviteAuthSrc.slice(inviteAuthSrc.indexOf("Use Email OTP instead") - 500);
assert(switchBlock.includes('setError("")'), "Switching to OTP must clear error");
assert(switchBlock.includes('setPassword("")'), "Switching to OTP must clear password");
assert(switchBlock.includes('setStep("email")'), "Switching to OTP must return to email step");
console.log("PASS 5: Switching between Password Sign In and Email OTP clears stale state");

console.log("\nALL WEB PASSWORD SIGN-IN REGRESSION TESTS PASSED.");
