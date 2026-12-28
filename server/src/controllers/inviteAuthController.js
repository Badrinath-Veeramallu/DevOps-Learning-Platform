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

    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    let active = 0;
    let revoked = 0;
    let recentCount = 0;

    for (const item of testers) {
      if (item.status === "revoked") {
        revoked += 1;
      } else {
        active += 1;
      }
      if (item.createdAt && new Date(item.createdAt).getTime() >= sevenDaysAgo) {
        recentCount += 1;
      }
    }

    return res.status(200).json({
      success: true,
      testers,
      stats: {
        total: testers.length,
        active,
        revoked,
        recentCount,
      },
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
    const hasNotes = typeof req.body?.notes === "string";
    const notes = hasNotes ? req.body.notes.trim().slice(0, 200) : "";

    if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_EMAIL",
        message: "Please provide a valid email address.",
      });
    }

    const existing = await ApprovedTester.findOne({ email: normalizedEmail });

    if (existing && existing.status === "active") {
      return res.status(409).json({
        success: false,
        code: "TESTER_ALREADY_APPROVED",
        message: `${normalizedEmail} is already on the approved testers list.`,
        tester: existing,
      });
    }

    if (existing && existing.status === "revoked") {
      const updateSet = {
        status: "active",
        addedBy: req.user._id,
      };
      if (hasNotes && notes) {
        updateSet.notes = notes;
      }
      const restored = await ApprovedTester.findOneAndUpdate(
        { _id: existing._id, status: "revoked" },
        { $set: updateSet },
        { returnDocument: "after", runValidators: true }
      );
      return res.status(200).json({
        success: true,
        restored: true,
        message: `${normalizedEmail} has been restored for invite-only access.`,
        tester: restored,
      });
    }

    const tester = await ApprovedTester.create({
      email: normalizedEmail,
      status: "active",
      notes,
      addedBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      restored: false,
      message: `${normalizedEmail} has been approved for invite-only access.`,
      tester,
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(409).json({
        success: false,
        code: "TESTER_ALREADY_APPROVED",
        message: "This email is already on the approved testers list.",
      });
    }
    console.error("Add approved tester error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to add approved tester.",
    });
  }
};

/**
 * @desc    Bulk import approved tester emails (Admin only)
 * @route   POST /api/auth/approved-testers/bulk
 * @access  Private (Admin)
 */
