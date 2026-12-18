const mongoose = require("mongoose");
const User = require("../../models/User");
const BattleRating = require("../../models/BattleRating");
const BattleSubmission = require("../../models/BattleSubmission");
const { Battle } = require("../../models/Battle");
const { TerminalBattleSession } = require("../../models/TerminalBattleSession");
const {
  getChallengeById,
  selectRandomTerminalChallenge,
  sanitizeChallengeForClient,
} = require("../../data/terminalBattleChallenges");
const {
  HOME_DIR,
  cloneFsTree,
  executeVirtualCommand,
} = require("./terminalVirtualFs");
const { evaluateTerminalChallenge } = require("./terminalEvaluator");
const { awardXpForEvent, recordArenaActivity } = require("../arenaService");
const {
  areAcceptedFriendsWithoutBlock,
  getActiveBattleForUser,
} = require("./matchmakingService");
const {
  getSharedEligibleModules,
  selectFrozenBattleQuestions,
} = require("./questionSelectionService");
const { getOrCreateRating, applyBattleEloRatings } = require("./ratingService");

const INVITATION_TTL_MS = 5 * 60 * 1000; // 5 minutes
const BATTLE_DURATION_SECONDS = 90; // 1 minute 30 seconds (Quick Battle)
const TERMINAL_BATTLE_DURATION_SECONDS = 300; // 5 minutes (Terminal Battle)
const INTRO_COUNTDOWN_MS = 3000; // 3-second synchronized BATTLE intro
const POINTS_PER_CORRECT = 1;
const PUBLIC_PLAYER_FIELDS = "_id name username friendId avatar arena";

function getDurationForMode(battleMode) {
  return battleMode === "terminal_battle"
    ? TERMINAL_BATTLE_DURATION_SECONDS
    : BATTLE_DURATION_SECONDS;
}

function normalizeDisplayScore(state) {
  if (!state) return 0;
  if (typeof state.correctCount === "number") return state.correctCount;
  const raw = Number(state.score ?? 0);
  return raw > 10 ? Math.round(raw / 10) : raw;
}

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function serializePlayerSummary(userDoc, ratingDoc) {
  if (!userDoc) return null;
  return {
    id: String(userDoc._id),
    name: userDoc.name,
    username: userDoc.username || null,
    friendId: userDoc.friendId || null,
    avatar: userDoc.avatar || "",
    level: userDoc.arena?.level || 1,
    league: userDoc.arena?.league || "Bronze",
    rating: ratingDoc?.currentRating ?? 1000,
  };
}

async function expireStaleInvitations() {
  const now = new Date();
  await Battle.updateMany(
    {
      invitationStatus: "pending",
      expiresAt: { $lte: now },
    },
    {
      $set: {
        invitationStatus: "expired",
        battleStatus: "cancelled",
      },
    }
  );
}

/**
 * Create a Quick Battle invitation between two accepted friends.
 */
async function createInvitation(challengerId, opponentId, battleMode = "quick_battle") {
  if (battleMode !== "quick_battle" && battleMode !== "terminal_battle") {
    throw createHttpError(400, "Only Quick Battle and Terminal Battle are currently playable.");
  }

  if (!opponentId || !mongoose.Types.ObjectId.isValid(opponentId)) {
    throw createHttpError(400, "A valid opponent user ID is required.");
  }

  if (String(challengerId) === String(opponentId)) {
    throw createHttpError(400, "You cannot challenge yourself to a battle.");
  }

  await expireStaleInvitations();

  const opponentUser = await User.findById(opponentId).select(PUBLIC_PLAYER_FIELDS).lean();
  if (!opponentUser) {
    throw createHttpError(404, "Opponent user not found.");
  }

  const friendCheck = await areAcceptedFriendsWithoutBlock(challengerId, opponentId);
  if (!friendCheck.allowed) {
    throw createHttpError(403, friendCheck.reason);
  }

  // Prevent challenging if either player is already in an active battle
  const [challengerActive, opponentActive] = await Promise.all([
    getActiveBattleForUser(challengerId),
    getActiveBattleForUser(opponentId),
  ]);
  if (challengerActive) {
    throw createHttpError(409, "You are already in an active battle.");
  }
  if (opponentActive) {
    throw createHttpError(409, "This friend is currently in another active battle.");
  }

  // Prevent duplicate pending invitations between the same two players
  const existingPending = await Battle.findOne({
    invitationStatus: "pending",
    expiresAt: { $gt: new Date() },
    $or: [
      { challenger: challengerId, opponent: opponentId },
      { challenger: opponentId, opponent: challengerId },
    ],
  }).lean();

  if (existingPending) {
    throw createHttpError(
      409,
      "A pending battle invitation already exists between you and this friend."
    );
  }

  const { eligibleModules, isGeneralDevOpsFallback } = await getSharedEligibleModules(
    challengerId,
    opponentId
  );

  const battle = await Battle.create({
    battleMode,
    matchmakingSource: "friends",
    challenger: challengerId,
    opponent: opponentId,
    invitationStatus: "pending",
    battleStatus: "waiting",
    expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
    eligibleModules,
    isGeneralDevOpsFallback,
    durationSeconds: getDurationForMode(battleMode),
  });

  const [challengerUser, challengerRating, opponentRating] = await Promise.all([
    User.findById(challengerId).select(PUBLIC_PLAYER_FIELDS).lean(),
    getOrCreateRating(challengerId),
    getOrCreateRating(opponentId),
  ]);

  return {
    id: String(battle._id),
    battleMode: battle.battleMode,
    invitationStatus: battle.invitationStatus,
    battleStatus: battle.battleStatus,
    expiresAt: battle.expiresAt,
    eligibleModules: battle.eligibleModules,
    isGeneralDevOpsFallback: battle.isGeneralDevOpsFallback,
    challenger: serializePlayerSummary(challengerUser, challengerRating),
    opponent: serializePlayerSummary(opponentUser, opponentRating),
  };
}

