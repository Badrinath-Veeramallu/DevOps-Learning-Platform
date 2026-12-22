/**
 * Deterministic 5-Stage Incident Response Simulation Engine
 * Stages: investigate -> diagnose -> troubleshoot -> recover -> verify
 * Never executes arbitrary shell commands or accesses real infrastructure.
 */

function createInitialIncidentSessionState(scenario) {
  const initialState = { ...(scenario.initialState || {}) };
  const initialMetrics = { ...(scenario.initialMetrics || {}) };
  const initialHistory =
    Array.isArray(scenario.initialMetricsHistory) && scenario.initialMetricsHistory.length > 0
      ? scenario.initialMetricsHistory.map((m) => ({ ...m }))
      : [{ ts: "00:00", ...initialMetrics }];

  return {
    scenarioId: scenario.id,
    currentStage: "investigate",
    serviceHealth: scenario.initialHealth || "critical",
    metrics: initialMetrics,
    metricsHistory: initialHistory,
    statusText: "Investigating",
    systemState: initialState,
    inspectedPanels: [],
    collectedEvidence: [],
    investigationTimePenaltySec: 0,
    diagnosisSubmitted: false,
    diagnosisAttempts: 0,
    configText: scenario.configEditor?.initialContent || "",
    configFixed: false,
    actionsApplied: [],
    actionsCount: 0,
    runtimeLogs: (scenario.initialLogs || []).map((l) => ({ ...l })),
    runtimeTimeline: (scenario.initialTimeline || []).map((t) => ({ ...t })),
    verificationResults: evaluateIncidentConditions(scenario, initialState),
    completionPct: 0,
    score: 0,
    recovered: false,
  };
}

function evaluateIncidentConditions(scenario, systemState = {}) {
  const checks = scenario.verificationChecks || [];
  return checks.map((chk) => ({
    id: chk.id,
    label: chk.label,
    passed: Boolean(systemState[chk.key]),
  }));
}

function computeProgressScore({
  scenario,
  collectedEvidence = [],
  diagnosisSubmitted = false,
  configFixed = false,
  recoveryDone = false,
  verifiedHealthy = false,
}) {
  const required = scenario.requiredProbes || [];
  const collectedIds = new Set(collectedEvidence.map((e) => e.probeId));
  const relevantFound = required.filter((id) => collectedIds.has(id)).length;
  const invPts = required.length > 0 ? Math.round((relevantFound / required.length) * 20) : 20;
  const diagPts = diagnosisSubmitted ? 20 : 0;
  const cfgPts = configFixed ? 25 : 0;
  const recPts = recoveryDone ? 20 : 0;
  const verPts = verifiedHealthy ? 15 : 0;
  return Math.min(100, invPts + diagPts + cfgPts + recPts + verPts);
}

function parseMemoryMb(rawVal) {
  const m = String(rawVal || "")
    .trim()
    .toLowerCase()
    .match(/^(\d+(?:\.\d+)?)\s*(mi|mib|m|gi|gib|g)$/);
  if (!m) return null;
  const num = Number(m[1]);
  const unit = m[2];
  return unit.startsWith("g") ? num * 1024 : num;
}

