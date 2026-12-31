const { prisma } = require("../../../config/database");

const {
  notifySuperAdmins,
} = require("./notification-publisher.service");

// ==================================================
// CONFIGURATION
// ==================================================

const HOLD_EXPIRY_WARNING_DAYS = 7;

const HOLD_SCAN_BATCH_SIZE = 100;

const DELETION_EVENTS = {
  DELETION_REQUEST_CREATED: {
    statuses: ["REQUESTED", "VERIFICATION_REQUIRED"],
    title: "Data Deletion Request Created",
    message:
      "A new data deletion request requires review.",
  },

  DELETION_REQUEST_VERIFIED: {
    statuses: ["VERIFIED"],
    title: "Data Deletion Request Verified",
    message:
      "A data deletion request has been verified.",
  },

  DELETION_REQUEST_APPROVED: {
    statuses: ["APPROVED"],
    title: "Data Deletion Request Approved",
    message:
      "A data deletion request has been approved for execution.",
  },

  DELETION_REQUEST_REJECTED: {
    statuses: ["REJECTED"],
    title: "Data Deletion Request Rejected",
    message:
      "A data deletion request has been rejected.",
  },

  DELETION_REQUEST_CANCELLED: {
    statuses: ["CANCELLED"],
    title: "Data Deletion Request Cancelled",
    message:
      "A data deletion request has been cancelled.",
  },

  DELETION_REQUEST_COMPLETED: {
    statuses: ["COMPLETED"],
    title: "Data Deletion Request Completed",
    message:
      "An account or institute deletion request has completed.",
  },

  DELETION_REQUEST_FAILED: {
    statuses: ["FAILED"],
    title: "Data Deletion Request Failed",
    message:
      "A data deletion request failed during execution.",
  },
};

// ==================================================
// VALIDATE UUID
// ==================================================

function isValidUUID(value) {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value
    )
  );
}

// ==================================================
// SAFE FAILURE CODE
// ==================================================

function sanitizeFailureCode(value) {
  if (
    typeof value === "string" &&
    /^[A-Z0-9_]{1,100}$/.test(value)
  ) {
    return value;
  }

  return "RETENTION_PROCESSING_FAILED";
}

// ==================================================
// COMMON DURABLE NOTIFICATION PUBLISHER
// ==================================================

async function publishRetentionEvent({
  notify = notifySuperAdmins,
  eventType,
  resourceId,
  eventId = resourceId,
  title,
  body,
}) {
  try {
    const result = await notify({
      type: "SYSTEM",

      title,

      body,

      resourceType: eventType,

      resourceId,

      sendEmail: false,

      deduplication: {
        eventType,
        eventId,
      },
    });

    if (result.failedCount > 0) {
      console.error(
        "[RETENTION NOTIFICATION] Partial delivery failure.",
        {
          eventType,
          resourceId,
          failedCount: result.failedCount,
        }
      );
    }

    return result;

  } catch (error) {
    console.error(
      "[RETENTION NOTIFICATION] Publishing failed.",
      {
        eventType,
        resourceId,
        code: error?.code || "UNKNOWN",
      }
    );

    return {
      skipped: true,
      reason: "RETENTION_NOTIFICATION_FAILED",
    };
  }
}

// ==================================================
// DELETION REQUEST NOTIFICATIONS
// ==================================================