/**
 * Lists pending received and sent invitations for the authenticated user.
 */
async function listPendingInvitations(userId) {
  await expireStaleInvitations();
  const now = new Date();

  const [receivedDocs, sentDocs] = await Promise.all([
    Battle.find({
      opponent: userId,
      invitationStatus: "pending",
      expiresAt: { $gt: now },
    })
      .sort({ createdAt: -1 })
      .populate("challenger", PUBLIC_PLAYER_FIELDS)
      .lean(),
    Battle.find({
      challenger: userId,
      invitationStatus: "pending",
      expiresAt: { $gt: now },
    })
      .sort({ createdAt: -1 })
      .populate("opponent", PUBLIC_PLAYER_FIELDS)
      .lean(),
  ]);

  const userIds = [
    ...receivedDocs.map((d) => d.challenger?._id).filter(Boolean),
    ...sentDocs.map((d) => d.opponent?._id).filter(Boolean),
  ];
  const ratings =
    userIds.length > 0
      ? await BattleRating.find({ userId: { $in: userIds } })
          .select("userId currentRating")
          .lean()
      : [];
  const ratingMap = new Map(ratings.map((r) => [String(r.userId), r]));

  return {
    received: receivedDocs
      .filter((d) => d.challenger)
      .map((d) => ({
        id: String(d._id),
        battleMode: d.battleMode,
        eligibleModules: d.eligibleModules,
        isGeneralDevOpsFallback: d.isGeneralDevOpsFallback,
        expiresAt: d.expiresAt,
        createdAt: d.createdAt,
        challenger: serializePlayerSummary(
          d.challenger,
          ratingMap.get(String(d.challenger._id))
        ),
      })),
    sent: sentDocs
      .filter((d) => d.opponent)
      .map((d) => ({
        id: String(d._id),
        battleMode: d.battleMode,
        eligibleModules: d.eligibleModules,
        isGeneralDevOpsFallback: d.isGeneralDevOpsFallback,
        expiresAt: d.expiresAt,
        createdAt: d.createdAt,
        opponent: serializePlayerSummary(
          d.opponent,
          ratingMap.get(String(d.opponent._id))
        ),
      })),
  };
}

/**
 * Accept or decline a pending invitation (only the invited opponent may respond).
 */
async function respondToInvitation(battleId, userId, action) {
  if (!mongoose.Types.ObjectId.isValid(battleId)) {
    throw createHttpError(400, "Invalid battle ID.");
  }

  await expireStaleInvitations();

  const battle = await Battle.findById(battleId);
  if (!battle) {
    throw createHttpError(404, "Battle invitation not found.");
  }

  if (String(battle.opponent) !== String(userId)) {
    throw createHttpError(403, "Only the invited player can accept or decline this invitation.");
  }

  if (battle.invitationStatus !== "pending") {
    throw createHttpError(
      400,
      `Cannot ${action} an invitation with status "${battle.invitationStatus}".`
    );
  }

  if (new Date() >= new Date(battle.expiresAt)) {
    battle.invitationStatus = "expired";
    battle.battleStatus = "cancelled";
    await battle.save();
    throw createHttpError(410, "This battle invitation has expired.");
  }

  if (action === "decline") {
    const declined = await Battle.findOneAndUpdate(
      { _id: battle._id, invitationStatus: "pending" },
      { $set: { invitationStatus: "declined", battleStatus: "cancelled" } },
      { returnDocument: "after" }
    );
    if (!declined) {
      throw createHttpError(409, "Invitation was already processed.");
    }
    return {
      action: "declined",
      battleId: String(declined._id),
      challengerId: String(declined.challenger),
      opponentId: String(declined.opponent),
    };
  }

  // Accept: verify opponent is not already in another active battle
  const activeExisting = await getActiveBattleForUser(userId);
  if (activeExisting && String(activeExisting._id) !== String(battle._id)) {
    throw createHttpError(409, "You are already in an active battle.");
  }

  const isTerminalBattle = battle.battleMode === "terminal_battle";
  let eligibleModules = battle.eligibleModules || [];
  let isGeneralDevOpsFallback = Boolean(battle.isGeneralDevOpsFallback);
  let frozenQuestions = [];
  let challengePayload = undefined;
  let fullChallenge = null;

  if (isTerminalBattle) {
    fullChallenge = selectRandomTerminalChallenge();
    challengePayload = sanitizeChallengeForClient(fullChallenge);
  } else {
    // Recompute shared modules & freeze 10 questions
    const shared = await getSharedEligibleModules(battle.challenger, battle.opponent);
    eligibleModules = shared.eligibleModules;
    isGeneralDevOpsFallback = shared.isGeneralDevOpsFallback;
    frozenQuestions = selectFrozenBattleQuestions(eligibleModules);
  }

  const [rChallenger, rOpponent] = await Promise.all([
    getOrCreateRating(battle.challenger),
    getOrCreateRating(battle.opponent),
  ]);

  const durationSeconds = getDurationForMode(battle.battleMode);
  const now = new Date();
  const startTime = new Date(now.getTime() + INTRO_COUNTDOWN_MS);
  const deadline = new Date(startTime.getTime() + durationSeconds * 1000);

  const setPayload = {
    invitationStatus: "accepted",
    battleStatus: "active",
    durationSeconds,
    eligibleModules,
    isGeneralDevOpsFallback,
    questions: frozenQuestions,
    startTime,
    deadline,
    "challengerState.ratingBefore": rChallenger.currentRating,
    "opponentState.ratingBefore": rOpponent.currentRating,
  };
  if (challengePayload) {
    setPayload.challenge = challengePayload;
  }

  const accepted = await Battle.findOneAndUpdate(
    { _id: battle._id, invitationStatus: "pending" },
    { $set: setPayload },
    { returnDocument: "after" }
  );

  if (!accepted) {
    throw createHttpError(409, "Invitation was already processed.");
  }

  if (isTerminalBattle && fullChallenge) {
    const initialEval = evaluateTerminalChallenge(fullChallenge.initialFs, fullChallenge);
    await Promise.all([
      TerminalBattleSession.create({
        battleId: accepted._id,
        userId: accepted.challenger,
        cwd: HOME_DIR,
        fsTree: cloneFsTree(fullChallenge.initialFs),
        ruleProgress: initialEval.ruleResults,
      }),
      TerminalBattleSession.create({
        battleId: accepted._id,
        userId: accepted.opponent,
        cwd: HOME_DIR,
        fsTree: cloneFsTree(fullChallenge.initialFs),
        ruleProgress: initialEval.ruleResults,
      }),
    ]);
  }

  return {
    action: "accepted",
    battleMode: accepted.battleMode,
    battleId: String(accepted._id),
    challengerId: String(accepted.challenger),
    opponentId: String(accepted.opponent),
    startTime: accepted.startTime,
    deadline: accepted.deadline,
  };
}

