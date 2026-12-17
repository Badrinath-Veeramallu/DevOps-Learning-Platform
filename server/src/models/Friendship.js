const mongoose = require("mongoose");

const friendshipSchema = new mongoose.Schema(
  {
    userA: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    userB: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "accepted", "rejected"],
      default: "pending",
      required: true,
    },
    rejectedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

/**
 * Returns [userA, userB] in consistent lexicographical order so the same pair
 * can never be stored twice in opposite directions.
 */
friendshipSchema.statics.sortUserPair = function sortUserPair(id1, id2) {
  const s1 = String(id1);
  const s2 = String(id2);
  return s1 <= s2 ? [id1, id2] : [id2, id1];
};

// Prevent duplicate relationships in opposite directions
friendshipSchema.index({ userA: 1, userB: 1 }, { unique: true });
friendshipSchema.index({ userA: 1, status: 1 });
friendshipSchema.index({ userB: 1, status: 1 });
friendshipSchema.index({ requestedBy: 1, status: 1 });

const Friendship = mongoose.model("Friendship", friendshipSchema);

module.exports = Friendship;
