const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const {
  getArenaDashboard,
  getArenaLeaderboard,
  getArenaActivityFeed,
  getArenaProfile,
  getArenaAchievements,
  getXpHistory,
} = require("../controllers/arenaController");

router.use(protect);

router.get("/dashboard", getArenaDashboard);
router.get("/leaderboard", getArenaLeaderboard);
router.get("/activity", getArenaActivityFeed);
router.get("/profile/:userId", getArenaProfile);
router.get("/achievements", getArenaAchievements);
router.get("/xp-history", getXpHistory);

module.exports = router;
