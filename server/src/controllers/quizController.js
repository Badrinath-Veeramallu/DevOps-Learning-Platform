const Progress = require("../models/Progress");
const QuizProgress = require("../models/QuizProgress");
const QuizAttempt = require("../models/QuizAttempt");
const {
  logActivity,
  triggerQualifyingActivityNotifications,
} = require("../utils/activityLogger");
const {
  PATHWAY_PREREQUISITES,
  PASSING_SCORE,
  FAST_TRACK_PASSING_SCORE,
  TOTAL_QUESTIONS_PER_QUIZ,
  getSanitizedQuestions,
  evaluateQuiz,
} = require("../data/quizQuestions");
const {
  createAttemptToken,
  verifyAttemptToken,
  applyShuffleToQuestions,
  validateAnswersPayload,
  unmapAnswers,
  formatReviewForClient,
} = require("../utils/quizShuffle");

function isDuplicateKeyError(err) {
  return Boolean(
    err &&
      (err.code === 11000 ||
        err.cause?.code === 11000 ||
        err.codeName === "DuplicateKey")
  );
}

const RETRY_COOLDOWN_SECONDS = 60;
const TOKEN_REPLAY_TTL_MS = 4 * 60 * 60 * 1000;
const MAX_CONSUMED_TOKENS = 10000;

// Synchronous in-process locks prevent concurrent double-submissions per user+pathway
const inFlightSubmissions = new Set();
// In-memory JTI cache backed by QuizAttempt.tokenJti unique index for replay protection
const consumedTokenJtis = new Map();

function pruneConsumedTokens(now = Date.now()) {
  for (const [jti, expiresAtMs] of consumedTokenJtis.entries()) {
    if (now > expiresAtMs) {
      consumedTokenJtis.delete(jti);
    }
  }
  if (consumedTokenJtis.size > MAX_CONSUMED_TOKENS) {
    const overflow = consumedTokenJtis.size - MAX_CONSUMED_TOKENS;
    let removed = 0;
    for (const jti of consumedTokenJtis.keys()) {
      consumedTokenJtis.delete(jti);
      removed += 1;
      if (removed >= overflow) break;
    }
  }
}

async function isTokenAlreadyConsumed(jti) {
  pruneConsumedTokens();
  if (consumedTokenJtis.has(jti)) {
    return true;
  }
  if (typeof QuizAttempt.findOne === "function") {
    const query = QuizAttempt.findOne({ tokenJti: jti });
    const existing =
      query && typeof query.select === "function"
        ? await query.select("_id").lean()
        : await query;
    if (existing) {
      consumedTokenJtis.set(jti, Date.now() + TOKEN_REPLAY_TTL_MS);
      return true;
    }
  }
  return false;
}

function markTokenConsumed(jti, expEpochSec) {
  const expiresAtMs = expEpochSec
    ? expEpochSec * 1000
    : Date.now() + TOKEN_REPLAY_TTL_MS;
  consumedTokenJtis.set(jti, expiresAtMs);
}

/**
 * Enforces cooldown consistently after ANY failed attempt (standard or fast-track,
 * including retakes by previously passed users) jointly per user+pathway.
 * Passing resets lastFailedAt so passing learners are never penalized on retake.
 */
function getRetryCooldownRemaining(quizProgress) {
  if (
    !quizProgress ||
    !quizProgress.lastFailedAt ||
    process.env.NODE_ENV === "test"
  ) {
    return 0;
  }
  const elapsedMs = Date.now() - new Date(quizProgress.lastFailedAt).getTime();
  const remainingMs = RETRY_COOLDOWN_SECONDS * 1000 - elapsedMs;
  return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
}

