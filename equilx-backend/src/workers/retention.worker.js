require("dotenv").config();

const { prisma } = require("../config/database");

const {
  publishRetentionJobNotification,
  publishRetentionHoldExpiryNotifications,
} = require(
  "../modules/notifications/services/retention-notification.service"
);

// ==============================================
// RETENTION CONFIGURATION
// ==============================================

const RETENTION_DAYS = 90;

const BATCH_SIZE = 500;

const INTERVAL_MS = 24 * 60 * 60 * 1000;

const RETENTION_TARGETS = Object.freeze({
  NOTIFICATIONS: {
    model: "notification",
  },

  MESSAGES: {
    model: "message",
  },
});

// ==============================================
// RETENTION CUTOFF
// ==============================================

function getCutoffDate(now = new Date()) {
  return new Date(
    now.getTime() -
      RETENTION_DAYS * 24 * 60 * 60 * 1000
  );
}

// ==============================================
// ACTIVE RETENTION HOLDS
// ==============================================

async function getActiveHolds(tx) {
  return tx.retentionHold.findMany({
    where: {
      isActive: true,

      OR: [
        { expiresAt: null },

        {
          expiresAt: {
            gt: new Date(),
          },
        },
      ],
    },

    select: {
      scope: true,
      targetId: true,
      dataCategory: true,
    },
  });
}

function normalizeCategory(value) {
  return String(value || "")
    .trim()
    .toUpperCase();
}

function isRecordProtected(
  record,
  holds,
  jobType
) {
  return holds.some((hold) => {
    const category = normalizeCategory(
      hold.dataCategory
    );

    const categoryMatches =
      !category || category === jobType;

    if (!categoryMatches) {
      return false;
    }

    if (hold.scope === "DATA_CATEGORY") {
      return true;
    }

    if (hold.scope === "RECORD") {
      return (
        hold.targetId === record.id ||

        record.deliveries?.some(
          (delivery) =>
            delivery.id === hold.targetId
        )
      );
    }

    // Preserve conservative protection
    // for indirect ownership relationships.

    if (
      hold.scope === "USER" ||
      hold.scope === "INSTITUTE"
    ) {
      return true;
    }

    return true;
  });
}

// ==============================================
// TRANSACTION LOCKS
// ==============================================

async function lockRetentionTables(tx, jobType) {
  // Prevent a concurrent hold change during
  // the eligibility check and deletion.

  await tx.$executeRaw`
    LOCK TABLE "RetentionHold" IN SHARE MODE
  `;

  if (jobType === "NOTIFICATIONS") {
    await tx.$executeRaw`
      LOCK TABLE "Notification", "NotificationDelivery"
      IN SHARE ROW EXCLUSIVE MODE
    `;
  }

  if (jobType === "MESSAGES") {
    await tx.$executeRaw`
      LOCK TABLE "Message", "MessageAttachment"
      IN SHARE ROW EXCLUSIVE MODE
    `;
  }
}

// ==============================================
// LOAD EXPIRED RECORDS
// ==============================================

async function loadExpiredRecords({
  tx,
  jobType,
  cutoffDate,
  lastId,
  recordIds,
}) {
  const config = RETENTION_TARGETS[jobType];

  const where = {
    createdAt: {
      lt: cutoffDate,
    },
  };

  if (jobType === 'NOTIFICATIONS') where.OR = [{resourceType:null},{resourceType:{not:'RETENTION_ATTEMPT'}}];
  if (recordIds) {
    where.id = {
      in: recordIds,
    };
  }

  if (lastId) {
    where.id = {
      ...(where.id || {}),

      gt: lastId,
    };
  }

  const select = {
    id: true,
  };

  if (jobType === "NOTIFICATIONS") {
    select.deliveries = {
      select: {
        id: true,
        status: true,
      },
    };
  }

  if (jobType === "MESSAGES") {
    select.attachments = {
      select: {
        id: true,
      },

      take: 1,
    };
  }

  return tx[config.model].findMany({
    where,

    select,

    orderBy: {
      id: "asc",
    },

    take: BATCH_SIZE,
  });
}