/**
 * Allows the challenger to cancel a pending invitation.
 */
async function cancelInvitation(battleId, userId) {
  if (!mongoose.Types.ObjectId.isValid(battleId)) {
    throw createHttpError(400, "Invalid battle ID.");
  }
  const battle = await Battle.findById(battleId);
  if (!battle) {
    throw createHttpError(404, "Battle invitation not found.");
  }
  if (String(battle.challenger) !== String(userId)) {
    throw createHttpError(403, "Only the challenger can cancel this invitation.");
  }
  if (battle.invitationStatus !== "pending") {
    throw createHttpError(400, "Only pending invitations can be cancelled.");
  }
  battle.invitationStatus = "cancelled";
  battle.battleStatus = "cancelled";
  await battle.save();
  return { battleId: String(battle._id), opponentId: String(battle.opponent) };
}

/**
 * Finalizes a battle atomically if both players have finished OR the deadline has passed.
 * Idempotent & concurrency-safe: uses `{ _id, rewardsProcessed: false }` lock.
 */
async function finalizeBattleIfReady(battleId, { forceExpired = false, battleDoc = null } = {}) {
  const battle = battleDoc || (await Battle.findById(battleId).lean());
  if (!battle) return null;
  if (battle.battleStatus === "completed" && battle.rewardsProcessed) {
    return battle;
  }
  if (battle.battleStatus !== "active") {
    return battle;
  }

  const now = new Date();
  const totalQuestions = battle.questions.length || 10;
  const challengerDone = Boolean(battle.challengerState?.completedAt);
  const opponentDone = Boolean(battle.opponentState?.completedAt);
  const deadlinePassed = battle.deadline && now >= new Date(battle.deadline);

  if (!forceExpired && !deadlinePassed && !(challengerDone && opponentDone)) {
    return battle;
  }

  // Acquire atomic finalization lock
  const lockDoc = await Battle.findOneAndUpdate(
    { _id: battle._id, rewardsProcessed: false, battleStatus: "active" },
    { $set: { rewardsProcessed: true } },
    { returnDocument: "after" }
  );

  if (!lockDoc) {
    // Another worker/request already finalized it
    return Battle.findById(battleId).lean();
  }

  let cStats;
  let oStats;
  const isTerminalBattle = battle.battleMode === "terminal_battle";

  if (isTerminalBattle) {
    const challenge = getChallengeById(battle.challenge?.challengeId);
    const sessions = await TerminalBattleSession.find({ battleId: battle._id }).lean();
    const computeTerminalStats = (playerId, existingState) => {
      const sess = sessions.find((s) => String(s.userId) === String(playerId));
      const evalRes = challenge
        ? evaluateTerminalChallenge(sess?.fsTree || challenge.initialFs, challenge)
        : { score: existingState?.score || 0, completionPct: existingState?.completionPct || 0 };
      const completedAt = existingState?.completedAt || battle.deadline || now;
      const startMs = battle.startTime ? new Date(battle.startTime).getTime() : now.getTime();
      const timeTakenMs =
        existingState?.timeTakenMs ??
        Math.max(0, new Date(completedAt).getTime() - startMs);
      return {
        completedAt,
        timeTakenMs,
        score: evalRes.score,
        completionPct: evalRes.completionPct,
        commandsExecuted: sess?.commandsExecuted ?? existingState?.commandsExecuted ?? 0,
      };
    };
    cStats = computeTerminalStats(battle.challenger, battle.challengerState);
    oStats = computeTerminalStats(battle.opponent, battle.opponentState);
  } else {
    const submissions = await BattleSubmission.find({ battleId: battle._id }).lean();

    const computePlayerStats = (playerId, existingState) => {
      const subs = submissions.filter((s) => String(s.userId) === String(playerId));
      let score = 0;
      let correctCount = 0;
      let incorrectCount = 0;
      let skippedCount = 0;

      for (const s of subs) {
        if (s.selectedOption === null || s.selectedOption === undefined) {
          skippedCount += 1;
        } else if (s.isCorrect) {
          correctCount += 1;
          score += POINTS_PER_CORRECT;
        } else {
          incorrectCount += 1;
        }
      }

      const unansweredCount = Math.max(0, totalQuestions - correctCount - incorrectCount);
      const completedAt = existingState?.completedAt || battle.deadline || now;
      const startMs = battle.startTime ? new Date(battle.startTime).getTime() : now.getTime();
      const timeTakenMs =
        existingState?.timeTakenMs ??
        Math.max(0, new Date(completedAt).getTime() - startMs);

      return {
        completedAt,
        timeTakenMs,
        score,
        correctCount,
        incorrectCount,
        unansweredCount: Math.max(unansweredCount, skippedCount),
        answeredCount: subs.length,
      };
    };

    cStats = computePlayerStats(battle.challenger, battle.challengerState);
    oStats = computePlayerStats(battle.opponent, battle.opponentState);
  }

  let result = "draw";
  let winnerId = null;

  if (cStats.score > oStats.score) {
    result = "challenger_win";
    winnerId = battle.challenger;
  } else if (oStats.score > cStats.score) {
    result = "opponent_win";
    winnerId = battle.opponent;
  } else if (cStats.timeTakenMs < oStats.timeTakenMs) {
    result = "challenger_win";
    winnerId = battle.challenger;
  } else if (oStats.timeTakenMs < cStats.timeTakenMs) {
    result = "opponent_win";
    winnerId = battle.opponent;
  } else if (
    cStats.completedAt &&
    oStats.completedAt &&
    new Date(cStats.completedAt).getTime() !== new Date(oStats.completedAt).getTime()
  ) {
    const cDoneMs = new Date(cStats.completedAt).getTime();
    const oDoneMs = new Date(oStats.completedAt).getTime();
    result = cDoneMs < oDoneMs ? "challenger_win" : "opponent_win";
    winnerId = cDoneMs < oDoneMs ? battle.challenger : battle.opponent;
  }

  // Update Elo ratings
  const ratingUpdate = await applyBattleEloRatings({
    battleId: battle._id,
    challengerId: battle.challenger,
    opponentId: battle.opponent,
    result,
  });

  // Award idempotent XP via existing arenaService
  const partSource = isTerminalBattle ? "terminal_battle_participation" : "quick_battle_participation";
  const winSource = isTerminalBattle ? "terminal_battle_win" : "quick_battle_win";

  const awardForPlayer = async (playerId, isWinner) => {
    let xpTotal = 0;
    const partRes = await awardXpForEvent({
      userId: playerId,
      source: partSource,
      sourceReference: String(battle._id),
      activityType: "battle_completed",
      activityMetadata: { battleId: String(battle._id), battleMode: battle.battleMode, result },
    });
    if (partRes.awarded) xpTotal += partRes.amount;

    if (isWinner) {
      const winRes = await awardXpForEvent({
        userId: playerId,
        source: winSource,
        sourceReference: String(battle._id),
        recordFeed: false,
      });
      if (winRes.awarded) xpTotal += winRes.amount;
    }
    return xpTotal;
  };

  const [cXp, oXp] = await Promise.all([
    awardForPlayer(battle.challenger, result === "challenger_win"),
    awardForPlayer(battle.opponent, result === "opponent_win"),
  ]);

  const finalized = await Battle.findByIdAndUpdate(
    battle._id,
    {
      $set: {
        battleStatus: "completed",
        winnerId,
        result,
        finalizedAt: now,
        challengerState: {
          ...cStats,
          xpAwarded: cXp,
          ratingBefore: ratingUpdate.challenger.before,
          ratingAfter: ratingUpdate.challenger.after,
          ratingDelta: ratingUpdate.challenger.delta,
        },
        opponentState: {
          ...oStats,
          xpAwarded: oXp,
          ratingBefore: ratingUpdate.opponent.before,
          ratingAfter: ratingUpdate.opponent.after,
          ratingDelta: ratingUpdate.opponent.delta,
        },
      },
    },
    { returnDocument: "after" }
  ).lean();

  await Promise.all([
    recordArenaActivity({
      userId: battle.challenger,
      activityType: "battle_completed",
      referenceId: String(battle._id),
      metadata: { result, score: cStats.score },
      dedupeKey: `${battle.challenger}:battle_completed:${battle._id}`,
    }),
    recordArenaActivity({
      userId: battle.opponent,
      activityType: "battle_completed",
      referenceId: String(battle._id),
      metadata: { result, score: oStats.score },
      dedupeKey: `${battle.opponent}:battle_completed:${battle._id}`,
    }),
  ]);

  return finalized;
}

