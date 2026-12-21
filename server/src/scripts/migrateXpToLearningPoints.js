/**
 * Safe, idempotent migration script: Archive Legacy XP -> Initialize Learning Points (LP).
 *
 * Rules enforced:
 * 1. NEVER converts historical XP balances into Learning Points.
 * 2. Archives legacy `xptransactions` into `xp_transactions_archive` (non-destructive).
 * 3. Archives legacy `User.arena` balances into `xp_user_balances_archive` (non-destructive).
 * 4. Grants each existing user a controlled ONE-TIME introductory balance of +15 LP
 *    with `registrationBonusAwarded: true` so they can never also receive a registration bonus.
 * 5. Preserves ALL learning progress, achievements, friends, battles, and activity records.
 * 6. Unsets legacy `User.arena` field ONLY after archival succeeds (skip with --keep-arena).
 *
 * Usage:
 *   node src/scripts/migrateXpToLearningPoints.js --dry-run
 *   node src/scripts/migrateXpToLearningPoints.js
 */
require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../models/User");
const { LearningPointTransaction } = require("../models/LearningPointTransaction");

const INTRODUCTORY_LP = 15;
const DRY_RUN = process.argv.includes("--dry-run");
const KEEP_ARENA = process.argv.includes("--keep-arena");

async function run() {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!uri) {
    console.error("ERROR: MONGODB_URI is not set in environment.");
    process.exit(1);
  }

  console.log(`[LP Migration] Connecting (dryRun=${DRY_RUN}, keepArena=${KEEP_ARENA})...`);
  await mongoose.connect(uri);
  const db = mongoose.connection.db;

  const stats = {
    xpTransactionsFound: 0,
    xpTransactionsArchived: 0,
    usersTotal: 0,
    usersWithArenaSnapshot: 0,
    usersArchived: 0,
    usersGrantedIntroLp: 0,
    usersAlreadyMigrated: 0,
    usersArenaUnset: 0,
  };

  try {
    // 1. Archive legacy xptransactions collection (if it exists)
    const collections = await db.listCollections().toArray();
    const hasXpTx = collections.some((c) => c.name === "xptransactions");

    if (hasXpTx) {
      const xpTxCol = db.collection("xptransactions");
      const archiveTxCol = db.collection("xp_transactions_archive");
      const totalXpTx = await xpTxCol.countDocuments();
      stats.xpTransactionsFound = totalXpTx;

      if (!DRY_RUN && totalXpTx > 0) {
        const cursor = xpTxCol.find({});
        const archivedAt = new Date();
        for await (const doc of cursor) {
          const res = await archiveTxCol.updateOne(
            { _id: doc._id },
            { $setOnInsert: { ...doc, archivedAt } },
            { upsert: true }
          );
          if (res.upsertedCount > 0) stats.xpTransactionsArchived += 1;
        }
      }
    }

    // 2. Inspect users, archive arena balances, grant one-time +15 LP intro balance
    const usersCol = db.collection("users");
    const archiveUsersCol = db.collection("xp_user_balances_archive");
    const users = await usersCol.find({}).toArray();
    stats.usersTotal = users.length;

    const now = new Date();

    for (const user of users) {
      const hasArena = Boolean(user.arena && typeof user.arena === "object");
      if (hasArena) {
        stats.usersWithArenaSnapshot += 1;
        if (!DRY_RUN) {
          const res = await archiveUsersCol.updateOne(
            { userId: user._id },
            {
              $setOnInsert: {
                userId: user._id,
                email: user.email,
                legacyArena: user.arena,
                archivedAt: now,
              },
            },
            { upsert: true }
          );
          if (res.upsertedCount > 0) stats.usersArchived += 1;
        }
      }

      const alreadyGranted = Boolean(user.learningPoints?.registrationBonusAwarded);
      if (alreadyGranted) {
        stats.usersAlreadyMigrated += 1;
      } else {
        stats.usersGrantedIntroLp += 1;
        if (!DRY_RUN) {
          const idempotencyKey = `${user._id}:migration_grant:initial_15lp`;
          const claimed = await usersCol.findOneAndUpdate(
            {
              _id: user._id,
              "learningPoints.registrationBonusAwarded": { $ne: true },
            },
            {
              $set: { "learningPoints.registrationBonusAwarded": true },
              $inc: {
                "learningPoints.balance": INTRODUCTORY_LP,
                "learningPoints.totalEarned": INTRODUCTORY_LP,
              },
            },
            { returnDocument: "after" }
          );

          if (claimed) {
            const newBalance = Number(claimed.learningPoints?.balance) || INTRODUCTORY_LP;
            try {
              await LearningPointTransaction.create({
                userId: user._id,
                type: "earned",
                amount: INTRODUCTORY_LP,
                source: "migration_grant",
                description: "Initial Learning Points Balance (One-Time Migration)",
                referenceType: "migration",
                referenceId: "xp-to-lp-v1",
                balanceAfter: newBalance,
                metadata: { policy: "one_time_intro_15lp_no_xp_conversion" },
                idempotencyKey,
                createdAt: now,
              });
            } catch (txErr) {
              if (!(txErr && txErr.code === 11000)) {
                throw txErr;
              }
            }
          }
        }
      }

      if (hasArena && !KEEP_ARENA) {
        stats.usersArenaUnset += 1;
        if (!DRY_RUN) {
          await usersCol.updateOne({ _id: user._id }, { $unset: { arena: "" } });
        }
      }
    }

    // 3. Ensure new indexes exist (safe & idempotent)
    if (!DRY_RUN) {
      await User.createIndexes();
      await LearningPointTransaction.createIndexes();
    }

    console.log("[LP Migration] Summary:", JSON.stringify(stats, null, 2));
    console.log(
      DRY_RUN
        ? "[LP Migration] DRY RUN complete. No records were modified."
        : "[LP Migration] Migration complete. Historical XP records remain archived."
    );
  } finally {
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error("[LP Migration] FATAL:", err);
  process.exit(1);
});
