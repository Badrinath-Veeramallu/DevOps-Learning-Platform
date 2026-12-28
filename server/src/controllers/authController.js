const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");
const ApprovedTester = require("../models/ApprovedTester");
const OtpVerification = require("../models/OtpVerification");
const {
  isInviteOnlyMode,
  getAllowedAndroidGoogleClientIds,
} = require("../config/authMode");
const {
  generateOtp,
  hashOtp,
  verifyOtpHash,
  OTP_EXPIRY_MS,
  RESEND_COOLDOWN_MS,
  MAX_ATTEMPTS,
} = require("../utils/otpUtils");
const { sendOtpEmail } = require("../utils/emailService");
const {
  ensureUserHasFriendId,
  validateUsername,
} = require("../utils/friendIdGenerator");
const {
  awardRegistrationBonus,
  formatWallet,
} = require("../services/learningPointsService");
const { revokeToken } = require("../utils/tokenRevocation");

const buildSafeAuthUser = (user) => ({
  id: user._id,
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  avatar: user.avatar,
  username: user.username || null,
  friendId: user.friendId || null,
  bio: user.bio || "",
  privacy: {
    showLearningProgress: user.privacy?.showLearningProgress !== false,
    showStreaksAndAchievements: user.privacy?.showStreaksAndAchievements !== false,
    showArenaActivity: user.privacy?.showArenaActivity !== false,
  },
  learningPoints: formatWallet(user),
  isEmailVerified: user.isEmailVerified,
  authProvider: user.authProvider,
  createdAt: user.createdAt,
});

// Helper function to issue platform JWT
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
};

// Singleton OAuth2Client to preserve in-memory certificate cache across requests
let googleOAuthClient = null;
const getGoogleOAuthClient = (clientId) => {
  if (!googleOAuthClient) {
    googleOAuthClient = new OAuth2Client(clientId);
  }
  return googleOAuthClient;
};

/**
 * @desc    Register a new user & dispatch email verification OTP
 * @route   POST /api/auth/register
 * @access  Public
 */
const register = async (req, res) => {
  try {
    if (isInviteOnlyMode()) {
      return res.status(403).json({
        success: false,
        code: "INVITE_ONLY_MODE",
        message: "Open registration is currently disabled. LearnOps is in invite-only testing mode.",
      });
    }

    const { name, email, password, username: rawUsername } = req.body;

    // 1. Validate mandatory fields
    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Please provide name, email, and password",
      });
    }

    // Optional username validation during registration
    let cleanUsername;
    if (rawUsername !== undefined && rawUsername !== null && String(rawUsername).trim() !== "") {
      const check = validateUsername(String(rawUsername));
      if (!check.valid) {
        return res.status(400).json({
          success: false,
          message: check.message,
        });
      }
      cleanUsername = check.username;
    }

    // 2. Validate password strength (min 8 chars, upper, lower, digit, special)
    const STRONG_PW_REGEX =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[@#$!%&*^()_+=\-{}[\]|\\:;"'<>,.?/~`]).{8,}$/;
    if (!STRONG_PW_REGEX.test(password)) {
      return res.status(400).json({
        success: false,
        message:
          "Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a special character (e.g. @, #, $, !).",
      });
    }

    // 3. Normalize email
    const normalizedEmail = email.toLowerCase().trim();

    // 4. Check for existing account
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser && existingUser.isEmailVerified) {
      return res.status(409).json({
        success: false,
        message: "An account with this email address already exists",
      });
    }

    if (cleanUsername) {
      const usernameOwner = await User.findOne({ username: cleanUsername }).select("_id");
      if (usernameOwner && (!existingUser || String(usernameOwner._id) !== String(existingUser._id))) {
        return res.status(409).json({
          success: false,
          message: "This username is already taken",
        });
      }
    }

    // Step 2: Create or prepare the pending, unverified account safely
    let user;
    if (existingUser && !existingUser.isEmailVerified) {
      existingUser.name = name.trim();
      existingUser.password = password; // Will be re-hashed by pre-save hook
      if (cleanUsername) {
        existingUser.username = cleanUsername;
      }
      user = await existingUser.save();
    } else {
      user = await User.create({
        name: name.trim(),
        email: normalizedEmail,
        password,
        ...(cleanUsername ? { username: cleanUsername } : {}),
        isEmailVerified: false,
        authProvider: "local",
      });
    }

    // Step 3: Generate and persist the hashed OTP
    const otp = generateOtp();
    const otpHash = hashOtp(otp, normalizedEmail);

    // Invalidate previous unconsumed email-verification OTPs for this email
    await OtpVerification.updateMany(
      { email: normalizedEmail, purpose: "email_verify", isConsumed: false },
      { $set: { isConsumed: true } }
    );

    const otpRecord = await OtpVerification.create({
      email: normalizedEmail,
      purpose: "email_verify",
      otpHash,
      expiresAt: new Date(Date.now() + OTP_EXPIRY_MS),
      attempts: 0,
      lastSentAt: new Date(),
      isConsumed: false,
    });

    // Step 4: Attempt to send the OTP email
    try {
      await sendOtpEmail(normalizedEmail, otp);
    } catch (emailErr) {
      console.error("Email delivery failed during registration:", emailErr.message);

      // Invalidate the unsent OTP record so an un-delivered code cannot linger
      await OtpVerification.updateOne(
        { _id: otpRecord._id },
        { $set: { isConsumed: true } }
      );

      const isConfigError = emailErr.code === "SMTP_NOT_CONFIGURED";
      return res.status(isConfigError ? 503 : 500).json({
        success: false,
        code: emailErr.code || "EMAIL_DELIVERY_FAILED",
        message: isConfigError
          ? "Email delivery service is not configured on the server."
          : "Failed to deliver verification email. Please check your email or try again.",
        email: normalizedEmail,
        canRetry: true,
      });
    }

    // Step 5: Return success only when the email send operation succeeds
    return res.status(201).json({
      success: true,
      message: "Verification code sent to your email. Please verify your account.",
      email: normalizedEmail,
      requireOtp: true,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      const messages = Object.values(error.errors).map((val) => val.message);
      return res.status(400).json({
        success: false,
        message: messages.join(", "),
      });
    }

    if (error.code === 11000) {
      const isUsernameDup = error.keyPattern && error.keyPattern.username;
      return res.status(409).json({
        success: false,
        message: isUsernameDup
          ? "This username is already taken"
          : "An account with this email address already exists",
      });
    }

    console.error("Registration error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error during registration",
    });
  }
};

