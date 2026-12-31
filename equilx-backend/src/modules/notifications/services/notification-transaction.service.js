const {
  dispatchNotificationChanged,
} = require("./notification-redis.service");

// ==================================================
// NOTIFICATION TRANSACTION WITH POST-COMMIT REFRESH
// ==================================================

async function runNotificationTransaction(
  database,
  work,
  options
) {
  const recipients = new Set();

  // Complete all database operations first.

  const result = await database.$transaction(
    (tx) =>
      work(tx, (userId) => {
        if (typeof userId === "string") {
          recipients.add(userId.toLowerCase());
        }
      }),
    options
  );

  // This section runs only after successful commit.
  // A failed transaction never reaches this section.

  for (const userId of recipients) {
    try {
     await dispatchNotificationChanged({
  userId,
});

    } catch (error) {
      console.error(
        "[NOTIFICATION TRANSACTION] Refresh failed.",
        error?.code || "UNKNOWN"
      );
    }
  }

  // Preserve the original database result.

  return result;
}

module.exports = {
  runNotificationTransaction,
};