const {
  prisma,
} = require("../../../../config/database");

const {
  aiQueue,
  connection,
} = require("../../../ai/queues/ai.queue");

// ============================================
// BACKGROUND JOB CONFIGURATION
// ============================================
const {
  addAIJob,
} = require("../../../ai/queues/ai.queue");

const {
  getWritingContext,
} = require("../../../ai/workers/ai.worker");

const {
  buildWritingPrompt,
} = require("../../../ai/prompts/writing.prompt");
const QUEUE_CHECK_TIMEOUT_MS = 3000;

const JOB_STATUSES = [
  "QUEUED",
  "PROCESSING",
  "COMPLETED",
  "FAILED",
  "CANCELLED",
];

let pendingQueueCheck = null;

// ============================================
// SAFE JOB SELECT
// ============================================

const backgroundJobSelect = {
  id: true,

  userId: true,

  jobType: true,

  status: true,

  errorCode: true,

  attempts: true,

  maxAttempts: true,

  startedAt: true,

  completedAt: true,

  createdAt: true,

  updatedAt: true,
};

// ============================================
// JOB TITLES
// ============================================

const jobTitles = {
  WRITING_EVALUATION: "Writing Evaluation",

  SPEAKING_EVALUATION: "Speaking Evaluation",

  TRANSCRIPTION: "Audio Transcription",

  FEEDBACK_GENERATION: "Feedback Generation",
};

// ============================================
// SERIALIZE BACKGROUND JOB
// ============================================

function serializeBackgroundJob(job) {
  let durationMs = null;

  if (
    job.startedAt &&
    job.completedAt
  ) {
    durationMs = Math.max(
      0,

      job.completedAt.getTime() -
        job.startedAt.getTime()
    );
  }

  const errorCode =
    typeof job.errorCode === "string" &&
    /^[A-Z0-9_]{1,100}$/.test(job.errorCode)
      ? job.errorCode
      : null;

  return {
    id: job.id,

    userId: job.userId,

    name:
      jobTitles[job.jobType] ||
      job.jobType,

    jobType: job.jobType,

    status: job.status,

    attempts: job.attempts,

    maxAttempts: job.maxAttempts,

    remainingAttempts: Math.max(
      0,

      job.maxAttempts - job.attempts
    ),

    errorCode,

    startedAt: job.startedAt,

    completedAt: job.completedAt,

    createdAt: job.createdAt,

    updatedAt: job.updatedAt,

    durationMs,

    canRetry: false,

    retryDisabledReason:
      job.status === "FAILED"
        ? "SAFE_MANUAL_RETRY_NOT_IMPLEMENTED"
        : "JOB_NOT_FAILED",

    source: "AI_JOB",
  };
}

// ============================================
// COLLECT LIVE BULLMQ STATISTICS
// ============================================

async function collectQueueSnapshot() {
  if (connection.status !== "ready") {
    return {
      name: aiQueue.name,

      status: "UNAVAILABLE",

      counts: null,

      workerCount: null,

      code: "QUEUE_REDIS_NOT_READY",

      checkedAt: new Date().toISOString(),
    };
  }

  const counts = await aiQueue.getJobCounts(
    "wait",
    "active",
    "completed",
    "failed",
    "delayed",
    "paused",
    "prioritized",
    "waiting-children"
  );

  // Worker discovery may be restricted
  // by Redis configuration.

  let workerCount = null;

  try {
    const workers = await aiQueue.getWorkers();

    if (Array.isArray(workers)) {
      workerCount = workers.length;
    }
  } catch {
    workerCount = null;
  }

  return {
    name: aiQueue.name,

    status: "OPERATIONAL",

    counts,

    workerCount,

    workerStatus:
      workerCount === null
        ? "NOT_VERIFIED"
        : workerCount > 0
          ? "DETECTED"
          : "NO_WORKERS_DETECTED",

    checkedAt: new Date().toISOString(),
  };
}

// ============================================
// QUEUE MONITORING WITH TIMEOUT
// ============================================