/**
 * @desc    Verify email address using 6-digit OTP
 * @route   POST /api/auth/verify-email
 * @access  Public
 */
const verifyEmail = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        message: "Please provide both email and 6-digit verification code",
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const cleanOtp = otp.toString().trim();

    if (!/^\d{6}$/.test(cleanOtp)) {
      return res.status(400).json({
        success: false,
        message: "Verification code must be exactly 6 numeric digits",
      });
    }

    // 1. Locate user
    const user = await User.findOne({ email: normalizedEmail });

    // In invite_only mode, legacy email verification is restricted to active approved testers and admins
    if (isInviteOnlyMode()) {
      const approvedDoc = await ApprovedTester.findOne({
        email: normalizedEmail,
        status: "active",
      })
        .select("_id")
        .lean();
      if (!approvedDoc && user?.role !== "admin") {
        return res.status(403).json({
          success: false,
          code: "INVITE_ONLY_ACCESS_DENIED",
          message: "Access is restricted to invited testers. Please use an invited email.",
        });
      }
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "No account found for this email address",
      });
    }

    if (user.isEmailVerified) {
      return res.status(400).json({
        success: false,
        message: "This account is already verified. Please sign in.",
        isAlreadyVerified: true,
      });
    }

    // 2. Find active, unconsumed email-verification OTP record (never accept invite_otp)
    const otpRecord = await OtpVerification.findOne({
      email: normalizedEmail,
      purpose: "email_verify",
      isConsumed: false,
    }).sort({ createdAt: -1 });

    if (!otpRecord) {
      return res.status(400).json({
        success: false,
        message: "No active verification code found. Please request a new code.",
      });
    }

    // 3. Check expiration
    if (new Date() > otpRecord.expiresAt) {
      return res.status(400).json({
        success: false,
        message: "Verification code has expired. Please request a new code.",
      });
    }

    // 4. Check maximum attempts limit
    if (otpRecord.attempts >= MAX_ATTEMPTS) {
      return res.status(400).json({
        success: false,
        message: "Too many failed attempts. This code is invalidated. Please request a new code.",
      });
    }

    // 5. Constant-time hash verification
    const isValid = verifyOtpHash(cleanOtp, normalizedEmail, otpRecord.otpHash);

    if (!isValid) {
      // Increment attempt counter atomically with conditional cap
      const updatedRecord = await OtpVerification.findOneAndUpdate(
        {
          _id: otpRecord._id,
          purpose: "email_verify",
          isConsumed: false,
          attempts: { $lt: MAX_ATTEMPTS },
        },
        { $inc: { attempts: 1 } },
        { returnDocument: "after" }
      );

      if (!updatedRecord) {
        return res.status(400).json({
          success: false,
          message: "Too many failed attempts. This code is invalidated. Please request a new code.",
        });
      }

      const attemptsRemaining = Math.max(0, MAX_ATTEMPTS - updatedRecord.attempts);

      if (attemptsRemaining === 0) {
        await OtpVerification.updateOne(
          { _id: otpRecord._id, isConsumed: false },
          { $set: { isConsumed: true } }
        );
        return res.status(400).json({
          success: false,
          message: "Too many failed attempts. This code is invalidated. Please request a new code.",
        });
      }

      return res.status(400).json({
        success: false,
        message: `Invalid verification code. ${attemptsRemaining} attempt(s) remaining.`,
      });
    }

    // 6. Atomically mark OTP as consumed to prevent concurrent race conditions
    const consumed = await OtpVerification.findOneAndUpdate(
      {
        _id: otpRecord._id,
        purpose: "email_verify",
        isConsumed: false,
        attempts: { $lt: MAX_ATTEMPTS },
        expiresAt: { $gt: new Date() },
      },
      { $set: { isConsumed: true } },
      { returnDocument: "after" }
    );

    if (!consumed) {
      return res.status(400).json({
        success: false,
        message: "Verification code has already been used.",
      });
    }

    // 7. Mark user account as verified & ensure Friend ID exists
    user.isEmailVerified = true;
    await user.save();
    await ensureUserHasFriendId(User, user);

    // 7b. Award one-time +15 LP registration bonus (idempotent)
    let lpAward = null;
    try {
      lpAward = await awardRegistrationBonus(user._id);
      if (lpAward?.wallet) {
        user.learningPoints = {
          ...(user.learningPoints?.toObject ? user.learningPoints.toObject() : user.learningPoints),
          ...lpAward.wallet,
          registrationBonusAwarded: true,
        };
      }
    } catch (lpErr) {
      console.error("[LP] Registration bonus error on verifyEmail:", lpErr.message);
    }

    // 8. Invalidate any remaining email-verification OTP records for this email
    await OtpVerification.updateMany(
      { email: normalizedEmail, purpose: "email_verify", isConsumed: false },
      { $set: { isConsumed: true } }
    );

    // 9. Issue signed JWT for immediate session start
    const token = generateToken(user._id);

    return res.status(200).json({
      success: true,
      message: "Email verified successfully",
      token,
      user: buildSafeAuthUser(user),
    });
  } catch (error) {
    console.error("Email verification error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error during email verification",
    });
  }
};