// ==============================================
// ACTUAL RECORD DELETION
// ==============================================

async function deleteRecords({
  tx,
  jobType,
  ids,
  cutoffDate,
}) {
  if (ids.length === 0) {
    return {
      deletedCount: 0,
      childDeletedCount: 0,
    };
  }

  if (jobType === "NOTIFICATIONS") {
    // Delete dependent delivery records first.

    const deliveries =
      await tx.notificationDelivery.deleteMany({
        where: {
          notificationId: {
            in: ids,
          },
        },
      });

    const notifications =
      await tx.notification.deleteMany({
        where: {
          id: {
            in: ids,
          },

          createdAt: {
            lt: cutoffDate,
          },
        },
      });

    if (notifications.count !== ids.length) {
      throw new Error(
        "RETENTION_NOTIFICATION_COUNT_MISMATCH"
      );
    }

    return {
      deletedCount: notifications.count,

      childDeletedCount: deliveries.count,
    };
  }

  if (jobType === "MESSAGES") {
    const messages =
      await tx.message.deleteMany({
        where: {
          id: {
            in: ids,
          },

          createdAt: {
            lt: cutoffDate,
          },

          attachments: {
            none: {},
          },
        },
      });

    if (messages.count !== ids.length) {
      throw new Error(
        "RETENTION_MESSAGE_COUNT_MISMATCH"
      );
    }

    return {
      deletedCount: messages.count,
      childDeletedCount: 0,
    };
  }

  throw new Error(
    "UNSUPPORTED_RETENTION_JOB"
  );
}

// ==============================================
// PROCESS ACTUAL RETENTION BATCH
// ==============================================

async function processBatch({
  database,
  jobType,
  jobId,
  cutoffDate,
  lastId,
  recordIds,
}) {
  return database.$transaction(
    async (tx) => {
      await lockRetentionTables(
        tx,
        jobType
      );

      const holds = await getActiveHolds(tx);

      const records =
        await loadExpiredRecords({
          tx,
          jobType,
          cutoffDate,
          lastId,
          recordIds,
        });

      const eligibleIds = [];

      let protectedCount = 0;

      let pendingDeliveryCount = 0;

      let attachmentCount = 0;

      for (const record of records) {
        if (
          isRecordProtected(
            record,
            holds,
            jobType
          )
        ) {
          protectedCount++;
          continue;
        }

        // Do not delete a notification
        // currently being delivered.

        if (
          jobType === "NOTIFICATIONS" &&
          record.deliveries.some(
            (delivery) =>
              delivery.status === "PENDING" ||
              delivery.status === "PROCESSING"
          )
        ) {
          pendingDeliveryCount++;
          continue;
        }

        // Never orphan a storage file.

        if (
          jobType === "MESSAGES" &&
          record.attachments.length > 0
        ) {
          attachmentCount++;
          continue;
        }

        eligibleIds.push(record.id);
      }

      const deleted = await deleteRecords({
        tx,
        jobType,
        ids: eligibleIds,
        cutoffDate,
      });

      const skippedCount =
        records.length - deleted.deletedCount;

      // Persist counters in the same transaction
      // as the actual deletion.

      await tx.retentionJobRun.update({
        where: {
          id: jobId,
        },

        data: {
          recordsScanned: {
            increment: records.length,
          },

          recordsDeleted: {
            increment: deleted.deletedCount,
          },

          recordsSkipped: {
            increment: skippedCount,
          },
        },
      });

      return {
        scannedCount: records.length,

        deletedCount: deleted.deletedCount,

        childDeletedCount:
          deleted.childDeletedCount,

        skippedCount,

        protectedCount,

        pendingDeliveryCount,

        attachmentCount,

        lastId:
          records.at(-1)?.id || null,
      };
    },

    {
      isolationLevel: "ReadCommitted",

      maxWait: 10000,

      timeout: 30000,
    }
  );
}

