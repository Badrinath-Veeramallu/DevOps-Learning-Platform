const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const {
  getLearningPointsWallet,
  getLearningPointsHistory,
} = require("../controllers/learningPointsController");

const router = express.Router();

router.use(protect);

router.get("/wallet", getLearningPointsWallet);
router.get("/history", getLearningPointsHistory);

module.exports = router;
