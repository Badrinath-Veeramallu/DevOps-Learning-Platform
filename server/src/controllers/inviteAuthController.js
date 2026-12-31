const { pipeline } = require("stream");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const User = require("../models/User");
const ApprovedTester = require("../models/ApprovedTester");
const OtpVerification = require("../models/OtpVerification");
const { getAuthMode, isInviteOnlyMode } = require("../config/authMode");
const {
  generateOtp,
  hashOtp,
  verifyOtpHash,
  RESEND_COOLDOWN_MS,
  MAX_ATTEMPTS,
} = require("../utils/otpUtils");
const { sendOtpEmail } = require("../utils/emailService");
const emailService = require("../utils/emailService");
const apkDownloadService = require("../services/apkDownloadService");
const apkStorageService = require("../services/apkStorageService");
const {
  ensureUserHasFriendId,
  validateUsername,
} = require("../utils/friendIdGenerator");
const { awardRegistrationBonus } = require("../services/learningPointsService");
const { buildSafeAuthUser, generateToken } = require("./authController");

const INVITE_OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
const SETUP_TOKEN_EXPIRES_IN = "15m";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STRONG_PW_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,}$/;

function normalizeEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

function resolveApkVersion() {
  return apkStorageService.resolveApkVersion();
}

function formatSafeInvitationEmailError(err) {
  if (!err) return "Failed to send APK invitation email.";
  if (err.code === "SMTP_NOT_CONFIGURED") {
    return "Email delivery service is not configured on the server.";
  }
  if (
    err.code === "APK_INVITATION_URL_NOT_CONFIGURED" ||
    err.code === "INVALID_APK_INVITATION_URL"
  ) {
    return err.message;
  }
  return "Invitation email could not be delivered right now. Tester approval was preserved.";
}

async function issueAndSendApkInvitation({ email, createdBy = null }) {
  const apkVersion = resolveApkVersion();
  let invitation;
  try {
    invitation = await apkDownloadService.createDownloadInvitation({
      email,
      apkVersion,
      createdBy,
    });
  } catch (createError) {
    if (createError?.code === "INVITATION_CONFLICT" || createError?.code === 11000) {
      return {
        sent: false,
        errorCode: "INVITATION_CONFLICT",
        message:
          "Another invitation update was already in progress. Please resend the invitation.",
        apkVersion,
      };
    }
    throw createError;
  }

  try {
    await emailService.sendApkInvitationEmail(
      email,
      invitation.token,
      invitation.expiresAt,
      invitation.apkVersion
    );
    return {
      sent: true,
      expiresAt: invitation.expiresAt,
      apkVersion: invitation.apkVersion,
    };
  } catch (mailError) {
    console.error("APK invitation email delivery failed:", mailError.message);
    await apkDownloadService
      .revokeInvitation(
        {
          invitationId: invitation.id,
          tokenHash:
            invitation.tokenHash ||
            (invitation.token
              ? apkDownloadService.hashToken(invitation.token)
              : null),
        },
        "email_delivery_failed"
      )
      .catch(() => {});
    return {
      sent: false,
      errorCode: mailError.code || "EMAIL_DELIVERY_FAILED",
      message: formatSafeInvitationEmailError(mailError),
      apkVersion: invitation.apkVersion,
    };
  }
}

/**
 * Checks whether an email is authorized for invite-only web access:
 * either present in ApprovedTester with status "active", or an existing admin User.
 */
async function isEmailInviteAuthorized(normalizedEmail) {
  if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
    return false;
  }

  const [approvedDoc, adminUser] = await Promise.all([
    ApprovedTester.findOne({ email: normalizedEmail, status: "active" }).select("_id").lean(),
    User.findOne({ email: normalizedEmail, role: "admin" }).select("_id").lean(),
  ]);

  return Boolean(approvedDoc || adminUser);
}

/**
 * @desc    Return current web authentication mode without exposing allowlist data
 * @route   GET /api/auth/mode
 * @access  Public
 */
const getAuthModeConfig = async (req, res) => {
  return res.status(200).json({
    success: true,
    authMode: getAuthMode(),
  });
};

/**
 * @desc    Check if email is on the invite allowlist and send a 6-digit OTP (5-min expiry)
 * @route   POST /api/auth/invite/request-otp
 * @access  Public (Invite-only web flow)
 */
