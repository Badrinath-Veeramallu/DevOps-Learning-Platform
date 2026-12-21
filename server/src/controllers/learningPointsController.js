const { LearningPointTransaction } = require("../models/LearningPointTransaction");
const {
  getWallet,
  getRulesPayload,
  serializeTransaction,
} = require("../services/learningPointsService");

function parsePagination(query, defaultLimit = 20) {
  const page = Math.max(1, parseInt(query?.page, 10) || 1);
  const limit = Math.min(Math.max(1, parseInt(query?.limit, 10) || defaultLimit), 50);
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

/**
 * GET /api/learning-points/wallet
 * Returns the authenticated user's Learning Points wallet and server-authoritative rules/prices.
 */
async function getLearningPointsWallet(req, res) {
  try {
    const wallet = await getWallet(req.user._id);
    if (!wallet) {
      return res.status(404).json({ success: false, message: "User not found." });
    }
    return res.status(200).json({
      success: true,
      wallet,
      rules: getRulesPayload(),
    });
  } catch (err) {
    console.error("[LP] getLearningPointsWallet error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to load Learning Points wallet.",
    });
  }
}

/**
 * GET /api/learning-points/history?page=&limit=&type=earned|spent
 * Returns paginated Learning Points transactions for the authenticated user.
 */
async function getLearningPointsHistory(req, res) {
  try {
    const { page, limit, skip } = parsePagination(req.query, 20);
    const filter = { userId: req.user._id };
    if (req.query?.type === "earned" || req.query?.type === "spent") {
      filter.type = req.query.type;
    }

    const [transactions, total, wallet] = await Promise.all([
      LearningPointTransaction.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      LearningPointTransaction.countDocuments(filter),
      getWallet(req.user._id),
    ]);

    return res.status(200).json({
      success: true,
      wallet,
      transactions: transactions.map(serializeTransaction),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (err) {
    console.error("[LP] getLearningPointsHistory error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to load Learning Points history.",
    });
  }
}

module.exports = {
  getLearningPointsWallet,
  getLearningPointsHistory,
};
