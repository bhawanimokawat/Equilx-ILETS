const { prisma } = require("../../../config/database");

// =====================================================
// SUPPORTED INSTITUTE PLANS
// =====================================================

const INSTITUTE_PLAN_CODES = [
    "INSTITUTE_6_MONTH",
    "INSTITUTE_12_MONTH",
];

// =====================================================
// UUID VALIDATION
// =====================================================

function isValidUUID(value) {
    return (
        typeof value === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            value
        )
    );
}

// =====================================================
// INSTITUTE AI POLICY ERROR
// =====================================================

function createInstituteAIError(
    message,
    statusCode,
    code
) {
    const error = new Error(message);

    error.statusCode = statusCode;
    error.code = code;

    return error;
}

// =====================================================
// RESOLVE INSTITUTE AI ELIGIBILITY
// =====================================================

async function resolveInstituteAIEligibility({
    database = prisma,
    userId,
    instituteId,
    now = new Date(),
} = {}) {

    // ================================================
    // 1. VALIDATE REQUEST CONTEXT
    // ================================================

    if (!isValidUUID(userId)) {
        throw createInstituteAIError(
            "An authenticated user is required.",
            401,
            "AI_AUTHENTICATION_REQUIRED"
        );
    }

    if (!isValidUUID(instituteId)) {
        throw createInstituteAIError(
            "A valid institute ID is required.",
            400,
            "AI_INVALID_INSTITUTE_ID"
        );
    }

    if (
        !(now instanceof Date) ||
        Number.isNaN(now.getTime())
    ) {
        throw createInstituteAIError(
            "Invalid AI quota evaluation date.",
            500,
            "AI_INVALID_POLICY_DATE"
        );
    }

    userId = userId.toLowerCase();
    instituteId = instituteId.toLowerCase();

    // ================================================
    // 2. VERIFY MEMBERSHIP AND ACCOUNT
    // ================================================

    const membership =
        await database.instituteMembership.findUnique({
            where: {
                instituteId_userId: {
                    instituteId,
                    userId,
                },
            },

            select: {
                id: true,
                instituteId: true,
                userId: true,
                role: true,
                status: true,

                user: {
                    select: {
                        id: true,
                        isActive: true,
                    },
                },

                institute: {
                    select: {
                        id: true,
                        status: true,
                    },
                },
            },
        });

    // Reject unauthorized institute access.

    if (!membership) {
        throw createInstituteAIError(
            "You do not have access to this institute.",
            403,
            "AI_INSTITUTE_ACCESS_DENIED"
        );
    }

    // Only institute students can consume
    // the student AI quota.

    if (
        membership.role !== "INSTITUTE_STUDENT" ||
        membership.status !== "ACTIVE"
    ) {
        throw createInstituteAIError(
            "An active institute student membership is required.",
            403,
            "AI_INSTITUTE_MEMBERSHIP_INACTIVE"
        );
    }

    // ================================================
    // 3. VERIFY ACTIVE USER
    // ================================================

    if (!membership.user?.isActive) {
        throw createInstituteAIError(
            "An active user account is required.",
            403,
            "AI_ACCOUNT_INACTIVE"
        );
    }

    // ================================================
    // 4. VERIFY ACTIVE INSTITUTE
    // ================================================

    if (
        membership.institute?.status !== "ACTIVE"
    ) {
        throw createInstituteAIError(
            "This institute is currently inactive.",
            403,
            "AI_INSTITUTE_INACTIVE"
        );
    }

    // ================================================
    // 5. VERIFY INSTITUTE SUBSCRIPTION
    // ================================================

    const subscription =
        await database.subscription.findFirst({
            where: {
                instituteId,

                status: "ACTIVE",

                startsAt: {
                    lte: now,
                },

                endsAt: {
                    gt: now,
                },

                plan: {
                    ownerType: "INSTITUTE",

                    code: {
                        in: INSTITUTE_PLAN_CODES,
                    },
                },
            },

            select: {
                id: true,
                instituteId: true,
                status: true,
                startsAt: true,
                endsAt: true,

                plan: {
                    select: {
                        id: true,
                        code: true,
                        ownerType: true,
                    },
                },
            },

            orderBy: [
                {
                    endsAt: "desc",
                },
                {
                    id: "asc",
                },
            ],
        });

    if (!subscription) {
        throw createInstituteAIError(
            "An active institute subscription is required.",
            403,
            "AI_INSTITUTE_SUBSCRIPTION_REQUIRED"
        );
    }

    // ================================================
    // 6. RETURN VERIFIED INSTITUTE CONTEXT
    // ================================================

    return {
        eligible: true,

        accountType: "INSTITUTE",

        quotaScope: "INSTITUTE",

        userId,

        instituteId,

        membershipId: membership.id,

        membershipRole: membership.role,

        subscriptionId: subscription.id,

        planCode: subscription.plan.code,

        subscriptionStartsAt:
            subscription.startsAt,

        subscriptionEndsAt:
            subscription.endsAt,
    };
}

// =====================================================
// EXPORTS
// =====================================================

module.exports = {
    INSTITUTE_PLAN_CODES,
    resolveInstituteAIEligibility,
};