// ==============================================
// EXECUTE REAL RETENTION JOB
// ==============================================

async function runRetentionJob(
  jobType,
  cutoffDate = getCutoffDate(),
  {
    database = prisma,
    recordIds = null,
  } = {}
) {
  if (!RETENTION_TARGETS[jobType]) {
    throw new Error(
      "UNSUPPORTED_RETENTION_JOB"
    );
  }

  if (
    !(cutoffDate instanceof Date) ||
    Number.isNaN(cutoffDate.getTime()) ||
    cutoffDate > getCutoffDate()
  ) {
    throw new Error(
      "INVALID_RETENTION_CUTOFF"
    );
  }

  if (
    recordIds !== null &&
    (
      !Array.isArray(recordIds) ||
      recordIds.length === 0 ||
      !recordIds.every(
        (id) =>
          typeof id === "string" &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
      )
    )
  ) {
    throw new Error(
      "INVALID_RETENTION_RECORD_IDS"
    );
  }

  const job = await database.retentionJobRun.create({
    data: {
      jobType,

      status: "RUNNING",

      startedAt: new Date(),

      summary: {
        mode: "ACTUAL_DELETION",

        deletionEnabled: true,

        retentionDays: RETENTION_DAYS,

        cutoffDate: cutoffDate.toISOString(),

        scopedExecution: recordIds !== null,
      },
    },
  });

  const totals = {
    childDeletedCount: 0,

    protectedCount: 0,

    pendingDeliveryCount: 0,

    attachmentCount: 0,
  };

  let lastId = null;

  try {
    while (true) {
      const result = await processBatch({
        database,

        jobType,

        jobId: job.id,

        cutoffDate,

        lastId,

        recordIds,
      });

      totals.childDeletedCount +=
        result.childDeletedCount;

      totals.protectedCount +=
        result.protectedCount;

      totals.pendingDeliveryCount +=
        result.pendingDeliveryCount;

      totals.attachmentCount +=
        result.attachmentCount;

      if (
        result.scannedCount < BATCH_SIZE
      ) {
        break;
      }

      lastId = result.lastId;
    }

    const completedJob =
      await database.retentionJobRun.update({
        where: {
          id: job.id,
        },

        data: {
          status: "COMPLETED",

          finishedAt: new Date(),

          summary: {
            mode: "ACTUAL_DELETION",

            deletionEnabled: true,

            retentionDays: RETENTION_DAYS,

            cutoffDate:
              cutoffDate.toISOString(),

            scopedExecution:
              recordIds !== null,

            ...totals,
          },
        },
      });

    if (!recordIds) {
      await publishRetentionJobNotification({
        jobId: completedJob.id,
      });
    }

    return completedJob;

  } catch (error) {
    // Earlier committed batches remain recorded.
    // A failed batch is rolled back automatically.

    const failed =
      await database.retentionJobRun.update({
        where: {
          id: job.id,
        },

        data: {
          status: "FAILED",

          finishedAt: new Date(),

          errorCount: {
            increment: 1,
          },

          failureCode:
            typeof error.code === "string" &&
            /^[A-Z0-9_]{1,100}$/.test(error.code)
              ? error.code
              : "RETENTION_EXECUTION_FAILED",

          summary: {
            mode: "ACTUAL_DELETION",

            deletionEnabled: true,

            cutoffDate:
              cutoffDate.toISOString(),

            scopedExecution:
              recordIds !== null,

            ...totals,
          },
        },
      });

    if (!recordIds) {
      await publishRetentionJobNotification({
        jobId: failed.id,
      });
    }

    throw error;
  }
}

// ==============================================
// RUN ALL SUPPORTED RETENTION JOBS
// ==============================================