function getRetryCooldownInfo(quizProgress) {
  const retryAfterSeconds = getRetryCooldownRemaining(quizProgress);
  if (retryAfterSeconds <= 0 || !quizProgress?.lastFailedAt) {
    return { retryAfterSeconds: 0, retryAvailableAt: null };
  }
  const availableAtMs =
    new Date(quizProgress.lastFailedAt).getTime() + RETRY_COOLDOWN_SECONDS * 1000;
  return {
    retryAfterSeconds,
    retryAvailableAt: new Date(availableAtMs).toISOString(),
  };
}

/**
 * Checks if a user has completed all required curriculum modules for a pathway.
 */
async function checkPathwayCompletion(userId, pathwayId) {
  const normPathway = (pathwayId || "").toLowerCase();
  const requiredModules = PATHWAY_PREREQUISITES[normPathway];
  if (!requiredModules) {
    return {
      isValidPathway: false,
      isCompleted: false,
      missingModules: [],
      requiredModules: [],
      completedModules: [],
    };
  }

  const progress = await Progress.findOne({ userId, pathwayId: normPathway });
  const completedModules = progress ? progress.completedModules || [] : [];
  const completedSet = new Set(completedModules);
  const missingModules = requiredModules.filter((m) => !completedSet.has(m));

  return {
    isValidPathway: true,
    isCompleted: missingModules.length === 0,
    missingModules,
    requiredModules,
    completedModules,
  };
}

/**
 * GET /api/quiz/:pathwayId
 * Fetches randomized, sanitized quiz questions (without answers) if prerequisites are met.
 */
async function getQuiz(req, res) {
  try {
    const pathwayId = (req.params.pathwayId || "git").toLowerCase();
    const userId = req.user._id;

    const baseQuestions = getSanitizedQuestions(pathwayId);
    if (!baseQuestions) {
      return res.status(404).json({
        success: false,
        message: `Pathway "${pathwayId}" not found or has no quiz configured.`,
      });
    }

    // Check completion prerequisite
    const prereq = await checkPathwayCompletion(userId, pathwayId);
    if (!prereq.isCompleted) {
      return res.status(403).json({
        success: false,
        prerequisiteNotMet: true,
        message:
          "You must complete all modules in this learning pathway before taking the final quiz.",
        pathwayId,
        missingModules: prereq.missingModules,
        requiredModules: prereq.requiredModules,
        completedModules: prereq.completedModules,
      });
    }

    let quizProgress = await QuizProgress.findOne({ userId, pathwayId });
    if (!quizProgress) {
      quizProgress = {
        hasPassed: false,
        bestScore: 0,
        attemptsCount: 0,
        lastAttemptAt: null,
        lastFailedAt: null,
      };
    }

    const { attemptToken, seed } = createAttemptToken({
      userId,
      pathwayId,
      isFastTrack: false,
    });
    const questions = applyShuffleToQuestions(baseQuestions, seed);
    const { retryAfterSeconds, retryAvailableAt } = getRetryCooldownInfo(quizProgress);

    return res.status(200).json({
      success: true,
      pathwayId,
      totalQuestions: TOTAL_QUESTIONS_PER_QUIZ,
      passingScore: PASSING_SCORE,
      attemptToken,
      questions,
      status: {
        hasPassed: quizProgress.hasPassed,
        bestScore: quizProgress.bestScore,
        attemptsCount: quizProgress.attemptsCount,
        lastAttemptAt: quizProgress.lastAttemptAt,
        retryAfterSeconds,
        retryAvailableAt,
      },
    });
  } catch (err) {
    console.error("Error fetching quiz:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch quiz.",
    });
  }
}

/**
 * POST /api/quiz/:pathwayId/submit
 * Requires a valid single-use signed attemptToken, enforces in-flight lock and failed-attempt retry cooldown,
 * updates QuizProgress, logs quiz_passed activity with stopSlug, and hides answer keys after any failed attempt.
 */