async function publishDeletionRequestNotification({
  requestId,
  event,
  database = prisma,
  notify = notifySuperAdmins,
} = {}) {
  try {
    if (!isValidUUID(requestId)) {
      return {
        skipped: true,
        reason: "INVALID_REQUEST_ID",
      };
    }

    if (
      !Object.prototype.hasOwnProperty.call(
        DELETION_EVENTS,
        event
      )
    ) {
      return {
        skipped: true,
        reason: "INVALID_DELETION_EVENT",
      };
    }

    const definition = DELETION_EVENTS[event];

    const request =
      await database.dataDeletionRequest.findUnique({
        where: {
          id: requestId,
        },

        select: {
          id: true,
          targetType: true,
          status: true,
          scheduledFor: true,
          completedAt: true,
          failureCode: true,
        },
      });

    if (!request) {
      return {
        skipped: true,
        reason: "DELETION_REQUEST_NOT_FOUND",
      };
    }

    if (
      !definition.statuses.includes(request.status)
    ) {
      return {
        skipped: true,
        reason: "DELETION_STATUS_MISMATCH",
        status: request.status,
      };
    }

    if (
      event === "DELETION_REQUEST_COMPLETED" &&
      !request.completedAt
    ) {
      return {
        skipped: true,
        reason: "DELETION_COMPLETION_NOT_CONFIRMED",
      };
    }

    const bodyParts = [
      definition.message,

      `Target type: ${request.targetType}.`,

      `Current status: ${request.status}.`,
    ];

    if (
      event === "DELETION_REQUEST_APPROVED" &&
      request.scheduledFor
    ) {
      bodyParts.push(
        `Scheduled for: ${request.scheduledFor.toISOString()}.`
      );
    }

    if (event === "DELETION_REQUEST_FAILED") {
      bodyParts.push(
        `Error code: ${sanitizeFailureCode(
          request.failureCode
        )}.`
      );
    }

    bodyParts.push(
      "Review Retention & Deletion Management for details."
    );

    return await publishRetentionEvent({
      notify,

      eventType: event,

      resourceId: request.id,

      eventId: request.id,

      title: definition.title,

      body: bodyParts.join(" "),
    });

  } catch (error) {
    console.error(
      "[DELETION NOTIFICATION] Failed.",
      {
        requestId,
        event,
        code: error?.code || "UNKNOWN",
      }
    );

    return {
      skipped: true,
      reason: "DELETION_NOTIFICATION_FAILED",
    };
  }
}

// ==================================================
// RETENTION JOB NOTIFICATIONS
// ==================================================

async function publishRetentionJobNotification({
  jobId,
  database = prisma,
  notify = notifySuperAdmins,
} = {}) {
  try {
    if (!isValidUUID(jobId)) {
      return {
        skipped: true,
        reason: "INVALID_RETENTION_JOB_ID",
      };
    }

    const job =
      await database.retentionJobRun.findUnique({
        where: {
          id: jobId,
        },

        select: {
          id: true,
          jobType: true,
          status: true,
          finishedAt: true,
          recordsScanned: true,
          recordsDeleted: true,
          recordsSkipped: true,
          errorCount: true,
          failureCode: true,
          summary: true,
        },
      });

    if (!job) {
      return {
        skipped: true,
        reason: "RETENTION_JOB_NOT_FOUND",
      };
    }

    if (
      ![
        "FAILED",
        "COMPLETED",
        "COMPLETED_WITH_ERRORS",
      ].includes(job.status)
    ) {
      return {
        skipped: true,
        reason: "RETENTION_JOB_NOT_TERMINAL",
      };
    }

    if (!job.finishedAt) {
      return {
        skipped: true,
        reason: "RETENTION_JOB_NOT_FINISHED",
      };
    }

    const isDryRun =
      job.summary?.mode === "DRY_RUN";

    const deletionEnabled =
      !isDryRun &&
      job.summary?.deletionEnabled === true;

    // Successful dry-run scans must not generate
    // actual deletion completion notifications.

    if (
      job.status === "COMPLETED" &&
      !deletionEnabled
    ) {
      return {
        skipped: true,
        reason: isDryRun
          ? "DRY_RUN_COMPLETED"
          : "ACTUAL_DELETION_NOT_CONFIRMED",
      };
    }

    let eventType;
    let title;

    if (job.status === "FAILED") {
      eventType = "RETENTION_JOB_FAILED";
      title = "Retention Job Failed";

    } else if (
      job.status === "COMPLETED_WITH_ERRORS"
    ) {
      eventType =
        "RETENTION_JOB_COMPLETED_WITH_ERRORS";

      title = "Retention Job Completed With Errors";

    } else {
      eventType = "RETENTION_JOB_COMPLETED";
      title = "Retention Job Completed";
    }

    const bodyParts = [
      `Job type: ${job.jobType}.`,

      `Status: ${job.status}.`,

      `Mode: ${
        isDryRun
          ? "DRY_RUN"
          : deletionEnabled
            ? "ACTUAL_DELETION"
            : "UNCONFIRMED"
      }.`,

      `Records scanned: ${job.recordsScanned}.`,

      `Records deleted: ${job.recordsDeleted}.`,

      `Errors: ${job.errorCount}.`,
    ];

    if (job.status === "FAILED") {
      bodyParts.push(
        `Error code: ${sanitizeFailureCode(
          job.failureCode
        )}.`
      );
    }

    if (isDryRun) {
      bodyParts.push(
        "This was a dry-run scan, not actual cleanup."
      );
    }

    bodyParts.push(
      "Review Retention Jobs for details."
    );

    return await publishRetentionEvent({
      notify,

      eventType,

      resourceId: job.id,

      eventId: job.id,

      title,

      body: bodyParts.join(" "),
    });

  } catch (error) {
    console.error(
      "[RETENTION JOB NOTIFICATION] Failed.",
      {
        jobId,
        code: error?.code || "UNKNOWN",
      }
    );

    return {
      skipped: true,
      reason: "RETENTION_JOB_NOTIFICATION_FAILED",
    };
  }
}

