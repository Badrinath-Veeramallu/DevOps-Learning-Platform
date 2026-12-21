import React, { useState, useEffect, useRef } from "react";
import { useParams, Link, useLocation } from "react-router-dom";
import { quizAPI } from "../services/api";
import { useAuth } from "../context/useAuth";
import { fetchAllPathwaysStatus, recordPathwayActivity } from "../services/progressService";
import {
  getCooldownSecondsFromDeadline,
  getReviewItemEvaluation,
  resolveCooldownDeadlineMs,
} from "../utils/quizUtils";

const PATHWAY_NAMES = {
  git: "Git & GitHub",
  linux: "Linux Essentials",
  docker: "Docker & Containers",
  cicd: "CI/CD & GitOps Delivery",
  aws: "AWS Essentials for Docker",
  kubernetes: "Kubernetes",
  terraform: "Terraform — Infrastructure as Code",
};

const NEXT_PATHWAY = { git: "linux", linux: "docker", docker: "cicd", cicd: "aws", aws: "kubernetes", kubernetes: "terraform", terraform: null };
const NEXT_PATHWAY_LABEL = { git: "Linux Essentials", linux: "Docker & Containers", docker: "CI/CD & GitOps Delivery", cicd: "AWS Essentials for Docker", aws: "Kubernetes Cluster Architecture", kubernetes: "Terraform — Infrastructure as Code", terraform: null };