async function getQueueSnapshot() {
  let timer;

  try {
    // Reuse any unfinished Redis check.

    if (!pendingQueueCheck) {
      const operation =
        collectQueueSnapshot();

      pendingQueueCheck = operation;

      const clearPendingCheck = () => {
        if (pendingQueueCheck === operation) {
          pendingQueueCheck = null;
        }
      };

      operation.then(
        clearPendingCheck,
        clearPendingCheck
      );
    }

    return await Promise.race([
      pendingQueueCheck,

      new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(
            new Error("QUEUE_CHECK_TIMEOUT")
          );
        }, QUEUE_CHECK_TIMEOUT_MS);
      }),
    ]);
  } catch (error) {
    return {
      name: aiQueue.name,

      status: "UNKNOWN",

      counts: null,

      workerCount: null,

      code:
        error.message === "QUEUE_CHECK_TIMEOUT"
          ? "QUEUE_CHECK_TIMEOUT"
          : "QUEUE_CHECK_FAILED",

      checkedAt: new Date().toISOString(),
    };
  } finally {
    clearTimeout(timer);
  }
}

// ============================================
// GET BACKGROUND JOBS
// ============================================

async function getBackgroundJobs(filters = {}) {
  const page = filters.page ?? 1;

  const limit = filters.limit ?? 20;

  const where = {};

  if (filters.status) {
    where.status = filters.status;
  }

  if (filters.jobType) {
    where.jobType = filters.jobType;
  }

  if (filters.userId) {
    where.userId = filters.userId;
  }

  const [
    databaseResult,

    queue,
  ] = await Promise.all([
    prisma.$transaction(
      [
        // Actual paginated database jobs.

        prisma.aIJob.findMany({
          where,

          skip: (page - 1) * limit,

          take: limit,

          select: backgroundJobSelect,

          orderBy: [
            { createdAt: "desc" },

            { id: "desc" },
          ],
        }),

        // Matching record count.

        prisma.aIJob.count({
          where,
        }),

        // All-time job status counts.

        prisma.aIJob.groupBy({
          by: ["status"],

          _count: {
            _all: true,
          },
        }),

        // All-time job type counts.

        prisma.aIJob.groupBy({
          by: ["jobType"],

          _count: {
            _all: true,
          },
        }),
      ],

      {
        isolationLevel: "RepeatableRead",
      }
    ),

    // Live Redis queue statistics.

    getQueueSnapshot(),
  ]);

  const [
    jobs,

    filteredTotal,

    statusGroups,

    typeGroups,
  ] = databaseResult;

  // ==========================================
  // STATUS STATISTICS
  // ==========================================

  const statusCounts = Object.fromEntries(
    JOB_STATUSES.map((status) => [
      status,
      0,
    ])
  );

  for (const item of statusGroups) {
    statusCounts[item.status] =
      item._count._all;
  }

  const totalJobs = Object.values(
    statusCounts
  ).reduce(
    (total, count) => total + count,
    0
  );

  // ==========================================
  // FINAL RESPONSE
  // ==========================================

  return {
    items: jobs.map(
      serializeBackgroundJob
    ),

    pagination: {
      page,

      limit,

      total: filteredTotal,

      totalPages: Math.ceil(
        filteredTotal / limit
      ),

      hasNextPage:
        page * limit < filteredTotal,

      hasPreviousPage:
        page > 1,
    },

    summary: {
      scope: "ALL_TIME_DATABASE_RECORDS",

      totalJobs,

      filteredJobs: filteredTotal,

      queuedJobs:
        statusCounts.QUEUED,

      processingJobs:
        statusCounts.PROCESSING,

      completedJobs:
        statusCounts.COMPLETED,

      failedJobs:
        statusCounts.FAILED,

      cancelledJobs:
        statusCounts.CANCELLED,

      statusCounts,
    },

    queue,

    filters: {
      statuses: Object.entries(
        statusCounts
      ).map(([status, count]) => ({
        status,

        count,
      })),

      jobTypes: typeGroups.map(
        (item) => ({
          jobType: item.jobType,

          label:
            jobTitles[item.jobType] ||
            item.jobType,

          count: item._count._all,
        })
      ),
    },

    capabilities: {
      automaticRetryAvailable: true,

      manualRetryAvailable: false,

      monitoredQueues: [
        aiQueue.name,
      ],

      marketingQueueMonitored: false,
    },

    generatedAt: new Date().toISOString(),
  };
}

