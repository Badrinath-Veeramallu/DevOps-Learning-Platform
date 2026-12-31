const path = require("path");
const { Readable } = require("stream");
const {
  S3Client,
  GetObjectCommand,
  HeadObjectCommand,
} = require("@aws-sdk/client-s3");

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

  const head = await getS3Client().send(
    new HeadObjectCommand({
      Bucket: bucket,
      Key: key,
    })
  );

  return {
    bucket,
    key,
    exists: true,
    contentLength: Number.isFinite(head?.ContentLength) ? head.ContentLength : null,
    contentType: "application/vnd.android.package-archive",
    filename: resolveApkFilename(),
  };
}

/**
 * Opens a direct readable stream for the private APK object in S3.
 * Callers must authorize the tester and consume single-use credentials first.
 */
async function openApkObjectStream() {
  const { bucket, key } = getApkObjectConfig();
  getUrlExpirySeconds();

  const response = await getS3Client().send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
    })
  );

  let stream = null;
  if (response?.Body && typeof response.Body.pipe === "function") {
    stream = response.Body;
  } else if (response?.Body && typeof response.Body.getReader === "function") {
    stream = Readable.fromWeb(response.Body);
  }

  if (!stream) {
    const error = new Error("Private APK S3 response did not return a readable stream.");
    error.code = "APK_STREAM_INVALID";
    throw error;
  }

  return {
    stream,
    bucket,
    key,
    contentLength: Number.isFinite(response?.ContentLength)
      ? response.ContentLength
      : null,
    contentType: "application/vnd.android.package-archive",
    filename: resolveApkFilename(),
    etag: response?.ETag || null,
  };
}

module.exports = {
  openApkObjectStream,
  verifyApkObject,
  getUrlExpirySeconds,
  getApkObjectConfig,
  resolveApkVersion,
  resolveApkFilename,
};
