const BattleRating = require("../../models/BattleRating");

const DEFAULT_RATING = 1000;
const MIN_RATING = 100;
const BASE_K_FACTOR = 32;
const REPEAT_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours anti-farming window

async function getOrCreateRating(userId) {
  let doc = await BattleRating.findOne({ userId });
  if (!doc) {
    try {
      doc = await BattleRating.create({
        userId,
        currentRating: DEFAULT_RATING,
        previousRating: DEFAULT_RATING,
      });
    } catch (err) {
      if (err && err.code === 11000) {
        doc = await BattleRating.findOne({ userId });
      } else {
        throw err;
      }
    }
  }
  return doc;
}

function expectedScore(ratingA, ratingB) {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
}

/**
 * Computes diminishing K-factor if the same two players battle repeatedly within 24h
 * to prevent rating farming.
 */
function getEffectiveKFactor(ratingDocA, ratingDocB, opponentIdForA, opponentIdForB) {
  const cutoff = Date.now() - REPEAT_WINDOW_MS;
  const recentMatchesA = (ratingDocA.history || []).filter(
    (h) =>
      String(h.opponentId) === String(opponentIdForA) &&
      new Date(h.recordedAt).getTime() >= cutoff
  ).length;
  const recentMatchesB = (ratingDocB.history || []).filter(
    (h) =>
      String(h.opponentId) === String(opponentIdForB) &&
      new Date(h.recordedAt).getTime() >= cutoff
  ).length;
  const repeatCount = Math.max(recentMatchesA, recentMatchesB);

  if (repeatCount >= 5) return 0; // Cap repeated farming after 5 matches/24h
  if (repeatCount >= 3) return 8;
  if (repeatCount >= 2) return 16;
  return BASE_K_FACTOR;
}

/**
 * Applies Elo rating update for a finalized 1v1 battle.
 * Idempotent: skips if battleId is already recorded in ratingDoc.history.
 */
async function applyBattleEloRatings({ battleId, challengerId, opponentId, result }) {
  const [rChallenger, rOpponent] = await Promise.all([
    getOrCreateRating(challengerId),
    getOrCreateRating(opponentId),
  ]);

  const alreadyRecordedC = (rChallenger.history || []).some(
    (h) => String(h.battleId) === String(battleId)
  );
  const alreadyRecordedO = (rOpponent.history || []).some(
    (h) => String(h.battleId) === String(battleId)
  );

  if (alreadyRecordedC && alreadyRecordedO) {
    return {
      challenger: {
        before: rChallenger.previousRating,
        after: rChallenger.currentRating,
        delta: 0,
      },
      opponent: {
        before: rOpponent.previousRating,
        after: rOpponent.currentRating,
        delta: 0,
      },
    };
  }

  const ratingC = rChallenger.currentRating;
  const ratingO = rOpponent.currentRating;
  const kFactor = getEffectiveKFactor(rChallenger, rOpponent, opponentId, challengerId);

  let actualC = 0.5;
  let actualO = 0.5;
  let resLabelC = "draw";
  let resLabelO = "draw";

  if (result === "challenger_win") {
    actualC = 1;
    actualO = 0;
    resLabelC = "win";
    resLabelO = "loss";
  } else if (result === "opponent_win") {
    actualC = 0;
    actualO = 1;
    resLabelC = "loss";
    resLabelO = "win";
  }

  const expC = expectedScore(ratingC, ratingO);
  const expO = expectedScore(ratingO, ratingC);

  let deltaC = Math.round(kFactor * (actualC - expC));
  let deltaO = Math.round(kFactor * (actualO - expO));

  // Guarantee winner gains >= +1 and loser loses >= 1 when kFactor > 0
  if (kFactor > 0 && result === "challenger_win") {
    if (deltaC <= 0) deltaC = 1;
    if (deltaO >= 0) deltaO = -1;
  } else if (kFactor > 0 && result === "opponent_win") {
    if (deltaO <= 0) deltaO = 1;
    if (deltaC >= 0) deltaC = -1;
  }

  const nextC = Math.max(MIN_RATING, ratingC + deltaC);
  const nextO = Math.max(MIN_RATING, ratingO + deltaO);
  const appliedDeltaC = nextC - ratingC;
  const appliedDeltaO = nextO - ratingO;

  if (!alreadyRecordedC) {
    rChallenger.previousRating = ratingC;
    rChallenger.currentRating = nextC;
    rChallenger.matchesPlayed += 1;
    if (resLabelC === "win") rChallenger.wins += 1;
    else if (resLabelC === "loss") rChallenger.losses += 1;
    else rChallenger.draws += 1;
    rChallenger.history.push({
      battleId,
      opponentId,
      ratingBefore: ratingC,
      ratingAfter: nextC,
      delta: appliedDeltaC,
      result: resLabelC,
      recordedAt: new Date(),
    });
    if (rChallenger.history.length > 50) {
      rChallenger.history = rChallenger.history.slice(-50);
    }
    await rChallenger.save();
  }

  if (!alreadyRecordedO) {
    rOpponent.previousRating = ratingO;
    rOpponent.currentRating = nextO;
    rOpponent.matchesPlayed += 1;
    if (resLabelO === "win") rOpponent.wins += 1;
    else if (resLabelO === "loss") rOpponent.losses += 1;
    else rOpponent.draws += 1;
    rOpponent.history.push({
      battleId,
      opponentId: challengerId,
      ratingBefore: ratingO,
      ratingAfter: nextO,
      delta: appliedDeltaO,
      result: resLabelO,
      recordedAt: new Date(),
    });
    if (rOpponent.history.length > 50) {
      rOpponent.history = rOpponent.history.slice(-50);
    }
    await rOpponent.save();
  }

  return {
    challenger: { before: ratingC, after: nextC, delta: appliedDeltaC },
    opponent: { before: ratingO, after: nextO, delta: appliedDeltaO },
  };
}

module.exports = {
  DEFAULT_RATING,
  BASE_K_FACTOR,
  getOrCreateRating,
  applyBattleEloRatings,
};
