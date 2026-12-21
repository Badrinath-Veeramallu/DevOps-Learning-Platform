const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { generateUniqueFriendId } = require("../utils/friendIdGenerator");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: [2, "Name must be at least 2 characters long"],
      maxlength: [50, "Name cannot exceed 50 characters"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      trim: true,
      lowercase: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        "Please provide a valid email address",
      ],
    },
    password: {
      type: String,
      required: [
        function () {
          // Password is required for local accounts (not required if registered via Google OAuth)
          return !this.googleId;
        },
        "Password is required",
      ],
      minlength: [8, "Password must be at least 8 characters long"],
      select: false, // Ensures password hash is never returned in queries by default
    },
    avatar: {
      type: String,
      default: "",
    },
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },
    authProvider: {
      type: String,
      enum: ["local", "google"],
      default: "local",
    },
    googleId: {
      type: String,
      default: null,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    username: {
      type: String,
      trim: true,
      lowercase: true,
      minlength: [3, "Username must be at least 3 characters long"],
      maxlength: [24, "Username cannot exceed 24 characters"],
      match: [
        /^[a-z0-9_]{3,24}$/,
        "Username may only contain lowercase letters, numbers, and underscores",
      ],
      default: undefined,
    },
    friendId: {
      type: String,
      trim: true,
      uppercase: true,
      default: undefined,
    },
    bio: {
      type: String,
      trim: true,
      maxlength: [200, "Bio cannot exceed 200 characters"],
      default: "",
    },
    privacy: {
      showLearningProgress: {
        type: Boolean,
        default: true,
      },
      showStreaksAndAchievements: {
        type: Boolean,
        default: true,
      },
      showArenaActivity: {
        type: Boolean,
        default: true,
      },
    },
    learningPoints: {
      balance: {
        type: Number,
        default: 0,
        min: 0,
      },
      totalEarned: {
        type: Number,
        default: 0,
        min: 0,
      },
      totalSpent: {
        type: Number,
        default: 0,
        min: 0,
      },
      registrationBonusAwarded: {
        type: Boolean,
        default: false,
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: function (doc, ret) {
        delete ret.password;
        delete ret.__v;
        delete ret.arena;
        return ret;
      },
    },
  }
);

// Sparse unique indexes for Friends System identity lookup
userSchema.index({ username: 1 }, { unique: true, sparse: true });
userSchema.index({ friendId: 1 }, { unique: true, sparse: true });
userSchema.index({ "learningPoints.totalEarned": -1 });

// Ensure new users always receive a permanent unique Friend ID, and never regenerate on profile updates
userSchema.pre("save", async function () {
  if (!this.friendId) {
    this.friendId = await generateUniqueFriendId(this.constructor);
  }

  // Only hash the password if it has been modified or is new
  if (!this.isModified("password") || !this.password) {
    return;
  }

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Instance method to compare plain password with hashed password
userSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

const User = mongoose.model("User", userSchema);

module.exports = User;