// ==================================================
// RETENTION HOLD EXPIRY NOTIFICATIONS
// ==================================================

async function publishRetentionHoldExpiryNotifications({
  database = prisma,
  notify = notifySuperAdmins,
  now = new Date(),
  dryRun = false,
} = {}) {
  try {
    if (
      !(now instanceof Date) ||
      Number.isNaN(now.getTime())
    ) {
      return {
        skipped: true,
        reason: "INVALID_EVALUATION_DATE",
      };
    }

    const warningUntil = new Date(
      now.getTime() +
        HOLD_EXPIRY_WARNING_DAYS *
          24 * 60 * 60 * 1000
    );

    const result = {
      dryRun,

      scannedCount: 0,

      expiringCount: 0,

      expiredCount: 0,

      createdCount: 0,

      skippedCount: 0,

      failedCount: 0,
    };

    let cursor = null;

    while (true) {
      const holds =
        await database.retentionHold.findMany({
          where: {
            isActive: true,

            releasedAt: null,

            expiresAt: {
              not: null,
              lte: warningUntil,
            },
          },

          select: {
            id: true,
            scope: true,
            expiresAt: true,
          },

          orderBy: {
            id: "asc",
          },

          take: HOLD_SCAN_BATCH_SIZE,

          ...(cursor
            ? {
                cursor: {
                  id: cursor,
                },

                skip: 1,
              }
            : {}),
        });

      if (!holds.length) {
        break;
      }

      for (const hold of holds) {
        result.scannedCount += 1;

        const expired =
          hold.expiresAt <= now;

        const eventType =
          expired
            ? "RETENTION_HOLD_EXPIRED"
            : "RETENTION_HOLD_EXPIRING";

        if (expired) {
          result.expiredCount += 1;
        } else {
          result.expiringCount += 1;
        }

        if (dryRun) {
          continue;
        }

        const published =
          await publishRetentionEvent({
            notify,

            eventType,

            resourceId: hold.id,

            eventId: JSON.stringify([
              hold.id,
              hold.expiresAt.toISOString(),
            ]),

            title: expired
              ? "Retention Hold Expired"
              : "Retention Hold Expiring Soon",

            body: [
              `Hold scope: ${hold.scope}.`,

              `Expiry: ${hold.expiresAt.toISOString()}.`,

              expired
                ? "The configured hold expiry has passed."
                : "This hold expires within seven days.",

              "Review the hold before proceeding with any data deletion.",
            ].join(" "),
          });

        result.createdCount +=
          published.createdCount || 0;

        result.skippedCount +=
          published.skippedCount || 0;

        result.failedCount +=
          published.failedCount ||
          (
            published.reason ===
            "RETENTION_NOTIFICATION_FAILED"
              ? 1
              : 0
          );
      }

      cursor = holds[holds.length - 1].id;

      if (holds.length < HOLD_SCAN_BATCH_SIZE) {
        break;
      }
    }

    return result;

  } catch (error) {
    console.error(
      "[RETENTION HOLD NOTIFICATION] Failed.",
      {
        code: error?.code || "UNKNOWN",
      }
    );

    return {
      skipped: true,
      reason: "RETENTION_HOLD_SCAN_FAILED",
    };
  }
}

// ==================================================
// EXPORTS
// ==================================================

module.exports = {
  HOLD_EXPIRY_WARNING_DAYS,
  publishDeletionRequestNotification,
  publishRetentionJobNotification,
  publishRetentionHoldExpiryNotifications,
};