const bulkAddApprovedTesters = async (req, res) => {
  try {
    const rawEmails = req.body?.emails;
    const hasNotes = typeof req.body?.notes === "string" && req.body.notes.trim().length > 0;
    const bulkNotes = hasNotes
      ? req.body.notes.trim().slice(0, 200)
      : "Bulk imported by administrator";
    const reactivateRevoked = req.body?.reactivateRevoked === true;

    let rawEntries = [];
    if (Array.isArray(rawEmails)) {
      rawEntries = rawEmails.map((entry) => String(entry ?? ""));
    } else if (typeof rawEmails === "string") {
      rawEntries = rawEmails.split(/[\r\n,;]+/);
    } else {
      return res.status(400).json({
        success: false,
        message: "Please provide an array or delimited string of email addresses.",
      });
    }

    if (rawEntries.length > 5000) {
      return res.status(400).json({
        success: false,
        message: "Bulk import supports up to 5,000 entries per batch.",
      });
    }

    const seen = new Set();
    const uniqueValidEmails = [];
    const invalid = [];
    let duplicatesRemoved = 0;

    for (let idx = 0; idx < rawEntries.length; idx += 1) {
      const rawValue = String(rawEntries[idx] || "").trim().replace(/^["']|["']$/g, "");
      if (!rawValue) continue;
      const lowered = rawValue.toLowerCase();
      if (idx === 0 && (lowered === "email" || lowered === "email address")) {
        continue;
      }
      if (!EMAIL_REGEX.test(lowered)) {
        invalid.push({ value: rawValue, reason: "Invalid email format" });
        continue;
      }
      if (seen.has(lowered)) {
        duplicatesRemoved += 1;
        continue;
      }
      seen.add(lowered);
      uniqueValidEmails.push(lowered);
    }

    if (uniqueValidEmails.length === 0) {
      return res.status(400).json({
        success: false,
        message:
          invalid.length > 0
            ? "No valid email addresses found in import batch."
            : "Please provide at least one valid email address.",
        summary: {
          submittedCount: rawEntries.filter((x) => String(x || "").trim()).length,
          uniqueValidCount: 0,
          duplicatesRemoved,
          invalidCount: invalid.length,
          insertedCount: 0,
          restoredCount: 0,
          skippedActiveCount: 0,
          skippedRevokedCount: 0,
          failedCount: 0,
        },
        added: [],
        restored: [],
        skippedActive: [],
        skippedRevoked: [],
        invalid,
        failed: [],
      });
    }

    const existingDocs = await ApprovedTester.find({
      email: { $in: uniqueValidEmails },
    })
      .select("email status")
      .lean();

    const existingMap = new Map(existingDocs.map((d) => [d.email, d.status]));
    const toInsert = [];
    const toRestore = [];
    const skippedActive = [];
    const skippedRevoked = [];

    for (const email of uniqueValidEmails) {
      const status = existingMap.get(email);
      if (!status) {
        toInsert.push(email);
      } else if (status === "active") {
        skippedActive.push(email);
      } else if (status === "revoked") {
        if (reactivateRevoked) {
          toRestore.push(email);
        } else {
          skippedRevoked.push(email);
        }
      }
    }

    const bulkOps = [];
    const bulkOpMeta = [];
    for (const email of toInsert) {
      bulkOps.push({
        updateOne: {
          filter: { email },
          update: {
            $setOnInsert: {
              email,
              status: "active",
              notes: bulkNotes,
              addedBy: req.user._id,
            },
          },
          upsert: true,
        },
      });
      bulkOpMeta.push({ email, action: "insert" });
    }
    for (const email of toRestore) {
      bulkOps.push({
        updateOne: {
          filter: { email, status: "revoked" },
          update: {
            $set: {
              status: "active",
              addedBy: req.user._id,
            },
          },
        },
      });
      bulkOpMeta.push({ email, action: "restore" });
    }

    const failed = [];
    const failedIndices = new Set();

    if (bulkOps.length > 0) {
      try {
        await ApprovedTester.bulkWrite(bulkOps, { ordered: false });
      } catch (bulkErr) {
        const rawWriteErrors = Array.isArray(bulkErr?.writeErrors)
          ? bulkErr.writeErrors
          : Array.isArray(bulkErr?.result?.result?.writeErrors)
          ? bulkErr.result.result.writeErrors
          : [];

        if (rawWriteErrors.length === 0) {
          throw bulkErr;
        }

        for (const writeErr of rawWriteErrors) {
          const opIndex = Number.isInteger(writeErr?.index)
            ? writeErr.index
            : Number.isInteger(writeErr?.err?.index)
            ? writeErr.err.index
            : -1;

          if (opIndex < 0 || opIndex >= bulkOpMeta.length || failedIndices.has(opIndex)) {
            continue;
          }

          failedIndices.add(opIndex);
          const meta = bulkOpMeta[opIndex];
          const code = writeErr?.code ?? writeErr?.err?.code;
          let reason = "Database write failed for this entry";
          if (code === 11000) {
            reason = "Duplicate record conflict during import";
          } else if (code === 121) {
            reason = "Tester record failed database validation";
          }

          failed.push({
            email: meta.email,
            action: meta.action,
            reason,
          });
        }
      }
    }

    const added = [];
    const restored = [];
    for (let idx = 0; idx < bulkOpMeta.length; idx += 1) {
      if (failedIndices.has(idx)) continue;
      if (bulkOpMeta[idx].action === "insert") {
        added.push(bulkOpMeta[idx].email);
      } else {
        restored.push(bulkOpMeta[idx].email);
      }
    }

    const partialFailure = failed.length > 0;
    const statusCode = partialFailure ? 207 : added.length > 0 ? 201 : 200;

    return res.status(statusCode).json({
      success: !partialFailure || added.length > 0 || restored.length > 0,
      message: partialFailure
        ? `Bulk import partially completed: ${added.length} added, ${restored.length} restored, ${skippedActive.length + skippedRevoked.length} skipped, ${invalid.length} invalid, ${failed.length} failed.`
        : `Bulk import completed: ${added.length} added, ${restored.length} restored, ${skippedActive.length + skippedRevoked.length} skipped, ${invalid.length} invalid.`,
      summary: {
        submittedCount: rawEntries.filter((x) => String(x || "").trim()).length,
        uniqueValidCount: uniqueValidEmails.length,
        duplicatesRemoved,
        invalidCount: invalid.length,
        insertedCount: added.length,
        restoredCount: restored.length,
        skippedActiveCount: skippedActive.length,
        skippedRevokedCount: skippedRevoked.length,
        failedCount: failed.length,
      },
      added,
      restored,
      skippedActive,
      skippedRevoked,
      invalid,
      failed,
    });
  } catch (error) {
    console.error("Bulk add approved testers error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to bulk import approved testers.",
    });
  }
};

/**
 * @desc    Restore a previously revoked tester email (Admin only)
 * @route   PATCH /api/auth/approved-testers/:email/restore
 * @access  Private (Admin)
 */
const restoreApprovedTester = async (req, res) => {
  try {
    const normalizedEmail = normalizeEmail(decodeURIComponent(req.params.email || ""));

    if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    const existing = await ApprovedTester.findOne({ email: normalizedEmail });
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Tester email not found in allowlist.",
      });
    }

    if (existing.status === "active") {
      return res.status(200).json({
        success: true,
        alreadyActive: true,
        message: `${normalizedEmail} is already active.`,
        tester: existing,
      });
    }

    const tester = await ApprovedTester.findOneAndUpdate(
      { _id: existing._id, status: "revoked" },
      { $set: { status: "active", addedBy: req.user._id } },
      { returnDocument: "after", runValidators: true }
    );

    return res.status(200).json({
      success: true,
      alreadyActive: false,
      message: `Access restored for ${normalizedEmail}.`,
      tester,
    });
  } catch (error) {
    console.error("Restore approved tester error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to restore tester access.",
    });
  }
};

/**
 * @desc    Revoke an approved tester email (Admin only)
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
    });
  } catch (error) {
    console.error("Revoke approved tester error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to revoke tester access.",
    });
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
  bulkAddApprovedTesters,
  restoreApprovedTester,
  revokeApprovedTester,
};
