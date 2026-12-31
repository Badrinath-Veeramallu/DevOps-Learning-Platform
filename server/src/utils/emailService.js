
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


const DEFAULT_LOGO_URL = "https://learnops.co.in/assets/learnops-logo.png";
const DEFAULT_APP_URL = "https://learnops.co.in";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);
}

function resolveSafeBrandingUrl(rawValue, fallback) {
  try {
    const parsed = new URL(String(rawValue || "").trim());
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    // Fall back to official LearnOps HTTPS URL
  }
  return fallback;
}

/**
 * Generate the LearnOps OTP verification email template.
 */
function buildOtpEmailTemplate(otp) {
  const logoUrl = escapeHtml(
    resolveSafeBrandingUrl(process.env.EMAIL_LOGO_URL, DEFAULT_LOGO_URL)
  );
  const appUrl = escapeHtml(
    resolveSafeBrandingUrl(process.env.APP_BASE_URL, DEFAULT_APP_URL)
  );
  const safeOtp = escapeHtml(otp);

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your Verification Code - LearnOps</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f1f2;color:#30232a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f4f1f2;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e6dcde;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="background-color:#ffffff;border-top:4px solid #60343D;border-bottom:1px solid #eee4e6;padding:20px 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td valign="middle" align="left" style="padding-right:16px;">
                    <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#60343D;">
                      Email Verification
                    </div>
                    <div style="margin-top:4px;font-size:18px;font-weight:700;color:#30232a;line-height:1.3;">
                      Confirm your email address
                    </div>
                  </td>
                  <td valign="middle" align="right" width="144" style="width:144px;">
                    <a href="${appUrl}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-block;">
                      <img src="${logoUrl}" alt="LearnOps" width="136" style="display:block;width:136px;max-width:100%;height:auto;border:0;outline:none;text-decoration:none;" />
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 28px 24px 28px;">
              <p style="margin:0 0 20px 0;color:#55464a;font-size:15px;line-height:1.6;">
                Please use the following 6-digit verification code to continue signing in to <strong>LearnOps</strong>:
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#faf7f8;border:1.5px solid #d9c7cb;border-radius:10px;margin-bottom:22px;">
                <tr>
                  <td align="center" style="padding:22px 16px;">
                    <div style="font-family:'Courier New',Courier,monospace;font-size:36px;font-weight:700;letter-spacing:10px;color:#60343D;">
                      ${safeOtp}
                    </div>
                    <div style="margin-top:10px;color:#76686b;font-size:13px;">
                      This code expires in <strong style="color:#30232a;">5 minutes</strong>
                    </div>
                  </td>
                </tr>
              </table>
              <div style="border-left:3px solid #60343D;padding-left:14px;margin-bottom:20px;">
                <p style="margin:0;color:#55464a;font-size:13px;line-height:1.55;">
                  <strong style="color:#60343D;">Security Notice:</strong> Never share this verification code with anyone. LearnOps administrators will never request your code. If you did not request this email, you can safely disregard it.
                </p>
              </div>
              <p style="margin:0;border-top:1px solid #eee4e6;padding-top:16px;color:#76686b;font-size:12px;line-height:1.5;">
                Automated security notification from LearnOps &middot; <a href="${appUrl}" target="_blank" rel="noopener noreferrer" style="color:#60343D;text-decoration:underline;">${appUrl}</a>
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
LearnOps - Email Verification

Your 6-digit verification code is: ${otp}

This code will expire in 5 minutes.

Security Notice: Never share this code with anyone. LearnOps administrators will never ask for your verification code.

If you did not request this verification code on LearnOps, please disregard this email.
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
      "LearnOps",
    to: recipientEmail,
    subject: "Your Verification Code - LearnOps",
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

  const safeVersion = escapeHtml(apkVersion);
  const logoUrl = escapeHtml(
    resolveSafeBrandingUrl(process.env.EMAIL_LOGO_URL, DEFAULT_LOGO_URL)
  );
  const appUrl = escapeHtml(
    resolveSafeBrandingUrl(process.env.APP_BASE_URL, DEFAULT_APP_URL)
  );
  const rawAppUrl = resolveSafeBrandingUrl(process.env.APP_BASE_URL, DEFAULT_APP_URL);

  const expiryText = new Date(expiresAt).toUTCString();
  const safeExpiryText = escapeHtml(expiryText);
  const downloadPageUrl = invitationUrl.toString();
  const safeDownloadPageUrl = escapeHtml(downloadPageUrl);

  const text = `
LearnOps - You're Invited to LearnOps

Hi,

You have been approved to access LearnOps, your hands-on DevOps learning platform.

Explore guided learning pathways and practice interactive labs on our web platform or Android application.

VISIT LEARNOPS WEB: ${rawAppUrl}
DOWNLOAD ANDROID APK: ${downloadPageUrl}

App version: ${apkVersion}
This invitation expires at ${expiryText}.
For security, opening the Android link does not start the download. You must confirm on the invitation page.

Your invitation is valid for 72 hours and can only be used once.

LearnOps | Learn. Build. Deploy.
  `.trim();

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>You're Invited to LearnOps</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f1f2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#30232a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="padding:32px 16px;background-color:#f4f1f2;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e6dcde;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="background-color:#ffffff;border-top:4px solid #60343D;border-bottom:1px solid #eee4e6;padding:20px 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td valign="middle" align="left" style="padding-right:16px;">
                    <div style="font-size:19px;font-weight:700;color:#30232a;line-height:1.3;">
                      You're Invited to LearnOps
                    </div>
                  </td>
                  <td valign="middle" align="right" width="144" style="width:144px;">
                    <a href="${appUrl}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-block;">
                      <img src="${logoUrl}" alt="LearnOps" width="136" style="display:block;width:136px;max-width:100%;height:auto;border:0;outline:none;text-decoration:none;" />
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 28px 24px 28px;">
              <p style="margin:0 0 14px 0;color:#30232a;font-size:15px;font-weight:600;line-height:1.6;">
                Hi,
              </p>
              <p style="margin:0 0 12px 0;color:#55464a;font-size:15px;line-height:1.65;">
                You have been approved to access <strong>LearnOps</strong>, your hands-on DevOps learning platform.
              </p>
              <p style="margin:0 0 24px 0;color:#55464a;font-size:15px;line-height:1.65;">
                Explore guided learning pathways and practice interactive labs on our web platform or Android application.
              </p>

              <!-- Two separate action buttons -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 22px 0;">
                <tr>
                  <td style="padding:0 0 12px 0;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td align="center" bgcolor="#60343D" style="background-color:#60343D;border-radius:8px;">
                          <a href="${appUrl}" target="_blank" rel="noopener noreferrer" style="display:block;padding:13px 22px;font-size:14px;font-weight:700;letter-spacing:0.03em;color:#ffffff;text-decoration:none;border-radius:8px;">
                            VISIT LEARNOPS WEB
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td align="center" bgcolor="#faf7f8" style="background-color:#faf7f8;border:1.5px solid #60343D;border-radius:8px;">
                          <a href="${safeDownloadPageUrl}" target="_blank" rel="noopener noreferrer" style="display:block;padding:12px 22px;font-size:14px;font-weight:700;letter-spacing:0.03em;color:#60343D;text-decoration:none;border-radius:8px;">
                            DOWNLOAD ANDROID APK
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 18px 0;color:#76686b;font-size:12px;line-height:1.55;text-align:center;">
                Android app v${safeVersion} &middot; Expires ${safeExpiryText}<br />
                For security, opening the Android link asks you to confirm before downloading.
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-top:1px solid #eee4e6;">
                <tr>
                  <td style="padding-top:16px;color:#76686b;font-size:12px;line-height:1.6;">
                    <p style="margin:0 0 6px 0;color:#55464a;">
                      Your invitation is valid for 72 hours and can only be used once.
                    </p>
                    <p style="margin:0;font-weight:700;color:#60343D;">
                      LearnOps | Learn. Build. Deploy.
                    </p>
                  </td>
                </tr>
              </table>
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

