const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");
const ApprovedTester = require("../models/ApprovedTester");
const { isInviteOnlyMode } = require("../config/authMode");
const {
  RevocationStoreError,
  isTokenRevoked,
  isTokenRevokedInMemory,
} = require("../utils/tokenRevocation");

/**
 * Middleware to verify JWT and attach authenticated user to req.user
 */
const protect = async (req, res, next) => {
  let token;

  // 1. Check for Bearer token in Authorization header
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer ")
  ) {
    try {
      token = req.headers.authorization.split(" ")[1];

      // 2. Verify token with pinned symmetric algorithm & claim check
      const decoded = jwt.verify(token, process.env.JWT_SECRET, {
        algorithms: ["HS256"],
      });

      if (
        !decoded ||
        typeof decoded !== "object" ||
        typeof decoded.id !== "string" ||
        !mongoose.Types.ObjectId.isValid(decoded.id)
      ) {
        return res.status(401).json({
          success: false,
          message: "Invalid token, authorization denied",
        });
      }

      if (await isTokenRevoked(token)) {
        return res.status(401).json({
          success: false,
          message: "Token has been revoked, please log in again",
        });
      }

      // 3. Retrieve user from database (never include password)
      const user = await User.findById(decoded.id).select("-password");

      if (!user) {
        return res.status(401).json({
          success: false,
          message: "User not found or account no longer active",
        });
      }

      // Check if user is email verified
      if (!user.isEmailVerified) {
        return res.status(403).json({
          success: false,
          message: "Email address is not verified. Access forbidden.",
          isEmailVerified: false,
        });
      }

      // Enforce immediate invite revocation for non-admin users in invite_only mode
      if (isInviteOnlyMode() && user.role !== "admin") {
        const normalizedEmail = String(user.email || "").trim().toLowerCase();
        const activeInvite = await ApprovedTester.findOne({
          email: normalizedEmail,
          status: "active",
        })
          .select("_id")
          .lean();

        if (!activeInvite) {
          return res.status(403).json({
            success: false,
            code: "INVITE_ACCESS_REVOKED",
            message: "Your invite-only access has been revoked or is not active.",
          });
        }
      }

      // Close concurrency window: reject if logout revoked this token while User lookup awaited I/O
      if (isTokenRevokedInMemory(token)) {
        return res.status(401).json({
          success: false,
          message: "Token has been revoked, please log in again",
        });
      }

      // 4. Attach authenticated user to request object
      req.user = user;
      return next();
    } catch (error) {
      if (error instanceof RevocationStoreError || error.code === "REVOCATION_STORE_UNAVAILABLE") {
        return res.status(503).json({
          success: false,
          message: "Authentication service temporarily unavailable",
        });
      }

      if (error.name === "TokenExpiredError") {
        return res.status(401).json({
          success: false,
          message: "Token has expired, please log in again",
        });
      }

      return res.status(401).json({
        success: false,
        message: "Invalid token, authorization denied",
      });
    }
  }

  // If no token found in header
  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Not authorized, no token provided",
    });
  }
};

/**
 * Middleware to restrict access to platform administrators.
 * Must be used after `protect`.
 */
const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({
      success: false,
      message: "Administrator privileges are required for this action.",
    });
  }
  return next();
};

module.exports = { protect, requireAdmin };
