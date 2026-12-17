/**
 * DevOps Learning Platform — Pathway Quiz Question Banks (End Quiz & Fast-Track)
 * Source of truth: 14 validated 80-question JSON files under ./quizzes/
 * Correct answers and explanations remain strictly backend-only until submission.
 */

const fs = require("fs");
const path = require("path");

const PATHWAY_PREREQUISITES = {
  git: ["git-01", "git-02", "git-03", "git-04", "git-05", "git-06", "git-07"],
  docker: ["docker-01", "docker-02", "docker-03", "docker-04", "docker-05", "docker-06", "docker-07"],
  linux: ["linux-01", "linux-02", "linux-03", "linux-04", "linux-05", "linux-06"],
  cicd: ["cicd-01", "cicd-02", "cicd-03", "cicd-04", "cicd-05", "cicd-06", "cicd-07"],
  aws: ["aws-01", "aws-02", "aws-03", "aws-04", "aws-05", "aws-06", "aws-07", "aws-08", "aws-09"],
  kubernetes: [
    "kubernetes-01",
    "kubernetes-02",
    "kubernetes-03",
    "kubernetes-04",
    "kubernetes-05",
    "kubernetes-06",
    "kubernetes-07",
  ],
  terraform: [
    "terraform-01",
    "terraform-02",
    "terraform-03",
    "terraform-04",
    "terraform-05",
    "terraform-06",
    "terraform-07",
  ],
};

const SUPPORTED_PATHWAYS = Object.keys(PATHWAY_PREREQUISITES);
const PASSING_SCORE = 10;
const FAST_TRACK_PASSING_SCORE = 14;
const TOTAL_QUESTIONS_PER_QUIZ = 20;
const BANK_QUESTION_COUNT = 80;
const QUIZ_BANK_VERSION = "2026-12-v2";

const VALID_DIFFICULTIES = new Set(["easy", "medium", "hard"]);

const END_QUIZ_BANK_EXPECTED = { easy: 20, medium: 40, hard: 20 };
const FAST_TRACK_BANK_EXPECTED = { easy: 12, medium: 28, hard: 40 };

const END_QUIZ_DIFFICULTY_QUOTAS = { easy: 5, medium: 10, hard: 5 };
const FAST_TRACK_DIFFICULTY_QUOTAS = { easy: 3, medium: 7, hard: 10 };

const QUIZZES_DIR = path.join(__dirname, "quizzes");

/**
 * Strictly validates one 80-question quiz bank against schema, difficulty,
 * module mapping, and explanation rules before allowing it into memory.
 */
