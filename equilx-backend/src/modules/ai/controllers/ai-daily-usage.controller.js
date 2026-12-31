const {
    getDailyAIUsage,
} = require("../services/ai-daily-limit.service");

// =====================================================
// GET AUTHENTICATED USER DAILY AI USAGE
// =====================================================

async function getMyDailyAIUsage(req, res) {
    try {
        if (!req.user?.id) {
            return res.status(401).json({
                success: false,
                error: {
                    code: "AUTHENTICATION_REQUIRED",
                    message: "Please log in to continue.",
                },
            });
        }

       const usage = await getDailyAIUsage({
    userId: req.user.id,

    instituteId:
        req.query.instituteId === undefined
            ? null
            : req.query.instituteId,
});

        return res.status(200).json({
            success: true,

            message:
                "Daily AI usage fetched successfully.",

            data: {
                userId: usage.userId,

accountType: usage.accountType,

quotaScope: usage.quotaScope,

instituteId: usage.instituteId,

limit: usage.limit,
                used: usage.used,
                remaining: usage.remaining,
                limitReached: usage.limitReached,
                enforcementEnabled:
                    usage.enforcementEnabled,
                periodStart: usage.periodStart,
                resetsAt: usage.resetsAt,
            },
        });

    } catch (error) {
        const statusCode =
            Number.isInteger(error.statusCode) &&
            error.statusCode >= 400 &&
            error.statusCode <= 599
                ? error.statusCode
                : 500;

        if (statusCode >= 500) {
            console.error(
                "[AI DAILY USAGE] Request failed.",
                {
                    code: error.code || "UNKNOWN",
                }
            );
        }

        return res.status(statusCode).json({
            success: false,

            error: {
                code:
                    statusCode === 500
                        ? "INTERNAL_SERVER_ERROR"
                        : error.code || "AI_USAGE_ERROR",

                message:
                    statusCode === 500
                        ? "Unable to fetch daily AI usage."
                        : error.message,
            },
        });
    }
}

// =====================================================
// EXPORTS
// =====================================================

module.exports = {
    getMyDailyAIUsage,
};