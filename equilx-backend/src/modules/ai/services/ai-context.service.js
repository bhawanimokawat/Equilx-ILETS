const { prisma } = require("../../../config/database");

const {
    resolveInstituteAIEligibility,
} = require("./ai-institute-eligibility.service");

function createContextError(message, statusCode, code) {
    const error = new Error(message);

    error.statusCode = statusCode;
    error.code = code;

    return error;
}

function isValidUUID(value) {
    return (
        typeof value === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            value
        )
    );
}

// =====================================================
// RESOLVE INSTITUTE FROM SERVER-SIDE ATTEMPT
// =====================================================

async function resolveAttemptAIInstitute({
    database = prisma,
    userId,
    attemptId,
}) {
    const attempt = await database.attempt.findFirst({
        where: {
            id: attemptId,
            userId,
        },

        select: {
            id: true,
            source: true,

            assignmentCompletions: {
                select: {
                    assignmentTarget: {
                        select: {
                            userId: true,

                            assignment: {
                                select: {
                                    instituteId: true,
                                },
                            },
                        },
                    },
                },
            },
        },
    });

    if (!attempt) {
        throw createContextError(
            "Attempt not found.",
            404,
            "ATTEMPT_NOT_FOUND"
        );
    }

    // Personal practice or mock test.

    if (attempt.source === "SELF_SERVICE") {
        return null;
    }

    if (attempt.source !== "ASSIGNMENT") {
        throw createContextError(
            "Invalid attempt context.",
            409,
            "AI_INVALID_INSTITUTE_CONTEXT"
        );
    }

    const completions =
        attempt.assignmentCompletions || [];

    if (!completions.length) {
        throw createContextError(
            "Institute assignment context is unavailable.",
            409,
            "AI_INVALID_INSTITUTE_CONTEXT"
        );
    }

    const instituteIds = new Set();

    for (const completion of completions) {

        const target =
            completion.assignmentTarget;

        if (
            !target ||
            target.userId !== userId ||
            !isValidUUID(
                target.assignment?.instituteId
            )
        ) {
            throw createContextError(
                "Invalid assignment ownership.",
                403,
                "AI_INSTITUTE_ACCESS_DENIED"
            );
        }

        instituteIds.add(
            target.assignment.instituteId.toLowerCase()
        );
    }

    // Never silently select an arbitrary institute.

    if (instituteIds.size !== 1) {
        throw createContextError(
            "Assignment institute context is ambiguous.",
            409,
            "AI_INVALID_INSTITUTE_CONTEXT"
        );
    }

    const instituteId =
        [...instituteIds][0];

    // Validate membership and active subscription.

    await resolveInstituteAIEligibility({
        database,
        userId,
        instituteId,
    });

    return instituteId;
}

// =====================================================
// RESOLVE SPEAKING CONTINUATION CONTEXT
// =====================================================

async function resolveSpeakingContinuationInstitute({
    database = prisma,
    userId,
    submissionId,
    parentAIJobId,
}) {
    if (!isValidUUID(parentAIJobId)) {
        throw createContextError(
            "A valid parent AI job is required.",
            409,
            "AI_INVALID_PARENT_JOB"
        );
    }

    const parent = await database.aIJob.findFirst({
        where: {
            id: parentAIJobId,
            userId,
            jobType: "TRANSCRIPTION",
            status: "PROCESSING",
        },

        select: {
            instituteId: true,
            inputPayload: true,
        },
    });

    if (!parent) {
        throw createContextError(
            "Valid transcription job not found.",
            409,
            "AI_INVALID_PARENT_JOB"
        );
    }

    const recordingId =
        parent.inputPayload?.recordingId;

    if (!isValidUUID(recordingId)) {
        throw createContextError(
            "Invalid parent recording context.",
            409,
            "AI_INVALID_PARENT_JOB"
        );
    }

    const recording =
        await database.speakingRecording.findFirst({
            where: {
                id: recordingId,
                submissionId,

                submission: {
                    userId,
                },
            },

            select: {
                id: true,
            },
        });

    if (!recording) {
        throw createContextError(
            "Parent job does not belong to this submission.",
            403,
            "AI_INVALID_PARENT_JOB"
        );
    }

    // Inherit the original transcription job's
    // institute attribution without charging quota again.

    return parent.instituteId;
}

module.exports = {
    resolveAttemptAIInstitute,
    resolveSpeakingContinuationInstitute,
};