const requestInviteOtp = async (req, res) => {
  try {
    if (!isInviteOnlyMode()) {
      return res.status(400).json({
        success: false,
        message: "Invite-only authentication is not currently active.",
      });
    }

    const normalizedEmail = normalizeEmail(req.body?.email);
    if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    const authorized = await isEmailInviteAuthorized(normalizedEmail);
    if (!authorized) {
      return res.status(403).json({
        success: false,
        code: "INVITE_ONLY_ACCESS_DENIED",
        message:
          "This email is not on the invited tester list. Please contact an administrator for access.",
      });
    }

    // Enforce 60-second resend cooldown
    const latestOtp = await OtpVerification.findOne({
      email: normalizedEmail,
      purpose: "invite_otp",
    }).sort({ createdAt: -1 });

    if (latestOtp && latestOtp.lastSentAt) {
      const elapsedMs = Date.now() - latestOtp.lastSentAt.getTime();
      if (elapsedMs < RESEND_COOLDOWN_MS) {
        const retryAfterSeconds = Math.ceil((RESEND_COOLDOWN_MS - elapsedMs) / 1000);
        return res.status(429).json({
          success: false,
          message: `Please wait ${retryAfterSeconds} seconds before requesting another verification code.`,
          retryAfterSeconds,
        });
      }
    }

    const otp = generateOtp();
    const otpHash = hashOtp(otp, normalizedEmail);

    // Invalidate prior unconsumed invite OTPs for this email
    await OtpVerification.updateMany(
      { email: normalizedEmail, purpose: "invite_otp", isConsumed: false },
      { $set: { isConsumed: true } }
    );

    const otpRecord = await OtpVerification.create({
      email: normalizedEmail,
      purpose: "invite_otp",
      otpHash,
      expiresAt: new Date(Date.now() + INVITE_OTP_EXPIRY_MS),
      attempts: 0,
      lastSentAt: new Date(),
      isConsumed: false,
    });

    try {
      await sendOtpEmail(normalizedEmail, otp);
    } catch (mailError) {
      await OtpVerification.deleteOne({ _id: otpRecord._id }).catch(() => {});
      return res.status(503).json({
        success: false,
        code: mailError.code || "EMAIL_SEND_FAILED",
        message:
          "Unable to send verification email right now. Please try again in a moment.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Verification code sent to your email.",
      email: normalizedEmail,
      expiresInSeconds: Math.floor(INVITE_OTP_EXPIRY_MS / 1000),
      resendCooldownSeconds: Math.floor(RESEND_COOLDOWN_MS / 1000),
    });
  } catch (error) {
    console.error("Request invite OTP error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error while sending verification code.",
    });
  }
};

/**
 * @desc    Verify 6-digit invite OTP; signs in existing password users or issues setupToken
 * @route   POST /api/auth/invite/verify-otp
 * @access  Public (Invite-only web flow)
 */
const verifyInviteOtp = async (req, res) => {
  try {
    if (!isInviteOnlyMode()) {
      return res.status(400).json({
        success: false,
        message: "Invite-only authentication is not currently active.",
      });
    }

    const normalizedEmail = normalizeEmail(req.body?.email);
    const otp = typeof req.body?.otp === "string" ? req.body.otp.trim() : "";

    if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 6-digit verification code.",
      });
    }

    const authorized = await isEmailInviteAuthorized(normalizedEmail);
    if (!authorized) {
      return res.status(403).json({
        success: false,
        code: "INVITE_ONLY_ACCESS_DENIED",
        message: "This email is no longer authorized for invite-only access.",
      });
    }

    const otpRecord = await OtpVerification.findOne({
      email: normalizedEmail,
      purpose: "invite_otp",
      isConsumed: false,
    }).sort({ createdAt: -1 });

    if (!otpRecord) {
      return res.status(400).json({
        success: false,
        message: "No active verification code found. Please request a new code.",
      });
    }

    if (Date.now() > otpRecord.expiresAt.getTime()) {
      await OtpVerification.updateOne(
        { _id: otpRecord._id },
        { $set: { isConsumed: true } }
      );
      return res.status(400).json({
        success: false,
        message: "Verification code has expired. Please request a new code.",
      });
    }

    if (otpRecord.attempts >= MAX_ATTEMPTS) {
      await OtpVerification.updateOne(
        { _id: otpRecord._id, isConsumed: false },
        { $set: { isConsumed: true } }
      );
      return res.status(429).json({
        success: false,
        message: "Maximum verification attempts exceeded. Please request a new code.",
      });
    }

    const isValidOtp = verifyOtpHash(otp, normalizedEmail, otpRecord.otpHash);
    if (!isValidOtp) {
      const updated = await OtpVerification.findOneAndUpdate(
        {
          _id: otpRecord._id,
          purpose: "invite_otp",
          isConsumed: false,
          attempts: { $lt: MAX_ATTEMPTS },
        },
        { $inc: { attempts: 1 } },
        { returnDocument: "after" }
      );
      if (!updated) {
        return res.status(429).json({
          success: false,
          message: "Maximum verification attempts exceeded. Please request a new code.",
        });
      }
      if (updated.attempts >= MAX_ATTEMPTS) {
        await OtpVerification.updateOne(
          { _id: otpRecord._id, isConsumed: false },
          { $set: { isConsumed: true } }
        );
      }
      const remaining = Math.max(0, MAX_ATTEMPTS - updated.attempts);
      return res.status(remaining === 0 ? 429 : 400).json({
        success: false,
        message:
          remaining > 0
            ? `Invalid verification code. ${remaining} attempt(s) remaining.`
            : "Maximum verification attempts exceeded. Please request a new code.",
        attemptsRemaining: remaining,
      });
    }

    const consumedRecord = await OtpVerification.findOneAndUpdate(
      {
        _id: otpRecord._id,
        purpose: "invite_otp",
        isConsumed: false,
        attempts: { $lt: MAX_ATTEMPTS },
        expiresAt: { $gt: new Date() },
      },
      { $set: { isConsumed: true } },
      { returnDocument: "after" }
    );

    if (!consumedRecord) {
      return res.status(400).json({
        success: false,
        message: "Verification code has already been used or invalidated. Please request a new code.",
      });
    }

    await ApprovedTester.updateOne(
      { email: normalizedEmail, status: "active" },
      { $set: { lastVerifiedAt: new Date() } }
    );

    // Check if an account already exists for this email
    const existingUser = await User.findOne({ email: normalizedEmail }).select("+password");

    if (existingUser && !existingUser.isEmailVerified) {
      return res.status(403).json({
        success: false,
        code: "EMAIL_NOT_VERIFIED",
        isEmailVerified: false,
        message: "This existing account is not email-verified. Please verify your account through the standard verification flow before signing in.",
      });
    }

    if (existingUser && existingUser.password) {
      // Existing verified user with a password: authenticate directly without altering password or data
      await ensureUserHasFriendId(User, existingUser);
      const token = generateToken(existingUser._id);

      return res.status(200).json({
        success: true,
        verified: true,
        requiresPasswordSetup: false,
        message: "Verification successful. Welcome back!",
        token,
        user: buildSafeAuthUser(existingUser),
      });
    }

    // New user OR existing Google-only user without a local password -> issue short-lived single-use setup token
    const setupToken = jwt.sign(
      {
        email: normalizedEmail,
        purpose: "invite_password_setup",
        isExistingUser: Boolean(existingUser),
        otpRecordId: String(consumedRecord._id),
      },
      process.env.JWT_SECRET,
      {
        algorithm: "HS256",
        expiresIn: SETUP_TOKEN_EXPIRES_IN,
      }
    );

    return res.status(200).json({
      success: true,
      verified: true,
      requiresPasswordSetup: true,
      isExistingUser: Boolean(existingUser),
      email: normalizedEmail,
      name: existingUser?.name || "",
      username: existingUser?.username || "",
      setupToken,
      message: existingUser
        ? "Email verified. Please create a password to complete your web access."
        : "Email verified. Please create your password to finish setting up your account.",
    });
  } catch (error) {
    console.error("Verify invite OTP error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error while verifying code.",
    });
  }
};

