const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { createRateLimiter } = require("../middleware/rateLimiter");
const {
  searchUsers,
  getMyFriends,
  sendFriendRequest,
  getReceivedRequests,
  getSentRequests,
  acceptFriendRequest,
  rejectFriendRequest,
  cancelFriendRequest,
  removeFriend,
  blockUser,
  unblockUser,
  getBlockedUsers,
  getPublicProfile,
} = require("../controllers/friendsController");

const searchLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 40,
  message: "Too many search requests. Please slow down.",
  keyGenerator: (req) => String(req.user?._id || req.ip),
});

const requestLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: "Too many friend requests sent. Please try again later.",
  keyGenerator: (req) => String(req.user?._id || req.ip),
});

router.use(protect);

// Search & public profile
router.get("/search", searchLimiter, searchUsers);
router.get("/users/:identifier", getPublicProfile);

// Accepted friends list
router.get("/me", getMyFriends);

// Friend requests
router.post("/requests", requestLimiter, sendFriendRequest);
router.get("/requests/received", getReceivedRequests);
router.get("/requests/sent", getSentRequests);
router.patch("/requests/:id/accept", acceptFriendRequest);
router.patch("/requests/:id/reject", rejectFriendRequest);
router.delete("/requests/:id", cancelFriendRequest);

// Blocking
router.get("/blocked", getBlockedUsers);
router.post("/block/:userId", blockUser);
router.delete("/block/:userId", unblockUser);

// Remove accepted friend (kept after static routes so /blocked and /requests don't collide)
router.delete("/:userId", removeFriend);

module.exports = router;