async function submitQuiz(req, res) {
  const pathwayId = (req.params.pathwayId || "git").toLowerCase();
  const userId = req.user._id;
  const submissionLockKey = `${userId}:${pathwayId}`;

  if (inFlightSubmissions.has(submissionLockKey)) {
    return res.status(409).json({
      success: false,
      message:
        "A quiz submission is already in progress. Please wait a moment.",
    });
  }

  inFlightSubmissions.add(submissionLockKey);
  try {
    const { answers, attemptToken } = req.body || {};

    if (!answers || typeof answers !== "object" || Array.isArray(answers)) {
      return res.status(400).json({
        success: false,
        message:
          "Answers payload must be an object of { [questionId]: selectedOptionIndex }.",
      });
    }

    if (!attemptToken || typeof attemptToken !== "string") {
      return res.status(400).json({
        success: false,
        code: "QUIZ_SESSION_EXPIRED",
        message:
          "Quiz session token is required. Please reload the quiz and try again.",
      });
    }

    const tokenClaims = verifyAttemptToken(attemptToken, {
      userId,
      pathwayId,
      isFastTrack: false,
    });
    if (!tokenClaims) {
      return res.status(400).json({
        success: false,
        code: "QUIZ_SESSION_EXPIRED",
        message:
          "Quiz session expired or invalid. Please reload the quiz and try again.",
      });
    }

    if (await isTokenAlreadyConsumed(tokenClaims.jti)) {
      return res.status(409).json({
        success: false,
        code: "QUIZ_SESSION_REPLAYED",
        message:
          "This quiz session has already been submitted. Start a new attempt to retake.",
      });
    }

    const baseQuestions = getSanitizedQuestions(pathwayId);
    if (!baseQuestions) {
      return res.status(404).json({
        success: false,
        message: `Pathway "${pathwayId}" not found or has no quiz.`,
      });
    }

    const answerValidation = validateAnswersPayload(baseQuestions, answers);
    if (!answerValidation.valid) {
      return res.status(400).json({
        success: false,
        code: "INVALID_QUIZ_ANSWERS",
        message: answerValidation.message,
      });
    }

    // Strict Prerequisite verification
    const prereq = await checkPathwayCompletion(userId, pathwayId);
    if (!prereq.isCompleted) {
      return res.status(403).json({
        success: false,
        prerequisiteNotMet: true,
        message:
          "Quiz submission rejected: all pathway modules must be verified completed before submitting answers.",
        missingModules: prereq.missingModules,
      });
    }

    // Check failed-attempt retry cooldown BEFORE consuming tokenJti so 429 doesn't burn an ungraded attempt
    let quizProgress = await QuizProgress.findOne({ userId, pathwayId });
    const { retryAfterSeconds, retryAvailableAt } = getRetryCooldownInfo(quizProgress);
    if (retryAfterSeconds > 0) {
      return res.status(429).json({
        success: false,
        retryAfter: retryAfterSeconds,
        retryAfterSeconds,
        retryAvailableAt,
        message: `Please review the lesson material before retrying. You can submit again in ${retryAfterSeconds}s.`,
      });
    }

    // Consume token atomically before grading
    markTokenConsumed(tokenClaims.jti, tokenClaims.exp);

    const canonicalAnswers = unmapAnswers(
      baseQuestions,
      answers,
      tokenClaims.seed
    );

    // Evaluate answers strictly on the server
    const evaluation = evaluateQuiz(pathwayId, canonicalAnswers, {
      passingScore: PASSING_SCORE,
    });

    // Save individual attempt history (stored in canonical answer space)
    const attempt = await QuizAttempt.create({
      userId,
      pathwayId,
      score: evaluation.score,
      totalQuestions: evaluation.totalQuestions,
      percentage: evaluation.percentage,
      passed: evaluation.passed,
      answers: canonicalAnswers,
      tokenJti: tokenClaims.jti,
    });

    const wasAlreadyPassed = quizProgress ? quizProgress.hasPassed : false;
    const isNowPassed = wasAlreadyPassed || evaluation.passed; // PRESERVE PREVIOUS PASS RESULT

    if (!quizProgress) {
      quizProgress = new QuizProgress({
        userId,
        pathwayId,
        hasPassed: isNowPassed,
        bestScore: evaluation.score,
        totalQuestions: evaluation.totalQuestions,
        attemptsCount: 1,
        firstPassedAt: evaluation.passed ? new Date() : null,
        lastAttemptAt: new Date(),
        lastFailedAt: evaluation.passed ? null : new Date(),
        latestAttemptId: attempt._id,
      });
    } else {
      quizProgress.attemptsCount += 1;
      quizProgress.lastAttemptAt = new Date();
      quizProgress.latestAttemptId = attempt._id;
      quizProgress.bestScore = Math.max(
        quizProgress.bestScore || 0,
        evaluation.score
      );
      quizProgress.hasPassed = isNowPassed;
      quizProgress.lastFailedAt = evaluation.passed ? null : new Date();

      if (evaluation.passed && !wasAlreadyPassed) {
        quizProgress.firstPassedAt = new Date();
      }
    }

    await quizProgress.save();

    // Log quiz_passed activity reliably with stopSlug (activityLogger deduplicates per user+pathway quiz)
    if (evaluation.passed) {
      await logActivity(userId, "quiz_passed", {
        pathwayId,
        stopSlug: `${pathwayId}-quiz`,
      });
    }

    // Hide exact answer keys on EVERY failed attempt (even for previously passed learners)
    const clientReview = formatReviewForClient(evaluation.review, {
      seed: tokenClaims.seed,
      hideCorrectOption: !evaluation.passed,
    });

    return res.status(200).json({
      success: true,
      pathwayId,
      attemptId: attempt._id,
      score: evaluation.score,
      totalQuestions: evaluation.totalQuestions,
      passingScore: PASSING_SCORE,
      percentage: evaluation.percentage,
      passed: evaluation.passed,
      hasPassedEver: quizProgress.hasPassed,
      bestScore: quizProgress.bestScore,
      attemptsCount: quizProgress.attemptsCount,
      retryCooldownSeconds: evaluation.passed ? 0 : RETRY_COOLDOWN_SECONDS,
      retryAvailableAt: getRetryCooldownInfo(quizProgress).retryAvailableAt,
      review: clientReview,
    });
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      return res.status(409).json({
        success: false,
        code: "QUIZ_SESSION_REPLAYED",
        message:
          "This quiz session has already been submitted. Start a new attempt to retake.",
      });
    }
    if (err && err.statusCode === 400) {
      return res.status(400).json({
        success: false,
        code: "INVALID_QUIZ_ANSWERS",
        message: err.message,
      });
    }
    console.error("Error evaluating quiz:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to evaluate quiz submission.",
    });
  } finally {
    inFlightSubmissions.delete(submissionLockKey);
  }
}