/**
 * @desc    Complete invite-only onboarding by creating a password (new user or passwordless existing user)
 * @route   POST /api/auth/invite/complete
 * @access  Public (requires signed setupToken from verifyInviteOtp)
 */
const completeInviteAuth = async (req, res) => {
  try {
    if (!isInviteOnlyMode()) {
      return res.status(400).json({
        success: false,
        message: "Invite-only authentication is not currently active.",
      });
    }

    const setupToken = typeof req.body?.setupToken === "string" ? req.body.setupToken.trim() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const rawName = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const rawUsername = typeof req.body?.username === "string" ? req.body.username.trim().toLowerCase() : "";

    if (!setupToken) {
      return res.status(400).json({
        success: false,
        message: "Verification session token is required. Please verify your code again.",
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(setupToken, process.env.JWT_SECRET, {
        algorithms: ["HS256"],
      });
    } catch {
      return res.status(401).json({
        success: false,
        message: "Your verification session has expired. Please request a new code.",
      });
    }

    if (!decoded || decoded.purpose !== "invite_password_setup" || !decoded.email) {
      return res.status(401).json({
        success: false,
        message: "Invalid verification session token.",
      });
    }

    const normalizedEmail = normalizeEmail(decoded.email);
    const authorized = await isEmailInviteAuthorized(normalizedEmail);
    if (!authorized) {
      return res.status(403).json({
        success: false,
        code: "INVITE_ONLY_ACCESS_DENIED",
        message: "This email is no longer authorized for invite-only access.",
      });
    }

    if (!password || !STRONG_PW_REGEX.test(password)) {
      return res.status(400).json({
        success: false,
        message:
          "Password must be at least 8 characters long and include uppercase, lowercase, a number, and a special character.",
      });
    }

    let claimedOtpId = null;
    if (decoded.otpRecordId) {
      if (!mongoose.Types.ObjectId.isValid(decoded.otpRecordId)) {
        return res.status(401).json({
          success: false,
          message: "Invalid verification session token.",
        });
      }
      const existingOtpDoc = await OtpVerification.findOne({
        _id: decoded.otpRecordId,
        email: normalizedEmail,
        purpose: "invite_otp",
        isConsumed: true,
      })
        .select("setupCompletedAt")
        .lean();
      if (!existingOtpDoc || existingOtpDoc.setupCompletedAt) {
        return res.status(401).json({
          success: false,
          code: "SETUP_TOKEN_USED",
          message: "This verification session has already been used. Please request a new code.",
        });
      }
    }

    let user = await User.findOne({ email: normalizedEmail }).select("+password");
    let isNewUser = false;

    if (user) {
      if (!user.isEmailVerified) {
        return res.status(403).json({
          success: false,
          code: "EMAIL_NOT_VERIFIED",
          isEmailVerified: false,
          message: "This existing account is not email-verified. Access denied.",
        });
      }

      // Never overwrite an existing password
      if (user.password) {
        return res.status(409).json({
          success: false,
          message:
            "This account already has a password configured. Please sign in with OTP or your existing password.",
        });
      }

      const updateFields = {};
      if (!user.username || (rawUsername && rawUsername !== user.username)) {
        const usernameCheck = validateUsername(rawUsername);
        if (!usernameCheck.valid) {
          return res.status(400).json({
            success: false,
            code: "INVALID_USERNAME",
            message: usernameCheck.message,
          });
        }

        const taken = await User.findOne({
          username: usernameCheck.username,
          _id: { $ne: user._id },
        })
          .select("_id")
          .lean();
        if (taken) {
          return res.status(409).json({
            success: false,
            code: "USERNAME_TAKEN",
            message: "This username is already taken. Please choose another.",
          });
        }
        updateFields.username = usernameCheck.username;
      }

      if (decoded.otpRecordId) {
        const claimed = await OtpVerification.findOneAndUpdate(
          {
            _id: decoded.otpRecordId,
            email: normalizedEmail,
            purpose: "invite_otp",
            isConsumed: true,
            setupCompletedAt: null,
          },
          { $set: { setupCompletedAt: new Date() } },
          { returnDocument: "after" }
        );
        if (!claimed) {
          return res.status(409).json({
            success: false,
            code: "SETUP_TOKEN_USED",
            message:
              "This verification session has already been used or setup is already in progress.",
          });
        }
        claimedOtpId = claimed._id;
      }

      const salt = await bcrypt.genSalt(10);
      updateFields.password = await bcrypt.hash(password, salt);

      try {
        const updatedUser = await User.findOneAndUpdate(
          {
            _id: user._id,
            isEmailVerified: true,
            $or: [
              { password: { $exists: false } },
              { password: null },
              { password: "" },
            ],
          },
          { $set: updateFields },
          { returnDocument: "after", runValidators: true }
        );
        if (!updatedUser) {
          return res.status(409).json({
            success: false,
            code: "PASSWORD_ALREADY_SET",
            message:
              "This account already has a password configured. Please sign in with OTP or your existing password.",
          });
        }
        user = updatedUser;
      } catch (updateErr) {
        if (claimedOtpId && updateErr?.code === 11000 && updateErr?.keyPattern?.username) {
          await OtpVerification.updateOne(
            { _id: claimedOtpId },
            { $set: { setupCompletedAt: null } }
          ).catch(() => {});
        }
        throw updateErr;
      }
      await ensureUserHasFriendId(User, user);
    } else {
      const usernameCheck = validateUsername(rawUsername);
      if (!usernameCheck.valid) {
        return res.status(400).json({
          success: false,
          code: "INVALID_USERNAME",
          message: usernameCheck.message,
        });
      }

      const taken = await User.findOne({ username: usernameCheck.username })
        .select("_id")
        .lean();
      if (taken) {
        return res.status(409).json({
          success: false,
          code: "USERNAME_TAKEN",
          message: "This username is already taken. Please choose another.",
        });
      }

      const derivedName = rawName || normalizedEmail.split("@")[0].slice(0, 50);
      if (derivedName.length < 2 || derivedName.length > 50) {
        return res.status(400).json({
          success: false,
          message: "Name must be between 2 and 50 characters.",
        });
      }

      if (decoded.otpRecordId) {
        const claimed = await OtpVerification.findOneAndUpdate(
          {
            _id: decoded.otpRecordId,
            email: normalizedEmail,
            purpose: "invite_otp",
            isConsumed: true,
            setupCompletedAt: null,
          },
          { $set: { setupCompletedAt: new Date() } },
          { returnDocument: "after" }
        );
        if (!claimed) {
          return res.status(409).json({
            success: false,
            code: "SETUP_TOKEN_USED",
            message:
              "This verification session has already been used or setup is already in progress.",
          });
        }
        claimedOtpId = claimed._id;
      }

      try {
        user = await User.create({
          name: derivedName,
          email: normalizedEmail,
          username: usernameCheck.username,
          password,
          authProvider: "local",
          isEmailVerified: true,
        });
      } catch (createErr) {
        if (claimedOtpId && createErr?.code === 11000 && createErr?.keyPattern?.username) {
          await OtpVerification.updateOne(
            { _id: claimedOtpId },
            { $set: { setupCompletedAt: null } }
          ).catch(() => {});
        }
        throw createErr;
      }

      await ensureUserHasFriendId(User, user);
      await awardRegistrationBonus(user._id);
      isNewUser = true;
    }

    const token = generateToken(user._id);

    return res.status(isNewUser ? 201 : 200).json({
      success: true,
      message: isNewUser
        ? "Account created successfully. Welcome to LearnOps!"
        : "Password set successfully. Welcome back!",
      token,
      user: buildSafeAuthUser(user),
    });
  } catch (error) {
    console.error("Complete invite auth error:", error);
    if (error.code === 11000) {
      const isUsernameDup = error.keyPattern && error.keyPattern.username;
      return res.status(409).json({
        success: false,
        code: isUsernameDup ? "USERNAME_TAKEN" : "DUPLICATE_ACCOUNT",
        message: isUsernameDup
          ? "This username is already taken. Please choose another."
          : "An account with this email already exists.",
      });
    }
    if (error.name === "ValidationError") {
      const firstMsg = Object.values(error.errors).map((e) => e.message)[0];
      return res.status(400).json({
        success: false,
        message: firstMsg || "Invalid account details provided.",
      });
    }
    return res.status(500).json({
      success: false,
      message: "Internal server error while completing account setup.",
    });
  }
};

/**
 * @desc    List all approved/revoked testers (Admin only)
 * @route   GET /api/auth/approved-testers
 * @access  Private (Admin)
 */
const listApprovedTesters = async (req, res) => {
  try {
    const testers = await ApprovedTester.find({})
      .sort({ createdAt: -1 })
      .populate("addedBy", "name email")
      .lean();

    return res.status(200).json({
      success: true,
      testers,
    });
  } catch (error) {
    console.error("List approved testers error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch approved testers.",
    });
  }
};

/**
 * @desc    Add or re-activate an approved tester email (Admin only)
 * @route   POST /api/auth/approved-testers
 * @access  Private (Admin)
 */
const addApprovedTester = async (req, res) => {
  try {
    const normalizedEmail = normalizeEmail(req.body?.email);
    const notes = typeof req.body?.notes === "string" ? req.body.notes.trim().slice(0, 200) : "";

    if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    const tester = await ApprovedTester.findOneAndUpdate(
      { email: normalizedEmail },
      {
        $set: {
          email: normalizedEmail,
          status: "active",
          notes,
          addedBy: req.user._id,
        },
      },
      { upsert: true, new: true, runValidators: true }
    );

    const invitation = await issueAndSendApkInvitation({
      email: normalizedEmail,
      createdBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: invitation.sent
        ? `${normalizedEmail} has been approved and an APK invitation email has been sent.`
        : `${normalizedEmail} has been approved, but the APK invitation email could not be delivered.`,
      tester,
      invitation,
    });
  } catch (error) {
    console.error("Add approved tester error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to add approved tester.",
    });
  }
};

