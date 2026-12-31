const { prisma } = require("../../../config/database");

const {
  processNotificationEmails,
} = require("./notification-email.service");

// ==================================================
// CONFIGURATION
// ==================================================

const EMAIL_INTERVAL_MS = 60 * 1000;

const INTERRUPTED_DELIVERY_TIMEOUT_MS =
  30 * 60 * 1000;

// ==================================================
// CHECK WHETHER AUTOMATIC SENDING IS ENABLED
// ==================================================

function isAutomaticEmailSendingEnabled() {
  return (
    process.env.NOTIFICATION_EMAIL_ENABLED === "true" &&
    process.env.NOTIFICATION_EMAIL_SCHEDULER_ENABLED === "true"
  );
}

// ==================================================
// INTERRUPTED DELIVERY RECOVERY
// ==================================================

async function recoverInterruptedEmailDeliveries({
  database = prisma,
  now = new Date(),
  dryRun = true,
} = {}) {
  if (
    !(now instanceof Date) ||
    Number.isNaN(now.getTime())
  ) {
    throw new Error("INVALID_RECOVERY_DATE");
  }

  const cutoff = new Date(
    now.getTime() -
      INTERRUPTED_DELIVERY_TIMEOUT_MS
  );

  const where = {
    channel: "EMAIL",

    status: "PROCESSING",

    updatedAt: {
      lte: cutoff,
    },
  };

  if (dryRun) {
    const interruptedCount =
      await database.notificationDelivery.count({
        where,
      });

    return {
      dryRun: true,

      interruptedCount,

      recoveredCount: 0,

      cutoff: cutoff.toISOString(),
    };
  }

  // SMTP acceptance may have occurred before
  // the previous worker stopped.
  //
  // Never automatically move these records
  // back to PENDING.

  const recovered =
    await database.notificationDelivery.updateMany({
      where,

      data: {
        status: "FAILED",

        lastErrorCode:
          "EMAIL_PROCESSING_INTERRUPTED_UNCONFIRMED",

        nextAttemptAt: null,
      },
    });

  return {
    dryRun: false,

    interruptedCount: recovered.count,

    recoveredCount: recovered.count,

    cutoff: cutoff.toISOString(),
  };
}

// ==================================================
// EXECUTE ONE SCHEDULER CYCLE
// ==================================================

async function runNotificationEmailCycle({
  database = prisma,

  dryRun = true,

  recover = recoverInterruptedEmailDeliveries,

  processBatch = processNotificationEmails,
} = {}) {
  const recovery = await recover({
    database,
    dryRun,
  });

  const deliveries = await processBatch({
    database,
    dryRun,
  });

  return {
    dryRun,

    checkedAt: new Date().toISOString(),

    recovery,

    deliveries,
  };
}

// ==================================================
// CREATE NON-OVERLAPPING SCHEDULER
// ==================================================

function createNotificationEmailScheduler({
  runCycle = runNotificationEmailCycle,

  intervalMs = EMAIL_INTERVAL_MS,

  isSendingEnabled =
    isAutomaticEmailSendingEnabled,

  logger = console,
} = {}) {
  let interval = null;

  let activeCheck = null;

  let stopping = false;

  function tick() {
    if (stopping) {
      return Promise.resolve(null);
    }

    // Never start another batch while
    // an existing batch is processing.

    if (activeCheck) {
      return activeCheck;
    }

    const dryRun = !isSendingEnabled();

    activeCheck = Promise.resolve()
      .then(() =>
        runCycle({
          dryRun,
        })
      )
      .then((result) => {
        logger.log(
          "[NOTIFICATION EMAIL SCHEDULER] Check completed.",
          {
            mode: dryRun ? "DRY_RUN" : "SEND",

            selected:
              result.deliveries?.selectedCount || 0,

            sent:
              result.deliveries?.sentCount || 0,

            retries:
              result.deliveries?.retryScheduledCount || 0,

            failed:
              result.deliveries?.failedCount || 0,

            suppressed:
              result.deliveries?.suppressedCount || 0,

            interrupted:
              result.recovery?.interruptedCount || 0,

            recovered:
              result.recovery?.recoveredCount || 0,
          }
        );

        return result;
      })
      .catch((error) => {
        logger.error(
          "[NOTIFICATION EMAIL SCHEDULER] Check failed.",
          {
            code: error?.code || "SCHEDULER_ERROR",
          }
        );

        return {
          failed: true,
        };
      })
      .finally(() => {
        activeCheck = null;
      });

    return activeCheck;
  }

  function start() {
    if (interval || stopping) {
      return false;
    }

    interval = setInterval(
      tick,
      intervalMs
    );

    interval.unref();

    logger.log(
      "[NOTIFICATION EMAIL SCHEDULER] Started successfully.",
      {
        intervalSeconds: intervalMs / 1000,

        mode: isSendingEnabled()
          ? "SEND"
          : "DRY_RUN",
      }
    );

    // Run first check immediately.

    void tick();

    return true;
  }

  async function stop() {
    stopping = true;

    if (interval) {
      clearInterval(interval);

      interval = null;
    }

    try {
      if (activeCheck) {
        await activeCheck;
      }
    } finally {
      stopping = false;
    }

    logger.log(
      "[NOTIFICATION EMAIL SCHEDULER] Stopped."
    );
  }

  return {
    start,

    stop,

    tick,

    isRunning: () => interval !== null,

    isProcessing: () => activeCheck !== null,
  };
}

// ==================================================
// DEFAULT APPLICATION SCHEDULER
// ==================================================

const scheduler = createNotificationEmailScheduler({
    runCycle: async (options) => {

      if (!options.dryRun) {
        try {
          const result = await require(
            "./super-admin-daily-summary.service"
          ).publishDailySummary();

          if (result) {
            console.log("[ADMIN DAILY SUMMARY]", {
              created: result.createdCount,
              failed: result.failedCount
            });
          }

        } catch (error) {
          console.error(
            "[ADMIN DAILY SUMMARY] Failed",
            error?.code || "SUMMARY_ERROR"
          );
        }
      }

      return runNotificationEmailCycle(options);
    }
  });

function startNotificationEmailScheduler() {
  return scheduler.start();
}

async function stopNotificationEmailScheduler() {
  await scheduler.stop();
}

// ==================================================
// EXPORTS
// ==================================================

module.exports = {
  EMAIL_INTERVAL_MS,

  INTERRUPTED_DELIVERY_TIMEOUT_MS,

  isAutomaticEmailSendingEnabled,

  recoverInterruptedEmailDeliveries,

  runNotificationEmailCycle,

  createNotificationEmailScheduler,

  startNotificationEmailScheduler,

  stopNotificationEmailScheduler,
};