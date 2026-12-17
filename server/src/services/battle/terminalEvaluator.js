function evaluateSingleRule(fsTree, rule) {
  const node = fsTree?.[rule.path];

  switch (rule.type) {
    case "dir_exists":
      return Boolean(node && node.type === "dir");

    case "file_exists":
      return Boolean(node && node.type === "file");

    case "file_not_exists":
      return !node;

    case "file_content_exact": {
      if (!node || node.type !== "file") return false;
      const actual = String(node.content || "").trim();
      const expected = String(rule.expected || "").trim();
      return actual === expected;
    }

    case "file_content_includes": {
      if (!node || node.type !== "file") return false;
      const actual = String(node.content || "");
      return (rule.expectedLines || []).every((line) => actual.includes(line));
    }

    case "file_mode":
      return Boolean(node && String(node.mode) === String(rule.expectedMode));

    default:
      return false;
  }
}

function evaluateTerminalChallenge(fsTree, challenge) {
  const rules = challenge?.evaluationRules || [];
  const maxScore = challenge?.maxScore || 100;

  if (rules.length === 0) {
    return {
      passedCount: 0,
      totalRules: 0,
      completionPct: 0,
      score: 0,
      completed: false,
      ruleResults: [],
    };
  }

  const ruleResults = rules.map((rule) => ({
    id: rule.id,
    label: rule.label,
    passed: evaluateSingleRule(fsTree, rule),
  }));

  const passedCount = ruleResults.filter((r) => r.passed).length;
  const totalRules = rules.length;
  const completionPct = Math.round((passedCount / totalRules) * 100);
  const score = Math.round((passedCount / totalRules) * maxScore);
  const completed = passedCount === totalRules;

  return {
    passedCount,
    totalRules,
    completionPct,
    score,
    completed,
    ruleResults,
  };
}

module.exports = {
  evaluateTerminalChallenge,
};
