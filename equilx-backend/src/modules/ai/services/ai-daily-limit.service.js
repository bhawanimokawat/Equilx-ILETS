const { prisma } = require("../../../config/database");

const {
    resolveInstituteAIEligibility,
} = require("./ai-institute-eligibility.service");

const AI_SETTINGS_ID =
    "00000000-0000-4000-8000-000000000001";

// =====================================================
// DAILY QUOTA JOB TYPES
// =====================================================

const QUOTA_JOB_TYPES = [
    "WRITING_EVALUATION",
    "TRANSCRIPTION",
    "FEEDBACK_GENERATION",
];

// Speaking evaluation is an internal continuation
// of the transcription workflow.

// =====================================================
// SERVICE ERROR
// =====================================================

function createAILimitError(
    message,
    statusCode,
    code,
    details = null
) {
    const error = new Error(message);

    error.statusCode = statusCode;
    error.code = code;

    if (details) {
        error.details = details;
    }

    return error;
}

// =====================================================
// DAILY UTC WINDOW
// =====================================================

function getDailyWindow(now = new Date()) {
    const start = new Date(now);

    start.setUTCHours(0, 0, 0, 0);

    const end = new Date(start);

    end.setUTCDate(end.getUTCDate() + 1);

    return {
        start,
        end,
    };
}

// =====================================================
// FETCH GLOBAL AI SETTINGS
// =====================================================

async function getAIQuotaSettings(database) {
    const settings = await database.aISettings.findUnique({
        where: {
            id: AI_SETTINGS_ID,
        },

        select: {
            freeDailyLimit: true,
            proDailyLimit: true,
            instituteDailyLimit: true,
            evaluationEnabled: true,
            alertsEnabled: true,
        },
    });

    if (!settings) {
        throw createAILimitError(
            "AI platform settings are unavailable.",
            503,
            "AI_SETTINGS_UNAVAILABLE"
        );
    }

    if (!settings.evaluationEnabled) {
        throw createAILimitError(
            "AI evaluation is currently disabled.",
            503,
            "AI_EVALUATION_DISABLED"
        );
    }

    return settings;
}

// =====================================================
// VALIDATE CONFIGURED LIMIT
// =====================================================

function validateLimit(limit) {
    if (
        !Number.isSafeInteger(limit) ||
        limit < 0
    ) {
        throw createAILimitError(
            "AI daily limit configuration is invalid.",
            503,
            "AI_LIMIT_CONFIGURATION_INVALID"
        );
    }

    return limit;
}

// =====================================================
// RESOLVE INDIVIDUAL AI LIMIT
// =====================================================

async function resolveIndividualAILimit({
    database = prisma,
    userId,
    now = new Date(),
}) {
    const settings =
        await getAIQuotaSettings(database);

    const user = await database.user.findUnique({
        where: {
            id: userId,
        },

        select: {
            id: true,
            isActive: true,
        },
    });

    if (!user || !user.isActive) {
        throw createAILimitError(
            "An active user account is required.",
            403,
            "AI_ACCOUNT_INACTIVE"
        );
    }

    const subscription =
        await database.subscription.findFirst({
            where: {
                userId,
                status: "ACTIVE",

                startsAt: {
                    lte: now,
                },

                OR: [
                    {
                        endsAt: null,
                    },
                    {
                        endsAt: {
                            gt: now,
                        },
                    },
                ],

                plan: {
                    code: "STUDENT_PRO",
                    ownerType: "INDIVIDUAL",
                },
            },

            select: {
                id: true,
            },
        });

    const isPro = Boolean(subscription);

    const limit = validateLimit(
        isPro
            ? settings.proDailyLimit
            : settings.freeDailyLimit
    );

    return {
        accountType: isPro
            ? "STUDENT_PRO"
            : "FREE",

        quotaScope: "INDIVIDUAL",

        instituteId: null,

        limit,

        enforcementEnabled: true,

        alertsEnabled: settings.alertsEnabled,
    };
}

// =====================================================
// RESOLVE SHARED INSTITUTE AI LIMIT
// =====================================================