/**
 * Submit or skip a single question answer during an active Quick Battle.
 */
async function submitAnswer(battleId, userId, questionId, selectedOption) {
  if (!mongoose.Types.ObjectId.isValid(battleId)) {
    throw createHttpError(400, "Invalid battle ID.");
  }

  let battle = await Battle.findById(battleId)
    .select("challenger opponent battleStatus deadline startTime questions")
    .lean();
  if (!battle) {
    throw createHttpError(404, "Battle not found.");
  }

  const isChallenger = String(battle.challenger) === String(userId);
  const isOpponent = String(battle.opponent) === String(userId);
  if (!isChallenger && !isOpponent) {
    throw createHttpError(403, "You are not a participant in this battle.");
  }

  if (battle.battleStatus !== "active") {
    throw createHttpError(400, `Battle is not active (status: ${battle.battleStatus}).`);
  }

  const now = new Date();
  if (battle.deadline && now > new Date(battle.deadline)) {
    const finalized = await finalizeBattleIfReady(battle._id, { forceExpired: true });
    const err = createHttpError(400, "Battle time limit has expired.");
    err.battle = finalized;
    throw err;
  }

  const qIndex = battle.questions.findIndex((q) => q.questionId === questionId);
  if (qIndex === -1) {
    throw createHttpError(400, "Invalid question ID for this battle.");
  }

  const question = battle.questions[qIndex];
  const isSkip = selectedOption === null || selectedOption === undefined;
  let normalizedOption = null;

  if (!isSkip) {
    const parsed = Number(selectedOption);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 3) {
      throw createHttpError(400, "Selected option must be between 0 and 3, or null to skip.");
    }
    normalizedOption = parsed;
  }

  const isCorrect = !isSkip && normalizedOption === question.correctOption;
  const pointsAwarded = isCorrect ? POINTS_PER_CORRECT : 0;

  try {
    await BattleSubmission.create({
      battleId: battle._id,
      userId,
      questionId,
      questionIndex: qIndex,
      selectedOption: normalizedOption,
      isCorrect,
      pointsAwarded,
      submittedAt: now,
    });
  } catch (err) {
    if (err && err.code === 11000) {
      throw createHttpError(409, "You have already submitted an answer for this question.");
    }
    throw err;
  }

  // Atomic $inc avoids re-reading all BattleSubmission rows on every answer click
  const totalQuestions = battle.questions.length;
  const statePrefix = isChallenger ? "challengerState" : "opponentState";
  const incFields = {
    [`${statePrefix}.score`]: pointsAwarded,
    [`${statePrefix}.correctCount`]: isCorrect ? 1 : 0,
    [`${statePrefix}.incorrectCount`]: !isSkip && !isCorrect ? 1 : 0,
    [`${statePrefix}.answeredCount`]: 1,
  };

  let updatedBattle = await Battle.findOneAndUpdate(
    { _id: battle._id },
    { $inc: incFields },
    { returnDocument: "after" }
  ).lean();

  const updatedState = updatedBattle?.[statePrefix] || {};
  const answeredCount = updatedState.answeredCount || 1;
  const score = updatedState.score || 0;
  const playerCompleted = answeredCount >= totalQuestions;

  const extraSet = {
    [`${statePrefix}.unansweredCount`]: Math.max(
      0,
      totalQuestions - (updatedState.correctCount || 0) - (updatedState.incorrectCount || 0)
    ),
  };
  if (playerCompleted && !updatedState.completedAt) {
    const startMs = battle.startTime ? new Date(battle.startTime).getTime() : now.getTime();
    extraSet[`${statePrefix}.completedAt`] = now;
    extraSet[`${statePrefix}.timeTakenMs`] = Math.max(0, now.getTime() - startMs);
  }

  // Only set completion timestamps once atomically so concurrent final requests cannot overwrite completedAt
  const postAnswerUpdate = await Battle.findOneAndUpdate(
    playerCompleted && !updatedState.completedAt
      ? { _id: battle._id, [`${statePrefix}.completedAt`]: null }
      : { _id: battle._id },
    { $set: extraSet },
    { returnDocument: "after" }
  ).lean();
  if (postAnswerUpdate) {
    updatedBattle = postAnswerUpdate;
  } else if (playerCompleted && !updatedState.completedAt) {
    // Another concurrent request already set completedAt; sync unansweredCount without overwriting completedAt
    delete extraSet[`${statePrefix}.completedAt`];
    delete extraSet[`${statePrefix}.timeTakenMs`];
    updatedBattle = await Battle.findOneAndUpdate(
      { _id: battle._id },
      { $set: extraSet },
      { returnDocument: "after" }
    ).lean();
  }

  // Attempt finalization only if both players have finished (avoids unnecessary lock checks mid-battle)
  const bothDone =
    Boolean(updatedBattle?.challengerState?.completedAt) &&
    Boolean(updatedBattle?.opponentState?.completedAt);
  const latest = bothDone
    ? (await finalizeBattleIfReady(battle._id, { battleDoc: updatedBattle })) || updatedBattle
    : updatedBattle;

  return {
    questionId,
    questionIndex: qIndex,
    accepted: true,
    answeredCount,
    totalQuestions,
    currentScore: score,
    playerCompleted,
    battleCompleted: latest?.battleStatus === "completed",
    battleId: String(battle._id),
    challengerId: String(battle.challenger),
    opponentId: String(battle.opponent),
    challengerState: latest?.challengerState || null,
    opponentState: latest?.opponentState || null,
  };
}

