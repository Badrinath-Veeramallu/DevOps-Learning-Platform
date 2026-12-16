const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const {
  registerDeviceToken,
  unregisterDeviceToken,
  getPreferences,
  updatePreferences,
  resetPreferences,
  getHistory,
  markNotificationRead,
  requireDeveloperTester,
  getDeveloperTestState,
  triggerDeveloperTestSend,
  simulateDeveloperScenario,
  clearDeveloperTestState,
} = require("../controllers/notificationController");

// Device FCM token management
router.post("/devices/register", protect, registerDeviceToken);
router.post("/devices/unregister", protect, unregisterDeviceToken);
router.delete("/devices/:token", protect, unregisterDeviceToken);

// Notification preferences
router.get("/preferences", protect, getPreferences);
router.put("/preferences", protect, updatePreferences);
router.post("/preferences/reset", protect, resetPreferences);

// Notification delivery history
router.get("/history", protect, getHistory);
router.patch("/history/:recordId/read", protect, markNotificationRead);

// Developer Notification Testing Mode (authorized dev/test accounts only)
router.get("/dev/state", protect, requireDeveloperTester, getDeveloperTestState);
router.post("/dev/test-send", protect, requireDeveloperTester, triggerDeveloperTestSend);
router.post("/dev/simulate", protect, requireDeveloperTester, simulateDeveloperScenario);
router.delete("/dev/state", protect, requireDeveloperTester, clearDeveloperTestState);

module.exports = router;