/**
 * @desc    Resend private APK invitation email for an active approved tester (Admin only)
 * @route   POST /api/auth/approved-testers/:email/resend-invitation
 * @access  Private (Admin)
 */
const resendTesterInvitation = async (req, res) => {
  try {
    const normalizedEmail = normalizeEmail(decodeURIComponent(req.params.email || ""));

    if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    const tester = await ApprovedTester.findOne({ email: normalizedEmail });
    if (!tester) {
      return res.status(404).json({
        success: false,
        message: "Tester email not found in allowlist.",
      });
    }

    if (tester.status !== "active") {
      return res.status(409).json({
        success: false,
        code: "TESTER_REVOKED",
        message: "Cannot send an invitation to a revoked tester. Re-approve the tester first.",
      });
    }

    const invitation = await issueAndSendApkInvitation({
      email: normalizedEmail,
      createdBy: req.user._id,
    });

    if (!invitation.sent) {
      const status =
        invitation.errorCode === "INVITATION_CONFLICT"
          ? 409
          : invitation.errorCode === "SMTP_NOT_CONFIGURED" ||
              invitation.errorCode === "APK_INVITATION_URL_NOT_CONFIGURED" ||
              invitation.errorCode === "INVALID_APK_INVITATION_URL"
            ? 503
            : 502;
      return res.status(status).json({
        success: false,
        approvalPreserved: true,
        code: invitation.errorCode,
        message: invitation.message,
        tester,
        invitation,
      });
    }

    return res.status(200).json({
      success: true,
      message: `A fresh APK invitation email has been sent to ${normalizedEmail}.`,
      tester,
      invitation,
    });
  } catch (error) {
    console.error("Resend tester invitation error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to resend invitation email.",
    });
  }
};

