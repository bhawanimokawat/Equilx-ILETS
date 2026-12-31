const { prisma } = require("../../../config/database");

const {
  notifySuperAdmins,
} = require("./notification-publisher.service");

// ============================================
// SAFE ERROR CODE
// ============================================

function sanitizeErrorCode(value) {
  if (
    typeof value === "string" &&
    /^[A-Z0-9_]{1,100}$/.test(value)
  ) {
    return value;
  }

  return "AI_PROCESSING_FAILED";
}

// ============================================
// AI JOB FAILURE NOTIFICATION
// ============================================

async function publishAIJobFailureNotification({
  aiJobId,
  database = prisma,
  notify = notifySuperAdmins,
}) {
  try {
    const job = await database.aIJob.findUnique({
      where: {
        id: aiJobId,
      },

      select: {
        id: true,
        jobType: true,
        status: true,
        attempts: true,
        maxAttempts: true,
        errorCode: true,
      },
    });

    if (!job) {
      return {
        skipped: true,
        reason: "AI_JOB_NOT_FOUND",
      };
    }

    if (job.status !== "FAILED") {
      return {
        skipped: true,
        reason: "AI_JOB_NOT_FAILED",
        status: job.status,
      };
    }

    const errorCode = sanitizeErrorCode(
      job.errorCode
    );

    const enqueueFailed =
      errorCode === "AI_QUEUE_ENQUEUE_FAILED";

    const retriesExhausted =
      job.attempts >= job.maxAttempts;

    let title = "AI Background Job Failed";

    let resourceType = "AI_JOB_FAILED";

    if (enqueueFailed) {
      title = "AI Queue Registration Failed";

      resourceType = "AI_QUEUE_ENQUEUE_FAILED";
    } else if (retriesExhausted) {
      title = "AI Job Retry Limit Exhausted";

      resourceType = "AI_JOB_RETRIES_EXHAUSTED";
    }

    const result = await notify({
      type: "SYSTEM",

      title,

      body: [
        `Job: ${job.jobType.replace(/_/g, " ")}.`,
        `Attempts: ${job.attempts}/${job.maxAttempts}.`,
        `Error code: ${errorCode}.`,
        "Review Background Jobs for details.",
      ].join(" "),

    resourceType,

resourceId: job.id,

sendEmail: false,

deduplication: {
  eventType: resourceType,

  eventId: job.id,
},
});

    if (result.failedCount > 0) {
      console.error(
        "[AI_NOTIFICATION] Partial failure",
        {
          aiJobId,
          failedCount: result.failedCount,
        }
      );
    }

    return result;

  } catch (error) {
    console.error(
      "[AI_NOTIFICATION] Publishing failed",
      {
        aiJobId,
        code: error?.code || "UNKNOWN",
      }
    );

    return {
      skipped: true,
      reason: "NOTIFICATION_FAILED",
    };
  }
}

// ============================================
// EXPORTS
// ============================================

module.exports = {
  publishAIJobFailureNotification,
};