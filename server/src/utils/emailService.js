
const nodemailer = require("nodemailer");

// In-memory mock storage used exclusively by automated tests.
let mockSentEmails = [];

function resetMockEmails() {
  mockSentEmails = [];
}

function getMockEmails() {
  return [...mockSentEmails];
}

/**
 * Check Brevo SMTP configuration.
 */
function getSmtpStatus() {
  const host =
    process.env.BREVO_SMTP_HOST?.trim() || "smtp-relay.brevo.com";
  const port = process.env.BREVO_SMTP_PORT?.trim() || "2525";
  const user = process.env.BREVO_SMTP_LOGIN?.trim();
  const pass = process.env.BREVO_SMTP_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();

  const missing = [];

  if (!user) missing.push("BREVO_SMTP_LOGIN");
  if (!pass) missing.push("BREVO_SMTP_KEY");
  if (!from) missing.push("EMAIL_FROM");

  return {
    isConfigured: missing.length === 0,
    missing,
    host,
    port: parseInt(port, 10),
    hasUser: Boolean(user),
    hasPass: Boolean(pass),
    hasFrom: Boolean(from),
  };
}

/**
 * Create Brevo SMTP transporter.
 * Preserve mock behavior for automated tests.
 */
function getTransporter() {
  if (process.env.NODE_ENV === "test") {
    return {
      sendMail: async (mailOptions) => {
        mockSentEmails.push({
          to: mailOptions.to,
          subject: mailOptions.subject,
          text: mailOptions.text,
          html: mailOptions.html,
          timestamp: new Date(),
        });

        return {
          messageId: `mock-${Date.now()}`,
          accepted: [mailOptions.to],
          rejected: [],
        };
      },
      verify: async () => true,
    };
  }

  const status = getSmtpStatus();

  if (!status.isConfigured) {
    const error = new Error(
      `Brevo SMTP is not configured. Missing variables: ${status.missing.join(", ")}`
    );

    error.code = "SMTP_NOT_CONFIGURED";
    error.missing = status.missing;

    throw error;
  }

  const transportOptions = {
    host: status.host,
    port: status.port,
    secure: status.port === 465,
    auth: {
      user: process.env.BREVO_SMTP_LOGIN.trim(),
      pass: process.env.BREVO_SMTP_KEY.trim(),
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  };

  if (status.port === 587 || status.port === 2525) {
    transportOptions.requireTLS = true;
  }

  return nodemailer.createTransport(transportOptions);
}

/**
 * Verify the Brevo SMTP connection.
 */
async function verifySmtpConnection() {
  const status = getSmtpStatus();

  if (!status.isConfigured) {
    return {
      success: false,
      code: "SMTP_NOT_CONFIGURED",
      message: `Brevo SMTP configuration incomplete. Missing: ${status.missing.join(", ")}`,
      missing: status.missing,
    };
  }

  try {
    const transporter = getTransporter();
    await transporter.verify();

    return {
      success: true,
      message: `Successfully connected to Brevo SMTP (${status.host}:${status.port}).`,
    };
  } catch (err) {
    let message = err.message || "Failed to connect to Brevo SMTP server";

    if (err.code === "EAUTH") {
      message =
        "Brevo SMTP authentication failed. Check your SMTP login and SMTP key.";
    } else if (
      err.code === "ESOCKET" ||
      err.code === "ETIMEDOUT" ||
      err.code === "ECONNECTION"
    ) {
      message = `Connection failed connecting to Brevo SMTP at ${status.host}:${status.port}.`;
    }

    return {
      success: false,
      code: err.code || "SMTP_CONNECTION_ERROR",
      message,
    };
  }
}


/**
 * Generate the existing verification email template.
 */
function buildOtpEmailTemplate(otp) {
  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your Verification Code - DevOps Learning Platform</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #090d16; color: #f8fafc;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #090d16; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 520px; background-color: #0f172a; border: 1px solid #1e293b; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.6);">
          <tr>
            <td style="background: linear-gradient(135deg, #82535D 0%, #60343D 100%); padding: 32px 30px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 700; letter-spacing: -0.5px;">DevOps Learning Platform</h1>
              <p style="margin: 8px 0 0 0; color: #e7d4d7; font-size: 14px;">Master CI/CD, Kubernetes, and Cloud Architecture</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 36px 32px;">
              <h2 style="margin: 0 0 16px 0; color: #f8fafc; font-size: 20px; font-weight: 600;">Confirm your email address</h2>
              <p style="margin: 0 0 24px 0; color: #94a3b8; font-size: 15px; line-height: 1.6;">
                Thank you for creating an account. Please use the following 6-digit confirmation code to complete your registration:
              </p>
              <div style="background-color: #1e293b; border: 1.5px solid #60343d; border-radius: 12px; padding: 24px; text-align: center; margin-bottom: 24px;">
                <div style="font-family: 'Courier New', Courier, monospace; font-size: 38px; font-weight: 700; letter-spacing: 12px; color: #e7d4d7; text-shadow: 0 0 14px rgba(184, 138, 145, 0.4);">
                  ${otp}
                </div>
                <div style="margin-top: 10px; color: #94a3b8; font-size: 13px;">
                  This code expires in <strong style="color: #f8fafc;">5 minutes</strong>
                </div>
              </div>
              <div style="border-left: 3px solid #82535d; padding-left: 14px; margin-bottom: 24px;">
                <p style="margin: 0; color: #94a3b8; font-size: 13px; line-height: 1.5;">
                  <strong style="color: #b88a91;">Security Notice:</strong> Never share this verification code with anyone. Platform support will never request your code. If you did not request this registration, please disregard this email.
                </p>
              </div>
              <p style="margin: 0; color: #64748b; font-size: 12px; line-height: 1.5; border-top: 1px solid #1e293b; padding-top: 20px;">
                Automated security notification from DevOps Learning Platform.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();

  const text = `
DevOps Learning Platform - Email Verification

Your 6-digit verification code is: ${otp}

This code will expire in 5 minutes.

Security Notice: Never share this code with anyone. Platform administrators will never ask for your verification code.

If you did not attempt to register on the DevOps Learning Platform, please disregard this email.
  `.trim();

  return { html, text };
}

/**
 * Send OTP email through Brevo SMTP.
 */
async function sendOtpEmail(recipientEmail, otp) {
  const { html, text } = buildOtpEmailTemplate(otp);

  const mailOptions = {
    from:
      process.env.EMAIL_FROM ||
      "DevOps Learning Platform",
    to: recipientEmail,
    subject: "Your Verification Code - DevOps Learning Platform",
    text,
    html,
  };

  // Preserve existing mock behavior in automated tests.
  if (process.env.NODE_ENV === "test") {
    const transporter = getTransporter();
    return transporter.sendMail(mailOptions);
  }

  const transporter = getTransporter();

  return transporter.sendMail(mailOptions);
}


/**
 * Send a private APK invitation through Brevo SMTP.
 * The email link opens a confirmation page; it does not redeem the token.
 */
async function sendApkInvitationEmail(
  recipientEmail,
  token,
  expiresAt,
  apkVersion
) {
  if (!recipientEmail || !token || !expiresAt || !apkVersion) {
    throw new Error("Recipient, invitation token, expiry, and APK version are required.");
  }

  const baseUrl = process.env.APK_INVITATION_BASE_URL?.trim();

  if (!baseUrl) {
    const error = new Error("APK_INVITATION_BASE_URL is not configured.");
    error.code = "APK_INVITATION_URL_NOT_CONFIGURED";
    throw error;
  }

  let invitationUrl;

  try {
    invitationUrl = new URL(baseUrl);

    if (!["https:", "http:"].includes(invitationUrl.protocol)) {
      throw new Error("Unsupported URL protocol.");
    }

    if (
      process.env.NODE_ENV === "production" &&
      invitationUrl.protocol !== "https:"
    ) {
      throw new Error("Production APK invitation URLs must use HTTPS.");
    }
  } catch {
    const error = new Error("APK_INVITATION_BASE_URL must be a valid HTTP(S) URL.");
    error.code = "INVALID_APK_INVITATION_URL";
    throw error;
  }

  invitationUrl.searchParams.set("token", token);

  const safeVersion = String(apkVersion).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);

  const expiryText = new Date(expiresAt).toUTCString();
  const downloadPageUrl = invitationUrl.toString();

  const text = `
LearnOps - Your private Android app invitation

You have been invited to access LearnOps Android app version ${apkVersion}.

Open this link to review your invitation and continue:
${downloadPageUrl}

This invitation expires at ${expiryText}.

The invitation is for your email address only. Do not forward this link.
If you did not expect this invitation, you can ignore this email.

LearnOps
  `.trim();

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your LearnOps app invitation</title>
</head>
<body style="margin:0;padding:0;background:#f4f1f2;font-family:Arial,Helvetica,sans-serif;color:#30232a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:36px 16px;background:#f4f1f2;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#ffffff;border-radius:14px;overflow:hidden;">
          <tr>
            <td style="background:#60343D;padding:30px;text-align:center;">
              <h1 style="margin:0;color:#ffffff;font-size:25px;">LearnOps</h1>
              <p style="margin:9px 0 0;color:#eadde0;font-size:14px;">Your learning journey starts here</p>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h2 style="margin:0 0 14px;color:#30232a;font-size:21px;">You're invited!</h2>
              <p style="color:#55464a;font-size:15px;line-height:1.7;">
                You have been approved to access the LearnOps Android application.
              </p>
              <p style="color:#55464a;font-size:15px;line-height:1.7;">
                App version: <strong>${safeVersion}</strong>
              </p>
              <p style="margin:28px 0;text-align:center;">
                <a href="${downloadPageUrl}" style="display:inline-block;background:#60343D;color:#ffffff;text-decoration:none;padding:14px 25px;border-radius:8px;font-weight:bold;">
                  Review invitation
                </a>
              </p>
              <p style="color:#76686b;font-size:13px;line-height:1.6;">
                This invitation expires at ${expiryText}. The link is intended only for the invited email address. Do not forward it.
              </p>
              <p style="color:#76686b;font-size:13px;line-height:1.6;">
                For security, opening this email link does not start the download. You must confirm on the invitation page.
              </p>
              <p style="border-top:1px solid #eee4e6;padding-top:18px;color:#94878a;font-size:12px;">
                Automated notification from LearnOps.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();

  const mailOptions = {
    from: process.env.EMAIL_FROM || "LearnOps",
    to: recipientEmail,
    subject: "You're invited to LearnOps Android",
    text,
    html,
  };

  const transporter = getTransporter();
  return transporter.sendMail(mailOptions);
}

module.exports = {
  sendApkInvitationEmail,
  sendOtpEmail,
  getTransporter,
  getSmtpStatus,
  verifySmtpConnection,
  resetMockEmails,
  getMockEmails,
};