// ============================================
// GET INDIVIDUAL BACKGROUND JOB
// ============================================

async function getBackgroundJobById(jobId) {
  const job = await prisma.aIJob.findUnique({
    where: {
      id: jobId,
    },

    select: backgroundJobSelect,
  });

  if (!job) {
    const error = new Error(
      "Background job was not found."
    );

    error.statusCode = 404;

    error.code = "BACKGROUND_JOB_NOT_FOUND";

    throw error;
  }

  return serializeBackgroundJob(job);
}

// ============================================
// SERVICE EXPORTS
// ============================================

// ============================================
// SAFE WRITING JOB RECOVERY
// ============================================

const WRITING_RETRY_ACTION =
  "AI_WRITING_JOB_RETRY_REQUESTED";

function createRetryError(
  message,
  statusCode = 409,
  code = "BACKGROUND_JOB_RETRY_REJECTED"
) {
  const error = new Error(message);

  error.statusCode = statusCode;
  error.code = code;

  return error;
}

// ============================================
// FIND EXISTING RECOVERY REQUEST
// ============================================

async function findWritingRecovery(
  database,
  originalJobId
) {
  const audit = await database.auditLog.findFirst({
    where: {
      action: WRITING_RETRY_ACTION,

      resourceType: "AI_JOB",

      resourceId: originalJobId,
    },

    select: {
      metadata: true,
    },

    orderBy: {
      createdAt: "desc",
    },
  });

  if (!audit) {
    return null;
  }

  const retryJobId =
    audit.metadata?.retryJobId;

  if (typeof retryJobId !== "string") {
    throw createRetryError(
      "Existing recovery information is invalid.",
      409,
      "INVALID_RECOVERY_RECORD"
    );
  }

  return retryJobId;
}

// ============================================
// ENQUEUE EXISTING RECOVERY JOB
// ============================================

async function enqueueWritingRecovery({
  originalJobId,
  retryJobId,
  reused,
}) {
  const recovery = await prisma.aIJob.findUnique({
    where: {
      id: retryJobId,
    },

    select: {
      id: true,
      jobType: true,
      status: true,
      attempts: true,
      maxAttempts: true,
    },
  });

  if (
    !recovery ||
    recovery.jobType !== "WRITING_EVALUATION"
  ) {
    throw createRetryError(
      "Recovery job could not be found.",
      409,
      "RECOVERY_JOB_NOT_FOUND"
    );
  }

  // Never restart a recovery that has already
  // been processed or reached a terminal state.

  if (recovery.status === "QUEUED") {
    if (connection.status !== "ready") {
      throw createRetryError(
        "Recovery is saved but the queue is unavailable. Repeat the same retry request when Redis is available.",
        503,
        "AI_RETRY_ENQUEUE_UNCONFIRMED"
      );
    }

    try {
      const existingQueueJob =
        await aiQueue.getJob(retryJobId);

      if (!existingQueueJob) {
        if (recovery.attempts !== 0) {
          throw createRetryError(
            "Recovery has already started.",
            409,
            "RECOVERY_ALREADY_STARTED"
          );
        }

        // The same database job ID is reused.
        // BullMQ prevents duplicate retained job IDs.

        await addAIJob({
          jobType: "WRITING_EVALUATION",

          jobId: retryJobId,

          data: {
            aiJobId: retryJobId,
          },

          maxAttempts: recovery.maxAttempts,
        });
      } else if (
        existingQueueJob.name !==
          "WRITING_EVALUATION" ||
        existingQueueJob.data?.aiJobId !==
          retryJobId
      ) {
        throw createRetryError(
          "Recovery queue information does not match.",
          409,
          "RECOVERY_QUEUE_MISMATCH"
        );
      }
    } catch (error) {
      if (error.statusCode === 409) {
        throw error;
      }

      // Do not revert database state blindly.
      // Redis may have accepted the enqueue request.

      throw createRetryError(
        "Recovery was saved, but enqueue confirmation failed. Repeat the same retry request to reconcile the existing recovery.",
        503,
        "AI_RETRY_ENQUEUE_UNCONFIRMED"
      );
    }
  }

  const latest = await prisma.aIJob.findUnique({
    where: {
      id: retryJobId,
    },

    select: backgroundJobSelect,
  });

  return {
    originalJobId,

    retryJobId,

    reused,

    originalJobPreserved: true,

    recovery: serializeBackgroundJob(latest),

    generatedAt: new Date().toISOString(),
  };
}

