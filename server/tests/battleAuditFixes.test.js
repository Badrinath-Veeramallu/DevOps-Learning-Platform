/**
 * Standalone Mocked Regression Suite for Battle Arena & Friends Audit Fixes
 *
 * Tests without requiring external MongoDB DNS:
 * 1. `@username` leading-prefix normalization in friends search & request lookup
 * 2. Concurrent final-question `completedAt` immutability in battleEngineService
 * 3. Active vs Completed `getBattleStateForUser` answer key redaction & `+1` scoring
 */

process.env.JWT_SECRET = process.env.JWT_SECRET || "battle-audit-test-secret";

const assert = require("assert");
const mongoose = require("mongoose");

const User = require("../src/models/User");
const Friendship = require("../src/models/Friendship");
const Block = require("../src/models/Block");
const { Battle } = require("../src/models/Battle");
const BattleSubmission = require("../src/models/BattleSubmission");
const BattleRating = require("../src/models/BattleRating");
const friendsController = require("../src/controllers/friendsController");
const battleEngineService = require("../src/services/battle/battleEngineService");

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

async function runTests() {
  console.log("=== RUNNING BATTLE AUDIT MOCKED TESTS ===");

  const origBlockFind = Block.find;
  const origUserCount = User.countDocuments;
  const origUserFind = User.find;
  const origUserFindById = User.findById;
  const origFriendshipFind = Friendship.find;
  const origBattleFindById = Battle.findById;
  const origBattleFindOneAndUpdate = Battle.findOneAndUpdate;
  const origSubmissionCreate = BattleSubmission.create;
  const origSubmissionFind = BattleSubmission.find;
  const origRatingFindOne = BattleRating.findOne;
  const origRatingFindOneAndUpdate = BattleRating.findOneAndUpdate;
  const origRatingCreate = BattleRating.create;

  try {
    // ------------------------------------------------------------------
    // TEST 1: `@username` stripping in friendsController.searchUsers
    // ------------------------------------------------------------------
    const currentUserId = new mongoose.Types.ObjectId();
    const targetUserId = new mongoose.Types.ObjectId();
    let capturedFilter = null;

    Block.find = () => ({ select: () => ({ lean: async () => [] }) });
    User.countDocuments = async (filter) => {
      capturedFilter = filter;
      return 1;
    };
    User.find = (filter) => {
      capturedFilter = filter;
      return {
        select: () => ({
          sort: () => ({
            skip: () => ({
              limit: () => ({
                lean: async () => [
                  {
                    _id: targetUserId,
                    name: "AliceOps",
                    username: "alice_ops",
                    friendId: "DEV-ALICE1",
                    avatar: "",
                    bio: "K8s fan",
                  },
                ],
              }),
            }),
          }),
        }),
      };
    };
    Friendship.find = () => ({ lean: async () => [] });

    // Query with leading '@' (should strip '@' before building regex!)
    const reqSearch = {
      user: { _id: currentUserId },
      query: { q: "@alice_ops", page: "1", limit: "12" },
    };
    const resSearch = createMockRes();
    await friendsController.searchUsers(reqSearch, resSearch);

    assert.strictEqual(resSearch.statusCode, 200);
    assert.strictEqual(resSearch.body.results.length, 1);
    assert.strictEqual(resSearch.body.results[0].username, "alice_ops");
    const usernameClause = capturedFilter.$or.find((c) => c.username);
    assert(usernameClause, "Expected username filter clause");
    assert.strictEqual(
      usernameClause.username.$regex,
      "alice_ops",
      "Expected leading @ stripped from username search regex"
    );

    // Single character after '@' (i.e. '@a') must return empty without hitting DB regex
    const reqTooShort = {
      user: { _id: currentUserId },
      query: { q: "@a" },
    };
    const resTooShort = createMockRes();
    await friendsController.searchUsers(reqTooShort, resTooShort);
    assert.strictEqual(resTooShort.statusCode, 200);
    assert.deepStrictEqual(resTooShort.body.results, []);
    console.log("[PASS] 1. @username search prefix stripping validated");

    // ------------------------------------------------------------------
    // TEST 2: Concurrent 10th answer preserves initial completedAt
    // ------------------------------------------------------------------
    const challengerId = new mongoose.Types.ObjectId();
    const opponentId = new mongoose.Types.ObjectId();
    const battleId = new mongoose.Types.ObjectId();
    const existingCompletedAt = new Date("2026-12-18T10:00:05.000Z");

    const fakeBattle = {
      _id: battleId,
      battleMode: "quick_battle",
      invitationStatus: "accepted",
      battleStatus: "active",
      durationSeconds: 90,
      startTime: new Date("2026-12-18T10:00:00.000Z"),
      deadline: new Date(Date.now() + 60000),
      challenger: challengerId,
      opponent: opponentId,
      eligibleModules: ["git"],
      isGeneralDevOpsFallback: false,
      questions: [
        {
          questionId: "q10",
          moduleId: "git",
          difficulty: "easy",
          question: "Which command shows git history?",
          options: ["git log", "git rm", "git clean", "git tag"],
          correctOption: 0,
          explanation: "git log shows commits.",
        },
      ],
      challengerState: {
        score: 0,
        correctCount: 0,
        incorrectCount: 0,
        unansweredCount: 1,
        answeredCount: 0,
        timeTakenMs: 0,
        completedAt: existingCompletedAt,
      },
      opponentState: {
        score: 0,
        correctCount: 0,
        incorrectCount: 0,
        unansweredCount: 1,
        answeredCount: 0,
        timeTakenMs: 0,
        completedAt: null,
      },
    };

    const recordedQueries = [];
    Battle.findById = () => ({
      select: () => ({ lean: async () => fakeBattle }),
      lean: async () => fakeBattle,
    });
    BattleSubmission.create = async (doc) => doc;
    Battle.findOneAndUpdate = (query, update) => {
      recordedQueries.push({ query, update });
      return {
        lean: async () => ({
          ...fakeBattle,
          challengerState: {
            ...fakeBattle.challengerState,
            score: 1,
            correctCount: 1,
            answeredCount: 1,
            unansweredCount: 0,
          },
        }),
      };
    };

    const submitRes = await battleEngineService.submitAnswer(
      String(battleId),
      String(challengerId),
      "q10",
      0
    );

    assert.strictEqual(submitRes.accepted, true);
    assert.strictEqual(submitRes.currentScore, 1);
    // Because completedAt was already set in updatedState, second update should NOT overwrite completedAt
    assert.strictEqual(recordedQueries.length, 2);
    assert.strictEqual(
      recordedQueries[1].update.$set["challengerState.completedAt"],
      undefined,
      "Must not overwrite existing completedAt on concurrent completion"
    );
    console.log("[PASS] 2. Concurrent final-question completedAt guard validated");

    // ------------------------------------------------------------------
    // TEST 3: Redaction during active match & reveal after completion
    // ------------------------------------------------------------------
    User.findById = (id) => ({
      select: () => ({
        lean: async () =>
          String(id) === String(challengerId)
            ? { _id: challengerId, name: "C", username: "challenger" }
            : { _id: opponentId, name: "O", username: "opponent" },
      }),
    });
    BattleRating.findOne = () => ({
      lean: async () => ({ currentRating: 1000, wins: 0, losses: 0, draws: 0 }),
    });
    BattleRating.findOneAndUpdate = async () => ({ currentRating: 1000 });
    BattleRating.create = async () => ({ currentRating: 1000 });
    BattleSubmission.find = () => ({ lean: async () => [] });

    Battle.findById = () => ({
      select: () => ({ lean: async () => ({ ...fakeBattle, battleStatus: "active" }) }),
      lean: async () => ({ ...fakeBattle, battleStatus: "active" }),
    });
    const activeState = await battleEngineService.getBattleStateForUser(
      String(battleId),
      String(challengerId)
    );
    assert.strictEqual(activeState.questions[0].correctOption, undefined);
    assert.strictEqual(activeState.questions[0].explanation, undefined);

    Battle.findById = () => ({
      select: () => ({
        lean: async () => ({
          ...fakeBattle,
          battleStatus: "completed",
          result: "challenger_win",
        }),
      }),
      lean: async () => ({
        ...fakeBattle,
        battleStatus: "completed",
        result: "challenger_win",
      }),
    });
    const completedState = await battleEngineService.getBattleStateForUser(
      String(battleId),
      String(challengerId)
    );
    assert.strictEqual(completedState.questions[0].correctOption, 0);
    assert.strictEqual(
      completedState.questions[0].explanation,
      "git log shows commits."
    );
    console.log("[PASS] 3. Active vs Completed question redaction validated");

    console.log("=== ALL BATTLE AUDIT MOCKED TESTS PASSED ===");
  } finally {
    Block.find = origBlockFind;
    User.countDocuments = origUserCount;
    User.find = origUserFind;
    User.findById = origUserFindById;
    Friendship.find = origFriendshipFind;
    Battle.findById = origBattleFindById;
    Battle.findOneAndUpdate = origBattleFindOneAndUpdate;
    BattleSubmission.create = origSubmissionCreate;
    BattleSubmission.find = origSubmissionFind;
    BattleRating.findOne = origRatingFindOne;
    BattleRating.findOneAndUpdate = origRatingFindOneAndUpdate;
    BattleRating.create = origRatingCreate;
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