function validateQuizBank(pathwayId, mode, questions) {
  const validModules = new Set(PATHWAY_PREREQUISITES[pathwayId] || []);
  if (validModules.size === 0) {
    throw new Error(`Unsupported pathway "${pathwayId}" for quiz bank validation.`);
  }
  if (!Array.isArray(questions) || questions.length !== BANK_QUESTION_COUNT) {
    throw new Error(
      `Quiz bank ${pathwayId}.${mode} must contain exactly ${BANK_QUESTION_COUNT} questions (found ${Array.isArray(questions) ? questions.length : "non-array"}).`
    );
  }

  const seenIds = new Set();
  const diffCounts = { easy: 0, medium: 0, hard: 0 };

  for (let i = 0; i < questions.length; i += 1) {
    const q = questions[i];
    if (!q || typeof q !== "object") {
      throw new Error(`Invalid question entry at index ${i} in ${pathwayId}.${mode}.`);
    }
    if (typeof q.id !== "string" || !q.id.trim()) {
      throw new Error(`Missing question id at index ${i} in ${pathwayId}.${mode}.`);
    }
    if (seenIds.has(q.id)) {
      throw new Error(`Duplicate question id "${q.id}" in ${pathwayId}.${mode}.`);
    }
    seenIds.add(q.id);

    if (typeof q.moduleId !== "string" || !validModules.has(q.moduleId)) {
      throw new Error(
        `Question "${q.id}" in ${pathwayId}.${mode} has invalid moduleId "${q.moduleId}".`
      );
    }

    if (typeof q.question !== "string" || !q.question.trim()) {
      throw new Error(`Question "${q.id}" in ${pathwayId}.${mode} has empty question text.`);
    }

    if (!Array.isArray(q.options) || q.options.length !== 4) {
      throw new Error(`Question "${q.id}" in ${pathwayId}.${mode} must have exactly 4 options.`);
    }
    for (let optIdx = 0; optIdx < q.options.length; optIdx += 1) {
      const opt = q.options[optIdx];
      if (typeof opt !== "string" || !opt.trim()) {
        throw new Error(
          `Question "${q.id}" in ${pathwayId}.${mode} has an empty or non-string option at index ${optIdx}.`
        );
      }
    }

    if (!Number.isInteger(q.correctOption) || q.correctOption < 0 || q.correctOption > 3) {
      throw new Error(
        `Question "${q.id}" in ${pathwayId}.${mode} has invalid correctOption: ${q.correctOption}.`
      );
    }

    if (typeof q.difficulty !== "string" || !VALID_DIFFICULTIES.has(q.difficulty)) {
      throw new Error(
        `Question "${q.id}" in ${pathwayId}.${mode} has invalid difficulty "${q.difficulty}".`
      );
    }
    diffCounts[q.difficulty] += 1;

    if (mode === "end-quiz") {
      if (typeof q.explanation !== "string" || !q.explanation.trim()) {
        throw new Error(
          `End Quiz question "${q.id}" in ${pathwayId}.${mode} must have a non-empty explanation.`
        );
      }
    }
  }

  const expectedDiffs =
    mode === "fast-track" ? FAST_TRACK_BANK_EXPECTED : END_QUIZ_BANK_EXPECTED;
  for (const level of ["easy", "medium", "hard"]) {
    if (diffCounts[level] !== expectedDiffs[level]) {
      throw new Error(
        `Quiz bank ${pathwayId}.${mode} expected ${expectedDiffs[level]} "${level}" questions, found ${diffCounts[level]}.`
      );
    }
  }

  return questions;
}

function loadModeBanks(mode) {
  const banks = {};
  const byId = {};

  for (const pathwayId of SUPPORTED_PATHWAYS) {
    const filePath = path.join(QUIZZES_DIR, `${pathwayId}.${mode}.json`);
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw);
    const validated = validateQuizBank(pathwayId, mode, parsed);

    const frozenQuestions = validated.map((q) => {
      const normalized = {
        id: q.id,
        moduleId: q.moduleId,
        difficulty: q.difficulty,
        question: q.question,
        options: [...q.options],
        correctOption: q.correctOption,
      };
      if (typeof q.explanation === "string" && q.explanation.trim()) {
        normalized.explanation = q.explanation;
      }
      return normalized;
    });

    banks[pathwayId] = frozenQuestions;
    byId[pathwayId] = new Map(frozenQuestions.map((q) => [q.id, q]));
  }

  return { banks, byId };
}

const endQuizLoaded = loadModeBanks("end-quiz");
const fastTrackLoaded = loadModeBanks("fast-track");

const END_QUIZ_BANKS = endQuizLoaded.banks;
const FAST_TRACK_BANKS = fastTrackLoaded.banks;
// Backward-compatible export referring to standard End Quiz banks.
const QUIZ_BANKS = END_QUIZ_BANKS;

function getQuestionBank(pathwayId, { isFastTrack = false } = {}) {
  const norm = (pathwayId || "").toLowerCase();
  return isFastTrack ? FAST_TRACK_BANKS[norm] || null : END_QUIZ_BANKS[norm] || null;
}

function getDifficultyQuotas({ isFastTrack = false } = {}) {
  return isFastTrack ? FAST_TRACK_DIFFICULTY_QUOTAS : END_QUIZ_DIFFICULTY_QUOTAS;
}

/**
 * Resolves an ordered, duplicate-free array of question objects from a specific mode bank
 * using an exact list of assigned question IDs (e.g. from attemptToken claims).
 */