/**
 * GET /api/quiz/:pathwayId/status
 * Fetches current quiz completion status and eligibility for the authenticated user.
 */
async function getQuizStatus(req, res) {
  try {
    const pathwayId = (req.params.pathwayId || "git").toLowerCase();
    const userId = req.user._id;

    const prereq = await checkPathwayCompletion(userId, pathwayId);
    const quizProgress = await QuizProgress.findOne({ userId, pathwayId });
    const { retryAfterSeconds, retryAvailableAt } = getRetryCooldownInfo(quizProgress);

    return res.status(200).json({
      success: true,
      pathwayId,
      isEligible: prereq.isCompleted,
      missingModules: prereq.missingModules,
      hasPassed: quizProgress ? quizProgress.hasPassed : false,
      bestScore: quizProgress ? quizProgress.bestScore : 0,
      totalQuestions: TOTAL_QUESTIONS_PER_QUIZ,
      passingScore: PASSING_SCORE,
      attemptsCount: quizProgress ? quizProgress.attemptsCount : 0,
      firstPassedAt: quizProgress ? quizProgress.firstPassedAt : null,
      lastAttemptAt: quizProgress ? quizProgress.lastAttemptAt : null,
      retryAfterSeconds,
      retryAvailableAt,
    });
  } catch (err) {
    console.error("Error fetching quiz status:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch quiz status.",
    });
  }
}