/**
 * @desc    Resend OTP verification code with rate limiting & cooldown
 * @route   POST /api/auth/resend-otp
 * @access  Public
 */
const resendOtp = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Please provide your email address",
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // 1. Locate user
    const user = await User.findOne({ email: normalizedEmail });

    if (isInviteOnlyMode()) {
      const approvedDoc = await ApprovedTester.findOne({
        email: normalizedEmail,
        status: "active",
      })
        .select("_id")
        .lean();
      if (!approvedDoc && user?.role !== "admin") {
        return res.status(403).json({
          success: false,
          code: "INVITE_ONLY_ACCESS_DENIED",
          message: "Access is restricted to invited testers. Please use an invited email.",
        });
      }
    }

    if (!user) {
      // Safe generic message to reduce account enumeration
      return res.status(200).json({
        success: true,
        message: "If an account exists with this email, a new verification code has been sent.",
      });
    }

    if (user.isEmailVerified) {
      return res.status(400).json({
        success: false,
        message: "This account is already verified. Please sign in.",
      });
    }

    // 2. Check 60-second resend cooldown
    const latestOtp = await OtpVerification.findOne({
      email: normalizedEmail,
      purpose: "email_verify",
    }).sort({ createdAt: -1 });

    if (latestOtp && latestOtp.lastSentAt) {
      const elapsedMs = Date.now() - latestOtp.lastSentAt.getTime();
      if (elapsedMs < RESEND_COOLDOWN_MS) {
        const remainingSeconds = Math.ceil((RESEND_COOLDOWN_MS - elapsedMs) / 1000);
        return res.status(429).json({
          success: false,
          message: `Please wait ${remainingSeconds} second(s) before requesting another code.`,
          retryAfter: remainingSeconds,
        });
      }
    }

    // 3. Generate new OTP and hash
    const otp = generateOtp();
    const otpHash = hashOtp(otp, normalizedEmail);

    // 4. Send email
    try {
      await sendOtpEmail(normalizedEmail, otp);
    } catch (emailErr) {
      console.error("Resend OTP email delivery failed:", emailErr.message);
      return res.status(500).json({
        success: false,
        message:
          emailErr.code === "SMTP_NOT_CONFIGURED"
            ? "Email delivery service is not configured on the server."
            : "Failed to send verification email. Please try again later.",
      });
    }

    // 5. Invalidate previous email-verification codes
    await OtpVerification.updateMany(
      { email: normalizedEmail, purpose: "email_verify", isConsumed: false },
      { $set: { isConsumed: true } }
    );

    // 6. Create new active email-verification OTP record
    await OtpVerification.create({
      email: normalizedEmail,
      purpose: "email_verify",
      otpHash,
      expiresAt: new Date(Date.now() + OTP_EXPIRY_MS),
      attempts: 0,
      lastSentAt: new Date(),
      isConsumed: false,
    });

    return res.status(200).json({
      success: true,
      message: "A new verification code has been sent to your email.",
    });
  } catch (error) {
    console.error("Resend OTP error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error during OTP resend",
    });
  }
};