function resolveQuestionsByIds(pathwayId, questionIds, { isFastTrack = false } = {}) {
  const norm = (pathwayId || "").toLowerCase();
  const idMap = isFastTrack ? fastTrackLoaded.byId[norm] : endQuizLoaded.byId[norm];
  if (!idMap || !Array.isArray(questionIds) || questionIds.length === 0) {
    return null;
  }

  const seen = new Set();
  const resolved = [];
  for (const id of questionIds) {
    if (typeof id !== "string" || seen.has(id) || !idMap.has(id)) {
      return null;
    }
    seen.add(id);
    resolved.push(idMap.get(id));
  }
  return resolved;
}

/**
 * Returns sanitized questions for client consumption.
 * Correct answers, explanations, and internal difficulty tags are never exposed here.
 */
function getSanitizedQuestions(
  pathwayId,
  { isFastTrack = false, questionIds = null } = {}
) {
  const sourceQuestions = Array.isArray(questionIds)
    ? resolveQuestionsByIds(pathwayId, questionIds, { isFastTrack })
    : getQuestionBank(pathwayId, { isFastTrack });

  if (!sourceQuestions) return null;

  return sourceQuestions.map((q) => ({
    id: q.id,
    moduleId: q.moduleId,
    question: q.question,
    options: [...q.options],
  }));
}

/**
 * Evaluates submitted answers strictly against the resolved attempt questions
 * (or the full pathway bank when no questionIds scope is provided).
 */
function evaluateQuiz(pathwayId, userAnswers = {}, options = {}) {
  const norm = (pathwayId || "").toLowerCase();
  const isFastTrack = Boolean(options.isFastTrack);
  const bank = getQuestionBank(norm, { isFastTrack });

  if (!bank) {
    throw new Error(`Unsupported pathway: ${pathwayId}`);
  }

  const evaluatedQuestions = Array.isArray(options.questionIds)
    ? resolveQuestionsByIds(norm, options.questionIds, { isFastTrack })
    : bank;

  if (!evaluatedQuestions) {
    throw new Error(`Unable to resolve bound questions for pathway "${pathwayId}".`);
  }

  const requiredScore =
    typeof options.passingScore === "number" && options.passingScore > 0
      ? options.passingScore
      : isFastTrack
        ? FAST_TRACK_PASSING_SCORE
        : PASSING_SCORE;

  let score = 0;

  const review = evaluatedQuestions.map((q) => {
    const selected = Object.prototype.hasOwnProperty.call(userAnswers, q.id)
      ? userAnswers[q.id]
      : undefined;

    const hasSelected =
      typeof selected === "number" &&
      Number.isInteger(selected) &&
      selected >= 0 &&
      selected < q.options.length;

    const isCorrect = hasSelected && selected === q.correctOption;

    if (isCorrect) {
      score += 1;
    }

    const item = {
      id: q.id,
      question: q.question,
      options: [...q.options],
      selectedOption: hasSelected ? selected : null,
      correctOption: q.correctOption,
      isCorrect,
      isAttempted: hasSelected,
    };

    if (typeof q.explanation === "string" && q.explanation.trim()) {
      item.explanation = q.explanation;
    }

    return item;
  });

  const totalQuestions = evaluatedQuestions.length;
  const percentage = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;
  const passed = score >= requiredScore;

  return {
    score,
    totalQuestions,
    percentage,
    passed,
    passingScore: requiredScore,
    review,
  };
}

module.exports = {
  PATHWAY_PREREQUISITES,
  SUPPORTED_PATHWAYS,
  PASSING_SCORE,
  FAST_TRACK_PASSING_SCORE,
  TOTAL_QUESTIONS_PER_QUIZ,
  BANK_QUESTION_COUNT,
  QUIZ_BANK_VERSION,
  END_QUIZ_BANK_EXPECTED,
  FAST_TRACK_BANK_EXPECTED,
  END_QUIZ_DIFFICULTY_QUOTAS,
  FAST_TRACK_DIFFICULTY_QUOTAS,
  QUIZ_BANKS,
  END_QUIZ_BANKS,
  FAST_TRACK_BANKS,
  validateQuizBank,
  getQuestionBank,
  getDifficultyQuotas,
  resolveQuestionsByIds,
  getSanitizedQuestions,
  evaluateQuiz,
};
