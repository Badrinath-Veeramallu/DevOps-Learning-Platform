export function formatCountdown(totalSeconds) {
  const safeSeconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function getRemainingSeconds(deadlineMs, nowMs = Date.now()) {
  if (!Number.isFinite(deadlineMs)) return 0;
  const remainingMs = deadlineMs - nowMs;
  if (remainingMs <= 0) return 0;
  return Math.max(0, Math.floor((remainingMs + 250) / 1000));
}

export function resolveCooldownDeadlineMs(payload, nowMs = Date.now()) {
  if (!payload || typeof payload !== "object") return null;

  const rawSeconds =
    typeof payload.retryAfterSeconds === "number"
      ? payload.retryAfterSeconds
      : typeof payload.retryAfter === "number"
      ? payload.retryAfter
      : typeof payload.retryCooldownSeconds === "number"
      ? payload.retryCooldownSeconds
      : 0;

  if (payload.retryAvailableAt) {
    const parsedMs = Date.parse(payload.retryAvailableAt);
    if (Number.isFinite(parsedMs)) {
      if (rawSeconds <= 0) {
        return parsedMs > nowMs ? parsedMs : null;
      }
      // Prefer server timestamp when client/server clocks agree within 2s;
      // otherwise anchor to local clock using backend remaining seconds.
      const timestampSeconds = (parsedMs - nowMs) / 1000;
      if (Math.abs(timestampSeconds - rawSeconds) <= 2) {
        return parsedMs > nowMs ? parsedMs : null;
      }
    }
  }

  if (rawSeconds > 0) {
    return nowMs + rawSeconds * 1000;
  }

  return null;
}

export function getCooldownSecondsFromDeadline(deadlineMs, nowMs = Date.now()) {
  return getRemainingSeconds(deadlineMs, nowMs);
}

export function getReviewItemEvaluation(item) {
  const optionsLength = Array.isArray(item?.options) ? item.options.length : 0;
  const isAttempted =
    typeof item?.isAttempted === "boolean"
      ? item.isAttempted
      : typeof item?.selectedOption === "number" &&
        item.selectedOption >= 0 &&
        item.selectedOption < optionsLength;

  const isCorrect = Boolean(item?.isCorrect);
  const isIncorrectAttempt = isAttempted && !isCorrect;
  const isUnattempted = !isAttempted && !isCorrect;

  // Show explanations whenever present (all 20 End Quiz items on both pass and fail; FastTrack banks have no explanations).
  const showExplanation =
    typeof item?.explanation === "string" && item.explanation.trim().length > 0;

  return {
    isAttempted,
    isCorrect,
    isIncorrectAttempt,
    isUnattempted,
    showExplanation,
    statusClass: isCorrect
      ? "is-correct"
      : isIncorrectAttempt
      ? "is-wrong"
      : "is-unattempted",
    statusLabel: isCorrect
      ? "✓ Correct"
      : isIncorrectAttempt
      ? "✕ Incorrect"
      : "Unanswered / Skipped",
  };
}