export const PathwayQuizPage = ({ pathwayId: propPathwayId }) => {
  const { pathwayId: paramPathwayId } = useParams();
  const location = useLocation();
  const pathDerivedId = location.pathname.split("/")[2];
  const pathwayId = (propPathwayId || paramPathwayId || pathDerivedId || "git").toLowerCase();

  // Detect fast-track mode from query param
  const isFastTrack = new URLSearchParams(location.search).get("fastTrack") === "true";

  const { user } = useAuth();
  const userId = user?._id || user?.id || user?.email || "guest";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [prereqError, setPrereqError] = useState(null);

  const [quizData, setQuizData] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRefreshingSession, setIsRefreshingSession] = useState(false);
  const [sessionNotice, setSessionNotice] = useState(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [result, setResult] = useState(null);
  const [showReview, setShowReview] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [cooldownReady, setCooldownReady] = useState(false);
  const [isSyncingCooldown, setIsSyncingCooldown] = useState(false);

  const cooldownIntervalRef = useRef(null);
  const cooldownDeadlineMsRef = useRef(null);
  const isSyncingCooldownRef = useRef(false);
  const syncCooldownRef = useRef(null);
  const answersRef = useRef(answers);
  const quizDataRef = useRef(quizData);
  const isSubmittingRef = useRef(false);
  const hasSubmittedRef = useRef(false);

  const pathwayTitle = PATHWAY_NAMES[pathwayId.toLowerCase()] || pathwayId.toUpperCase();

  function clearCooldownTimer() {
    if (cooldownIntervalRef.current !== null) {
      window.clearInterval(cooldownIntervalRef.current);
      cooldownIntervalRef.current = null;
    }
  }

  function applyCooldownFromPayload(payload) {
    const deadlineMs = resolveCooldownDeadlineMs(payload);
    if (!deadlineMs) {
      clearCooldownTimer();
      cooldownDeadlineMsRef.current = null;
      setCooldownSeconds(0);
      return false;
    }
    cooldownDeadlineMsRef.current = deadlineMs;
    const nextSeconds = getCooldownSecondsFromDeadline(deadlineMs);
    if (nextSeconds <= 0) {
      clearCooldownTimer();
      cooldownDeadlineMsRef.current = null;
      setCooldownSeconds(0);
      return false;
    }
    setCooldownSeconds(nextSeconds);
    setCooldownReady(false);
    return true;
  }

  async function syncCooldownWithBackend() {
    if (isSyncingCooldownRef.current) return;
    isSyncingCooldownRef.current = true;
    setIsSyncingCooldown(true);
    try {
      const statusData = await quizAPI.getQuizStatus(pathwayId);
      const stillCooling = applyCooldownFromPayload(statusData);
      if (!stillCooling) {
        setCooldownReady(true);
        setSessionNotice(null);
      }
    } catch {
      cooldownDeadlineMsRef.current = null;
      setCooldownSeconds(0);
      setCooldownReady(true);
    } finally {
      isSyncingCooldownRef.current = false;
      setIsSyncingCooldown(false);
    }
  }

  useEffect(() => {
    syncCooldownRef.current = syncCooldownWithBackend;
  });

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    quizDataRef.current = quizData;
  }, [quizData]);

  const loadQuiz = async ({ preserveNotice = false } = {}) => {
    clearCooldownTimer();
    cooldownDeadlineMsRef.current = null;
    isSyncingCooldownRef.current = false;
    isSubmittingRef.current = false;
    hasSubmittedRef.current = false;

    setLoading(true);
    setError(null);
    setPrereqError(null);
    if (!preserveNotice) {
      setSessionNotice(null);
    }
    setResult(null);
    setShowReview(false);
    setShowConfirmModal(false);
    setAnswers({});
    setCurrentIndex(0);
    setCooldownSeconds(0);
    setCooldownReady(false);
    setIsSyncingCooldown(false);

    try {
      const data = isFastTrack
        ? await quizAPI.getFastTrackQuiz(pathwayId)
        : await quizAPI.getQuiz(pathwayId);
      setQuizData(data);
      applyCooldownFromPayload(data?.status);
    } catch (err) {
      if (!isFastTrack && err.data && err.data.prerequisiteNotMet) {
        setPrereqError(err.data);
      } else {
        setError(err.message || "Failed to load quiz.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    async function initQuiz() {
      clearCooldownTimer();
      cooldownDeadlineMsRef.current = null;
      isSyncingCooldownRef.current = false;
      isSubmittingRef.current = false;
      hasSubmittedRef.current = false;

      try {
        const data = isFastTrack
          ? await quizAPI.getFastTrackQuiz(pathwayId)
          : await quizAPI.getQuiz(pathwayId);
        if (cancelled) return;
        setError(null);
        setPrereqError(null);
        setSessionNotice(null);
        setResult(null);
        setShowReview(false);
        setShowConfirmModal(false);
        setAnswers({});
        setCurrentIndex(0);
        setCooldownReady(false);
        setIsSyncingCooldown(false);
        setQuizData(data);
        applyCooldownFromPayload(data?.status);
      } catch (err) {
        if (cancelled) return;
        if (!isFastTrack && err.data && err.data.prerequisiteNotMet) {
          setPrereqError(err.data);
        } else {
          setError(err.message || "Failed to load quiz.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    initQuiz();

    return () => {
      cancelled = true;
      clearCooldownTimer();
    };
  }, [pathwayId, isFastTrack]);

  const handleSelectOption = (optionIndex) => {
    if (!quizData?.questions || isSubmitting || result) return;
    if (sessionNotice) setSessionNotice(null);
    const currentQ = quizData.questions[currentIndex];
    setAnswers((prev) => ({
      ...prev,
      [currentQ.id]: optionIndex,
    }));
  };

  const handleNext = () => {
    if (!quizData?.questions) return;
    if (currentIndex < quizData.questions.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else if (!isSubmitting && cooldownSeconds === 0 && !isSyncingCooldown) {
      setShowConfirmModal(true);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  };

  const submitQuizAttempt = async () => {
    if (isSubmittingRef.current || hasSubmittedRef.current) return;

    const latestQuizData = quizDataRef.current;
    const latestAnswers = answersRef.current;
    if (!latestQuizData?.questions?.length) return;

    setShowConfirmModal(false);
    setCooldownReady(false);
    isSubmittingRef.current = true;
    setIsSubmitting(true);

    try {
      const attemptToken = latestQuizData?.attemptToken;
      const res = isFastTrack
        ? await quizAPI.submitFastTrackQuiz(pathwayId, latestAnswers, attemptToken)
        : await quizAPI.submitQuiz(pathwayId, latestAnswers, attemptToken);
      hasSubmittedRef.current = true;
      setResult(res);
      if (res.passed) {
        clearCooldownTimer();
        cooldownDeadlineMsRef.current = null;
        setCooldownSeconds(0);
        setCooldownReady(false);
      } else {
        applyCooldownFromPayload(res);
      }

      if (res.passed) {
        window.dispatchEvent(
          new CustomEvent("devops_activity_updated", {
            detail: { userId, pathway: pathwayId, type: "quiz_passed" },
          })
        );
      }

      // If fast-track pass: sync localStorage + notify all pathway pages
      if (isFastTrack && res.passed && Array.isArray(res.completedModules) && res.completedModules.length > 0) {
        localStorage.setItem(
          `devops_progress_${userId}_${pathwayId}`,
          JSON.stringify(res.completedModules)
        );
        recordPathwayActivity(userId, pathwayId);
        window.dispatchEvent(
          new CustomEvent("devops_progress_updated", {
            detail: {
              userId,
              pathway: pathwayId,
              allCompleted: res.completedModules,
            },
          })
        );
        // Refresh all pathway statuses to unlock next pathway in dashboard
        try {
          await fetchAllPathwaysStatus(userId);
        } catch {
          // non-critical — dashboard will refresh on next visit
        }
      }

      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      const errCode = err?.data?.code;
      const errMsg = err?.message || "Failed to submit quiz. Please try again.";
      const isCooldownError =
        err?.status === 429 ||
        err?.data?.retryAfterSeconds > 0 ||
        err?.data?.retryAfter > 0 ||
        Boolean(err?.data?.retryAvailableAt);
      const isSessionIssue =
        errCode === "QUIZ_SESSION_EXPIRED" ||
        errCode === "QUIZ_SESSION_REPLAYED" ||
        err?.status === 409 ||
        (err?.status === 400 && /session/i.test(errMsg));

      if (isCooldownError) {
        applyCooldownFromPayload(err?.data);
        setSessionNotice(null);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else if (isSessionIssue && !isRefreshingSession) {
        setSessionNotice(errMsg);
        setIsRefreshingSession(true);
        try {
          await loadQuiz({ preserveNotice: true });
        } finally {
          setIsRefreshingSession(false);
        }
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        setSessionNotice(errMsg);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const isCooldownActive = cooldownSeconds > 0;

  useEffect(() => {
    clearCooldownTimer();

    if (!isCooldownActive || loading || error || prereqError || result) {
      return undefined;
    }

    const tickCooldown = () => {
      if (!cooldownDeadlineMsRef.current) {
        clearCooldownTimer();
        setCooldownSeconds(0);
        return;
      }
      const nextSeconds = getCooldownSecondsFromDeadline(cooldownDeadlineMsRef.current);
      setCooldownSeconds(nextSeconds);

      if (nextSeconds <= 0) {
        clearCooldownTimer();
        syncCooldownRef.current?.();
      }
    };

    cooldownIntervalRef.current = window.setInterval(tickCooldown, 1000);

    return () => {
      clearCooldownTimer();
    };
  }, [isCooldownActive, loading, error, prereqError, result]);

  const handleConfirmSubmit = () => {
    submitQuizAttempt();
  };

  const handleRetake = () => {
    setShowReview(false);
    loadQuiz();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // 1. Loading State
  if (loading) {
    return (
      <div className="quiz-wrapper">
        <div className="quiz-container">
          <div className="quiz-header-card" style={{ textAlign: "center", padding: "4rem 2rem" }}>
            <h2 className="quiz-title">Loading Final Quiz...</h2>
            <p className="quiz-subtitle">Preparing questions for {pathwayTitle}</p>
          </div>
        </div>
      </div>
    );
  }

  // 2. Prerequisite Error (Modules not completed)
  if (prereqError) {
    return (
      <div className="quiz-wrapper">
        <div className="quiz-container">
          <div className="quiz-top-nav">
            <Link to={`/pathways/${pathwayId}`} className="back-link">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              <span>Back to Pathway</span>
            </Link>
          </div>

          <div className="quiz-header-card" style={{ textAlign: "center", padding: "3.5rem 2rem" }}>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: "50%",
                background: "#fef3c7",
                color: "#b45309",
                margin: "0 auto 1.5rem",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "1.8rem",
              }}
            >
              🔒
            </div>
            <h2 className="quiz-title">Final Quiz Locked</h2>
            <p className="quiz-subtitle" style={{ maxWidth: 520, margin: "0 auto 2rem" }}>
              {prereqError.message}
            </p>
            <Link to={`/pathways/${pathwayId}`} className="quiz-btn quiz-btn-primary">
              Return to Learning Pathway
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 3. General Error State
  if (error || !quizData?.questions?.length) {
    return (
      <div className="quiz-wrapper">
        <div className="quiz-container">
          <div className="quiz-top-nav">
            <Link to={`/pathways/${pathwayId}`} className="back-link">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              <span>Back to Pathway</span>
            </Link>
          </div>
          <div className="quiz-header-card" style={{ textAlign: "center", padding: "3rem" }}>
            <h2 className="quiz-title" style={{ color: "var(--color-error)" }}>
              Unable to Load Quiz
            </h2>
            <p className="quiz-subtitle">{error || "No questions available."}</p>
            <button onClick={loadQuiz} className="quiz-btn quiz-btn-primary">
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const questions = quizData.questions;
  const currentQ = questions[currentIndex];
  const totalQuestions = questions.length;
  const answeredCount = Object.keys(answers).length;
  const progressPercent = Math.round(((currentIndex + 1) / totalQuestions) * 100);

  // 4. Result Screen
  if (result) {
    const isPass = result.passed;
    return (
      <div className="quiz-wrapper">
        <div className="quiz-container">
          {/* Top navigation */}
          <div className="quiz-top-nav">
            <Link to={`/pathways/${pathwayId}`} className="back-link">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              <span>Return to Pathway Map</span>
            </Link>
          </div>

          {/* Hero Result Card */}
          <div className="quiz-result-hero">
            <div className={`quiz-result-icon ${isPass ? "is-pass" : "is-fail"}`}>
              {isPass ? "🏆" : "📝"}
            </div>

            <h1 className={`quiz-result-title ${isPass ? "is-pass" : "is-fail"}`}>
              {isPass ? "Congratulations! You Passed!" : "Keep Practicing!"}
            </h1>

            <div className="quiz-result-score-box">
              <span className="quiz-result-score-num">
                {result.score} / {result.totalQuestions}
              </span>
              <span className="quiz-result-score-label">
                {result.percentage}% Score (Passing: {result.passingScore || quizData.passingScore || (isFastTrack ? 14 : 10)}/{result.totalQuestions || 20})
              </span>
            </div>

            {Array.isArray(result.review) && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  gap: "0.75rem",
                  flexWrap: "wrap",
                  marginBottom: "1rem",
                  fontSize: "0.875rem",
                  fontWeight: 600,
                }}
              >
                <span style={{ color: "#15803d" }}>
                  Correct: {result.review.filter((r) => r.isCorrect).length}
                </span>
                <span style={{ color: "#b91c1c" }}>
                  Incorrect:{" "}
                  {
                    result.review.filter(
                      (r) =>
                        !r.isCorrect &&
                        (typeof r.isAttempted === "boolean"
                          ? r.isAttempted
                          : typeof r.selectedOption === "number")
                    ).length
                  }
                </span>
                <span style={{ color: "var(--color-text-secondary, #64748b)" }}>
                  Unanswered:{" "}
                  {
                    result.review.filter((r) =>
                      typeof r.isAttempted === "boolean"
                        ? !r.isAttempted
                        : typeof r.selectedOption !== "number"
                    ).length
                  }
                </span>
              </div>
            )}

            <p className="quiz-result-desc">
              {isPass
                ? isFastTrack
                  ? `Outstanding! You have demonstrated prior mastery of ${pathwayTitle}. All stops have been marked complete${NEXT_PATHWAY_LABEL[pathwayId] ? ` and ${NEXT_PATHWAY_LABEL[pathwayId]} is now unlocked!` : "."}`
                  : `You have demonstrated mastery of ${pathwayTitle}. Your final quiz completion is officially recorded!`
                : `You scored ${result.score} out of ${result.totalQuestions}. A score of at least ${result.passingScore || quizData.passingScore || (isFastTrack ? 14 : 10)} (${Math.round(((result.passingScore || quizData.passingScore || (isFastTrack ? 14 : 10)) / (result.totalQuestions || 20)) * 100)}%) is required to pass. Review the concepts and try again after the brief cooldown!`}
            </p>

            <div className="quiz-result-actions">
              <button
                onClick={() => setShowReview(!showReview)}
                className="quiz-btn quiz-btn-secondary"
              >
                {showReview ? "Hide Answer Review" : "Review All Answers"}
              </button>

              <button onClick={handleRetake} className="quiz-btn quiz-btn-primary">
                Retake Quiz
              </button>

              <Link to={`/pathways/${pathwayId}`} className="quiz-btn quiz-btn-primary">
                Back to Roadmap
              </Link>

              {isPass && result?.lpAwarded > 0 && (
                <div className="feed-lp-pill is-earned" style={{ alignSelf: "center" }}>
                  +{result.lpAwarded} LP Earned
                </div>
              )}

              {isPass && NEXT_PATHWAY[pathwayId] && (
                <Link
                  to={`/pathways/${NEXT_PATHWAY[pathwayId]}`}
                  className="quiz-btn quiz-btn-primary"
                  style={{ background: "#15803d" }}
                >
                  Continue to {NEXT_PATHWAY_LABEL[pathwayId]} &rarr;
                </Link>
              )}
            </div>
          </div>

          {/* Answer Review Section */}
          {showReview && (
            <div className="quiz-review-section">
              <h2 className="quiz-review-title">Detailed Answer Review</h2>
              {result.review.map((item, idx) => {
                const optLetters = ["A", "B", "C", "D"];
                const {
                  isAttempted,
                  showExplanation,
                  statusClass,
                  statusLabel,
                } = getReviewItemEvaluation(item);
                const hasCorrectIndex =
                  typeof item.correctOption === "number" && !item.answerHidden;

                return (
                  <div
                    key={item.id}
                    className={`quiz-review-card ${statusClass}`}
                  >
                    <div className="quiz-review-q-header">
                      <span className="quiz-question-number">Question {idx + 1}</span>
                      <span className={`quiz-review-status-tag ${statusClass}`}>
                        {statusLabel}
                      </span>
                    </div>

                    <h3 style={{ fontSize: "1.05rem", fontWeight: 700, margin: "0 0 1rem" }}>
                      {item.question}
                    </h3>

                    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                      {item.options.map((opt, oIdx) => {
                        const isCorrectChoice = hasCorrectIndex && oIdx === item.correctOption;
                        const isUserChoice = isAttempted && oIdx === item.selectedOption;
                        let itemBorder = "var(--color-border)";
                        let itemBg = "#ffffff";

                        if (isCorrectChoice || (isUserChoice && item.isCorrect)) {
                          itemBorder = "#15803d";
                          itemBg = "#f0fdf4";
                        } else if (isUserChoice && !item.isCorrect) {
                          itemBorder = "#dc2626";
                          itemBg = "#fef2f2";
                        }

                        return (
                          <div
                            key={oIdx}
                            style={{
                              padding: "0.75rem 1rem",
                              borderRadius: 8,
                              border: `1.5px solid ${itemBorder}`,
                              background: itemBg,
                              display: "flex",
                              alignItems: "center",
                              gap: "0.75rem",
                              fontSize: "0.9rem",
                            }}
                          >
                            <span
                              style={{
                                fontWeight: 700,
                                width: 24,
                                height: 24,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                borderRadius: 4,
                                background:
                                  isCorrectChoice || (isUserChoice && item.isCorrect)
                                    ? "#15803d"
                                    : isUserChoice
                                    ? "#dc2626"
                                    : "#e8dde0",
                                color:
                                  isCorrectChoice || isUserChoice ? "#ffffff" : "#171521",
                              }}
                            >
                              {optLetters[oIdx]}
                            </span>
                            <span style={{ flex: 1 }}>{opt}</span>
                            {isCorrectChoice && (
                              <span style={{ color: "#15803d", fontWeight: 700, fontSize: "0.8rem" }}>
                                (Correct Answer)
                              </span>
                            )}
                            {isUserChoice && !isCorrectChoice && (
                              <span
                                style={{
                                  color: item.isCorrect ? "#15803d" : "#dc2626",
                                  fontWeight: 700,
                                  fontSize: "0.8rem",
                                }}
                              >
                                {item.isCorrect ? "(Your Answer ✓)" : "(Your Answer)"}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {!item.isCorrect && item.answerHidden && (
                      <div
                        style={{
                          marginTop: "0.75rem",
                          fontSize: "0.82rem",
                          color: "var(--color-text-muted)",
                          fontStyle: "italic",
                        }}
                      >
                        {showExplanation
                          ? "Answer key is revealed once you pass the assessment. Study the explanation below before your next attempt."
                          : "Answer key is revealed once you pass the assessment. Review the module concepts before your next attempt."}
                      </div>
                    )}

                    {showExplanation && (
                      <div className="quiz-review-explanation">
                        {hasCorrectIndex && item.options[item.correctOption] && (
                          <div className="quiz-review-correct-answer">
                            <strong>Correct Answer: </strong>
                            {optLetters[item.correctOption]}. {item.options[item.correctOption]}
                          </div>
                        )}
                        <div>
                          <strong>Explanation: </strong>
                          {item.explanation}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 5. Active Quiz Interface
  const optionLetters = ["A", "B", "C", "D"];
  const selectedOption = answers[currentQ.id];

  return (
    <div className="quiz-wrapper">
      <div className="quiz-container">
        {/* Top Breadcrumb & Link */}
        <div className="quiz-top-nav">
          <Link to={`/pathways/${pathwayId}`} className="back-link">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            <span>Exit Quiz</span>
          </Link>

          <span style={{ fontSize: "0.85rem", color: "var(--color-text-muted)" }}>
            Answered: <strong>{answeredCount}</strong> / {totalQuestions}
          </span>
        </div>

        {sessionNotice && (
          <div
            role="alert"
            style={{
              marginBottom: "1rem",
              padding: "0.85rem 1rem",
              borderRadius: 10,
              background: "#fef2f2",
              border: "1px solid #fecaca",
              color: "#991b1b",
              fontSize: "0.9rem",
              fontWeight: 600,
            }}
          >
            {sessionNotice}
          </div>
        )}

        {(cooldownSeconds > 0 || isSyncingCooldown || cooldownReady) && (
          <div
            role={cooldownSeconds > 0 ? "alert" : "status"}
            className={`quiz-cooldown-banner ${
              cooldownSeconds > 0 ? "is-active" : "is-ready"
            }`}
          >
            {cooldownSeconds > 0 ? (
              <span>
                {isFastTrack
                  ? "Please review the lesson material before retrying Fast-Track. You can submit again in "
                  : "Please review the lesson material before retrying. You can submit again in "}
                <strong className="quiz-cooldown-seconds">{cooldownSeconds}s</strong>.
              </span>
            ) : isSyncingCooldown ? (
              <span>Cooldown complete. Verifying submission eligibility...</span>
            ) : (
              <span>Cooldown complete — you can submit your quiz now.</span>
            )}
          </div>
        )}

        {/* Header Card */}
        <div className="quiz-header-card">
          <div className="quiz-header-top">
            <div className="quiz-badge-row">
              <span className="quiz-pathway-badge">{pathwayTitle}</span>
              {isFastTrack && (
                <span className="quiz-fasttrack-badge">Fast Track</span>
              )}
              {quizData.status?.hasPassed && (
                <span className="quiz-status-badge is-passed">✓ Previously Passed</span>
              )}
            </div>
          </div>

          <h1 className="quiz-title">{isFastTrack ? "Pathway Assessment" : "Final Comprehensive Quiz"}</h1>
          <p className="quiz-subtitle">
            {isFastTrack
              ? `Demonstrate your existing knowledge of ${pathwayTitle}. Score ${quizData?.passingScore || 14}/${totalQuestions} (${Math.round(((quizData?.passingScore || 14) / (totalQuestions || 20)) * 100)}%) or higher to pass and skip to the next pathway!`
              : `Test your complete knowledge across all modules. Score ${quizData?.passingScore || 10}/${totalQuestions} (${Math.round(((quizData?.passingScore || 10) / (totalQuestions || 20)) * 100)}%) or higher to pass!`}
          </p>

          {/* Progress Bar */}
          <div className="quiz-progress-section">
            <div className="quiz-progress-labels">
              <span>Question {currentIndex + 1} of {totalQuestions}</span>
              <span>{progressPercent}% Complete</span>
            </div>
            <div className="quiz-progress-track">
              <div
                className="quiz-progress-fill"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Quick Question Navigator Pills */}
        <div className="quiz-pills-bar" aria-label="Question Navigation Pills">
          {questions.map((q, idx) => {
            const isAnswered = typeof answers[q.id] === "number";
            const isActive = idx === currentIndex;
            return (
              <button
                key={q.id}
                onClick={() => setCurrentIndex(idx)}
                className={`quiz-pill-btn ${isActive ? "is-active" : ""} ${
                  isAnswered ? "is-answered" : ""
                }`}
                title={`Go to Question ${idx + 1}`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        {/* Active Question Card */}
        <div className="quiz-question-card">
          <div className="quiz-question-number">Question {currentIndex + 1} of {totalQuestions}</div>
          <h2 className="quiz-question-text">{currentQ.question}</h2>

          <div className="quiz-options-grid">
            {currentQ.options.map((optionText, optIdx) => {
              const isSelected = selectedOption === optIdx;
              return (
                <button
                  key={optIdx}
                  type="button"
                  onClick={() => handleSelectOption(optIdx)}
                  disabled={isSubmitting}
                  className={`quiz-option-button ${isSelected ? "is-selected" : ""}`}
                >
                  <span className="quiz-option-letter">{optionLetters[optIdx]}</span>
                  <span className="quiz-option-text">{optionText}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Navigation / Action Bar */}
        <div className="quiz-controls-bar">
          <button
            type="button"
            onClick={handlePrev}
            disabled={currentIndex === 0}
            className="quiz-btn quiz-btn-secondary"
          >
            ← Previous
          </button>

          <div style={{ display: "flex", gap: "0.75rem" }}>
            <button
              type="button"
              onClick={() => setShowConfirmModal(true)}
              disabled={isSubmitting || cooldownSeconds > 0 || isSyncingCooldown}
              className="quiz-btn quiz-btn-submit"
            >
              {isSubmitting
                ? "Submitting..."
                : cooldownSeconds > 0
                ? `Submit in ${cooldownSeconds}s`
                : isSyncingCooldown
                ? "Checking..."
                : "Submit Quiz"}
            </button>

            {currentIndex < totalQuestions - 1 && (
              <button
                type="button"
                onClick={handleNext}
                className="quiz-btn quiz-btn-primary"
              >
                Next →
              </button>
            )}
          </div>
        </div>

        {/* Confirmation Modal */}
        {showConfirmModal && (
          <div className="quiz-modal-backdrop" onClick={() => setShowConfirmModal(false)}>
            <div className="quiz-modal-card" onClick={(e) => e.stopPropagation()}>
              <h3 className="quiz-modal-title">Ready to Submit?</h3>
              <p className="quiz-modal-text">
                You have answered <strong>{answeredCount}</strong> of{" "}
                <strong>{totalQuestions}</strong> questions.
                {answeredCount < totalQuestions && (
                  <span style={{ display: "block", marginTop: "0.5rem", color: "#dc2626" }}>
                    Warning: You still have {totalQuestions - answeredCount} unanswered questions!
                  </span>
                )}
              </p>
              <div className="quiz-modal-actions">
                <button
                  type="button"
                  onClick={() => setShowConfirmModal(false)}
                  className="quiz-btn quiz-btn-secondary"
                >
                  Keep Reviewing
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSubmit}
                  disabled={isSubmitting || cooldownSeconds > 0 || isSyncingCooldown}
                  className="quiz-btn quiz-btn-submit"
                >
                  {isSubmitting
                    ? "Evaluating..."
                    : cooldownSeconds > 0
                    ? `Submit in ${cooldownSeconds}s`
                    : "Confirm & Submit"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PathwayQuizPage;