/**
 * @desc    Authenticate user & get token (requires verified email)
 * @route   POST /api/auth/login
 * @access  Public
 */
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // 1. Validate mandatory fields
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Please provide both email and password",
      });
    }

    // 2. Normalize email
    const normalizedEmail = email.toLowerCase().trim();

    // 3. Enforce invite-only restriction unconditionally on all /login endpoints
    const isInviteRestricted = isInviteOnlyMode();

    // 4. Find user and explicitly include password
    const user = await User.findOne({ email: normalizedEmail }).select("+password");

    if (isInviteRestricted) {
      const approvedDoc = await ApprovedTester.findOne({
        email: normalizedEmail,
        status: "active",
      })
        .select("_id")
        .lean();
      if (!approvedDoc && user?.role !== "admin") {
        return res.status(403).json({
          success: false,
          code: "INVITE_ONLY_ACCESS_DENIED",
          message: "Access is restricted to invited testers. Please use an invited email.",
        });
      }
    }

    // 5. Generic 401 error if user not found (prevents account enumeration)
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // 5. Handle account registered via Google OAuth without local password
    if (!user.password && user.googleId) {
      return res.status(400).json({
        success: false,
        message: "This account was created with Google Sign-In. Please sign in with Google.",
      });
    }

    // 6. Verify password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // 7. Check if account is verified
    if (!user.isEmailVerified) {
      return res.status(403).json({
        success: false,
        message: "Your email address is not verified. Please verify your email before signing in.",
        isEmailVerified: false,
        email: user.email,
      });
    }

    // 8. Ensure permanent Friend ID exists & issue signed JWT
    await ensureUserHasFriendId(User, user);
    const token = generateToken(user._id);

    // 9. Return safe user data and token
    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: buildSafeAuthUser(user),
    });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error during login",
    });
  }
};

/**
 * @desc    Get currently authenticated user's safe profile
 * @route   GET /api/auth/me
 * @access  Private (Requires Bearer token)
 */
const getMe = async (req, res) => {
  try {
    await ensureUserHasFriendId(User, req.user);
    return res.status(200).json({
      success: true,
      user: buildSafeAuthUser(req.user),
    });
  } catch (error) {
    console.error("Get profile error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error fetching user profile",
    });
  }
};

/**
 * @desc    Authenticate with Google ID token
 * @route   POST /api/auth/google
 * @access  Public
 */