async function resolveInstituteAILimit({
    database = prisma,
    userId,
    instituteId,
    now = new Date(),
}) {
    const eligibility =
        await resolveInstituteAIEligibility({
            database,
            userId,
            instituteId,
            now,
        });

    const settings =
        await getAIQuotaSettings(database);

    const limit = validateLimit(
        settings.instituteDailyLimit
    );

    return {
        accountType: "INSTITUTE",

        quotaScope: "INSTITUTE",

        instituteId:
            eligibility.instituteId,

        subscriptionId:
            eligibility.subscriptionId,

        planCode:
            eligibility.planCode,

        limit,

        enforcementEnabled: true,

        alertsEnabled:
            settings.alertsEnabled,
    };
}

// =====================================================
// RESOLVE AI QUOTA POLICY
// =====================================================

async function resolveAIQuotaPolicy({
    database = prisma,
    userId,
    instituteId = null,
    now = new Date(),
}) {
    if (instituteId !== null) {
        return resolveInstituteAILimit({
            database,
            userId,
            instituteId,
            now,
        });
    }

    return resolveIndividualAILimit({
        database,
        userId,
        now,
    });
}

// =====================================================
// GET DAILY AI USAGE
// =====================================================

async function getDailyAIUsage({
    database = prisma,
    userId,
    instituteId = null,
    now = new Date(),
}) {
    const policy =
        await resolveAIQuotaPolicy({
            database,
            userId,
            instituteId,
            now,
        });

    const window = getDailyWindow(now);

    // Institute quota counts all jobs attributed
    // to the same institute.
    //
    // Individual quota excludes institute jobs.

    const scopeFilter =
        policy.quotaScope === "INSTITUTE"
            ? {
                instituteId:
                    policy.instituteId,
            }
            : {
                userId,
                instituteId: null,
            };

    const used =
        await database.aIJob.count({
            where: {
                ...scopeFilter,

                jobType: {
                    in: QUOTA_JOB_TYPES,
                },

                createdAt: {
                    gte: window.start,
                    lt: window.end,
                },

                OR: [
                    {
                        errorCode: null,
                    },
                    {
                        errorCode: {
                            not: "AI_QUEUE_ENQUEUE_FAILED",
                        },
                    },
                ],
            },
        });

    return {
        userId,

        accountType:
            policy.accountType,

        quotaScope:
            policy.quotaScope,

        instituteId:
            policy.instituteId,

        limit:
            policy.limit,

        used,

        remaining:
            Math.max(
                0,
                policy.limit - used
            ),

        limitReached:
            policy.enforcementEnabled &&
            used >= policy.limit,

        enforcementEnabled:
            policy.enforcementEnabled,

        alertsEnabled:
            policy.alertsEnabled,

        periodStart:
            window.start,

        resetsAt:
            window.end,
    };
}

// =====================================================
// ASSERT DAILY AI LIMIT
// =====================================================

async function assertDailyAILimit({
    database = prisma,
    userId,
    instituteId = null,
    now = new Date(),
}) {
    const usage = await getDailyAIUsage({
        database,
        userId,
        instituteId,
        now,
    });

    if (usage.limitReached) {
        const message =
            usage.quotaScope === "INSTITUTE"
                ? "Your institute's daily AI usage limit has been reached."
                : "Your daily AI usage limit has been reached.";

        throw createAILimitError(
            message,
            429,
            "AI_DAILY_LIMIT_REACHED",
            {
                accountType:
                    usage.accountType,

                quotaScope:
                    usage.quotaScope,

                instituteId:
                    usage.instituteId,

                limit:
                    usage.limit,

                used:
                    usage.used,

                remaining:
                    usage.remaining,

                resetsAt:
                    usage.resetsAt,
            }
        );
    }

    return usage;
}

// =====================================================
// EXPORTS
// =====================================================

module.exports = {
    QUOTA_JOB_TYPES,
    getDailyWindow,
    resolveIndividualAILimit,
    resolveInstituteAILimit,
    resolveAIQuotaPolicy,
    getDailyAIUsage,
    assertDailyAILimit,
};