/**
 * Executes a Linux command in the player's isolated virtual filesystem for Terminal Battle.
 */
async function executeTerminalBattleCommand(battleId, userId, rawCommand) {
  if (!mongoose.Types.ObjectId.isValid(battleId)) {
    throw createHttpError(400, "Invalid battle ID.");
  }

  const battle = await Battle.findById(battleId)
    .select("battleMode challenger opponent battleStatus deadline startTime challenge challengerState opponentState")
    .lean();
  if (!battle) throw createHttpError(404, "Battle not found.");
  if (battle.battleMode !== "terminal_battle") {
    throw createHttpError(400, "This endpoint is only for Terminal Battle.");
  }

  const isChallenger = String(battle.challenger) === String(userId);
  const isOpponent = String(battle.opponent) === String(userId);
  if (!isChallenger && !isOpponent) {
    throw createHttpError(403, "You are not a participant in this battle.");
  }
  if (battle.battleStatus !== "active") {
    throw createHttpError(400, `Battle is not active (status: ${battle.battleStatus}).`);
  }

  const now = new Date();
  if (battle.deadline && now > new Date(battle.deadline)) {
    const finalized = await finalizeBattleIfReady(battle._id, { forceExpired: true });
    const err = createHttpError(400, "Battle time limit has expired.");
    err.battle = finalized;
    throw err;
  }

  const challenge = getChallengeById(battle.challenge?.challengeId);
  if (!challenge) {
    throw createHttpError(500, "Terminal battle challenge definition not found.");
  }

  const session = await TerminalBattleSession.findOne({ battleId: battle._id, userId });
  if (!session) {
    throw createHttpError(404, "Terminal session not found for this battle.");
  }

  let execRes;
  try {
    execRes = executeVirtualCommand({
      fsTree: session.fsTree,
      cwd: session.cwd,
      rawCommand,
      commandsExecuted: session.commandsExecuted,
    });
  } catch (err) {
    throw createHttpError(400, err.message || "Invalid terminal command.");
  }

  const evalRes = evaluateTerminalChallenge(execRes.fsTree, challenge);

  session.fsTree = execRes.fsTree;
  session.cwd = execRes.cwd;
  session.commandsExecuted += execRes.executedIncrement;
  session.completionPct = evalRes.completionPct;
  session.score = evalRes.score;
  session.ruleProgress = evalRes.ruleResults;

  if (execRes.clearTerminal) {
    session.commandHistory = [];
  } else if (String(rawCommand || "").trim()) {
    session.commandHistory.push({
      command: String(rawCommand).trim(),
      output: execRes.output,
      exitCode: execRes.exitCode,
      cwd: execRes.cwd,
      executedAt: now,
    });
    if (session.commandHistory.length > 100) {
      session.commandHistory = session.commandHistory.slice(-100);
    }
  }
  session.markModified("fsTree");
  await session.save();

  const statePrefix = isChallenger ? "challengerState" : "opponentState";
  const existingState = isChallenger ? battle.challengerState : battle.opponentState;
  const setFields = {
    [`${statePrefix}.score`]: evalRes.score,
    [`${statePrefix}.completionPct`]: evalRes.completionPct,
    [`${statePrefix}.commandsExecuted`]: session.commandsExecuted,
  };

  let playerCompleted = Boolean(existingState?.completedAt);
  if (evalRes.completed && !playerCompleted) {
    const startMs = battle.startTime ? new Date(battle.startTime).getTime() : now.getTime();
    setFields[`${statePrefix}.completedAt`] = now;
    setFields[`${statePrefix}.timeTakenMs`] = Math.max(0, now.getTime() - startMs);
    playerCompleted = true;
  }

  const updatedBattle = await Battle.findOneAndUpdate(
    { _id: battle._id },
    { $set: setFields },
    { returnDocument: "after" }
  ).lean();

  const bothDone =
    Boolean(updatedBattle?.challengerState?.completedAt) &&
    Boolean(updatedBattle?.opponentState?.completedAt);
  const latest = bothDone
    ? (await finalizeBattleIfReady(battle._id, { battleDoc: updatedBattle })) || updatedBattle
    : updatedBattle;

  return {
    battleId: String(battle._id),
    cwd: execRes.cwd,
    output: execRes.output,
    exitCode: execRes.exitCode,
    clearTerminal: execRes.clearTerminal,
    commandsExecuted: session.commandsExecuted,
    completionPct: evalRes.completionPct,
    score: evalRes.score,
    ruleProgress: evalRes.ruleResults,
    playerCompleted,
    battleCompleted: latest?.battleStatus === "completed",
    challengerState: latest?.challengerState || null,
    opponentState: latest?.opponentState || null,
  };
}