const googleLogin = async (req, res) => {
  try {
    const idToken = req.body.idToken || req.body.credential || req.body.token;

    if (!idToken) {
      return res.status(400).json({
        success: false,
        message: "Google ID token is required",
      });
    }

    const googleClientId = process.env.GOOGLE_CLIENT_ID;
    if (!googleClientId) {
      return res.status(500).json({
        success: false,
        message: "Google authentication is not configured on the server",
      });
    }

    // Verify Google ID token using cached OAuth2Client to reuse certificateCache
    const client = getGoogleOAuthClient(googleClientId);
    let payload;

    try {
      const ticket = await client.verifyIdToken({
        idToken,
        audience: googleClientId,
      });
      payload = ticket.getPayload();
    } catch (verifyError) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired Google token",
      });
    }

    if (!payload || !payload.email) {
      return res.status(400).json({
        success: false,
        message: "Unable to retrieve user information from Google",
      });
    }

    // In invite_only mode, only allow cryptographically verified Android OAuth client tokens (azp)
    if (isInviteOnlyMode()) {
      const allowedAndroidIds = getAllowedAndroidGoogleClientIds();
      const isVerifiedAndroidToken = Boolean(
        payload.azp && allowedAndroidIds.includes(payload.azp)
      );
      if (!isVerifiedAndroidToken) {
        return res.status(403).json({
          success: false,
          code: "INVITE_ONLY_MODE",
          message: "Google Sign-In is disabled on the web during invite-only testing.",
        });
      }
    }

    if (!payload.email_verified) {
      return res.status(401).json({
        success: false,
        message: "Google email address is not verified",
      });
    }

    const normalizedEmail = payload.email.toLowerCase().trim();

    // Find existing user by verified email
    let user = await User.findOne({ email: normalizedEmail });

    // In invite_only mode, even verified Android Google Sign-In tokens must belong to
    // an approved tester or admin account.
    if (isInviteOnlyMode()) {
      const approvedDoc = await ApprovedTester.findOne({
        email: normalizedEmail,
        status: "active",
      })
        .select("_id")
        .lean();
      if (!approvedDoc && user?.role !== "admin") {
        return res.status(403).json({
          success: false,
          code: "INVITE_ONLY_ACCESS_DENIED",
          message: "Access is restricted to invited testers. Please use an invited email.",
        });
      }
    }

    if (user) {
      let needsSave = false;
      if (!user.googleId) {
        user.googleId = payload.sub;
        needsSave = true;
      }
      if (!user.avatar && payload.picture) {
        user.avatar = payload.picture;
        needsSave = true;
      }
      // Trusted Google verified identity marks email as verified
      if (!user.isEmailVerified) {
        user.isEmailVerified = true;
        needsSave = true;
      }
      if (needsSave) {
        await user.save();
      }
    } else {
      user = await User.create({
        name: payload.name || normalizedEmail.split("@")[0],
        email: normalizedEmail,
        googleId: payload.sub,
        avatar: payload.picture || "",
        authProvider: "google",
        isEmailVerified: true, // Trusted verified Google email
      });

      // Award one-time +15 LP registration bonus for brand-new Google account
      try {
        const lpAward = await awardRegistrationBonus(user._id);
        if (lpAward?.wallet) {
          user.learningPoints = {
            ...(user.learningPoints?.toObject ? user.learningPoints.toObject() : user.learningPoints),
            ...lpAward.wallet,
            registrationBonusAwarded: true,
          };
        }
      } catch (lpErr) {
        console.error("[LP] Registration bonus error on googleLogin:", lpErr.message);
      }
    }

    // Ensure permanent Friend ID & issue platform JWT
    await ensureUserHasFriendId(User, user);
    const token = generateToken(user._id);

    return res.status(200).json({
      success: true,
      message: "Google sign-in successful",
      token,
      user: buildSafeAuthUser(user),
    });
  } catch (error) {
    console.error("Google login error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error during Google authentication",
    });
  }
};

/**
 * @desc    Update currently authenticated user's profile (full name)
 * @route   PUT /api/auth/profile
 * @access  Private (Requires Bearer token)
 */
const updateProfile = async (req, res) => {
  try {
    const { name, bio, privacy } = req.body || {};

    if (name !== undefined) {
      if (typeof name !== "string" || name.trim().length < 2) {
        return res.status(400).json({
          success: false,
          message: "Full name must be at least 2 characters long",
        });
      }
      if (name.trim().length > 50) {
        return res.status(400).json({
          success: false,
          message: "Full name cannot exceed 50 characters",
        });
      }
    } else if (bio === undefined && privacy === undefined) {
      return res.status(400).json({
        success: false,
        message: "Full name must be at least 2 characters long",
      });
    }

    if (bio !== undefined) {
      if (typeof bio !== "string" || bio.trim().length > 200) {
        return res.status(400).json({
          success: false,
          message: "Bio must be a string up to 200 characters",
        });
      }
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (name !== undefined) {
      user.name = name.trim();
    }
    if (bio !== undefined) {
      user.bio = bio.trim();
    }
    if (privacy && typeof privacy === "object") {
      user.privacy = {
        showLearningProgress:
          typeof privacy.showLearningProgress === "boolean"
            ? privacy.showLearningProgress
            : user.privacy?.showLearningProgress !== false,
        showStreaksAndAchievements:
          typeof privacy.showStreaksAndAchievements === "boolean"
            ? privacy.showStreaksAndAchievements
            : user.privacy?.showStreaksAndAchievements !== false,
        showArenaActivity:
          typeof privacy.showArenaActivity === "boolean"
            ? privacy.showArenaActivity
            : user.privacy?.showArenaActivity !== false,
      };
    }

    await user.save();
    await ensureUserHasFriendId(User, user);

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: buildSafeAuthUser(user),
    });
  } catch (error) {
    console.error("Update profile error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error updating user profile",
    });
  }
};

