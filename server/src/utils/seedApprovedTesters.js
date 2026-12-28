const ApprovedTester = require("../models/ApprovedTester");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Seeds approved tester emails from the `APPROVED_TESTERS` env variable
 * (comma-separated) without overwriting existing records or revocations.
 */
async function seedApprovedTestersFromEnv(env = process.env) {
  const raw = typeof env.APPROVED_TESTERS === "string" ? env.APPROVED_TESTERS.trim() : "";
  if (!raw) {
    return { seeded: 0 };
  }

  const emails = Array.from(
    new Set(
      raw
        .split(",")
        .map((item) => item.trim().toLowerCase())
        .filter((item) => EMAIL_REGEX.test(item))
    )
  );

  if (emails.length === 0) {
    return { seeded: 0 };
  }

  let seeded = 0;
  for (const email of emails) {
    const result = await ApprovedTester.updateOne(
      { email },
      {
        $setOnInsert: {
          email,
          status: "active",
          notes: "Seeded from APPROVED_TESTERS environment variable",
        },
      },
      { upsert: true }
    );
    if (result.upsertedCount > 0) {
      seeded += 1;
    }
  }

  return { seeded };
}

module.exports = {
  seedApprovedTestersFromEnv,
};
