/**
 * LearnOps Responsive UI Regression Tests
 *
 * Verifies:
 * 1. responsive.css is imported after App.css in App.jsx
 * 2. Navbar renders accessible hamburger toggle + collapsible mobile drawer with all nav links
 * 3. Navbar hides desktop row & uses compact single-row bar at <= 900px
 * 4. Continue Learning card stacks cleanly on tablet/mobile with full-width inside-card CTA
 * 5. Fluid grids guard minmax() tracks with min(100%, ...) to prevent 320px–375px overflow
 * 6. Viewport overflow safety uses overflow-x: clip (preserving sticky navbar)
 * 7. Profile dropdown and StepAnimation stage are bounded to viewport width
 *
 * Run via: node web/tests/responsiveUi.test.mjs
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webSrc = path.resolve(__dirname, "../src");

const appSrc = fs.readFileSync(path.join(webSrc, "App.jsx"), "utf8");
const navbarSrc = fs.readFileSync(
  path.join(webSrc, "components/Navbar.jsx"),
  "utf8"
);
const respCss = fs.readFileSync(
  path.join(webSrc, "styles/responsive.css"),
  "utf8"
);

// 1. Cascade order
const appCssIdx = appSrc.indexOf('./App.css');
const respCssIdx = appSrc.indexOf('./styles/responsive.css');
assert(respCssIdx > appCssIdx && appCssIdx !== -1, "responsive.css must be imported after App.css");
console.log("PASS 1: responsive.css loads after App.css");

// 2. Mobile Navbar & accessibility
assert(navbarSrc.includes("navbar-hamburger-btn"), "Missing mobile hamburger button");
assert(navbarSrc.includes("navbar-mobile-drawer"), "Missing mobile navigation drawer");
assert(navbarSrc.includes('aria-expanded={mobileMenuOpen}'), "Missing aria-expanded on hamburger");
assert(navbarSrc.includes('aria-controls="mobile-primary-nav"'), "Missing aria-controls on hamburger");
assert(navbarSrc.includes('"Escape"'), "Missing Escape key handler for mobile menu");
for (const label of ["Home", "Dashboard", "Friends", "Arena", "Practical Assignments"]) {
  assert(navbarSrc.includes(`label: "${label}"`), `Missing nav link: ${label}`);
}
console.log("PASS 2: Navbar mobile hamburger drawer & all nav links verified");

// 3. Overflow safety preserving sticky
assert(respCss.includes("overflow-x: clip"), "Must use overflow-x: clip to preserve sticky navbar");
assert(respCss.includes("min-width: 0"), "Must set min-width: 0 on flex/grid children");
assert(respCss.includes("max-width: calc(100vw - 1.5rem)"), "Profile dropdown must be bounded on narrow viewports");
assert(respCss.includes("overflow-x: auto"), "Wide animation/table containers must scroll internally");
console.log("PASS 3: Global overflow safety & container bounds verified");

// 4. Continue Learning card responsive stacking
assert(respCss.includes(".continue-learning-card"), "Missing .continue-learning-card rules");
assert(respCss.includes("flex-direction: column"), "Continue Learning card must stack on mobile/tablet");
assert(respCss.includes("white-space: normal"), "Continue Pathway button must wrap safely on narrow screens");
assert(respCss.includes("width: 100%"), "Buttons must fit full width inside cards on mobile");
console.log("PASS 4: Continue Learning card & CTA stacking verified");

// 5. Fluid grids never overflow 320px/360px/375px
assert(respCss.includes("minmax(min(100%, 340px), 1fr)"), "Pathway grids must guard 340px min with min(100%, ...)");
assert(respCss.includes("minmax(min(100%, 320px), 1fr)"), "Assignment grids must guard 320px min with min(100%, ...)");
assert(respCss.includes("minmax(min(100%, 280px), 1fr)"), "Feature/friend grids must guard 280px min with min(100%, ...)");
console.log("PASS 5: Fluid grid track bounds verified");

// 6. Breakpoint coverage
for (const bp of ["1200px", "960px", "900px", "768px", "600px", "430px", "374px"]) {
  assert(respCss.includes(bp), `Missing breakpoint coverage for ${bp}`);
}
console.log("PASS 6: Breakpoints cover 320px through 1200px+");

console.log("\nALL LEARNOPS RESPONSIVE UI REGRESSION TESTS PASSED.");