/**
 * @desc    Revoke an approved tester email and invalidate active APK invitations (Admin only)
 * @route   DELETE /api/auth/approved-testers/:email
 * @access  Private (Admin)
 */
const revokeApprovedTester = async (req, res) => {
  try {
    const normalizedEmail = normalizeEmail(decodeURIComponent(req.params.email || ""));

    if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    const tester = await ApprovedTester.findOneAndUpdate(
      { email: normalizedEmail },
      { $set: { status: "revoked" } },
      { new: true }
    );

    if (!tester) {
      return res.status(404).json({
        success: false,
        message: "Tester email not found in allowlist.",
      });
    }

    const revokeResult = await apkDownloadService
      .revokeActiveInvitations(normalizedEmail, "tester_revoked")
      .catch(() => ({ modifiedCount: 0 }));

    try {
      const revokedUser = await User.findOne({ email: normalizedEmail })
        .select("_id role")
        .lean();
      if (revokedUser && revokedUser.role !== "admin") {
        const { disconnectSocketsByUserId } = require("../socket/socketServer");
        disconnectSocketsByUserId(revokedUser._id);
      }
    } catch {
      // Non-fatal if socket server is not initialized
    }

    return res.status(200).json({
      success: true,
      message: `Access revoked for ${normalizedEmail}.`,
      tester,
      revokedInvitationsCount: revokeResult?.modifiedCount || 0,
    });
  } catch (error) {
    console.error("Revoke approved tester error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to revoke tester access.",
    });
  }
};