/**
 * @desc    Check if a username is valid and available
 * @route   GET /api/auth/username-available?username=...
 * @access  Public
 */
const checkUsernameAvailability = async (req, res) => {
  try {
    const raw = req.query.username || "";
    const check = validateUsername(String(raw));
    if (!check.valid) {
      return res.status(200).json({
        success: true,
        available: false,
        username: check.username,
        message: check.message,
      });
    }

    const existing = await User.exists({ username: check.username });
    return res.status(200).json({
      success: true,
      available: !existing,
      username: check.username,
      message: existing ? "This username is already taken." : "Username is available.",
    });
  } catch (error) {
    console.error("Username availability error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to check username availability",
    });
  }
};

/**
 * @desc    Complete one-time username setup for existing users without a username
 * @route   POST /api/auth/username
 * @access  Private (Requires Bearer token)
 */
const setUsername = async (req, res) => {
  try {
    const { username: rawUsername } = req.body || {};
    const check = validateUsername(String(rawUsername || ""));
    if (!check.valid) {
      return res.status(400).json({
        success: false,
        message: check.message,
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (user.username && user.username !== check.username) {
      return res.status(409).json({
        success: false,
        message: "Username is already set for this account.",
      });
    }

    const taken = await User.findOne({ username: check.username }).select("_id");
    if (taken && String(taken._id) !== String(user._id)) {
      return res.status(409).json({
        success: false,
        message: "This username is already taken.",
      });
    }

    user.username = check.username;
    await user.save();
    await ensureUserHasFriendId(User, user);

    return res.status(200).json({
      success: true,
      message: "Username saved successfully",
      user: buildSafeAuthUser(user),
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This username is already taken.",
      });
    }
    console.error("Set username error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error setting username",
    });
  }
};

/**
 * @desc    Revoke the current Bearer token on logout
 * @route   POST /api/auth/logout
 * @access  Private (Requires Bearer token)
 */
const logout = async (req, res) => {
  try {
    const authHeader = req.headers.authorization || "";
    const rawToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (rawToken) {
      let expEpochSec = null;
      try {
        const decoded = jwt.decode(rawToken);
        if (decoded && typeof decoded.exp === "number") {
          expEpochSec = decoded.exp;
        }
      } catch {
        // Ignore decode issues; fallback TTL handles revocation expiry
      }
      const revokeRes = await revokeToken(rawToken, {
        userId: req.user?._id || null,
        expEpochSec,
      });
      if (revokeRes && revokeRes.tokenHash) {
        try {
          const { disconnectSocketsByTokenHash } = require("../socket/socketServer");
          disconnectSocketsByTokenHash(revokeRes.tokenHash);
        } catch {
          // Non-fatal if socket server is not initialized
        }
      }
    }

    return res.status(200).json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (error) {
    console.error("Logout error:", error);
    const status = error && error.statusCode === 503 ? 503 : 500;
    return res.status(status).json({
      success: false,
      message:
        status === 503
          ? "Authentication revocation service temporarily unavailable"
          : "Internal server error during logout",
    });
  }
};

/**
 * @desc    Return non-sensitive public auth configuration (Google OAuth Client ID)
 * @route   GET /api/auth/public-config
 * @access  Public
 */
const getPublicAuthConfig = (req, res) => {
  const rawClientId = String(process.env.GOOGLE_CLIENT_ID || "").trim();
  const googleClientId =
    rawClientId && !rawClientId.includes("your_google_client_id")
      ? rawClientId
      : null;

  return res.status(200).json({
    success: true,
    googleClientId,
  });
};

module.exports = {
  register,
  verifyEmail,
  resendOtp,
  login,
  getMe,
  googleLogin,
  logout,
  updateProfile,
  checkUsernameAvailability,
  setUsername,
  getPublicAuthConfig,
  buildSafeAuthUser,
  generateToken,
};