/**
 * Resets ONLY the requesting player's virtual filesystem back to the challenge's initial state.
 */
async function resetTerminalBattleSession(battleId, userId) {
  if (!mongoose.Types.ObjectId.isValid(battleId)) {
    throw createHttpError(400, "Invalid battle ID.");
  }

  const battle = await Battle.findById(battleId)
    .select("battleMode challenger opponent battleStatus deadline challenge challengerState opponentState")
    .lean();
  if (!battle) throw createHttpError(404, "Battle not found.");
  if (battle.battleMode !== "terminal_battle") {
    throw createHttpError(400, "This endpoint is only for Terminal Battle.");
  }

  const isChallenger = String(battle.challenger) === String(userId);
  const isOpponent = String(battle.opponent) === String(userId);
  if (!isChallenger && !isOpponent) {
    throw createHttpError(403, "You are not a participant in this battle.");
  }
  if (battle.battleStatus !== "active") {
    throw createHttpError(400, "Cannot reset terminal after battle has ended.");
  }
  if (battle.deadline && new Date() > new Date(battle.deadline)) {
    throw createHttpError(400, "Battle time limit has expired.");
  }

  const existingState = isChallenger ? battle.challengerState : battle.opponentState;
  if (existingState?.completedAt) {
    throw createHttpError(400, "You have already completed this challenge.");
  }

  const challenge = getChallengeById(battle.challenge?.challengeId);
  if (!challenge) throw createHttpError(500, "Challenge definition not found.");

  const initialFs = cloneFsTree(challenge.initialFs);
  const evalRes = evaluateTerminalChallenge(initialFs, challenge);

  const session = await TerminalBattleSession.findOne({ battleId: battle._id, userId });
  if (!session) throw createHttpError(404, "Terminal session not found.");

  session.fsTree = initialFs;
  session.cwd = HOME_DIR;
  session.completionPct = evalRes.completionPct;
  session.score = evalRes.score;
  session.ruleProgress = evalRes.ruleResults;
  session.commandHistory.push({
    command: "[environment reset]",
    output: "Virtual filesystem reset to initial challenge state.",
    exitCode: 0,
    cwd: HOME_DIR,
    executedAt: new Date(),
  });
  session.markModified("fsTree");
  await session.save();

  const statePrefix = isChallenger ? "challengerState" : "opponentState";
  const updatedBattle = await Battle.findOneAndUpdate(
    { _id: battle._id },
    {
      $set: {
        [`${statePrefix}.score`]: evalRes.score,
        [`${statePrefix}.completionPct`]: evalRes.completionPct,
      },
    },
    { returnDocument: "after" }
  ).lean();

  return {
    battleId: String(battle._id),
    cwd: HOME_DIR,
    commandHistory: session.commandHistory,
    commandsExecuted: session.commandsExecuted,
    completionPct: evalRes.completionPct,
    score: evalRes.score,
    ruleProgress: evalRes.ruleResults,
    challengerState: updatedBattle?.challengerState || null,
    opponentState: updatedBattle?.opponentState || null,
  };
}