function classifyUnavailableInvitation(record) {
  if (!record) {
    return {
      status: 404,
      code: "INVITATION_INVALID",
      message: "This invitation link is invalid or could not be found.",
    };
  }
  if (record.status === "revoked") {
    return {
      status: 403,
      code: "INVITATION_REVOKED",
      message: "This invitation link has been revoked.",
    };
  }
  if (record.status === "redeemed") {
    return {
      status: 409,
      code: "INVITATION_ALREADY_USED",
      message:
        "This invitation link has already been used. Private invitations are single-use.",
    };
  }
  if (record.expiresAt && new Date(record.expiresAt).getTime() <= Date.now()) {
    return {
      status: 410,
      code: "INVITATION_EXPIRED",
      message:
        "This invitation link has expired. Please ask an administrator to send a fresh invitation.",
    };
  }
  return {
    status: 400,
    code: "INVITATION_INVALID",
    message: "This invitation link is no longer valid.",
  };
}

function classifyUnavailableDownloadTicket(record) {
  if (!record) {
    return {
      status: 404,
      code: "INVITATION_INVALID",
      message: "This download link is invalid or could not be found.",
    };
  }
  if (record.status === "revoked") {
    return {
      status: 403,
      code: "INVITATION_REVOKED",
      message: "This download link has been revoked.",
    };
  }
  if (record.status !== "redeemed") {
    return {
      status: 403,
      code: "INVITATION_INVALID",
      message: "This download link is not active.",
    };
  }
  if (record.downloadedAt) {
    return {
      status: 409,
      code: "INVITATION_ALREADY_USED",
      message:
        "This download link has already been used. Private APK downloads are single-use.",
    };
  }
  if (
    !record.downloadTicketExpiresAt ||
    new Date(record.downloadTicketExpiresAt).getTime() <= Date.now()
  ) {
    return {
      status: 410,
      code: "INVITATION_EXPIRED",
      message:
        "This temporary download link has expired. Please ask an administrator to send a fresh invitation.",
    };
  }
  return {
    status: 400,
    code: "INVITATION_INVALID",
    message: "This download link is no longer valid.",
  };
}

function buildShortApkDownloadPath(downloadTicket) {
  return `/auth/apk-invitations/download/${encodeURIComponent(downloadTicket)}`;
}

function buildPublicApkDownloadUrl(req, downloadPath) {
  const explicitBase = String(
    process.env.APK_DOWNLOAD_PUBLIC_BASE_URL || process.env.API_PUBLIC_URL || ""
  )
    .trim()
    .replace(/\/+$/, "");

  if (explicitBase) {
    const apiBase = explicitBase.endsWith("/api")
      ? explicitBase
      : `${explicitBase}/api`;
    return `${apiBase}${downloadPath}`;
  }

  if (String(process.env.NODE_ENV || "").toLowerCase() === "production") {
    return `https://api.learnops.co.in/api${downloadPath}`;
  }

  const host = typeof req.get === "function" ? req.get("host") : "";
  const protocol = req.protocol === "https" ? "https" : "http";
  if (host) {
    return `${protocol}://${host}/api${downloadPath}`;
  }

  return `/api${downloadPath}`;
}

