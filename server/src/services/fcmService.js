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

const REQUIRED_SERVICE_ACCOUNT_FIELDS = [
  "project_id",
  "client_email",
  "private_key",
];

function getAdminSdk() {
  if (!adminSdk) {
    adminSdk = require("firebase-admin");
  }
  return adminSdk;
}

function hasEnvVar(name) {
  return (
    Object.prototype.hasOwnProperty.call(process.env, name) &&
    process.env[name] !== undefined
  );
}

function failInit(message) {
  initError = message;
  console.error(`[FCM] Initialization error: ${initError}`);
  return { ready: false, error: initError };
}

function validateServiceAccount(parsed, sourceLabel) {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return `Firebase service account from ${sourceLabel} must be a JSON object.`;
  }
  const missingFields = REQUIRED_SERVICE_ACCOUNT_FIELDS.filter(
    (field) =>
      typeof parsed[field] !== "string" || parsed[field].trim().length === 0
  );
  if (missingFields.length > 0) {
    return `Firebase service account from ${sourceLabel} is missing required field(s): ${missingFields.join(", ")}.`;
  }
  return null;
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

    if (hasEnvVar("FIREBASE_SERVICE_ACCOUNT_JSON")) {
      console.log("[FCM] Credential source selected: JSON environment variable");
      const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
      if (typeof rawJson !== "string" || !rawJson.trim()) {
        return failInit("FIREBASE_SERVICE_ACCOUNT_JSON is set but empty.");
      }
      let parsed;
      try {
        parsed = JSON.parse(rawJson);
      } catch (_parseErr) {
        return failInit(
          "FIREBASE_SERVICE_ACCOUNT_JSON is set but contains invalid JSON."
        );
      }
      const validationError = validateServiceAccount(
        parsed,
        "FIREBASE_SERVICE_ACCOUNT_JSON"
      );
      if (validationError) {
        return failInit(validationError);
      }
      credential = admin.cert(parsed);
    } else if (hasEnvVar("FIREBASE_SERVICE_ACCOUNT_PATH")) {
      console.log("[FCM] Credential source selected: Secret file");
      const rawPath = String(process.env.FIREBASE_SERVICE_ACCOUNT_PATH).trim();
      if (!rawPath) {
        return failInit("FIREBASE_SERVICE_ACCOUNT_PATH is set but empty.");
      }
      const resolvedPath = path.resolve(rawPath);
      const exists = fs.existsSync(resolvedPath);
      console.log(
        `[FCM] Service account file exists (${resolvedPath}): ${exists}`
      );
      if (!exists) {
        return failInit(
          `Firebase service account file not found at resolved path: ${resolvedPath}`
        );
      }
      const rawFile = fs.readFileSync(resolvedPath, "utf8");
      if (!rawFile || !rawFile.trim()) {
        return failInit(
          `Firebase service account file is empty at resolved path: ${resolvedPath}`
        );
      }
      let parsed;
      try {
        parsed = JSON.parse(rawFile);
      } catch (_parseErr) {
        return failInit(
          `Firebase service account file at resolved path contains invalid JSON: ${resolvedPath}`
        );
      }
      const validationError = validateServiceAccount(
        parsed,
        `secret file (${resolvedPath})`
      );
      if (validationError) {
        return failInit(validationError);
      }
      credential = admin.cert(parsed);
    } else if (
      process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY
    ) {
      console.log(
        "[FCM] Credential source selected: Individual environment variables"
      );
      credential = admin.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
      });
    } else if (hasEnvVar("GOOGLE_APPLICATION_CREDENTIALS")) {
      console.log(
        "[FCM] Credential source selected: Application default credentials"
      );
      const adcPath = String(
        process.env.GOOGLE_APPLICATION_CREDENTIALS
      ).trim();
      if (!adcPath) {
        return failInit("GOOGLE_APPLICATION_CREDENTIALS is set but empty.");
      }
      credential = admin.applicationDefault();
    } else if (
      hasEnvVar("FIREBASE_PROJECT_ID") ||
      hasEnvVar("FIREBASE_CLIENT_EMAIL") ||
      hasEnvVar("FIREBASE_PRIVATE_KEY")
    ) {
      console.log(
        "[FCM] Credential source selected: Individual environment variables"
      );
      const missingEnvVars = [
        "FIREBASE_PROJECT_ID",
        "FIREBASE_CLIENT_EMAIL",
        "FIREBASE_PRIVATE_KEY",
      ].filter(
        (name) => !process.env[name] || !String(process.env[name]).trim()
      );
      return failInit(
        `Individual Firebase environment variables are incomplete; missing or empty: ${missingEnvVars.join(", ")}.`
      );
    }

    if (!credential) {
      return failInit(
        "Firebase Admin credentials are not configured (set FIREBASE_SERVICE_ACCOUNT_JSON, FIREBASE_SERVICE_ACCOUNT_PATH, FIREBASE_PROJECT_ID/FIREBASE_CLIENT_EMAIL/FIREBASE_PRIVATE_KEY, or GOOGLE_APPLICATION_CREDENTIALS)."
      );
    }

    firebaseApp = admin.initializeApp({ credential });
    console.log("[FCM] Firebase Admin SDK initialized successfully.");
    return { ready: true, app: firebaseApp };
  } catch (err) {
    return failInit(
      (err && err.message) || "Failed to initialize Firebase Admin SDK"
    );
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

  const { getMessaging } = require("firebase-admin/messaging");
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

  const response = await getMessaging(fb.app).sendEachForMulticast(message);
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