function validateScenarioConfig(validatorKey, configText) {
  const text = String(configText || "");
  if (!text.trim() || text.length > 12000) {
    return { valid: false, message: "Configuration cannot be empty or exceed 12KB." };
  }

  if (validatorKey === "docker_network") {
    const hasAppNet = /payments-api\s*:[\s\S]*networks\s*:[\s\S]*-\s*app-backend-net/i.test(text);
    const hasDefaultBridge = /payments-api\s*:[\s\S]*networks\s*:[\s\S]*-\s*bridge\b/i.test(text);
    if (hasDefaultBridge) {
      return {
        valid: false,
        message: "payments-api is still attached to `bridge`. Replace `bridge` with `app-backend-net`.",
      };
    }
    if (!hasAppNet) {
      return {
        valid: false,
        message: "payments-api must list `app-backend-net` under `networks:`.",
      };
    }
    return { valid: true, message: "Validated docker-compose.yml: payments-api attached to app-backend-net." };
  }

  if (validatorKey === "docker_oom") {
    const memMatch = text.match(/mem_limit\s*:\s*["']?([^\s"'\n#]+)["']?/i);
    const batchMatch = text.match(/BATCH_SIZE\s*:\s*["']?(\d+)["']?/i);
    const memMb = memMatch ? parseMemoryMb(memMatch[1]) : null;
    const batchSize = batchMatch ? Number(batchMatch[1]) : null;

    if (!memMb || memMb < 1024) {
      return {
        valid: false,
        message: `Configuration invalid: mem_limit is ${memMatch ? memMatch[1] : "missing"} (must be >= 1024m or 1g to fit the 512MB Node heap).`,
      };
    }
    if (!batchSize || batchSize > 1000 || batchSize < 50) {
      return {
        valid: false,
        message: `Memory limit raised to ${memMatch[1]}, but BATCH_SIZE (${batchSize ?? "missing"}) is still too high (must be between 50 and 1000).`,
      };
    }
    return {
      valid: true,
      message: `Validated docker-compose.yml: mem_limit=${memMatch[1]}, BATCH_SIZE=${batchSize}.`,
    };
  }

  if (validatorKey === "k8s_selector") {
    const hasApp = /selector\s*:[\s\S]*app\s*:\s*orders-api/i.test(text);
    const hasStaleTrack = /selector\s*:[\s\S]*track\s*:\s*stable/i.test(text);
    if (!hasApp) {
      return { valid: false, message: "Service selector must include `app: orders-api`." };
    }
    if (hasStaleTrack) {
      return {
        valid: false,
        message: "Service selector still includes `track: stable`, which matches 0 running pods.",
      };
    }
    return { valid: true, message: "Validated orders-service.yaml: selector matches app: orders-api." };
  }

  if (validatorKey === "linux_disk") {
    const levelMatch = text.match(/LOG_LEVEL\s*=\s*([A-Za-z]+)/i);
    const rotateMatch = text.match(/LOG_ROTATE\s*=\s*([A-Za-z]+)/i);
    const level = levelMatch ? levelMatch[1].toUpperCase() : "";
    const rotate = rotateMatch ? rotateMatch[1].toLowerCase() : "";

    if (level !== "INFO" && level !== "WARN" && level !== "ERROR") {
      return {
        valid: false,
        message: `Invalid LOG_LEVEL=${level || "missing"}. Set LOG_LEVEL=INFO or WARN to stop runaway debug logging.`,
      };
    }
    if (rotate !== "daily" && rotate !== "enabled" && rotate !== "hourly") {
      return {
        valid: false,
        message: `LOG_ROTATE=${rotate || "missing"} is unsafe. Set LOG_ROTATE=daily.`,
      };
    }
    return { valid: true, message: `Validated /etc/checkout/checkout.conf: LOG_LEVEL=${level}, LOG_ROTATE=${rotate}.` };
  }

  if (validatorKey === "cicd_env") {
    const hasApiUrl = /VITE_API_URL\s*:\s*["']?https:\/\/api\.devops\.example\.com\/api["']?/i.test(text);
    const hasTestGate = /deploy_prod\s*:[\s\S]*needs\s*:\s*\[[^\]]*\btest\b[^\]]*\]/i.test(text);
    if (!hasApiUrl) {
      return {
        valid: false,
        message: "Missing or invalid VITE_API_URL in build.env (expected https://api.devops.example.com/api).",
      };
    }
    if (!hasTestGate) {
      return {
        valid: false,
        message: "deploy_prod must include `test` in `needs:` (e.g., needs: [test, build]).",
      };
    }
    return { valid: true, message: "Validated .github/workflows/deploy.yml: VITE_API_URL and test gate configured." };
  }

  if (validatorKey === "aws_sg") {
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      return { valid: false, message: "Invalid JSON syntax in ecs-security-group.json." };
    }
    const rules = Array.isArray(parsed?.ingressRules) ? parsed.ingressRules : [];
    const hasOpenWorld = rules.some((r) => String(r.sourceSecurityGroup || "").includes("0.0.0.0/0"));
    if (hasOpenWorld) {
      return {
        valid: false,
        message: "Security violation: 0.0.0.0/0 is not permitted on sg-ecs-tasks. Restrict sourceSecurityGroup to sg-alb-public.",
      };
    }
    const hasValidRule = rules.some(
      (r) =>
        String(r.protocol || "").toLowerCase() === "tcp" &&
        Number(r.fromPort) === 8080 &&
        Number(r.toPort) === 8080 &&
        String(r.sourceSecurityGroup || "").trim() === "sg-alb-public"
    );
    if (!hasValidRule) {
      return {
        valid: false,
        message: 'Ingress rules must allow protocol "tcp", fromPort 8080, toPort 8080 from sourceSecurityGroup "sg-alb-public".',
      };
    }
    return { valid: true, message: "Validated ecs-security-group.json: TCP 8080 allowed from sg-alb-public." };
  }

  if (validatorKey === "k8s_image_tag") {
    const hasTypo = /v2\.4\.99-typo/i.test(text);
    const hasValidImg = /image\s*:\s*["']?ghcr\.io\/devops\/auth:v2\.4\.8["']?/i.test(text);
    if (hasTypo) {
      return {
        valid: false,
        message: "auth-deployment.yaml still references the broken image tag v2.4.99-typo.",
      };
    }
    if (!hasValidImg) {
      return {
        valid: false,
        message: "Container image must be set to the verified tag `ghcr.io/devops/auth:v2.4.8`.",
      };
    }
    return { valid: true, message: "Validated auth-deployment.yaml: image set to ghcr.io/devops/auth:v2.4.8." };
  }

  return { valid: false, message: "Unknown configuration validator." };
}

function investigateProbe(session, scenario, probeId) {
  const probe = (scenario.investigationProbes || []).find((p) => p.id === probeId);
  if (!probe) {
    return { ok: false, statusCode: 400, message: "Unknown investigation probe." };
  }

  const evidence = Array.isArray(session.collectedEvidence) ? [...session.collectedEvidence] : [];
  const alreadyCollected = evidence.some((e) => e.probeId === probeId);
  const nowLabel = new Date().toISOString().slice(11, 19);

  if (!alreadyCollected) {
    evidence.push({
      probeId: probe.id,
      label: probe.label,
      category: probe.category,
      isRelevant: Boolean(probe.isRelevant),
      timeCostSec: probe.timeCostSec || 4,
      summary: probe.summary,
      details: probe.details || {},
      collectedAt: nowLabel,
    });
  }

  const nextPenalty = alreadyCollected
    ? session.investigationTimePenaltySec || 0
    : (session.investigationTimePenaltySec || 0) + (probe.timeCostSec || 4);

  const inspectedPanels = Array.from(new Set([...(session.inspectedPanels || []), probeId]));
  const requiredProbes = scenario.requiredProbes || [];
  const collectedIds = new Set(evidence.map((e) => e.probeId));
  const relevantCount = requiredProbes.filter((id) => collectedIds.has(id)).length;

  let currentStage = session.currentStage || "investigate";
  if (currentStage === "investigate" && relevantCount >= Math.min(2, requiredProbes.length)) {
    currentStage = "diagnose";
  }

  const nextLogs = alreadyCollected
    ? [...(session.runtimeLogs || [])]
    : [
        ...(session.runtimeLogs || []),
        {
          ts: nowLabel,
          level: probe.log?.level || "INFO",
          component: probe.log?.component || "investigator",
          msg: probe.log?.msg || `Collected evidence: ${probe.label}`,
        },
      ].slice(-40);

  const nextTimeline = alreadyCollected
    ? [...(session.runtimeTimeline || [])]
    : [
        ...(session.runtimeTimeline || []),
        { ts: nowLabel, event: `Investigated ${probe.label} (${probe.timeCostSec || 4}s)` },
      ].slice(-30);

  const completionPct = computeProgressScore({
    scenario,
    collectedEvidence: evidence,
    diagnosisSubmitted: session.diagnosisSubmitted,
    configFixed: session.configFixed,
    recoveryDone: Boolean(
      session.systemState?.workerRecreated ||
        session.systemState?.networkRestored ||
        session.systemState?.serviceApplied ||
        session.systemState?.diskRecovered ||
        session.systemState?.pipelineDeployed ||
        session.systemState?.targetsSynced ||
        session.systemState?.deploymentApplied
    ),
    verifiedHealthy: Boolean(session.recovered),
  });

  const statusText = session.recovered
    ? "Service recovered"
    : currentStage === "diagnose"
    ? "Diagnosing root cause"
    : probe.category === "Logs"
    ? "Examining logs"
    : "Investigating";

  return {
    ok: true,
    alreadyCollected,
    probe,
    collectedEvidence: evidence,
    inspectedPanels,
    investigationTimePenaltySec: nextPenalty,
    currentStage,
    statusText,
    completionPct,
    score: completionPct,
    runtimeLogs: nextLogs,
    runtimeTimeline: nextTimeline,
  };
}

function submitDiagnosis(session, scenario, payload = {}) {
  const { affectedComponent, failureCategory, rootCauseId, supportingProbeIds = [] } = payload;
  const diag = scenario.diagnosisOptions?.correct;
  if (!diag) {
    return { ok: false, statusCode: 400, message: "Diagnosis rules not configured." };
  }

  const evidence = Array.isArray(session.collectedEvidence) ? session.collectedEvidence : [];
  const collectedIds = new Set(evidence.map((e) => e.probeId));
  const requiredProbes = scenario.requiredProbes || [];
  const relevantCollected = requiredProbes.filter((id) => collectedIds.has(id)).length;

  if (relevantCollected < Math.min(2, requiredProbes.length)) {
    return {
      ok: true,
      valid: false,
      message: "Collect at least 2 relevant evidence probes before submitting your diagnosis.",
      diagnosisAttempts: (session.diagnosisAttempts || 0) + 1,
    };
  }

  const nowLabel = new Date().toISOString().slice(11, 19);
  const selectedIds = Array.isArray(supportingProbeIds) ? supportingProbeIds : [];
  const hasRequiredSupport = (diag.requiredEvidence || []).every(
    (reqId) => collectedIds.has(reqId) && selectedIds.includes(reqId)
  );

  const componentMatch = affectedComponent === diag.affectedComponent;
  const categoryMatch = failureCategory === diag.failureCategory;
  const rootMatch = rootCauseId === diag.rootCauseId;

  if (!componentMatch || !categoryMatch || !rootMatch || !hasRequiredSupport) {
    const reasons = [];
    if (!componentMatch) reasons.push("affected component does not match the failing service");
    if (!categoryMatch) reasons.push("failure category does not match telemetry");
    if (!rootMatch) reasons.push("root cause hypothesis is unsupported by logs");
    if (!hasRequiredSupport) reasons.push("select the key supporting evidence probes you collected");

    const nextLogs = [
      ...(session.runtimeLogs || []),
      {
        ts: nowLabel,
        level: "WARN",
        component: "diagnosis-review",
        msg: `Diagnosis rejected: ${reasons.join("; ")}.`,
      },
    ].slice(-40);

    return {
      ok: true,
      valid: false,
      message: `Incorrect diagnosis: ${reasons.join("; ")}.`,
      diagnosisAttempts: (session.diagnosisAttempts || 0) + 1,
      runtimeLogs: nextLogs,
    };
  }

  const completionPct = computeProgressScore({
    scenario,
    collectedEvidence: evidence,
    diagnosisSubmitted: true,
    configFixed: session.configFixed,
    recoveryDone: false,
    verifiedHealthy: false,
  });

  return {
    ok: true,
    valid: true,
    message: "Diagnosis confirmed! Configuration Editor unlocked in Stage 3: Troubleshoot.",
    diagnosisSubmitted: true,
    currentStage: "troubleshoot",
    statusText: "Editing configuration",
    completionPct,
    score: completionPct,
    runtimeLogs: [
      ...(session.runtimeLogs || []),
      { ts: nowLabel, level: "INFO", component: "diagnosis-review", msg: "Root cause diagnosis verified; Stage 3 Troubleshoot unlocked." },
    ].slice(-40),
    runtimeTimeline: [
      ...(session.runtimeTimeline || []),
      { ts: nowLabel, event: "Diagnosed root cause accurately" },
    ].slice(-30),
  };
}

function applyConfigFix(session, scenario, configText) {
  if (!session.diagnosisSubmitted) {
    return {
      ok: false,
      statusCode: 400,
      message: "Complete Stage 2 (Diagnose) before modifying production configuration.",
    };
  }

  const validation = validateScenarioConfig(scenario.configEditor?.validatorKey, configText);
  const nowLabel = new Date().toISOString().slice(11, 19);
  const currentHistory = Array.isArray(session.metricsHistory) ? [...session.metricsHistory] : [];

  if (!validation.valid) {
    return {
      ok: true,
      valid: false,
      message: validation.message,
      configText,
      configFixed: false,
      runtimeLogs: [
        ...(session.runtimeLogs || []),
        { ts: nowLabel, level: "WARN", component: "config-validator", msg: validation.message },
      ].slice(-40),
      metrics: { ...(session.metrics || {}) },
      metricsHistory: currentHistory,
    };
  }

  const nextSystemState = { ...(session.systemState || {}), configValid: true };
  const nextMetrics = {
    ...(session.metrics || {}),
    errorRatePct: Math.min(Number(session.metrics?.errorRatePct ?? 50), 35),
    availabilityPct: Math.max(Number(session.metrics?.availabilityPct ?? 20), 65),
    latencyMs: Math.min(Number(session.metrics?.latencyMs ?? 1500), 550),
  };
  const nextHistory = [...currentHistory, { ts: nowLabel.slice(0, 5), ...nextMetrics }].slice(-12);
  const completionPct = computeProgressScore({
    scenario,
    collectedEvidence: session.collectedEvidence,
    diagnosisSubmitted: true,
    configFixed: true,
    recoveryDone: false,
    verifiedHealthy: false,
  });

  return {
    ok: true,
    valid: true,
    message: `${validation.message} Proceed to Stage 4: Recover to apply it.`,
    configText,
    configFixed: true,
    currentStage: "recover",
    statusText: "Applying recovery action",
    serviceHealth: "degraded",
    systemState: nextSystemState,
    metrics: nextMetrics,
    metricsHistory: nextHistory,
    verificationResults: evaluateIncidentConditions(scenario, nextSystemState),
    completionPct,
    score: completionPct,
    runtimeLogs: [
      ...(session.runtimeLogs || []),
      { ts: nowLabel, level: "INFO", component: "config-validator", msg: validation.message },
    ].slice(-40),
    runtimeTimeline: [
      ...(session.runtimeTimeline || []),
      { ts: nowLabel, event: `Validated fix in ${scenario.configEditor?.filename}` },
    ].slice(-30),
  };
}

function executeRecoveryStageAction(session, scenario, actionId) {
  const action = (scenario.recoveryActions || []).find((a) => a.id === actionId);
  if (!action) {
    return { ok: false, statusCode: 400, message: "Unknown recovery action for this incident." };
  }
  if (!session.diagnosisSubmitted) {
    return { ok: false, statusCode: 400, message: "Complete Stage 2 (Diagnose) first." };
  }

  const nowLabel = new Date().toISOString().slice(11, 19);
  const currentHistory = Array.isArray(session.metricsHistory) ? [...session.metricsHistory] : [];
  const applied = Array.isArray(session.actionsApplied) ? [...session.actionsApplied] : [];

  if (!session.configFixed || action.worsensOnUnfixedConfig) {
    const worsenedMetrics = {
      ...(session.metrics || {}),
      errorRatePct: Math.min(100, Number(session.metrics?.errorRatePct ?? 70) + 10),
      availabilityPct: Math.max(0, Number(session.metrics?.availabilityPct ?? 20) - 10),
    };
    const reason = !session.configFixed
      ? `Recovery failed: configuration is still broken (${scenario.configEditor?.filename}). Fix the configuration first!`
      : `Action "${action.label}" did not apply the updated configuration — outage persists.`;
    return {
      ok: true,
      valid: false,
      message: reason,
      systemState: { ...(session.systemState || {}) },
      metrics: worsenedMetrics,
      metricsHistory: [...currentHistory, { ts: nowLabel.slice(0, 5), ...worsenedMetrics }].slice(-12),
      actionsApplied: applied,
      actionsCount: (session.actionsCount || 0) + 1,
      runtimeLogs: [
        ...(session.runtimeLogs || []),
        { ts: nowLabel, level: "ERROR", component: "recovery-exec", msg: reason },
      ].slice(-40),
      runtimeTimeline: [
        ...(session.runtimeTimeline || []),
        { ts: nowLabel, event: `Failed recovery: ${action.label}` },
      ].slice(-30),
    };
  }

  const nextSystemState = { ...(session.systemState || {}) };
  for (const chk of scenario.verificationChecks || []) {
    if (chk.key !== "verifiedHealthy") {
      nextSystemState[chk.key] = true;
    }
  }
  if (!applied.includes(actionId)) applied.push(actionId);

  const nextMetrics = {
    cpuPct: 28,
    memoryPct: 42,
    requestRateRps: Math.max(120, Number(session.metrics?.requestRateRps ?? 150)),
    errorRatePct: 0.2,
    availabilityPct: 99.9,
    latencyMs: 46,
  };
  const nextHistory = [...currentHistory, { ts: nowLabel.slice(0, 5), ...nextMetrics }].slice(-12);
  const completionPct = computeProgressScore({
    scenario,
    collectedEvidence: session.collectedEvidence,
    diagnosisSubmitted: true,
    configFixed: true,
    recoveryDone: true,
    verifiedHealthy: false,
  });

  return {
    ok: true,
    valid: true,
    message: `Executed "${action.label}". Service is recovering — run Stage 5 Verification checks to confirm health!`,
    currentStage: "verify",
    statusText: "Verifying service",
    serviceHealth: "recovering",
    systemState: nextSystemState,
    metrics: nextMetrics,
    metricsHistory: nextHistory,
    actionsApplied: applied,
    actionsCount: (session.actionsCount || 0) + 1,
    verificationResults: evaluateIncidentConditions(scenario, nextSystemState),
    completionPct,
    score: completionPct,
    runtimeLogs: [
      ...(session.runtimeLogs || []),
      { ts: nowLabel, level: "INFO", component: "recovery-exec", msg: `Applied ${action.label}; awaiting Stage 5 verification.` },
    ].slice(-40),
    runtimeTimeline: [
      ...(session.runtimeTimeline || []),
      { ts: nowLabel, event: `Executed ${action.label}` },
    ].slice(-30),
  };
}

function verifyServiceHealth(session, scenario) {
  const nowLabel = new Date().toISOString().slice(11, 19);
  const state = session.systemState || {};
  const preChecks = (scenario.verificationChecks || []).filter((c) => c.key !== "verifiedHealthy");
  const allPreMet = session.configFixed && preChecks.every((c) => Boolean(state[c.key]));

  if (!allPreMet) {
    return {
      ok: true,
      valid: false,
      recovered: false,
      message: "Verification failed: complete configuration fix and recovery execution before verifying.",
      verificationResults: evaluateIncidentConditions(scenario, state),
      runtimeLogs: [
        ...(session.runtimeLogs || []),
        { ts: nowLabel, level: "ERROR", component: "health-verify", msg: "Health check verification failed: recovery incomplete." },
      ].slice(-40),
    };
  }

  const nextSystemState = { ...state, verifiedHealthy: true };
  const nextMetrics = {
    ...(session.metrics || {}),
    errorRatePct: 0.0,
    availabilityPct: 100.0,
    latencyMs: 38,
  };
  const nextHistory = [
    ...(Array.isArray(session.metricsHistory) ? session.metricsHistory : []),
    { ts: nowLabel.slice(0, 5), ...nextMetrics },
  ].slice(-12);

  return {
    ok: true,
    valid: true,
    recovered: true,
    message: "All service health checks passed! Production service restored.",
    currentStage: "verify",
    statusText: "Service recovered",
    serviceHealth: "healthy",
    systemState: nextSystemState,
    metrics: nextMetrics,
    metricsHistory: nextHistory,
    verificationResults: evaluateIncidentConditions(scenario, nextSystemState),
    completionPct: 100,
    score: 100,
    runtimeLogs: [
      ...(session.runtimeLogs || []),
      { ts: nowLabel, level: "INFO", component: "health-verify", msg: "All verification checks passed (100% availability, 0% errors)." },
    ].slice(-40),
    runtimeTimeline: [
      ...(session.runtimeTimeline || []),
      { ts: nowLabel, event: "Service recovery verified (100% Healthy)" },
    ].slice(-30),
  };
}

function computeGuidanceAndChecklist(scenario, session = {}, lastProbe = null) {
  const evidence = Array.isArray(session.collectedEvidence) ? session.collectedEvidence : [];
  const collectedIds = new Set(evidence.map((e) => e.probeId));
  const probes = scenario.investigationProbes || [];
  const requiredProbes = scenario.requiredProbes || [];
  const nextRequiredProbe = requiredProbes
    .map((id) => probes.find((p) => p.id === id))
    .find((p) => p && !collectedIds.has(p.id));

  const state = session.systemState || {};
  const recoveryDone = Boolean(
    state.workerRecreated ||
      state.networkRestored ||
      state.serviceApplied ||
      state.diskRecovered ||
      state.pipelineDeployed ||
      state.targetsSynced ||
      state.deploymentApplied
  );

  const checklist = [
    ...requiredProbes.map((id) => {
      const p = probes.find((x) => x.id === id);
      return {
        id: `chk_${id}`,
        label: p ? p.label : id,
        completed: collectedIds.has(id),
      };
    }),
    { id: "chk_diagnose", label: "Submit root-cause diagnosis", completed: Boolean(session.diagnosisSubmitted) },
    { id: "chk_config", label: `Correct ${scenario.configEditor?.filename || "configuration"}`, completed: Boolean(session.configFixed) },
    { id: "chk_recover", label: "Apply operational recovery", completed: recoveryDone },
    { id: "chk_verify", label: "Verify service health", completed: Boolean(session.recovered) },
  ];

  let guidance;
  if (session.recovered) {
    guidance = {
      objective: "Incident resolved and verified!",
      recommendedStep: "Review the incident postmortem and What You Learned summary.",
      tool: "Postmortem Report",
      actionType: "done",
      buttonLabel: "Incident Resolved",
      whyUseful: "All service health checks passed.",
      whatToLookFor: "Review root cause and prevention steps.",
      nextAvailable: "Battle complete.",
      contextualTip: "Service availability restored to 100%.",
      termExplanation: "",
    };
  } else if (recoveryDone) {
    guidance = {
      objective: `Verify ${scenario.affectedService} has fully recovered.`,
      recommendedStep: "Run live Service Health Verification checks to prove stability.",
      tool: "Stage 5: Verify Service Health",
      actionType: "stage",
      targetId: "verify",
      buttonLabel: "Run Health Verification",
      whyUseful: "Recovery is not complete until telemetry confirms 0% errors and passing health checks.",
      whatToLookFor: "Confirm every verification check turns green.",
      nextAvailable: "Completes the battle and awards victory.",
      contextualTip: "Operational recovery executed! Now verify service health in Stage 5.",
      termExplanation: "",
    };
  } else if (session.configFixed) {
    const goodAct = (scenario.recoveryActions || []).find((a) => a.completesRecovery);
    guidance = {
      objective: `Apply the corrected configuration to ${scenario.affectedService}.`,
      recommendedStep: goodAct ? goodAct.label : "Execute the operational recovery action.",
      tool: "Stage 4: Execute Operational Recovery",
      actionType: "stage",
      targetId: "recover",
      buttonLabel: "Go to Recover Stage",
      whyUseful: "Editing a config file alone does not restart or redeploy running workloads.",
      whatToLookFor: "Select the action that applies your updated configuration.",
      nextAvailable: "Unlocks Stage 5: Verify.",
      contextualTip: "Configuration validated! Execute the operational recovery step in Stage 4.",
      termExplanation: "",
    };
  } else if (session.diagnosisSubmitted) {
    guidance = {
      objective: `Fix the misconfiguration in ${scenario.configEditor?.filename}.`,
      recommendedStep: scenario.configEditor?.instructions || "Edit the configuration file.",
      tool: `Stage 3: ${scenario.configEditor?.filename}`,
      actionType: "stage",
      targetId: "troubleshoot",
      buttonLabel: "Open Config Editor",
      whyUseful: "Repairing the underlying config prevents the outage from repeating on restart.",
      whatToLookFor: "Check the instructions above the editor carefully.",
      nextAvailable: "Unlocks Stage 4: Recover.",
      contextualTip: "Diagnosis confirmed! Edit and validate the configuration in Stage 3.",
      termExplanation: "",
    };
  } else if (nextRequiredProbe) {
    const isFirst = evidence.length === 0;
    guidance = {
      objective: isFirst
        ? `${scenario.affectedService} is experiencing a ${scenario.severity} outage. Start investigating.`
        : `Continue collecting evidence for ${scenario.affectedService}.`,
      recommendedStep: nextRequiredProbe.label,
      tool: nextRequiredProbe.command || nextRequiredProbe.label,
      actionType: "probe",
      targetId: nextRequiredProbe.id,
      buttonLabel: nextRequiredProbe.actionLabel || `Run ${nextRequiredProbe.label}`,
      whyUseful: nextRequiredProbe.whyUseful || "Collects diagnostic evidence for this incident.",
      whatToLookFor: nextRequiredProbe.whatToLookFor || "Look for errors, resource limits, or mismatches.",
      nextAvailable: "Reveals clues and unlocks Diagnosis once key evidence is gathered.",
      contextualTip: lastProbe?.nextGuidance || "",
      termExplanation: lastProbe?.termExplanation || nextRequiredProbe.termExplanation || "",
    };
  } else {
    guidance = {
      objective: "Synthesize your collected evidence to diagnose the root cause.",
      recommendedStep: "Select the affected component, failure category, root cause, and supporting evidence.",
      tool: "Stage 2: Submit Diagnosis",
      actionType: "stage",
      targetId: "diagnose",
      buttonLabel: "Go to Diagnose Stage",
      whyUseful: "Confirming the root cause unlocks the configuration editor for remediation.",
      whatToLookFor: "Match the evidence you observed in Stage 1.",
      nextAvailable: "Unlocks Stage 3: Troubleshoot.",
      contextualTip: lastProbe?.nextGuidance || "You have collected all key evidence! Submit your diagnosis in Stage 2.",
      termExplanation: lastProbe?.termExplanation || "",
    };
  }

  return { guidance, checklist };
}

module.exports = {
  createInitialIncidentSessionState,
  evaluateIncidentConditions,
  computeGuidanceAndChecklist,
  investigateProbe,
  submitDiagnosis,
  applyConfigFix,
  executeRecoveryStageAction,
  verifyServiceHealth,
};