function applyApkDownloadHeaders(res, { filename, contentType, contentLength }) {
  const safeFilename = String(filename || apkStorageService.resolveApkFilename())
    .replace(/["\\\r\n]/g, "")
    .trim() || "learnops-1.0.0.apk";

  res.setHeader(
    "Content-Type",
    contentType || "application/vnd.android.package-archive"
  );
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${safeFilename}"`
  );
  if (Number.isFinite(contentLength) && contentLength > 0) {
    res.setHeader("Content-Length", String(contentLength));
  }
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Accel-Buffering", "no");
}

/**
 * @desc    Atomically redeem a one-time APK invitation token and issue a short single-use API download URL
 * @route   POST /api/auth/apk-invitations/redeem
 * @access  Public (Rate-limited; token + active ApprovedTester required)
 */
const redeemApkInvitation = async (req, res) => {
  try {
    const rawToken = typeof req.body?.token === "string" ? req.body.token.trim() : "";

    if (!rawToken || rawToken.length < 20 || rawToken.length > 200) {
      return res.status(400).json({
        success: false,
        code: "INVITATION_INVALID",
        message: "This invitation link is invalid.",
      });
    }

    const preCheck = await apkDownloadService.getInvitationByToken(rawToken);
    if (!preCheck) {
      return res.status(404).json({
        success: false,
        code: "INVITATION_INVALID",
        message: "This invitation link is invalid or could not be found.",
      });
    }

    if (preCheck.status !== "active" || new Date(preCheck.expiresAt).getTime() <= Date.now()) {
      const failure = classifyUnavailableInvitation(preCheck);
      return res.status(failure.status).json({
        success: false,
        code: failure.code,
        message: failure.message,
      });
    }

    const activeTester = await ApprovedTester.findOne({
      email: preCheck.email,
      status: "active",
    })
      .select("_id")
      .lean();

    if (!activeTester) {
      await apkDownloadService
        .revokeActiveInvitations(preCheck.email, "tester_not_active")
        .catch(() => {});
      return res.status(403).json({
        success: false,
        code: "INVITATION_REVOKED",
        message: "Access for this invited email has been revoked or is no longer active.",
      });
    }

    // Verify S3 configuration and APK object availability before consuming the token.
    try {
      await apkStorageService.verifyApkObject();
    } catch (storageError) {
      console.error(
        "Private APK S3 preflight failed:",
        storageError?.code || storageError?.name || "S3_PREFLIGHT_FAILED"
      );
      return res.status(503).json({
        success: false,
        code: "APK_DOWNLOAD_UNAVAILABLE",
        message:
          "Private APK download is temporarily unavailable. Please try again shortly.",
      });
    }

    const redeemed = await apkDownloadService.redeemDownloadInvitation(rawToken);
    if (!redeemed) {
      const current = await apkDownloadService.getInvitationByToken(rawToken);
      const failure = classifyUnavailableInvitation(current);
      return res.status(failure.status).json({
        success: false,
        code: failure.code,
        message: failure.message,
      });
    }

    // Close TOCTOU window if tester was revoked concurrently
    const stillActive = await ApprovedTester.findOne({
      email: redeemed.email,
      status: "active",
    })
      .select("_id")
      .lean();

    if (!stillActive) {
      await apkDownloadService
        .markInvitationRevoked(redeemed._id, "tester_revoked")
        .catch(() => {});
      return res.status(403).json({
        success: false,
        code: "INVITATION_REVOKED",
        message: "Access for this invited email has been revoked or is no longer active.",
      });
    }

    const downloadPath = buildShortApkDownloadPath(redeemed.downloadTicket);
    const downloadUrl = buildPublicApkDownloadUrl(req, downloadPath);

    return res.status(200).json({
      success: true,
      downloadUrl,
      downloadPath,
      expiresInSeconds: redeemed.downloadExpiresInSeconds,
      apkVersion: redeemed.apkVersion,
      message: "Invitation verified. Your private download link is ready.",
    });
  } catch (error) {
    console.error("Redeem APK invitation error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error while redeeming invitation.",
    });
  }
};

/**
 * @desc    Stream the private APK directly from S3 using a short single-use download ticket
 * @route   GET /api/auth/apk-invitations/download/:ticket
 * @access  Public (Rate-limited; valid short download ticket + active ApprovedTester required)
 */
