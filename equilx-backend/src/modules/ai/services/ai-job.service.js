
const { randomUUID } = require("node:crypto");

const { prisma } = require("../../../config/database");
const { addAIJob } = require("../queues/ai.queue");

const {
    resolveSpeakingContinuationInstitute,
} = require("./ai-context.service");

const {
    QUOTA_JOB_TYPES,
    assertDailyAILimit,
} = require("./ai-daily-limit.service");

const {
    publishAIDailyLimitNotification,
} = require(
    "../../notifications/services/ai-limit-notification.service"
);

const {
    publishAIJobFailureNotification,
} = require(
    "../../notifications/services/ai-notification.service"
);

const ALLOWED_JOB_TYPES = [
    "WRITING_EVALUATION",
    "SPEAKING_EVALUATION",
    "TRANSCRIPTION",
    "FEEDBACK_GENERATION",
];

async function createAIJob({
    userId,
    instituteId = null,
    parentAIJobId = null,
    jobType,
    payload,
    maxAttempts = 3,
}) {
    if (!ALLOWED_JOB_TYPES.includes(jobType)) {
        throw new Error("Unsupported AI job type.");
    }

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        throw new Error("A valid AI job payload is required.");
    }

    if (
        !Number.isInteger(maxAttempts) ||
        maxAttempts < 1 ||
        maxAttempts > 5
    ) {
        throw new Error("AI job maxAttempts must be between 1 and 5.");
    }

    // Only reference IDs and non-sensitive metadata are allowed.
    const allowedFields = {
        WRITING_EVALUATION: ["submissionId", "promptVersion"],
        SPEAKING_EVALUATION: ["submissionId", "promptVersion"],
        TRANSCRIPTION: ["recordingId"],
        FEEDBACK_GENERATION: ["submissionId", "promptVersion"],
    };

    const allowed = allowedFields[jobType];

    const invalidFields = Object.keys(payload).filter(
        (key) => !allowed.includes(key)
    );

    if (invalidFields.length > 0) {
        throw new Error(
            "AI job payload contains unsupported or sensitive fields."
        );
    }

    const requiredId =
        jobType === "TRANSCRIPTION" ? payload.recordingId : payload.submissionId;

    if (typeof requiredId !== "string" || !requiredId.trim()) {
        throw new Error("A valid resource ID is required for this AI job.");
    }

      // Speaking evaluation must be an internal
// continuation of a verified transcription job.

if (
    (
        jobType === "SPEAKING_EVALUATION" &&
        !parentAIJobId
    ) ||
    (
        jobType !== "SPEAKING_EVALUATION" &&
        parentAIJobId !== null
    )
) {
    const error = new Error(
        "Invalid AI parent job context."
    );

    error.statusCode = 409;
    error.code = "AI_INVALID_PARENT_JOB";

    throw error;
}

const aiJobId = randomUUID();

    const requiresQuota =
        QUOTA_JOB_TYPES.includes(jobType);

    if (requiresQuota && !userId) {
        const error = new Error(
            "An authenticated user is required for AI jobs."
        );

        error.statusCode = 401;
        error.code = "AI_AUTHENTICATION_REQUIRED";

        throw error;
    }

    // =================================================
    // ATOMIC DAILY QUOTA CHECK + JOB CREATION
    // =================================================

   // =================================================
// VALIDATE INSTITUTE CONTEXT
// =================================================

if (instituteId !== null) {
    const validInstituteId =
        typeof instituteId === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            instituteId
        );

    if (!validInstituteId) {
        const error = new Error(
            "A valid institute ID is required."
        );

        error.statusCode = 400;
        error.code = "AI_INVALID_INSTITUTE_ID";

        throw error;
    }

    instituteId = instituteId.toLowerCase();

    // Institute-scoped internal continuation jobs
    // will be enabled with worker context propagation.

    if (!requiresQuota) {
        const error = new Error(
            "Institute context is not supported for this job type yet."
        );

        error.statusCode = 400;
        error.code = "AI_INVALID_INSTITUTE_CONTEXT";

        throw error;
    }
}

// =================================================
// ATOMIC QUOTA CHECK AND JOB CREATION
// =================================================

let aiJob;

try {
    aiJob = await prisma.$transaction(
        async (tx) => {

           let quotaCheckedAt = null;

let jobInstituteId = instituteId;

if (jobType === "SPEAKING_EVALUATION") {
    jobInstituteId =
        await resolveSpeakingContinuationInstitute({
            database: tx,
            userId,
            submissionId: payload.submissionId,
            parentAIJobId,
        });
}

if (requiresQuota) {

                // All students of the same institute
                // share the same transaction lock.

                const lockKey =
                    instituteId !== null
                        ? `equilx:ai-daily-quota:institute:${instituteId}`
                        : `equilx:ai-daily-quota:${userId.toLowerCase()}`;

                await tx.$queryRaw`
                    SELECT pg_advisory_xact_lock(
                        hashtextextended(
                            ${lockKey}::text,
                            0::bigint
                        )
                    )::text AS lock_result
                `;

                quotaCheckedAt = new Date();

                await assertDailyAILimit({
                    database: tx,
                    userId,
                    instituteId,
                    now: quotaCheckedAt,
                });
            }

            return tx.aIJob.create({
                data: {
                    id: aiJobId,

                   userId:
    userId || null,

instituteId: jobInstituteId,

jobType,

                    status: "QUEUED",

                    inputPayload:
                        payload,

                    maxAttempts,

                    ...(quotaCheckedAt
                        ? {
                            createdAt:
                                quotaCheckedAt,
                        }
                        : {}),
                },
            });
        },
        {
            isolationLevel: "ReadCommitted",
            maxWait: 5000,
            timeout: 15000,
        }
    );

} catch (error) {

    // Publish individual or institute quota alerts
    // after the original quota transaction rolls back.

    if (error.code === "AI_DAILY_LIMIT_REACHED") {

        await publishAIDailyLimitNotification({
            userId,
            instituteId,

            expectedResetsAt:
                error.details?.resetsAt || null,
        });
    }

    // Preserve the original policy error.
    throw error;
}

                   
    try {
        // Redis receives only the database job ID.
        await addAIJob({
            jobType,
            jobId: aiJobId,
            data: {
                aiJobId,
            },
            maxAttempts,
        });
        return {
            id: aiJob.id,
            jobType: aiJob.jobType,
            status: aiJob.status,
            createdAt: aiJob.createdAt,
        };
        } catch (error) {
        await prisma.aIJob.update({
            where: { id: aiJobId },
            data: {
                status: "FAILED",
                errorCode: "AI_QUEUE_ENQUEUE_FAILED",
                completedAt: new Date(),
            },
        });

        // Notify Super Admin about queue registration failure.
        await publishAIJobFailureNotification({
            aiJobId,
        });

        throw new Error("Failed to enqueue AI job.", {
            cause: error,
        });
    }
}

async function getAIJobById({ aiJobId, userId }) {
    if (!aiJobId || !userId) {
        throw new Error("AI job ID and user ID are required.");
    }

    return prisma.aIJob.findFirst({
        where: {
            id: aiJobId,
            userId,
        },
        select: {
            id: true,
            jobType: true,
            status: true,
            resultPayload: true,
            errorCode: true,
            attempts: true,
            maxAttempts: true,
            startedAt: true,
            completedAt: true,
            createdAt: true,
        },
    });
}

module.exports = {
    createAIJob,
    getAIJobById,
};
