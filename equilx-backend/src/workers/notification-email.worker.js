require("dotenv").config();

const {
  connectDatabase,
  disconnectDatabase,
} = require("../config/database");

const {
  processNotificationEmails,
} = require(
  "../modules/notifications/services/notification-email.service"
);

// ==================================================
// EXECUTE ONE EMAIL PROCESSING BATCH
// ==================================================

async function runWorker() {
  const sendEnabled =
    process.argv.includes("--send") &&
    process.env.NOTIFICATION_EMAIL_ENABLED === "true";

  const dryRun = !sendEnabled;

  console.log(
    "========================================"
  );

  console.log(
    "Equilx Notification Email Worker"
  );

  console.log(
    `Mode: ${dryRun ? "DRY_RUN" : "SEND"}`
  );

  console.log(
    `Actual email delivery: ${
      dryRun ? "DISABLED" : "ENABLED"
    }`
  );

  console.log(
    "========================================"
  );

  try {
    await connectDatabase();

    const result =
      await processNotificationEmails({
        dryRun,
      });

    console.log(
      JSON.stringify(result, null, 2)
    );

  } catch (error) {
    console.error(
      "[NOTIFICATION EMAIL WORKER] Processing failed.",
      {
        code: error?.code || "WORKER_ERROR",
      }
    );

    process.exitCode = 1;

  } finally {
    await disconnectDatabase();
  }
}

runWorker().catch(() => {
  process.exitCode = 1;
});