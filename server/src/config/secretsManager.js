const {
  SecretsManagerClient,
  GetSecretValueCommand,
} = require("@aws-sdk/client-secrets-manager");

let loadedOnce = false;

/**
 * Loads JSON key-value secrets from AWS Secrets Manager into process.env
 * when AWS_SECRET_ID or AWS_SECRET_ARN is configured.
 *
 * Explicit environment variables already present in process.env take precedence.
 * No-ops safely in local development and tests where AWS_SECRET_ID is unset.
 */
async function loadSecretsFromAws() {
  if (loadedOnce) return { loaded: false, reason: "already_loaded" };

  const secretId = String(
    process.env.AWS_SECRET_ID || process.env.AWS_SECRET_ARN || ""
  ).trim();
  if (!secretId) {
    return { loaded: false, reason: "not_configured" };
  }

  const region = String(process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "ap-south-1").trim();
  const client = new SecretsManagerClient({ region });
  const response = await client.send(
    new GetSecretValueCommand({ SecretId: secretId })
  );

  if (!response || !response.SecretString) {
    throw new Error(
      `AWS Secrets Manager secret "${secretId}" returned no SecretString payload.`
    );
  }

  const parsed = JSON.parse(response.SecretString);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(
      `AWS Secrets Manager secret "${secretId}" must be a JSON key-value object.`
    );
  }

  let appliedCount = 0;
  for (const [key, val] of Object.entries(parsed)) {
    if (val === undefined || val === null) continue;
    const existing = process.env[key];
    if (existing === undefined || String(existing).trim() === "") {
      process.env[key] = typeof val === "string" ? val : JSON.stringify(val);
      appliedCount += 1;
    }
  }

  loadedOnce = true;
  console.log(
    `[Secrets] Loaded ${appliedCount} configuration entries from AWS Secrets Manager (${region}).`
  );
  return { loaded: true, appliedCount };
}

module.exports = { loadSecretsFromAws };
