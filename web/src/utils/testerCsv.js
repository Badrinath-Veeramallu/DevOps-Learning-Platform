/**
 * Pure client-side CSV & bulk email parser, validator, and safe CSV exporter
 * for the Approved Testers Admin Dashboard.
 */

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const SAMPLE_TESTER_CSV = `email
user1@example.com
user2@example.com
user3@example.com
`;

function splitCsvLine(line) {
  const cells = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

/**
 * Parses either a multi-line/comma-separated email list or a CSV document
 * (single-column or multi-column with an "email" header).
 */
export function parseTesterInput(rawText) {
  const text = typeof rawText === "string" ? rawText : "";
  if (!text.trim()) {
    return {
      validEmails: [],
      duplicatesRemoved: 0,
      invalidEntries: [],
      totalTokens: 0,
    };
  }

  const lines = text.split(/\r?\n/);
  const firstNonEmptyIdx = lines.findIndex((l) => l.trim().length > 0);
  if (firstNonEmptyIdx === -1) {
    return {
      validEmails: [],
      duplicatesRemoved: 0,
      invalidEntries: [],
      totalTokens: 0,
    };
  }

  const firstCells = splitCsvLine(lines[firstNonEmptyIdx]).map((c) => c.toLowerCase());
  const headerEmailCol = firstCells.findIndex(
    (h) => h === "email" || h === "email address" || h === "tester email"
  );
  const hasExplicitHeader = headerEmailCol !== -1 && firstCells.length >= 1;

  const candidates = [];
  if (hasExplicitHeader) {
    for (let i = firstNonEmptyIdx + 1; i < lines.length; i += 1) {
      const rawLine = lines[i];
      if (!rawLine.trim()) continue;
      const cells = splitCsvLine(rawLine);
      const cell = (cells[headerEmailCol] ?? "").trim();
      if (cell) {
        candidates.push({ row: i + 1, raw: cell });
      }
    }
  } else {
    for (let i = 0; i < lines.length; i += 1) {
      const rawLine = lines[i];
      if (!rawLine.trim()) continue;
      const tokens = rawLine.split(/[,;\s]+/);
      for (const tok of tokens) {
        const cleaned = tok.replace(/^["']|["']$/g, "").trim();
        if (cleaned) {
          candidates.push({ row: i + 1, raw: cleaned });
        }
      }
    }
  }

  const seen = new Set();
  const validEmails = [];
  const invalidEntries = [];
  let duplicatesRemoved = 0;

  for (const item of candidates) {
    const normalized = item.raw.toLowerCase();
    if (!EMAIL_REGEX.test(normalized)) {
      invalidEntries.push({
        row: item.row,
        raw: item.raw,
        reason: "Invalid email format",
      });
      continue;
    }
    if (seen.has(normalized)) {
      duplicatesRemoved += 1;
      continue;
    }
    seen.add(normalized);
    validEmails.push(normalized);
  }

  return {
    validEmails,
    duplicatesRemoved,
    invalidEntries,
    totalTokens: candidates.length,
  };
}

/**
 * Computes exact preview counts against currently loaded testers before import confirmation.
 */
export function summarizeBulkAgainstExisting(validEmails = [], existingTesters = []) {
  const statusByEmail = new Map();
  for (const t of existingTesters) {
    if (t?.email) {
      statusByEmail.set(String(t.email).toLowerCase().trim(), t.status || "active");
    }
  }

  const toAdd = [];
  const alreadyActive = [];
  const revokedExisting = [];

  for (const email of validEmails) {
    const st = statusByEmail.get(email);
    if (!st) {
      toAdd.push(email);
    } else if (st === "revoked") {
      revokedExisting.push(email);
    } else {
      alreadyActive.push(email);
    }
  }

  return {
    toAdd,
    alreadyActive,
    revokedExisting,
  };
}

function escapeCsvCell(value) {
  let str = value === null || value === undefined ? "" : String(value);
  // Prevent CSV formula injection in spreadsheet tools
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Serializes tester records to RFC-4180 CSV with formula-injection protection.
 */
export function formatTestersCsv(testers = []) {
  const header = ["email", "status", "notes", "createdAt", "lastVerifiedAt"].join(",");
  const rows = testers.map((t) =>
    [
      escapeCsvCell(t.email || ""),
      escapeCsvCell(t.status || "active"),
      escapeCsvCell(t.notes || ""),
      escapeCsvCell(t.createdAt ? new Date(t.createdAt).toISOString() : ""),
      escapeCsvCell(t.lastVerifiedAt ? new Date(t.lastVerifiedAt).toISOString() : ""),
    ].join(",")
  );
  return [header, ...rows].join("\n");
}
