const { Prisma } = require("@prisma/client");

const { prisma } = require("../../../config/database");

const {
    runNotificationTransaction,
} = require("./notification-transaction.service");

const {
    claimNotificationEvent,
} = require("./notification-deduplication.service");

const AI_SETTINGS_ID =
    "00000000-0000-4000-8000-000000000001";

const BUDGET_CURRENCY = "USD";

// =====================================================
// UTC BUDGET PERIODS
// =====================================================

function getBudgetWindows(now = new Date()) {
    const dailyStart = new Date(now);

    dailyStart.setUTCHours(0, 0, 0, 0);

    const dailyEnd = new Date(dailyStart);

    dailyEnd.setUTCDate(
        dailyEnd.getUTCDate() + 1
    );

    const monthlyStart = new Date(dailyStart);

    monthlyStart.setUTCDate(1);

    const monthlyEnd = new Date(monthlyStart);

    monthlyEnd.setUTCMonth(
        monthlyEnd.getUTCMonth() + 1
    );

    return {
        daily: {
            start: dailyStart,
            end: dailyEnd,
        },

        monthly: {
            start: monthlyStart,
            end: monthlyEnd,
        },
    };
}

// =====================================================
// VALIDATE BUDGET
// =====================================================

function parseBudget(value) {
    const amount = new Prisma.Decimal(
        value ?? 0
    );

    if (
        !amount.isFinite() ||
        amount.isNegative()
    ) {
        throw new Error(
            "Invalid AI budget configuration."
        );
    }

    return amount;
}

// =====================================================
// FETCH ESTIMATED COST BY PERIOD
// =====================================================

async function getPeriodCost({
    database = prisma,
    start,
    end,
    now = new Date(),
}) {
    const groups =
        await database.aIUsageLog.groupBy({
            by: ["currency"],

            where: {
                createdAt: {
                    gte: start,
                    lt: end,
                    lte: now,
                },
            },

            _sum: {
                estimatedCost: true,
            },

            _count: {
                _all: true,
                estimatedCost: true,
            },
        });

    let knownCost = new Prisma.Decimal(0);

    let totalRecords = 0;
    let pricedRecords = 0;
    let unpricedRecords = 0;
    let otherCurrencyRecords = 0;

    for (const group of groups) {
        const total = group._count._all;

        const priced =
            group._count.estimatedCost;

        totalRecords += total;

        unpricedRecords += total - priced;

        if (group.currency !== BUDGET_CURRENCY) {
            otherCurrencyRecords += total;
            continue;
        }

        pricedRecords += priced;

        if (group._sum.estimatedCost !== null) {
            knownCost = knownCost.plus(
                group._sum.estimatedCost
            );
        }
    }

    return {
        currency: BUDGET_CURRENCY,

        knownCost: knownCost.toFixed(6),

        totalRecords,
        pricedRecords,
        unpricedRecords,
        otherCurrencyRecords,

        completeCostCoverage:
            totalRecords === pricedRecords,
    };
}

// =====================================================
// CHECK AND PUBLISH BUDGET NOTIFICATIONS
// =====================================================