async function runRetention() {
  const cutoffDate = getCutoffDate();

  console.log(
    "========================================"
  );

  console.log("Equilx Retention Worker");

  console.log("Mode: ACTUAL_DELETION");

  console.log("Actual deletion: ENABLED");

  console.log(
    `Retention days: ${RETENTION_DAYS}`
  );

  console.log(
    `Cutoff: ${cutoffDate.toISOString()}`
  );

  console.log(
    "========================================"
  );

  const results = [];

  for (const jobType of Object.keys(
    RETENTION_TARGETS
  )) {
    try {
      const job = await runRetentionJob(
        jobType,
        cutoffDate
      );

      results.push({
        jobType,

        jobId: job.id,

        status: job.status,

        scanned: job.recordsScanned,

        deleted: job.recordsDeleted,

        skipped: job.recordsSkipped,
      });

    } catch (error) {
      results.push({
        jobType,

        status: "FAILED",

        errorCode:
          error.code || "RETENTION_FAILED",
      });
    }
  }

  results.push(await require('../phase1-retention').daily());
  console.table(results);

  await publishRetentionHoldExpiryNotifications();

  return results;
}

// ==============================================
// AUTOMATIC DAILY EXECUTION
// ==============================================

let scheduler = null;

let running = null;

function startRetentionScheduler() {
  if (scheduler) {
    return false;
  }

  async function tick() {
    if (running) {
      return;
    }

    running = runRetention();

    try {
      const results = await running;

      if (
        results.some(
          (result) => result.status === "FAILED"
        )
      ) {
        console.error(
          "[RETENTION] One or more jobs failed."
        );
      }

    } catch (error) {
      console.error(
        "[RETENTION] Scheduler execution failed.",
        error.code || "RETENTION_FAILED"
      );

    } finally {
      running = null;
    }
  }

  scheduler = setInterval(
    tick,
    INTERVAL_MS
  );

  console.log(
    "[RETENTION] Daily actual deletion scheduler started."
  );

  void tick();

  return true;
}

async function stopRetentionScheduler() {
  if (scheduler) {
    clearInterval(scheduler);

    scheduler = null;
  }

  if (running) {
    await running.catch(() => {});
  }
}

// ==============================================
// STANDALONE WORKER
// ==============================================

async function main() {
    if(process.argv.includes("--storage")){
      if(
        !process.argv.includes("--execute") ||
        !process.argv.includes("--maintenance")
      ){
        throw Error("Storage cleanup requires server and workers stopped");
      }

      try{
        console.log(
          await require("../phase1-storage").orphans()
        );
      }finally{
        await prisma.$disconnect();
      }

      return;
    }
    const arg = process.argv.find(
      x => x.startsWith("--account=")
    );

    if (arg) {
      if (
        !process.argv.includes("--execute") ||
        !process.argv.includes("--maintenance")
      ) {
        throw Error(
          "Account deletion requires --execute --maintenance with server stopped"
        );
      }

      try {
        console.log(
          await require("../phase1-retention").account(
            arg.slice(10)
          )
        );
      } finally {
        await prisma.$disconnect();
      }

      return;
    }
  if (!process.argv.includes("--execute")) {
    throw new Error(
      "Use --execute to authorize permanent retention deletion."
    );
  }

  if (process.argv.includes("--watch")) {
    startRetentionScheduler();

    let stopping = false;

    async function shutdown() {
      if (stopping) return;

      stopping = true;

      await stopRetentionScheduler();

      await prisma.$disconnect();
    }

    process.once("SIGINT", shutdown);

    process.once("SIGTERM", shutdown);

    return;
  }

  try {
    const results = await runRetention();

    if (
      results.some(
        (result) => result.status === "FAILED"
      )
    ) {
      process.exitCode = 1;
    }

  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch(async (error) => {
    console.error(
      "[RETENTION] Execution failed:",
      error.message
    );

    process.exitCode = 1;

    await prisma.$disconnect();
  });
}

module.exports = {
  RETENTION_DAYS,

  getCutoffDate,

  runRetention,

  runRetentionJob,

  startRetentionScheduler,

  stopRetentionScheduler,
};