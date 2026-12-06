const { PATHWAY_PREREQUISITES, QUIZ_BANKS, getSanitizedQuestions, evaluateQuiz } = require('../server/src/data/quizQuestions');

console.log('Pathways in PATHWAY_PREREQUISITES:', Object.keys(PATHWAY_PREREQUISITES));
console.log('Pathways in QUIZ_BANKS:', Object.keys(QUIZ_BANKS));

for (const p of Object.keys(QUIZ_BANKS)) {
  console.log(`Pathway [${p}]: ${QUIZ_BANKS[p].length} questions`);
}

// Test AWS sanitized questions
const sanitized = getSanitizedQuestions('aws');
console.log('Sanitized AWS questions count:', sanitized?.length);
console.log('Sample question 1 (no answer leak):', sanitized[0]);

// Test AWS evaluation
const mockAnswers = {};
QUIZ_BANKS.aws.forEach((q, idx) => {
  // Give correct answer to first 12 questions, wrong to rest
  mockAnswers[q.id] = idx < 12 ? q.correctOption : (q.correctOption + 1) % 4;
});
const evalResult = evaluateQuiz('aws', mockAnswers);
console.log('Evaluation result score:', evalResult.score, '/', evalResult.totalQuestions, 'passed:', evalResult.passed);
if (evalResult.score === 12 && evalResult.passed) {
  console.log('>>> AWS QUIZ BANK VERIFIED SUCCESSFULLY! <<<');
} else {
  console.error('>>> EVALUATION ERROR <<<');
}