// ============================================
// REQUEST SAFE WRITING JOB RETRY
// ============================================

async function retryBackgroundJob({
  jobId,
  actorId,
}) {
  // Repeated requests reuse the recovery
  // already recorded in the audit log.

  const previousRetryId =
    await findWritingRecovery(
      prisma,
      jobId
    );

  if (previousRetryId) {
    return enqueueWritingRecovery({
      originalJobId: jobId,

      retryJobId: previousRetryId,

      reused: true,
    });
  }

  // ==========================================
  // VALIDATE ORIGINAL DATABASE JOB
  // ==========================================

  const original = await prisma.aIJob.findUnique({
    where: {
      id: jobId,
    },

    select: {
      id: true,
      userId: true,
      jobType: true,
      status: true,
      inputPayload: true,
      maxAttempts: true,
    },
  });

  if (!original) {
    throw createRetryError(
      "Background job was not found.",
      404,
      "BACKGROUND_JOB_NOT_FOUND"
    );
  }

  if (
    original.status !== "FAILED" ||
    original.jobType !== "WRITING_EVALUATION"
  ) {
    throw createRetryError(
      "Only eligible failed Writing evaluation jobs can be recovered.",
      409,
      "JOB_NOT_ELIGIBLE_FOR_RETRY"
    );
  }

  const submissionId =
    original.inputPayload?.submissionId;

  if (
    !original.userId ||
    typeof submissionId !== "string"
  ) {
    throw createRetryError(
      "Original Writing submission reference is invalid.",
      409,
      "INVALID_WRITING_JOB_PAYLOAD"
    );
  }

  // ==========================================
  // VERIFY ORIGINAL REDIS FAILURE
  // ==========================================

  if (connection.status !== "ready") {
    throw createRetryError(
      "AI queue is unavailable.",
      503,
      "AI_QUEUE_UNAVAILABLE"
    );
  }

  const queueJob = await aiQueue.getJob(jobId);

  if (
    !queueJob ||
    queueJob.name !== "WRITING_EVALUATION" ||
    queueJob.data?.aiJobId !== jobId ||
    (await queueJob.getState()) !== "failed"
  ) {
    throw createRetryError(
      "Original failed queue job could not be verified.",
      409,
      "FAILED_QUEUE_JOB_NOT_VERIFIED"
    );
  }

  const supportedFailureReasons = [
    "Writing question content is invalid.",
  ];

  if (
    !supportedFailureReasons.includes(
      queueJob.failedReason
    )
  ) {
    throw createRetryError(
      "This failure reason requires separate investigation.",
      409,
      "UNSUPPORTED_RETRY_FAILURE"
    );
  }

  if (
    queueJob.attemptsMade <
    original.maxAttempts
  ) {
    throw createRetryError(
      "Original automatic attempts have not finished.",
      409,
      "ORIGINAL_RETRIES_NOT_EXHAUSTED"
    );
  }

  // ==========================================
  // VALIDATE ORIGINAL WRITING CONTENT
  // ==========================================

  let promptData;

  try {
    const {
      submission,
      question,
    } = await getWritingContext({
      submissionId,

      userId: original.userId,
    });

    promptData = buildWritingPrompt({
      taskNumber: submission.taskNumber,

      question,

      responseText: submission.responseText,

      wordCount: submission.wordCount,
    });
  } catch {
    throw createRetryError(
      "Original Writing question or submission is still invalid.",
      409,
      "WRITING_RETRY_PREFLIGHT_FAILED"
    );
  }

  // ==========================================
  // ATOMIC DATABASE RECOVERY PREPARATION
  // ==========================================

  const prepared = await prisma.$transaction(
    async (tx) => {
      // Recheck inside the transaction.

      const existingRetryId =
        await findWritingRecovery(
          tx,
          jobId
        );

      if (existingRetryId) {
        return {
          retryJobId: existingRetryId,

          reused: true,
        };
      }

      const currentJob =
        await tx.aIJob.findUnique({
          where: {
            id: jobId,
          },

          select: {
            status: true,
            userId: true,
            jobType: true,
            inputPayload: true,
          },
        });

      if (
        !currentJob ||
        currentJob.status !== "FAILED" ||
        currentJob.userId !== original.userId ||
        currentJob.jobType !== "WRITING_EVALUATION" ||
        currentJob.inputPayload?.submissionId !==
          submissionId
      ) {
        throw createRetryError(
          "Original job is no longer eligible for retry."
        );
      }

      // Reject recovery if another evaluation
      // job already exists for this submission.

      const otherJobs =
        await tx.aIJob.count({
          where: {
            id: {
              not: jobId,
            },

            jobType: "WRITING_EVALUATION",

            inputPayload: {
              path: ["submissionId"],

              equals: submissionId,
            },
          },
        });

      if (otherJobs > 0) {
        throw createRetryError(
          "Another Writing job already exists for this submission.",
          409,
          "DUPLICATE_WRITING_JOB"
        );
      }

      const submission =
        await tx.writingSubmission.findFirst({
          where: {
            id: submissionId,

            userId: original.userId,
          },

          select: {
            id: true,

            user: {
              select: {
                isActive: true,
              },
            },

            evaluations: {
              select: {
                id: true,
                source: true,
                status: true,
                isFinal: true,
              },
            },
          },
        });

      if (
        !submission ||
        !submission.user.isActive
      ) {
        throw createRetryError(
          "Original submission or active user is unavailable.",
          409,
          "WRITING_SUBMISSION_UNAVAILABLE"
        );
      }

      // This recovery is intentionally restricted
      // to submissions with one failed AI evaluation.

      if (
        submission.evaluations.length !== 1
      ) {
        throw createRetryError(
          "Multiple or missing evaluations require manual review.",
          409,
          "WRITING_EVALUATION_CONFLICT"
        );
      }

      const evaluation =
        submission.evaluations[0];

      if (
        evaluation.source !== "AI" ||
        evaluation.status !== "FAILED" ||
        evaluation.isFinal
      ) {
        throw createRetryError(
          "Existing evaluation cannot be safely restored.",
          409,
          "EVALUATION_NOT_ELIGIBLE"
        );
      }

      // Restore only the verified failed evaluation.

      const restored =
        await tx.writingEvaluation.updateMany({
          where: {
            id: evaluation.id,

            status: "FAILED",

            source: "AI",

            isFinal: false,
          },

          data: {
            status: "PENDING",

            evaluatedAt: null,
          },
        });

      if (restored.count !== 1) {
        throw createRetryError(
          "Evaluation was changed by another request.",
          409,
          "EVALUATION_STATE_CONFLICT"
        );
      }

      // Preserve the original failed AIJob.
      // Create a new recovery record.

      const recovery =
        await tx.aIJob.create({
          data: {
            userId: original.userId,

            jobType: "WRITING_EVALUATION",

            status: "QUEUED",

            inputPayload: {
              submissionId,

              promptVersion:
                promptData.promptVersion,
            },

            attempts: 0,

            maxAttempts: 1,
          },

          select: {
            id: true,
          },
        });

      // Persist recovery identity and admin audit
      // within the same database transaction.

      await tx.auditLog.create({
        data: {
          actorId,

          action: WRITING_RETRY_ACTION,

          resourceType: "AI_JOB",

          resourceId: jobId,

          metadata: {
            retryJobId: recovery.id,

            submissionId,

            previousStatus: "FAILED",

            newStatus: "PENDING",
          },
        },
      });

      return {
        retryJobId: recovery.id,

        reused: false,
      };
    },

    {
      isolationLevel: "Serializable",
    }
  ).catch((error) => {
    if (error.code === "P2034") {
      throw createRetryError(
        "A concurrent recovery request was detected. Repeat the same request.",
        409,
        "RETRY_TRANSACTION_CONFLICT"
      );
    }

    throw error;
  });

  // Redis enqueue happens only after the
  // database transaction has committed.

  return enqueueWritingRecovery({
    originalJobId: jobId,

    retryJobId: prepared.retryJobId,

    reused: prepared.reused,
  });
}

// ============================================
// SERVICE EXPORTS
// ============================================

module.exports = {
  getBackgroundJobs,
  getBackgroundJobById,
  retryBackgroundJob,
};