/**
 * Returns sanitized battle state for a participant (strips correct answers while active).
 */
async function getBattleStateForUser(battleId, userId) {
  if (!mongoose.Types.ObjectId.isValid(battleId)) {
    throw createHttpError(400, "Invalid battle ID.");
  }

  let battle = await Battle.findById(battleId).lean();
  if (!battle) {
    throw createHttpError(404, "Battle not found.");
  }

  const isChallenger = String(battle.challenger) === String(userId);
  const isOpponent = String(battle.opponent) === String(userId);
  if (!isChallenger && !isOpponent) {
    throw createHttpError(403, "You are not authorized to view this battle.");
  }

  // Lazy deadline finalization on fetch/reconnect
  if (battle.battleStatus === "active" && battle.deadline && new Date() >= new Date(battle.deadline)) {
    battle = await finalizeBattleIfReady(battle._id, { forceExpired: true });
  }

  const isTerminalBattle = battle.battleMode === "terminal_battle";

  const [challengerUser, opponentUser, rChallenger, rOpponent, allSubs, myTerminalSession] =
    await Promise.all([
      User.findById(battle.challenger).select(PUBLIC_PLAYER_FIELDS).lean(),
      User.findById(battle.opponent).select(PUBLIC_PLAYER_FIELDS).lean(),
      getOrCreateRating(battle.challenger),
      getOrCreateRating(battle.opponent),
      isTerminalBattle ? Promise.resolve([]) : BattleSubmission.find({ battleId: battle._id }).lean(),
      isTerminalBattle
        ? TerminalBattleSession.findOne({ battleId: battle._id, userId })
            .select("cwd commandHistory commandsExecuted completionPct score ruleProgress")
            .lean()
        : Promise.resolve(null),
    ]);

  const isCompleted = battle.battleStatus === "completed";
  const mySubs = allSubs.filter((s) => String(s.userId) === String(userId));
  const oppId = isChallenger ? battle.opponent : battle.challenger;
  const oppSubs = allSubs.filter((s) => String(s.userId) === String(oppId));

  const mySubMap = new Map(mySubs.map((s) => [s.questionId, s]));
  const oppSubMap = new Map(oppSubs.map((s) => [s.questionId, s]));

  // Never expose correctOption/explanation while battle is not completed
  const questions = (battle.questions || []).map((q, idx) => {
    const mySub = mySubMap.get(q.questionId);
    const base = {
      questionNumber: idx + 1,
      questionId: q.questionId,
      pathwayId: q.pathwayId,
      moduleId: q.moduleId,
      difficulty: q.difficulty,
      question: q.question,
      options: q.options,
      mySelectedOption: mySub ? mySub.selectedOption : undefined,
      mySubmitted: Boolean(mySub),
    };

    if (isCompleted) {
      const oppSub = oppSubMap.get(q.questionId);
      base.correctOption = q.correctOption;
      base.explanation = q.explanation || "";
      base.myIsCorrect = mySub ? mySub.isCorrect : false;
      base.opponentSelectedOption = oppSub ? oppSub.selectedOption : null;
      base.opponentIsCorrect = oppSub ? oppSub.isCorrect : false;
    }

    return base;
  });

  const maxDurationMs = (battle.durationSeconds || getDurationForMode(battle.battleMode)) * 1000;
  const remainingMs =
    battle.battleStatus === "active" && battle.deadline
      ? Math.min(maxDurationMs, Math.max(0, new Date(battle.deadline).getTime() - Date.now()))
      : 0;

  const formatStateForMode = (st) => {
    if (!st) return st;
    if (isTerminalBattle) return st;
    return { ...st, score: normalizeDisplayScore(st) };
  };

  return {
    id: String(battle._id),
    battleMode: battle.battleMode,
    matchmakingSource: battle.matchmakingSource,
    invitationStatus: battle.invitationStatus,
    battleStatus: battle.battleStatus,
    eligibleModules: battle.eligibleModules,
    isGeneralDevOpsFallback: battle.isGeneralDevOpsFallback,
    durationSeconds: battle.durationSeconds,
    startTime: battle.startTime,
    deadline: battle.deadline,
    remainingMs,
    role: isChallenger ? "challenger" : "opponent",
    challenger: serializePlayerSummary(challengerUser, rChallenger),
    opponent: serializePlayerSummary(opponentUser, rOpponent),
    challengerState: formatStateForMode(battle.challengerState),
    opponentState: formatStateForMode(battle.opponentState),
    winnerId: battle.winnerId ? String(battle.winnerId) : null,
    result: battle.result,
    finalizedAt: battle.finalizedAt,
    questions,
    challenge: isTerminalBattle ? battle.challenge || null : null,
    terminalSession: isTerminalBattle ? myTerminalSession || null : null,
  };
}

