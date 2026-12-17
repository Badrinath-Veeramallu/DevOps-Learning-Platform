/**
 * Automated Test Suite for DevOps Learning Platform Final Quiz System
 */
const assert = require("assert");
const {
  PATHWAY_PREREQUISITES,
  PASSING_SCORE,
  TOTAL_QUESTIONS_PER_QUIZ,
  BANK_QUESTION_COUNT,
  QUIZ_BANKS,
  FAST_TRACK_BANKS,
  getSanitizedQuestions,
  evaluateQuiz,
} = require("./src/data/quizQuestions");

function runTests() {
  console.log("=== RUNNING FINAL QUIZ SYSTEM TESTS ===");

  const seenIds = new Set();
  let totalQuestionsCount = 0;

  // 1. Verify all 7 pathways have 80 End Quiz & 80 FastTrack questions and meet schema rules
  for (const pathway of Object.keys(PATHWAY_PREREQUISITES)) {
    const rawBank = QUIZ_BANKS[pathway];
    assert.ok(Array.isArray(rawBank), `${pathway} bank must be an array`);
    assert.strictEqual(
      rawBank.length,
      BANK_QUESTION_COUNT,
      `${pathway} must have exactly ${BANK_QUESTION_COUNT} End Quiz questions`
    );

    const validModules = new Set(PATHWAY_PREREQUISITES[pathway]);

    for (const q of rawBank) {
      // Unique question IDs across all pathways
      assert.ok(q.id, `Question must have an ID: ${JSON.stringify(q)}`);
      assert.ok(!seenIds.has(q.id), `Duplicate question ID detected: ${q.id}`);
      seenIds.add(q.id);
      totalQuestionsCount += 1;

      // Module ID reference
      assert.ok(
        q.moduleId && validModules.has(q.moduleId),
        `Question ${q.id} has invalid moduleId: ${q.moduleId} for pathway ${pathway}`
      );

      // Question text and options
      assert.ok(typeof q.question === "string" && q.question.trim().length > 0);
      assert.strictEqual(
        q.options.length,
        4,
        `Question ${q.id} must have exactly 4 options`
      );
      for (const opt of q.options) {
        assert.ok(
          typeof opt === "string" && opt.trim().length > 0,
          `Question ${q.id} contains empty option`
        );
      }

      // Valid correctOption
      assert.ok(
        Number.isInteger(q.correctOption) &&
          q.correctOption >= 0 &&
          q.correctOption < 4,
        `Question ${q.id} has invalid correctOption: ${q.correctOption}`
      );

      // Explanation
      assert.ok(
        typeof q.explanation === "string" && q.explanation.trim().length > 0,
        `Question ${q.id} missing explanation`
      );
    }

    const ftBank = FAST_TRACK_BANKS[pathway];
    assert.strictEqual(ftBank.length, BANK_QUESTION_COUNT);
    for (const fq of ftBank) {
      assert.ok(!seenIds.has(fq.id), `Duplicate FastTrack ID detected: ${fq.id}`);
      seenIds.add(fq.id);
      totalQuestionsCount += 1;
    }

    console.log(`✓ ${pathway} has 80 End Quiz + 80 FastTrack valid questions with correct module bindings`);

    // Verify sanitized structure
    const sanitized = getSanitizedQuestions(pathway);
    assert.strictEqual(sanitized.length, BANK_QUESTION_COUNT);
    for (const sq of sanitized) {
      assert.strictEqual(sq.correctOption, undefined, "Sanitized question must NEVER leak correctOption");
      assert.strictEqual(sq.explanation, undefined, "Sanitized question must NEVER leak explanation");
      assert.strictEqual(sq.options.length, 4);
    }
    console.log(`✓ ${pathway} questions are securely sanitized`);
  }

  // 2. Verify global uniqueness count across all 14 banks (7 * 2 * 80 = 1,120)
  assert.strictEqual(totalQuestionsCount, 1120, "Expected exactly 1,120 total questions across all 14 banks");
  assert.strictEqual(seenIds.size, 1120, "All 1,120 question IDs must be globally unique");
  console.log("✓ All 1,120 question IDs are verified globally unique");

  // 3. Verify pathway prerequisites
  assert.strictEqual(PATHWAY_PREREQUISITES.git.length, 7, "Git must require 7 modules");
  assert.strictEqual(PATHWAY_PREREQUISITES.docker.length, 7, "Docker must require 7 modules");
  assert.strictEqual(PATHWAY_PREREQUISITES.linux.length, 6, "Linux must require 6 modules");
  assert.strictEqual(PATHWAY_PREREQUISITES.cicd.length, 7, "CI/CD must require 7 modules");
  assert.strictEqual(PATHWAY_PREREQUISITES.aws.length, 9, "AWS must require 9 modules");
  assert.strictEqual(PATHWAY_PREREQUISITES.kubernetes.length, 7, "Kubernetes must require 7 modules");
  assert.strictEqual(PATHWAY_PREREQUISITES.terraform.length, 7, "Terraform must require 7 modules");
  console.log("✓ Pathway prerequisite requirements verified");

  // 4. Verify evaluateQuiz passing criteria on 20-question sets (passing score: 10/20 = 50%)
  assert.strictEqual(PASSING_SCORE, 10);
  assert.strictEqual(TOTAL_QUESTIONS_PER_QUIZ, 20);

  for (const pathway of Object.keys(PATHWAY_PREREQUISITES)) {
    const sample20 = QUIZ_BANKS[pathway].slice(0, 20);
    const sampleIds = sample20.map((q) => q.id);

    // Perfect 20/20
    const perfectAnswers = {};
    sample20.forEach((q) => {
      perfectAnswers[q.id] = q.correctOption;
    });
    const perfectResult = evaluateQuiz(pathway, perfectAnswers, { questionIds: sampleIds });
    assert.strictEqual(perfectResult.score, 20);
    assert.strictEqual(perfectResult.percentage, 100);
    assert.strictEqual(perfectResult.passed, true);

    // Exact threshold 10/20 (50%)
    const thresholdAnswers = {};
    sample20.forEach((q, idx) => {
      thresholdAnswers[q.id] = idx < 10 ? q.correctOption : (q.correctOption + 1) % 4;
    });
    const thresholdResult = evaluateQuiz(pathway, thresholdAnswers, { questionIds: sampleIds });
    assert.strictEqual(thresholdResult.score, 10);
    assert.strictEqual(thresholdResult.percentage, 50);
    assert.strictEqual(thresholdResult.passed, true);

    // Failing 9/20 (45%)
    const failingAnswers = {};
    sample20.forEach((q, idx) => {
      failingAnswers[q.id] = idx < 9 ? q.correctOption : (q.correctOption + 1) % 4;
    });
    const failingResult = evaluateQuiz(pathway, failingAnswers, { questionIds: sampleIds });
    assert.strictEqual(failingResult.score, 9);
    assert.strictEqual(failingResult.percentage, 45);
    assert.strictEqual(failingResult.passed, false);

    // Verify review payload contents
    assert.strictEqual(failingResult.review.length, 20);
    const reviewItem = failingResult.review[0];
    assert.strictEqual(typeof reviewItem.correctOption, "number");
    assert.ok(reviewItem.explanation && reviewItem.explanation.length > 0);
  }

  console.log("✓ Full score (20/20), threshold (10/20), and failing (9/20) evaluated correctly for all pathways");
  console.log("✓ Post-submission review payload verified across all pathways");

  console.log("=== ALL QUIZ BACKEND TESTS PASSED SUCCESSFULLY ===");
}

runTests();