async function publishAIBudgetNotifications({
    database = prisma,
    now = null,
} = {}) {
    try {
        // Avoid unnecessary transactions when
        // budget monitoring is disabled.

        const initialSettings =
            await database.aISettings.findUnique({
                where: {
                    id: AI_SETTINGS_ID,
                },

                select: {
                    dailyBudget: true,
                    monthlyBudget: true,
                    alertsEnabled: true,
                    loggingEnabled: true,
                },
            });

        if (!initialSettings) {
            return {
                skipped: true,
                reason: "AI_SETTINGS_UNAVAILABLE",
            };
        }

        if (!initialSettings.alertsEnabled) {
            return {
                skipped: true,
                reason: "AI_ALERTS_DISABLED",
            };
        }

        if (!initialSettings.loggingEnabled) {
            return {
                skipped: true,
                reason: "AI_USAGE_LOGGING_DISABLED",
            };
        }

        if (
            parseBudget(
                initialSettings.dailyBudget
            ).isZero() &&
            parseBudget(
                initialSettings.monthlyBudget
            ).isZero()
        ) {
            return {
                skipped: true,
                reason: "AI_BUDGETS_DISABLED",
            };
        }

        return await runNotificationTransaction(
    database,
    async (tx, markRecipient) => {

                // Serialize budget notification checks.

                const lockKey =
                    "equilx:ai-budget-notifications:USD";

                await tx.$queryRaw`
                    SELECT pg_advisory_xact_lock(
                        hashtextextended(
                            ${lockKey}::text,
                            0::bigint
                        )
                    )::text AS lock_result
                `;

                const checkedAt =
                    now === null
                        ? new Date()
                        : new Date(now);

                if (
                    Number.isNaN(
                        checkedAt.getTime()
                    )
                ) {
                    throw new Error(
                        "Invalid budget evaluation date."
                    );
                }

                // Recheck settings after acquiring lock.

                const settings =
                    await tx.aISettings.findUnique({
                        where: {
                            id: AI_SETTINGS_ID,
                        },

                        select: {
                            dailyBudget: true,
                            monthlyBudget: true,
                            alertsEnabled: true,
                            loggingEnabled: true,
                        },
                    });

                if (!settings) {
                    return {
                        skipped: true,
                        reason: "AI_SETTINGS_UNAVAILABLE",
                    };
                }

                if (!settings.alertsEnabled) {
                    return {
                        skipped: true,
                        reason: "AI_ALERTS_DISABLED",
                    };
                }

                if (!settings.loggingEnabled) {
                    return {
                        skipped: true,
                        reason: "AI_USAGE_LOGGING_DISABLED",
                    };
                }

                const windows =
                    getBudgetWindows(checkedAt);

                const definitions = [
                    {
                        period: "DAILY",

                        resourceType:
                            "AI_DAILY_BUDGET_REACHED",

                        title:
                            "Daily AI Budget Reached",

                        budget: parseBudget(
                            settings.dailyBudget
                        ),

                        ...windows.daily,
                    },

                    {
                        period: "MONTHLY",

                        resourceType:
                            "AI_MONTHLY_BUDGET_REACHED",

                        title:
                            "Monthly AI Budget Reached",

                        budget: parseBudget(
                            settings.monthlyBudget
                        ),

                        ...windows.monthly,
                    },
                ];

                const results = [];
                const notificationIds = [];

                let admins = null;

                for (const definition of definitions) {

                    if (definition.budget.isZero()) {
                        results.push({
                            period: definition.period,
                            skipped: true,
                            reason: "AI_BUDGET_DISABLED",
                            createdCount: 0,
                        });

                        continue;
                    }

                    const cost =
                        await getPeriodCost({
                            database: tx,
                            start: definition.start,
                            end: definition.end,
                            now: checkedAt,
                        });

                    const knownCost =
                        new Prisma.Decimal(
                            cost.knownCost
                        );

                    const reached =
                        knownCost.gte(
                            definition.budget
                        );

                    const result = {
                        period: definition.period,

                        resourceType:
                            definition.resourceType,

                        currency: BUDGET_CURRENCY,

                        budget:
                            definition.budget.toFixed(2),

                        ...cost,

                        percentageUsed:
                            knownCost
                                .div(definition.budget)
                                .mul(100)
                                .toFixed(2),

                        budgetReached: reached,

                        periodStart:
                            definition.start,

                        resetsAt:
                            definition.end,

                        createdCount: 0,
                        duplicateCount: 0,
                        skippedRecipients: 0,
                    };

                    if (!reached) {
                        results.push({
                            ...result,
                            skipped: true,

                            reason:
                                "AI_BUDGET_NOT_REACHED",
                        });

                        continue;
                    }

                    // Fetch recipients only when needed.

                    if (admins === null) {
                        admins =
                            await tx.user.findMany({
                                where: {
                                    platformRole:
                                        "SUPER_ADMIN",

                                    isActive: true,
                                },

                                select: {
                                    id: true,
 email: true,
 emailVerifiedAt: true,
 isActive: true,

                                    notificationPreference: {
                                        select: {
                                            inAppEnabled: true,
 emailEnabled: true,
                                        },
                                    },
                                },
                            });
                    }

                    if (!admins.length) {
                        results.push({
                            ...result,
                            skipped: true,

                            reason:
                                "NO_ACTIVE_SUPER_ADMINS",
                        });

                        continue;
                    }

                    // One notification per admin
                    // per budget period.

                    const existing =
                        await tx.notification.findMany({
                            where: {
                                userId: {
                                    in: admins.map(
                                        admin => admin.id
                                    ),
                                },

                                resourceType:
                                    definition.resourceType,

                                resourceId:
                                    AI_SETTINGS_ID,

                                createdAt: {
                                    gte: definition.start,
                                    lt: definition.end,
                                },
                            },

                            select: {
                                userId: true,
                            },
                        });

                    const notifiedAdmins = new Set(
                        existing.map(item => item.userId)
                    );

                    const body = [
                        `${definition.period} AI budget reached.`,

                        `Budget: ${BUDGET_CURRENCY} ${result.budget}.`,

                        `Recorded estimated cost: ${BUDGET_CURRENCY} ${cost.knownCost}.`,

                        `Budget usage: ${result.percentageUsed}%.`,

                        `Unpriced records: ${cost.unpricedRecords}.`,

                        `Other currency records: ${cost.otherCurrencyRecords}.`,

                        "Recorded estimates may exclude some billable usage.",

                        "Review AI Settings & Usage.",
                    ].join(" ");

                    for (const admin of admins) {

                        const deliveries = require(
      "./super-admin-email-policy.service"
    ).adminAlertDeliveries(
      admin,
      checkedAt,
      require("./notification-email.service").getEmailEligibility
    );

    if (deliveries.length === 0) {
                            result.skippedRecipients += 1;

                            continue;
                        }

                        // Preserve legacy notification duplicate protection.

if (notifiedAdmins.has(admin.id)) {
    result.duplicateCount += 1;
    continue;
}

// Separate durable keys for daily and monthly budgets.

const claim = await claimNotificationEvent({
    database: tx,

    recipientId: admin.id,

    eventType: definition.resourceType,

    eventId: JSON.stringify([
        AI_SETTINGS_ID,
        BUDGET_CURRENCY,
        definition.start.toISOString(),
    ]),

    expiresAt: definition.end,

    now: checkedAt,
});

if (!claim.claimed) {
    result.duplicateCount += 1;
    continue;
}

const notification =
    await tx.notification.create({
                                data: {
                                    userId: admin.id,

                                    type: "SYSTEM",

                                    title: definition.title,

                                    body,

                                    resourceType:
                                        definition.resourceType,

                                    resourceId:
                                        AI_SETTINGS_ID,

                                    createdAt: checkedAt,

                                    deliveries: { create: deliveries },
                                },

                                select: {
                                    id: true,
                                },
                            });

                        result.createdCount += 1;

                        notificationIds.push(
                            notification.id
                        );

                        if (deliveries.some(item => item.channel === "IN_APP")) markRecipient(admin.id);

notifiedAdmins.add(admin.id);
                    }

                    results.push({
                        ...result,

                        skipped:
                            result.createdCount === 0,
                    });
                }

                return {
                    skipped:
                        notificationIds.length === 0,

                    currency: BUDGET_CURRENCY,

                    createdCount:
                        notificationIds.length,

                    notificationIds,

                    periods: results,
                };
            },
            {
                isolationLevel: "ReadCommitted",
                maxWait: 5000,
                timeout: 15000,
            }
        );

    } catch (error) {
        // Budget monitoring must never cause
        // a successful AI provider request to fail.

        console.error(
            "[AI BUDGET NOTIFICATION] Failed.",
            {
                code: error?.code || "UNKNOWN",
            }
        );

        return {
            skipped: true,
            reason: "AI_BUDGET_NOTIFICATION_FAILED",
        };
    }
}

module.exports = {
    BUDGET_CURRENCY,
    getBudgetWindows,
    getPeriodCost,
    publishAIBudgetNotifications,
};