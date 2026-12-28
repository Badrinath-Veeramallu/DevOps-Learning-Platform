import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  SAMPLE_TESTER_CSV,
  parseTesterInput,
  summarizeBulkAgainstExisting,
  formatTestersCsv,
} from "../src/utils/testerCsv.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEB_SRC = path.join(__dirname, "..", "src");

function run() {
  console.log("=== RUNNING WEB ADMIN DASHBOARD REGRESSION TESTS ===");

  // 1. Sample CSV & multi-column CSV parsing + validation + normalization + deduplication
  const csvSample = `${SAMPLE_TESTER_CSV}
USER1@example.com
bad-email-format
"quoted.user@Example.ORG"
`;
  const parsedSample = parseTesterInput(csvSample);
  assert.deepStrictEqual(parsedSample.validEmails, [
    "user1@example.com",
    "user2@example.com",
    "user3@example.com",
    "quoted.user@example.org",
  ]);
  assert.strictEqual(parsedSample.duplicatesRemoved, 1);
  assert.strictEqual(parsedSample.invalidEntries.length, 1);
  assert.strictEqual(parsedSample.invalidEntries[0].raw, "bad-email-format");

  // Multi-column CSV extracting specifically the `email` column
  const multiColCsv = `name,email,role
Alice,ALICE@DevOps.IO,qa
Bob,not-valid,dev
`;
  const parsedMulti = parseTesterInput(multiColCsv);
  assert.deepStrictEqual(parsedMulti.validEmails, ["alice@devops.io"]);
  assert.strictEqual(parsedMulti.invalidEntries.length, 1);

  // 2. 550+ email batch parsing & preview summary calculation
  const rows550 = ["email"];
  for (let i = 1; i <= 550; i += 1) {
    rows550.push(`LoadUser${i}@Example.com`);
  }
  rows550.push("loaduser10@example.com", "invalid_row");
  const parsed550 = parseTesterInput(rows550.join("\n"));
  assert.strictEqual(parsed550.validEmails.length, 550);
  assert.strictEqual(parsed550.duplicatesRemoved, 1);
  assert.strictEqual(parsed550.invalidEntries.length, 1);

  const preview = summarizeBulkAgainstExisting(parsed550.validEmails, [
    { email: "loaduser1@example.com", status: "active" },
    { email: "loaduser2@example.com", status: "revoked" },
  ]);
  assert.strictEqual(preview.toAdd.length, 548);
  assert.deepStrictEqual(preview.alreadyActive, ["loaduser1@example.com"]);
  assert.deepStrictEqual(preview.revokedExisting, ["loaduser2@example.com"]);

  // 3. CSV export formatting & formula-injection protection
  const exported = formatTestersCsv([
    {
      email: "safe@example.com",
      status: "active",
      notes: "=SUM(1,1), note",
      createdAt: "2026-12-28T00:00:00.000Z",
      lastVerifiedAt: null,
    },
  ]);
  const lines = exported.split("\n");
  assert.strictEqual(lines[0], "email,status,notes,createdAt,lastVerifiedAt");
  assert(lines[1].includes('"\'=SUM(1,1), note"'), "CSV formula injection prefix must be applied");

  // 4. Route, Guard, API, and Navbar/UserProfileMenu wiring checks
  const appSrc = fs.readFileSync(path.join(WEB_SRC, "App.jsx"), "utf8");
  assert(appSrc.includes('path="/admin"'));
  assert(appSrc.includes("<AdminRoute>"));
  assert(appSrc.includes("<AdminDashboardPage />"));

  const guardSrc = fs.readFileSync(path.join(WEB_SRC, "components", "AdminRoute.jsx"), "utf8");
  assert(guardSrc.includes('user?.role !== "admin"'));
  assert(guardSrc.includes("HTTP 403"));

  const navbarSrc = fs.readFileSync(path.join(WEB_SRC, "components", "Navbar.jsx"), "utf8");
  assert(navbarSrc.includes('user?.role === "admin"'));
  assert(navbarSrc.includes('to="/admin"'));

  const menuSrc = fs.readFileSync(path.join(WEB_SRC, "components", "UserProfileMenu.jsx"), "utf8");
  assert(menuSrc.includes('user.role === "admin"'));
  assert(menuSrc.includes('to="/admin"'));

  const apiSrc = fs.readFileSync(path.join(WEB_SRC, "services", "api.js"), "utf8");
  assert(apiSrc.includes("export const adminAPI"));
  assert(apiSrc.includes("/auth/approved-testers/bulk"));
  assert(apiSrc.includes("/restore"));

  console.log("=== ALL WEB ADMIN DASHBOARD REGRESSION TESTS PASSED! ===");
}

run();
