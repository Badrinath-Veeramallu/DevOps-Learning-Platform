/**
 * Timezone-aware date/time and Quiet Hours utilities for Smart Push Notifications.
 * Uses native Intl.DateTimeFormat with IANA timezone identifiers (DST-safe).
 */

const TIME_HH_MM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

function isValidTimeZone(timeZone) {
  if (!timeZone || typeof timeZone !== "string") return false;
  try {
    Intl.DateTimeFormat("en-US", { timeZone: timeZone.trim() });
    return true;
  } catch {
    return false;
  }
}

function normalizeTimeZone(timeZone) {
  if (isValidTimeZone(timeZone)) {
    return timeZone.trim();
  }
  return "UTC";
}

function isValidTimeHHMM(value) {
  return typeof value === "string" && TIME_HH_MM_REGEX.test(value.trim());
}

function parseTimeToMinutes(hhmm, fallback = 0) {
  if (!isValidTimeHHMM(hhmm)) return fallback;
  const [h, m] = hhmm.trim().split(":").map(Number);
  return h * 60 + m;
}

/**
 * Extracts local calendar date and 24-hour clock components in the given IANA timezone.
 * @param {Date} date
 * @param {string} timeZone
 * @returns {{ dateStr: string, year: number, month: number, day: number, hour: number, minute: number, second: number, totalMinutes: number }}
 */
function getLocalParts(date = new Date(), timeZone = "UTC") {
  const tz = normalizeTimeZone(timeZone);
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = formatter.formatToParts(date);
  const map = {};
  for (const p of parts) {
    if (p.type !== "literal") {
      map[p.type] = p.value;
    }
  }
  const year = Number(map.year);
  const month = Number(map.month);
  const day = Number(map.day);
  const hour = Number(map.hour) % 24;
  const minute = Number(map.minute);
  const second = Number(map.second);
  const dateStr = `${map.year}-${map.month}-${map.day}`;

  return {
    dateStr,
    year,
    month,
    day,
    hour,
    minute,
    second,
    totalMinutes: hour * 60 + minute,
  };
}

/**
 * Adds `days` calendar days to a YYYY-MM-DD string safely using UTC noon.
 */
function addCalendarDays(dateStr, days) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

/**
 * Returns integer calendar day difference (toDateStr - fromDateStr).
 */
function calendarDayDiff(fromDateStr, toDateStr) {
  if (!fromDateStr || !toDateStr) return null;
  const [fy, fm, fd] = fromDateStr.split("-").map(Number);
  const [ty, tm, td] = toDateStr.split("-").map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd, 12, 0, 0);
  const toUtc = Date.UTC(ty, tm - 1, td, 12, 0, 0);
  return Math.round((toUtc - fromUtc) / 86400000);
}

/**
 * Converts a local (dateStr, hhmm) in an IANA timezone to the corresponding UTC Date.
 * Iteratively refines offset so DST transitions are handled cleanly.
 */
function localDateTimeToUtc(dateStr, hhmm, timeZone = "UTC") {
  const tz = normalizeTimeZone(timeZone);
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = (hhmm || "00:00").split(":").map(Number);
  const targetAsUtc = Date.UTC(y, m - 1, d, hh, mm, 0, 0);

  let guess = new Date(targetAsUtc);
  for (let i = 0; i < 3; i++) {
    const lp = getLocalParts(guess, tz);
    const actualAsUtc = Date.UTC(
      lp.year,
      lp.month - 1,
      lp.day,
      lp.hour,
      lp.minute,
      lp.second,
      0
    );
    const diffMs = targetAsUtc - actualAsUtc;
    if (diffMs === 0) break;
    guess = new Date(guess.getTime() + diffMs);
  }
  return guess;
}

/**
 * Checks if `totalMinutes` (0..1439) falls inside quietHours.
 */
function isWithinQuietHours(totalMinutes, quietHours) {
  if (!quietHours || !quietHours.enabled) return false;
  const start = parseTimeToMinutes(quietHours.start || "22:00", 22 * 60);
  const end = parseTimeToMinutes(quietHours.end || "08:00", 8 * 60);
  if (start === end) return false;
  if (start < end) {
    return totalMinutes >= start && totalMinutes < end;
  }
  // Overnight window (e.g., 22:00 -> 08:00)
  return totalMinutes >= start || totalMinutes < end;
}

/**
 * Computes the next UTC Date when quiet hours end (assuming currently inside quiet hours,
 * or returns referenceNow if not currently in quiet hours).
 */
function getNextQuietHoursEndUtc(referenceNow, timeZone, quietHours) {
  if (!quietHours || !quietHours.enabled) return referenceNow;
  const tz = normalizeTimeZone(timeZone);
  const lp = getLocalParts(referenceNow, tz);
  if (!isWithinQuietHours(lp.totalMinutes, quietHours)) {
    return referenceNow;
  }

  const start = parseTimeToMinutes(quietHours.start || "22:00", 22 * 60);
  const end = parseTimeToMinutes(quietHours.end || "08:00", 8 * 60);
  const endStr = quietHours.end || "08:00";

  let targetDateStr = lp.dateStr;
  if (start > end && lp.totalMinutes >= start) {
    // Overnight quiet hours, currently late evening -> ends tomorrow morning
    targetDateStr = addCalendarDays(lp.dateStr, 1);
  }

  const candidate = localDateTimeToUtc(targetDateStr, endStr, tz);
  if (candidate.getTime() <= referenceNow.getTime()) {
    return localDateTimeToUtc(addCalendarDays(targetDateStr, 1), endStr, tz);
  }
  return candidate;
}

module.exports = {
  TIME_HH_MM_REGEX,
  isValidTimeZone,
  normalizeTimeZone,
  isValidTimeHHMM,
  parseTimeToMinutes,
  getLocalParts,
  addCalendarDays,
  calendarDayDiff,
  localDateTimeToUtc,
  isWithinQuietHours,
  getNextQuietHoursEndUtc,
};
