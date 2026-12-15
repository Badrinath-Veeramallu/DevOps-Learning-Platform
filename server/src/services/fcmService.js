const fs = require("fs");
const path = require("path");
const DeviceToken = require("../models/DeviceToken");

let adminSdk = null;
let firebaseApp = null;
let initAttempted = false;
let initError = null;

const INVALID_TOKEN_CODES = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
  "messaging/mismatched-credential",
]);

function getAdminSdk() {
  if (!adminSdk) {
    adminSdk = require("firebase-admin");
  }
  return adminSdk;
}

/**
 * Lazily initializes Firebase Admin SDK from environment configuration.
 * Never throws on missing credentials so tests and unconfigured dev environments stay safe.
 */
function ensureFirebaseInitialized() {
  if (firebaseApp) {
    return { ready: true, app: firebaseApp };
  }
  if (initAttempted && initError) {
    return { ready: false, error: initError };
  }
  initAttempted = true;

  try {
    const admin = getAdminSdk();
    if (admin.apps && admin.apps.length > 0) {
      firebaseApp = admin.apps[0];
      return { ready: true, app: firebaseApp };
    }

    let credential = null;

    if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
      const parsed = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
      credential = admin.cert(parsed);
    } else if (process.env.FIREBASE_SERVICE_ACCOUNT_PATH) {
      const resolved = path.resolve(process.env.FIREBASE_SERVICE_ACCOUNT_PATH);
      if (fs.existsSync(resolved)) {
        const parsed = JSON.parse(fs.readFileSync(resolved, "utf8"));
        credential = admin.cert(parsed);
      }
    } else if (
      process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY
    ) {
      credential = admin.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
      });
    } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      credential = admin.applicationDefault();
    }

    if (!credential) {
      initError =
        "Firebase Admin credentials are not configured (set FIREBASE_SERVICE_ACCOUNT_JSON, FIREBASE_SERVICE_ACCOUNT_PATH, or FIREBASE_PROJECT_ID/CLIENT_EMAIL/PRIVATE_KEY).";
      return { ready: false, error: initError };
    }

    firebaseApp = admin.initializeApp({ credential });
    return { ready: true, app: firebaseApp };
  } catch (err) {
    initError = err.message || "Failed to initialize Firebase Admin SDK";
    console.error("[FCM] Initialization error:", initError);
    return { ready: false, error: initError };
  }
}

function getFcmStatus() {
  const status = ensureFirebaseInitialized();
  return {
    configured: status.ready,
    error: status.ready ? null : status.error,
  };
}

/**
 * Sends a push notification to all active registered FCM tokens for a user.
 * Automatically deactivates expired/invalid tokens returned by FCM.
 */
async function sendToUserDevices(userId, { title, body, data = {} }) {
  const tokensDocs = await DeviceToken.find({
    userId,
    isActive: true,
  }).lean();

  if (!tokensDocs || tokensDocs.length === 0) {
    return {
      ok: false,
      reason: "no_registered_devices",
      deviceCount: 0,
      successCount: 0,
      failureCount: 0,
      invalidatedTokens: [],
    };
  }

  const fb = ensureFirebaseInitialized();
  if (!fb.ready) {
    return {
      ok: false,
      reason: "firebase_not_configured",
      error: fb.error,
      deviceCount: tokensDocs.length,
      successCount: 0,
      failureCount: 0,
      invalidatedTokens: [],
    };
  }

  const admin = getAdminSdk();
  const stringData = {};
  for (const [k, v] of Object.entries(data || {})) {
    if (v !== undefined && v !== null) {
      stringData[k] = String(v);
    }
  }

  const uniqueTokens = [...new Set(tokensDocs.map((d) => d.token).filter(Boolean))];
  const message = {
    tokens: uniqueTokens,
    notification: {
      title,
      body,
    },
    data: stringData,
    android: {
      priority: "high",
      notification: {
        channelId: "devops_learning_notifications",
        clickAction: "FLUTTER_NOTIFICATION_CLICK",
      },
    },
    apns: {
      payload: {
        aps: {
          sound: "default",
        },
      },
    },
  };

  const response = await admin.messaging(fb.app).sendEachForMulticast(message);
  const invalidatedTokens = [];
  const errors = [];

  response.responses.forEach((resp, idx) => {
    if (!resp.success) {
      const code = resp.error?.code || "unknown";
      const msg = resp.error?.message || "Unknown FCM error";
      errors.push({ tokenIndex: idx, code, message: msg });
      if (INVALID_TOKEN_CODES.has(code)) {
        invalidatedTokens.push({ token: uniqueTokens[idx], code });
      }
    }
  });

  if (invalidatedTokens.length > 0) {
    const now = new Date();
    await Promise.all(
      invalidatedTokens.map(({ token, code }) =>
        DeviceToken.updateOne(
          { token },
          {
            $set: {
              isActive: false,
              invalidatedAt: now,
              invalidationReason: code,
            },
          }
        )
      )
    );
  }

  return {
    ok: response.successCount > 0,
    reason: response.successCount > 0 ? "delivered" : "delivery_failed",
    deviceCount: uniqueTokens.length,
    successCount: response.successCount,
    failureCount: response.failureCount,
    invalidatedTokens: invalidatedTokens.map((x) => x.token),
    errors,
  };
}

/**
 * Allows injecting a mock sender during automated tests.
 */
function __resetForTests() {
  firebaseApp = null;
  initAttempted = false;
  initError = null;
}

module.exports = {
  ensureFirebaseInitialized,
  getFcmStatus,
  sendToUserDevices,
  INVALID_TOKEN_CODES,
  __resetForTests,
};