/**
 * Returns paginated Battle History for the authenticated user.
 */
async function getBattleHistory(userId, { filter = "all", page = 1, limit = 15 } = {}) {
  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(Math.max(1, parseInt(limit, 10) || 15), 50);
  const skip = (safePage - 1) * safeLimit;

  const baseQuery = {
    battleStatus: "completed",
    $or: [{ challenger: userId }, { opponent: userId }],
  };

  if (filter === "wins") {
    baseQuery.winnerId = userId;
  } else if (filter === "draws") {
    baseQuery.result = "draw";
  } else if (filter === "losses") {
    baseQuery.result = { $in: ["challenger_win", "opponent_win"] };
    baseQuery.winnerId = { $ne: userId };
  }

  const [total, battles] = await Promise.all([
    Battle.countDocuments(baseQuery),
    Battle.find(baseQuery)
      .sort({ finalizedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate("challenger", PUBLIC_PLAYER_FIELDS)
      .populate("opponent", PUBLIC_PLAYER_FIELDS)
      .lean(),
  ]);

  const items = battles.map((b) => {
    const isChallenger = String(b.challenger?._id) === String(userId);
    const myState = isChallenger ? b.challengerState : b.opponentState;
    const oppState = isChallenger ? b.opponentState : b.challengerState;
    const oppUser = isChallenger ? b.opponent : b.challenger;

    let outcome = "draw";
    if (b.result !== "draw" && b.winnerId) {
      outcome = String(b.winnerId) === String(userId) ? "win" : "loss";
    }

    const isTerm = b.battleMode === "terminal_battle";
    return {
      id: String(b._id),
      battleMode: b.battleMode,
      outcome,
      myScore: isTerm ? (myState?.score ?? 0) : normalizeDisplayScore(myState),
      opponentScore: isTerm ? (oppState?.score ?? 0) : normalizeDisplayScore(oppState),
      maxScore: isTerm ? 100 : 10,
      challengeTitle: isTerm ? b.challenge?.title || "Terminal Challenge" : null,
      challengeCategory: isTerm ? b.challenge?.category || "Linux" : null,
      xpAwarded: myState?.xpAwarded ?? 0,
      ratingDelta: myState?.ratingDelta ?? 0,
      ratingAfter: myState?.ratingAfter ?? null,
      eligibleModules: b.eligibleModules,
      finalizedAt: b.finalizedAt || b.updatedAt,
      opponent: oppUser
        ? {
            id: String(oppUser._id),
            name: oppUser.name,
            username: oppUser.username || null,
            avatar: oppUser.avatar || "",
          }
        : null,
    };
  });

  return {
    battles: items,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: total > 0 ? Math.ceil(total / safeLimit) : 0,
    },
  };
}

module.exports = {
  INVITATION_TTL_MS,
  BATTLE_DURATION_SECONDS,
  TERMINAL_BATTLE_DURATION_SECONDS,
  POINTS_PER_CORRECT,
  createInvitation,
  listPendingInvitations,
  respondToInvitation,
  cancelInvitation,
  submitAnswer,
  executeTerminalBattleCommand,
  resetTerminalBattleSession,
  finalizeBattleIfReady,
  getBattleStateForUser,
  getBattleHistory,
  expireStaleInvitations,
};
