const path = require("path");
const {
  S3Client,
  GetObjectCommand,
  HeadObjectCommand,
} = require("@aws-sdk/client-s3");

const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");

let s3Client;

function getS3Client() {
  if (!s3Client) {
    s3Client = new S3Client({
      region: process.env.AWS_REGION || "ap-south-1",
    });
  }

  return s3Client;
}

function getApkObjectConfig() {
  const bucket = process.env.APK_S3_BUCKET?.trim();
  const key = process.env.APK_S3_KEY?.trim();

  if (!bucket || !key) {
    const error = new Error(
      "APK storage is not configured. Set APK_S3_BUCKET and APK_S3_KEY."
    );
    error.code = "APK_STORAGE_NOT_CONFIGURED";
    throw error;
  }

  return { bucket, key };
}

function getUrlExpirySeconds() {
  const configured = Number(
    process.env.APK_DOWNLOAD_URL_TTL_SECONDS || 60
  );

  if (!Number.isInteger(configured) || configured < 1 || configured > 300) {
    throw new Error(
      "APK_DOWNLOAD_URL_TTL_SECONDS must be an integer between 1 and 300."
    );
  }

  return configured;
}

function resolveApkVersion() {
  const explicit = String(process.env.APK_VERSION || "").trim();
  if (explicit) return explicit;
  const key = String(process.env.APK_S3_KEY || "").trim();
  const match = key.match(/(?:^|\/)(\d+\.\d+\.\d+(?:[-+][\w.]+)?)(?:\/|$)/);
  return match ? match[1] : "1.0.0";
}

function resolveApkFilename() {
  const key = String(process.env.APK_S3_KEY || "").trim();
  const baseName = key ? path.posix.basename(key) : "";
  const candidate = baseName.toLowerCase().endsWith(".apk")
    ? baseName
    : `learnops-${resolveApkVersion()}.apk`;
  const sanitized = candidate.replace(/[^A-Za-z0-9._-]/g, "");
  return sanitized.toLowerCase().endsWith(".apk")
    ? sanitized
    : `learnops-${resolveApkVersion().replace(/[^A-Za-z0-9._-]/g, "")}.apk`;
}

/**
 * Checks that the configured private APK object exists and configuration is valid.
 */
async function verifyApkObject() {
  const { bucket, key } = getApkObjectConfig();
  getUrlExpirySeconds();

  await getS3Client().send(
    new HeadObjectCommand({
      Bucket: bucket,
      Key: key,
    })
  );

  return { bucket, key, exists: true };
}

/**
 * Creates a short-lived presigned URL for the private APK.
 * The caller must authorize the tester before calling this function.
 */
async function createPresignedApkUrl() {
  const { bucket, key } = getApkObjectConfig();
  const expiresIn = getUrlExpirySeconds();
  const downloadFilename = resolveApkFilename();

  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: key,
    ResponseContentType: "application/vnd.android.package-archive",
    ResponseContentDisposition: `attachment; filename="${downloadFilename}"`,
  });

  const url = await getSignedUrl(getS3Client(), command, {
    expiresIn,
  });

  return {
    url,
    expiresIn,
  };
}

module.exports = {
  createPresignedApkUrl,
  verifyApkObject,
  getApkObjectConfig,
  resolveApkVersion,
  resolveApkFilename,
};
