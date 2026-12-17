const crypto = require("crypto");
const jwt = require("jsonwebtoken");

// Cryptographically random per-process fallback used ONLY outside production
// when isolated unit tests execute without loading JWT_SECRET from .env.
let ephemeralDevTestSecret = null;

function getSigningSecret() {
  const configured = process.env.JWT_SECRET && process.env.JWT_SECRET.trim();
  if (configured) {
    return configured;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "JWT_SECRET environment variable must be configured in production."
    );
  }

  if (!ephemeralDevTestSecret) {
    ephemeralDevTestSecret = crypto.randomBytes(32).toString("hex");
  }
  return ephemeralDevTestSecret;
}

/**
 * Deterministic PRNG (Mulberry32) seeded from a 32-bit unsigned integer.
 */
function createSeededRng(seedInt) {
  let state = seedInt >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashToUint32(input) {
  const digest = crypto.createHash("sha256").update(input).digest();
  return digest.readUInt32BE(0);
}

/**
 * Fisher-Yates shuffle using a deterministic PRNG.
 */
function shuffleWithRng(items, rng) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Builds deterministic question ordering and per-question option permutations
 * for a given seed string.
 * Each option permutation `perm[displayIdx] = canonicalIdx`.
 */
function buildQuizPermutation(questions, seed) {
  const rng = createSeededRng(hashToUint32(`order:${seed}`));
  const orderedQuestions = shuffleWithRng(questions, rng);
  const optionPermutations = {};

  for (const q of questions) {
    const optCount = Array.isArray(q.options) ? q.options.length : 4;
    const baseIndices = Array.from({ length: optCount }, (_, i) => i);
    const optRng = createSeededRng(hashToUint32(`opts:${seed}:${q.id}`));
    optionPermutations[q.id] = shuffleWithRng(baseIndices, optRng);
  }

  return { orderedQuestions, optionPermutations };
}

/**
 * Performs deterministic Fisher-Yates stratified sampling without replacement
 * using the supplied difficulty quotas (e.g. { easy: 5, medium: 10, hard: 5 }).
 */
function selectStratifiedQuestions(bank, { quotas, seed }) {
  if (!Array.isArray(bank) || !quotas || !seed) {
    throw new Error("Bank, difficulty quotas, and seed are required for selection.");
  }

  const buckets = { easy: [], medium: [], hard: [] };
  for (const q of bank) {
    if (q && buckets[q.difficulty]) {
      buckets[q.difficulty].push(q);
    }
  }

  const selected = [];
  const seenIds = new Set();

  for (const level of ["easy", "medium", "hard"]) {
    const needed = quotas[level] || 0;
    const pool = buckets[level];
    if (pool.length < needed) {
      throw new Error(
        `Insufficient "${level}" questions in bank: required ${needed}, found ${pool.length}.`
      );
    }
    const rng = createSeededRng(hashToUint32(`select:${seed}:${level}`));
    const shuffled = shuffleWithRng(pool, rng);
    for (let i = 0; i < needed; i += 1) {
      const candidate = shuffled[i];
      if (!seenIds.has(candidate.id)) {
        seenIds.add(candidate.id);
        selected.push(candidate);
      }
    }
  }

  return selected;
}

/**
 * Issues a signed short-lived token encapsulating the shuffle seed, selected question IDs,
 * bank version, and unique JTI for a single quiz session.
 */
function createAttemptToken({
  userId,
  pathwayId,
  isFastTrack,
  questionIds = null,
  bankVersion = null,
  seed: providedSeed = null,
}) {
  const seed =
    typeof providedSeed === "string" && providedSeed
      ? providedSeed
      : crypto.randomBytes(16).toString("hex");
  const jti = crypto.randomUUID();
  const claims = {
    purpose: "quiz_attempt",
    jti,
    uid: String(userId),
    pid: String(pathwayId).toLowerCase(),
    ft: Boolean(isFastTrack),
    seed,
  };
  if (Array.isArray(questionIds)) {
    claims.qIds = [...questionIds];
  }
  if (typeof bankVersion === "string" && bankVersion) {
    claims.bv = bankVersion;
  }
  const token = jwt.sign(
    claims,
    getSigningSecret(),
    { algorithm: "HS256", expiresIn: "4h" }
  );
  return { attemptToken: token, seed, jti };
}

/**
 * Verifies an attemptToken against the authenticated user, pathway, and mode.
 * Returns { seed, jti, exp, qIds, bankVersion } if valid, or null otherwise.
 */
function verifyAttemptToken(attemptToken, { userId, pathwayId, isFastTrack }) {
  if (!attemptToken || typeof attemptToken !== "string") {
    return null;
  }
  try {
    const payload = jwt.verify(attemptToken, getSigningSecret(), {
      algorithms: ["HS256"],
    });
    if (
      payload.purpose !== "quiz_attempt" ||
      payload.uid !== String(userId) ||
      payload.pid !== String(pathwayId).toLowerCase() ||
      Boolean(payload.ft) !== Boolean(isFastTrack) ||
      typeof payload.seed !== "string" ||
      !payload.seed ||
      typeof payload.jti !== "string" ||
      !payload.jti
    ) {
      return null;
    }

    let qIds = null;
    if (payload.qIds !== undefined) {
      if (
        !Array.isArray(payload.qIds) ||
        payload.qIds.length === 0 ||
        payload.qIds.some((id) => typeof id !== "string" || !id.trim()) ||
        new Set(payload.qIds).size !== payload.qIds.length
      ) {
        return null;
      }
      qIds = payload.qIds;
    }

    return {
      seed: payload.seed,
      jti: payload.jti,
      exp: payload.exp || null,
      qIds,
      bankVersion: typeof payload.bv === "string" ? payload.bv : null,
    };
  } catch {
    return null;
  }
}

/**
 * Translates sanitized questions using a shuffle seed so display option order
 * and question order are randomized cleanly.
 */
function applyShuffleToQuestions(sanitizedQuestions, seed) {
  const { orderedQuestions, optionPermutations } = buildQuizPermutation(
    sanitizedQuestions,
    seed
  );

  return orderedQuestions.map((q) => {
    const perm = optionPermutations[q.id];
    return {
      ...q,
      options: perm.map((canonicalIdx) => q.options[canonicalIdx]),
    };
  });
}

/**
 * Strictly validates client answers against the canonical question set for one quiz.
 * - Rejects unknown question IDs (including IDs from other pathways).
 * - Rejects non-integer, non-numeric, negative, null, or out-of-range option indexes.
 * - Allows missing/omitted question keys (treated cleanly as unanswered/skipped).
 */
function validateAnswersPayload(sanitizedQuestions, answers) {
  if (!answers || typeof answers !== "object" || Array.isArray(answers)) {
    return {
      valid: false,
      message:
        "Answers payload must be an object of { [questionId]: selectedOptionIndex }.",
    };
  }

  const questionMap = new Map();
  for (const q of sanitizedQuestions) {
    questionMap.set(q.id, Array.isArray(q.options) ? q.options.length : 4);
  }

  for (const [qId, selectedDisplayIdx] of Object.entries(answers)) {
    if (!questionMap.has(qId)) {
      return {
        valid: false,
        message: `Invalid submission: unknown question ID "${qId}" for this quiz.`,
      };
    }

    const optCount = questionMap.get(qId);
    if (
      typeof selectedDisplayIdx !== "number" ||
      !Number.isInteger(selectedDisplayIdx) ||
      selectedDisplayIdx < 0 ||
      selectedDisplayIdx >= optCount
    ) {
      return {
        valid: false,
        message: `Invalid option index for question "${qId}". Expected integer between 0 and ${optCount - 1}.`,
      };
    }
  }

  return { valid: true };
}

/**
 * Unmaps validated user answers from shuffled display indices back to canonical indices.
 * Never silently preserves unknown question IDs or malformed option values.
 */
function unmapAnswers(sanitizedQuestions, answers, seed) {
  if (!seed) {
    throw new Error("Shuffle seed is required to unmap quiz answers.");
  }

  const validation = validateAnswersPayload(sanitizedQuestions, answers);
  if (!validation.valid) {
    const err = new Error(validation.message);
    err.statusCode = 400;
    throw err;
  }

  const { optionPermutations } = buildQuizPermutation(sanitizedQuestions, seed);
  const canonicalAnswers = {};

  for (const [qId, selectedDisplayIdx] of Object.entries(answers)) {
    const perm = optionPermutations[qId];
    canonicalAnswers[qId] = perm[selectedDisplayIdx];
  }
  return canonicalAnswers;
}

/**
 * Maps canonical evaluation.review back into the exact shuffled question order
 * and option display order presented to the learner during this attempt,
 * and redacts correctOption whenever the current attempt failed.
 */
function formatReviewForClient(
  evaluationReview,
  { seed, hideCorrectOption = false } = {}
) {
  let orderedReview = evaluationReview;
  let optionPermutations = null;

  if (seed) {
    const built = buildQuizPermutation(evaluationReview, seed);
    orderedReview = built.orderedQuestions;
    optionPermutations = built.optionPermutations;
  }

  return orderedReview.map((item) => {
    let options = item.options;
    let selectedOption = item.selectedOption;
    let correctOption = item.correctOption;

    if (optionPermutations && optionPermutations[item.id]) {
      const perm = optionPermutations[item.id];
      const inverse = new Array(perm.length);
      perm.forEach((canonicalIdx, displayIdx) => {
        inverse[canonicalIdx] = displayIdx;
      });
      options = perm.map((canonicalIdx) => item.options[canonicalIdx]);
      selectedOption =
        typeof item.selectedOption === "number" &&
        item.selectedOption >= 0 &&
        item.selectedOption < inverse.length
          ? inverse[item.selectedOption]
          : null;
      correctOption =
        typeof item.correctOption === "number" &&
        item.correctOption >= 0 &&
        item.correctOption < inverse.length
          ? inverse[item.correctOption]
          : item.correctOption;
    }

    return {
      ...item,
      options,
      selectedOption,
      correctOption: hideCorrectOption ? null : correctOption,
      answerHidden: Boolean(hideCorrectOption),
    };
  });
}

module.exports = {
  getSigningSecret,
  selectStratifiedQuestions,
  createAttemptToken,
  verifyAttemptToken,
  applyShuffleToQuestions,
  validateAnswersPayload,
  unmapAnswers,
  formatReviewForClient,
};