const downloadRedeemedApk = async (req, res) => {
  try {
    const rawTicket =
      typeof req.params?.ticket === "string" ? req.params.ticket.trim() : "";

    if (
      !rawTicket ||
      rawTicket.length < 20 ||
      rawTicket.length > 200 ||
      !/^[A-Za-z0-9_-]+$/.test(rawTicket)
    ) {
      return res.status(400).json({
        success: false,
        code: "INVITATION_INVALID",
        message: "This download link is invalid.",
      });
    }

    const preCheck = await apkDownloadService.getInvitationByDownloadTicket(rawTicket);
    if (!preCheck) {
      return res.status(404).json({
        success: false,
        code: "INVITATION_INVALID",
        message: "This download link is invalid or could not be found.",
      });
    }

    if (
      preCheck.status !== "redeemed" ||
      preCheck.downloadedAt ||
      !preCheck.downloadTicketExpiresAt ||
      new Date(preCheck.downloadTicketExpiresAt).getTime() <= Date.now()
    ) {
      const failure = classifyUnavailableDownloadTicket(preCheck);
      return res.status(failure.status).json({
        success: false,
        code: failure.code,
        message: failure.message,
      });
    }

    const activeTester = await ApprovedTester.findOne({
      email: preCheck.email,
      status: "active",
    })
      .select("_id")
      .lean();

    if (!activeTester) {
      await apkDownloadService
        .markInvitationRevoked(preCheck._id, "tester_not_active")
        .catch(() => {});
      return res.status(403).json({
        success: false,
        code: "INVITATION_REVOKED",
        message: "Access for this invited email has been revoked or is no longer active.",
      });
    }

    let headMeta;
    try {
      headMeta = await apkStorageService.verifyApkObject();
    } catch (storageError) {
      console.error(
        "Private APK download S3 preflight failed:",
        storageError?.code || storageError?.name || "S3_PREFLIGHT_FAILED"
      );
      return res.status(503).json({
        success: false,
        code: "APK_DOWNLOAD_UNAVAILABLE",
        message:
          "Private APK download is temporarily unavailable. Please try again shortly.",
      });
    }

    // Do not burn the single-use download ticket on browser/DownloadManager HEAD probes.
    if (req.method === "HEAD") {
      applyApkDownloadHeaders(res, headMeta);
      return res.status(200).end();
    }

    const consumed = await apkDownloadService.consumeDownloadTicket(rawTicket);
    if (!consumed) {
      const current = await apkDownloadService.getInvitationByDownloadTicket(rawTicket);
      const failure = classifyUnavailableDownloadTicket(current);
      return res.status(failure.status).json({
        success: false,
        code: failure.code,
        message: failure.message,
      });
    }

    const stillActive = await ApprovedTester.findOne({
      email: consumed.email,
      status: "active",
    })
      .select("_id")
      .lean();

    if (!stillActive) {
      await apkDownloadService
        .markInvitationRevoked(consumed._id, "tester_revoked")
        .catch(() => {});
      return res.status(403).json({
        success: false,
        code: "INVITATION_REVOKED",
        message: "Access for this invited email has been revoked or is no longer active.",
      });
    }

    let apkObject;
    try {
      apkObject = await apkStorageService.openApkObjectStream();
    } catch (storageError) {
      console.error(
        "Failed to open private APK S3 stream:",
        storageError?.code || storageError?.name || "S3_GET_OBJECT_FAILED"
      );
      return res.status(503).json({
        success: false,
        code: "APK_DOWNLOAD_UNAVAILABLE",
        message:
          "Private APK download is temporarily unavailable. Please try again shortly.",
      });
    }

    const s3Stream = apkObject.stream;
    const destroyS3Stream = () => {
      if (s3Stream && typeof s3Stream.destroy === "function" && !s3Stream.destroyed) {
        s3Stream.destroy();
      }
    };

    // Wait for first readable chunk/end before committing binary download headers so S3 stream
    // errors prior to byte 0 can return sanitized 503 JSON, then use stream.pipeline() cleanly.
    const readyState = await new Promise((resolve) => {
      if (!s3Stream || s3Stream.destroyed) {
        return resolve({ ok: false, reason: "stream_destroyed" });
      }
      if (s3Stream.errored) {
        return resolve({ ok: false, reason: "stream_error", err: s3Stream.errored });
      }

      let settled = false;
      const settle = (result) => {
        if (settled) return;
        settled = true;
        s3Stream.off("readable", onReadable);
        s3Stream.off("end", onEnd);
        s3Stream.off("error", onPreError);
        req.off("aborted", onPreAbort);
        res.off("close", onPreAbort);
        resolve(result);
      };

      const onReadable = () => settle({ ok: true });
      const onEnd = () => settle({ ok: true, empty: true });
      const onPreError = (err) => settle({ ok: false, reason: "stream_error", err });
      const onPreAbort = () => settle({ ok: false, reason: "client_aborted" });

      s3Stream.once("readable", onReadable);
      s3Stream.once("end", onEnd);
      s3Stream.once("error", onPreError);
      req.once("aborted", onPreAbort);
      res.once("close", onPreAbort);
    });

    if (!readyState.ok) {
      destroyS3Stream();
      if (readyState.reason === "client_aborted") {
        return;
      }
      console.error(
        "Private APK S3 stream failed before start:",
        readyState.err?.code || readyState.err?.name || "S3_STREAM_FAILED"
      );
      if (!res.headersSent) {
        return res.status(503).json({
          success: false,
          code: "APK_DOWNLOAD_UNAVAILABLE",
          message:
            "Private APK download is temporarily unavailable. Please try again shortly.",
        });
      }
      return;
    }

    applyApkDownloadHeaders(res, apkObject);
    if (typeof res.setTimeout === "function") {
      res.setTimeout(10 * 60 * 1000);
    }

    if (readyState.empty) {
      return res.status(200).end();
    }

    const onClientDisconnect = () => {
      if (!res.writableFinished) {
        destroyS3Stream();
      }
    };

    req.on("aborted", onClientDisconnect);
    res.on("close", onClientDisconnect);
    res.status(200);

    pipeline(s3Stream, res, (pipelineErr) => {
      req.off("aborted", onClientDisconnect);
      res.off("close", onClientDisconnect);
      if (pipelineErr) {
        const errCode = pipelineErr?.code || pipelineErr?.name || "S3_PIPELINE_FAILED";
        if (errCode !== "ERR_STREAM_PREMATURE_CLOSE") {
          console.error("Private APK S3 stream pipeline interrupted:", errCode);
        }
        destroyS3Stream();
      }
    });
  } catch (error) {
    console.error("Download redeemed APK error:", error);
    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: "Internal server error while streaming APK download.",
      });
    }
    if (!res.destroyed) {
      res.destroy();
    }
  }
};

module.exports = {
  INVITE_OTP_EXPIRY_MS,
  isEmailInviteAuthorized,
  getAuthModeConfig,
  requestInviteOtp,
  verifyInviteOtp,
  completeInviteAuth,
  listApprovedTesters,
  addApprovedTester,
  resendTesterInvitation,
  revokeApprovedTester,
  redeemApkInvitation,
  downloadRedeemedApk,
};