/**
 * GET /api/quiz/:pathwayId/fast-track
 * Returns randomized quiz questions WITHOUT requiring prerequisite module completion.
 * Respects pathway-level progression locking.
 */
async function getFastTrackQuiz(req, res) {
  try {
    const pathwayId = (req.params.pathwayId || "git").toLowerCase();
    const userId = req.user._id;

    const baseQuestions = getSanitizedQuestions(pathwayId);
    if (!baseQuestions) {
      return res.status(404).json({
        success: false,
        message: `Pathway "${pathwayId}" not found or has no quiz configured.`,
      });
    }

    // Verify pathway-level locking before allowing fast-track access
    if (
      pathwayId === "linux" ||
      pathwayId === "docker" ||
      pathwayId === "cicd" ||
      pathwayId === "aws" ||
      pathwayId === "kubernetes" ||
      pathwayId === "terraform"
    ) {
      const { getPathwayLockStatus } = require("./progressController");
      const lockStatus = await getPathwayLockStatus(userId);
      if (lockStatus[pathwayId] && lockStatus[pathwayId].isLocked) {
        return res.status(403).json({
          success: false,
          isLocked: true,
          message:
            lockStatus[pathwayId].lockReason ||
            `Pathway "${pathwayId}" is currently locked. Complete preceding pathways first.`,
        });
      }
    }

    let quizProgress = await QuizProgress.findOne({ userId, pathwayId });
    if (!quizProgress) {
      quizProgress = {
        hasPassed: false,
        bestScore: 0,
        attemptsCount: 0,
        lastAttemptAt: null,
        lastFailedAt: null,
      };
    }

    const { attemptToken, seed } = createAttemptToken({
      userId,
      pathwayId,
      isFastTrack: true,
    });
    const questions = applyShuffleToQuestions(baseQuestions, seed);
    const { retryAfterSeconds, retryAvailableAt } = getRetryCooldownInfo(quizProgress);

    return res.status(200).json({
      success: true,
      pathwayId,
      isFastTrack: true,
      totalQuestions: TOTAL_QUESTIONS_PER_QUIZ,
      passingScore: FAST_TRACK_PASSING_SCORE,
      attemptToken,
      questions,
      status: {
        hasPassed: quizProgress.hasPassed,
        bestScore: quizProgress.bestScore,
        attemptsCount: quizProgress.attemptsCount,
        lastAttemptAt: quizProgress.lastAttemptAt,
        retryAfterSeconds,
        retryAvailableAt,
      },
    });
  } catch (err) {
    console.error("Error fetching fast-track quiz:", err);
    return res
      .status(500)
      .json({ success: false, message: "Failed to fetch quiz." });
  }
}

/**
 * POST /api/quiz/:pathwayId/fast-track
 * Requires a valid single-use signed fast-track attemptToken and enforces cooldown/in-flight lock.
 * Evaluates WITHOUT module prerequisites (70% threshold required).
 */
async function submitFastTrackQuiz(req, res) {
  const pathwayId = (req.params.pathwayId || "git").toLowerCase();
  const userId = req.user._id;
  const submissionLockKey = `${userId}:${pathwayId}`;

  if (inFlightSubmissions.has(submissionLockKey)) {
    return res.status(409).json({
      success: false,
      message:
        "A quiz submission is already in progress. Please wait a moment.",
    });
  }

  inFlightSubmissions.add(submissionLockKey);
  try {
    const { answers, attemptToken } = req.body || {};

    if (!answers || typeof answers !== "object" || Array.isArray(answers)) {
      return res.status(400).json({
        success: false,
        message:
          "Answers payload must be an object of { [questionId]: selectedOptionIndex }.",
      });
    }

    if (!attemptToken || typeof attemptToken !== "string") {
      return res.status(400).json({
        success: false,
        code: "QUIZ_SESSION_EXPIRED",
        message:
          "Quiz session token is required. Please reload the assessment and try again.",
      });
    }

    const tokenClaims = verifyAttemptToken(attemptToken, {
      userId,
      pathwayId,
      isFastTrack: true,
    });
    if (!tokenClaims) {
      return res.status(400).json({
        success: false,
        code: "QUIZ_SESSION_EXPIRED",
        message:
          "Quiz session expired or invalid. Please reload the assessment and try again.",
      });
    }

    if (await isTokenAlreadyConsumed(tokenClaims.jti)) {
      return res.status(409).json({
        success: false,
        code: "QUIZ_SESSION_REPLAYED",
        message:
          "This quiz session has already been submitted. Start a new attempt to retake.",
      });
    }

    const baseQuestions = getSanitizedQuestions(pathwayId);
    if (!baseQuestions) {
      return res.status(404).json({
        success: false,
        message: `Pathway "${pathwayId}" not found or has no quiz.`,
      });
    }

    const answerValidation = validateAnswersPayload(baseQuestions, answers);
    if (!answerValidation.valid) {
      return res.status(400).json({
        success: false,
        code: "INVALID_QUIZ_ANSWERS",
        message: answerValidation.message,
      });
    }

    // Verify pathway-level locking before allowing fast-track submission
    if (
      pathwayId === "linux" ||
      pathwayId === "docker" ||
      pathwayId === "cicd" ||
      pathwayId === "aws" ||
      pathwayId === "kubernetes" ||
      pathwayId === "terraform"
    ) {
      const { getPathwayLockStatus } = require("./progressController");
      const lockStatus = await getPathwayLockStatus(userId);
      if (lockStatus[pathwayId] && lockStatus[pathwayId].isLocked) {
        return res.status(403).json({
          success: false,
          isLocked: true,
          message:
            lockStatus[pathwayId].lockReason ||
            `Pathway "${pathwayId}" is currently locked. Complete preceding pathways first.`,
        });
      }
    }

    let quizProgress = await QuizProgress.findOne({ userId, pathwayId });
    const { retryAfterSeconds, retryAvailableAt } = getRetryCooldownInfo(quizProgress);
    if (retryAfterSeconds > 0) {
      return res.status(429).json({
        success: false,
        retryAfter: retryAfterSeconds,
        retryAfterSeconds,
        retryAvailableAt,
        message: `Please review the lesson material before retrying Fast-Track. You can submit again in ${retryAfterSeconds}s.`,
      });
    }

    markTokenConsumed(tokenClaims.jti, tokenClaims.exp);

    const canonicalAnswers = unmapAnswers(
      baseQuestions,
      answers,
      tokenClaims.seed
    );

    // Server-side evaluation (higher 70% threshold for fast-track assessment)
    const evaluation = evaluateQuiz(pathwayId, canonicalAnswers, {
      passingScore: FAST_TRACK_PASSING_SCORE,
    });

    // Save individual attempt history
    const attempt = await QuizAttempt.create({
      userId,
      pathwayId,
      score: evaluation.score,
      totalQuestions: evaluation.totalQuestions,
      percentage: evaluation.percentage,
      passed: evaluation.passed,
      answers: canonicalAnswers,
      tokenJti: tokenClaims.jti,
    });

    const wasAlreadyPassed = quizProgress ? quizProgress.hasPassed : false;
    const isNowPassed = wasAlreadyPassed || evaluation.passed;

    if (!quizProgress) {
      quizProgress = new QuizProgress({
        userId,
        pathwayId,
        hasPassed: isNowPassed,
        bestScore: evaluation.score,
        totalQuestions: evaluation.totalQuestions,
        attemptsCount: 1,
        firstPassedAt: evaluation.passed ? new Date() : null,
        lastAttemptAt: new Date(),
        lastFailedAt: evaluation.passed ? null : new Date(),
        latestAttemptId: attempt._id,
      });
    } else {
      quizProgress.attemptsCount += 1;
      quizProgress.lastAttemptAt = new Date();
      quizProgress.latestAttemptId = attempt._id;
      quizProgress.bestScore = Math.max(
        quizProgress.bestScore || 0,
        evaluation.score
      );
      quizProgress.hasPassed = isNowPassed;
      quizProgress.lastFailedAt = evaluation.passed ? null : new Date();

      if (evaluation.passed && !wasAlreadyPassed) {
        quizProgress.firstPassedAt = new Date();
      }
    }
    await quizProgress.save();

    // On pass: mark all pathway modules complete in Progress collection
    const requiredModules = PATHWAY_PREREQUISITES[pathwayId] || [];
    let completedModulesList = [];

    if (evaluation.passed) {
      completedModulesList = requiredModules;

      let progress = await Progress.findOne({ userId, pathwayId });
      if (!progress) {
        progress = new Progress({ userId, pathwayId, completedModules: [] });
      }
      const existingSet = new Set(progress.completedModules || []);
      const newModules = requiredModules.filter((m) => !existingSet.has(m));

      let loggedBatchActivity = false;

      if (newModules.length > 0) {
        progress.completedModules = [
          ...new Set([...existingSet, ...requiredModules]),
        ];
        progress.lastUpdated = new Date();
        await progress.save();

        // Log stop_completed activity for each newly completed module without repeating notification triggers
        for (const moduleId of newModules) {
          const stopActivity = await logActivity(userId, "stop_completed", {
            pathwayId,
            stopSlug: moduleId,
            skipNotifications: true,
          });
          if (stopActivity) {
            loggedBatchActivity = true;
          }
        }
      }

      // Log quiz_passed activity reliably with stopSlug (deduplicated per user+pathway quiz)
      const quizActivity = await logActivity(userId, "quiz_passed", {
        pathwayId,
        stopSlug: `${pathwayId}-quiz`,
        skipNotifications: true,
      });

      if (quizActivity || loggedBatchActivity) {
        triggerQualifyingActivityNotifications(userId);
      }
    }

    // Hide exact answer keys on EVERY failed attempt (even for previously passed learners)
    const clientReview = formatReviewForClient(evaluation.review, {
      seed: tokenClaims.seed,
      hideCorrectOption: !evaluation.passed,
    });

    return res.status(200).json({
      success: true,
      pathwayId,
      isFastTrack: true,
      attemptId: attempt._id,
      score: evaluation.score,
      totalQuestions: evaluation.totalQuestions,
      passingScore: FAST_TRACK_PASSING_SCORE,
      percentage: evaluation.percentage,
      passed: evaluation.passed,
      hasPassedEver: quizProgress.hasPassed,
      bestScore: quizProgress.bestScore,
      attemptsCount: quizProgress.attemptsCount,
      retryCooldownSeconds: evaluation.passed ? 0 : RETRY_COOLDOWN_SECONDS,
      retryAvailableAt: getRetryCooldownInfo(quizProgress).retryAvailableAt,
      review: clientReview,
      completedModules: completedModulesList,
    });
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      return res.status(409).json({
        success: false,
        code: "QUIZ_SESSION_REPLAYED",
        message:
          "This quiz session has already been submitted. Start a new attempt to retake.",
      });
    }
    if (err && err.statusCode === 400) {
      return res.status(400).json({
        success: false,
        code: "INVALID_QUIZ_ANSWERS",
        message: err.message,
      });
    }
    console.error("Error evaluating fast-track quiz:", err);
    return res
      .status(500)
      .json({ success: false, message: "Failed to evaluate quiz submission." });
  } finally {
    inFlightSubmissions.delete(submissionLockKey);
  }
}

module.exports = {
  checkPathwayCompletion,
  getQuiz,
  submitQuiz,
  getQuizStatus,
  getFastTrackQuiz,
  submitFastTrackQuiz,
};
