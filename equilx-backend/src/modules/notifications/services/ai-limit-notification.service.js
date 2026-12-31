const { prisma } = require("../../../config/database");

const {
    runNotificationTransaction,
} = require("./notification-transaction.service");

const {
    claimNotificationEvent,
} = require("./notification-deduplication.service");

const {
    getDailyAIUsage,
} = require("../../ai/services/ai-daily-limit.service");

const INDIVIDUAL_RESOURCE_TYPE =
    "AI_DAILY_LIMIT_REACHED";

const INSTITUTE_RESOURCE_TYPE =
    "AI_INSTITUTE_DAILY_LIMIT_REACHED";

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
// INDIVIDUAL & INSTITUTE DAILY LIMIT NOTIFICATIONS
// =====================================================

async function publishAIDailyLimitNotification({
    database = prisma,
    userId,
    instituteId = null,
    expectedResetsAt = null,
} = {}) {
    try {
        // =============================================
        // 1. VALIDATE CONTEXT
        // =============================================

        if (!isValidUUID(userId)) {
            return {
                skipped: true,
                reason: "INVALID_USER_ID",
            };
        }

        if (
            instituteId !== null &&
            !isValidUUID(instituteId)
        ) {
            return {
                skipped: true,
                reason: "INVALID_INSTITUTE_ID",
            };
        }

        userId = userId.toLowerCase();

        instituteId =
            instituteId === null
                ? null
                : instituteId.toLowerCase();

        const isInstitute =
            instituteId !== null;

        const resourceType =
            isInstitute
                ? INSTITUTE_RESOURCE_TYPE
                : INDIVIDUAL_RESOURCE_TYPE;

        const resourceId =
            isInstitute
                ? instituteId
                : userId;

        // =============================================
        // 2. ATOMIC DUPLICATE PROTECTION
        // =============================================

        return await runNotificationTransaction(
    database,
    async (tx, markRecipient) => {

                const lockKey =
                    isInstitute
                        ? `equilx:ai-limit-notification:institute:${instituteId}`
                        : `equilx:ai-limit-notification:${userId}`;

                await tx.$queryRaw`
                    SELECT pg_advisory_xact_lock(
                        hashtextextended(
                            ${lockKey}::text,
                            0::bigint
                        )
                    )::text AS lock_result
                `;

                // =====================================
                // 3. VERIFY ACTUAL QUOTA
                // =====================================

                const now = new Date();

                const usage = await getDailyAIUsage({
                    database: tx,
                    userId,
                    instituteId,
                    now,
                });

                if (!usage.alertsEnabled) {
                    return {
                        skipped: true,
                        reason: "AI_ALERTS_DISABLED",
                    };
                }

                if (!usage.enforcementEnabled) {
                    return {
                        skipped: true,
                        reason: "AI_LIMIT_NOT_ENFORCED",
                    };
                }

                // Prevent delayed alerts from being
                // attributed to a different quota day.

                if (
                    expectedResetsAt !== null &&
                    new Date(expectedResetsAt).getTime() !==
                        usage.resetsAt.getTime()
                ) {
                    return {
                        skipped: true,
                        reason: "AI_QUOTA_PERIOD_CHANGED",
                    };
                }

                if (!usage.limitReached) {
                    return {
                        skipped: true,
                        reason: "AI_LIMIT_NOT_REACHED",
                        accountType: usage.accountType,
                        quotaScope: usage.quotaScope,
                        instituteId: usage.instituteId,
                        limit: usage.limit,
                        used: usage.used,
                        remaining: usage.remaining,
                    };
                }

                // =====================================
                // 4. FETCH SUPER ADMINS
                // =====================================

                const admins = await tx.user.findMany({
                    where: {
                        platformRole: "SUPER_ADMIN",
                        isActive: true,
                    },

                    select: {
                        id: true,

                        notificationPreference: {
                            select: {
                                inAppEnabled: true,
                            },
                        },
                    },
                });

                if (!admins.length) {
                    return {
                        skipped: true,
                        reason: "NO_ACTIVE_SUPER_ADMINS",
                    };
                }

                // =====================================
                // 5. CHECK EXISTING NOTIFICATIONS
                // =====================================

                const existingNotifications =
                    await tx.notification.findMany({
                        where: {
                            userId: {
                                in: admins.map(
                                    (admin) => admin.id
                                ),
                            },

                            resourceType,
                            resourceId,

                            createdAt: {
                                gte: usage.periodStart,
                                lt: usage.resetsAt,
                            },
                        },

                        select: {
                            userId: true,
                        },
                    });

                const notifiedAdmins = new Set(
                    existingNotifications.map(
                        (item) => item.userId
                    )
                );

                // =====================================
                // 6. PREPARE NOTIFICATION CONTENT
                // =====================================

                const title =
                    isInstitute
                        ? "Institute AI Daily Limit Reached"
                        : "AI Daily Usage Limit Reached";

                const body = [
                    isInstitute
                        ? "An institute has exhausted its shared daily AI quota."
                        : "A student has exhausted their daily AI quota.",

                    `Account type: ${usage.accountType}.`,

                    `Daily usage: ${usage.used}/${usage.limit}.`,

                    `Remaining: ${usage.remaining}.`,

                    `Resets at: ${usage.resetsAt.toISOString()}.`,

                    "Review AI Settings & Usage for details.",
                ].join(" ");

                // =====================================
                // 7. CREATE NOTIFICATIONS
                // =====================================

                const notificationIds = [];

                let skippedCount = 0;
                let duplicateCount = 0;

                for (const admin of admins) {

                    if (
                        admin.notificationPreference
                            ?.inAppEnabled === false
                    ) {
                        skippedCount += 1;
                        continue;
                    }

                    // Preserve duplicate protection for older notifications.

if (notifiedAdmins.has(admin.id)) {
    skippedCount += 1;
    duplicateCount += 1;
    continue;
}

// One durable event per user/institute,
// per recipient, per UTC quota period.

const claim = await claimNotificationEvent({
    database: tx,

    recipientId: admin.id,

    eventType: resourceType,

    eventId: JSON.stringify([
        resourceId,
        usage.periodStart.toISOString(),
    ]),

    expiresAt: usage.resetsAt,

    now,
});

if (!claim.claimed) {
    skippedCount += 1;
    duplicateCount += 1;
    continue;
}

const notification =
    await tx.notification.create({
                            data: {
                                userId: admin.id,

                                type: "SYSTEM",

                                title,
                                body,

                                resourceType,
                                resourceId,

                                createdAt: now,

                                deliveries: {
                                    create: {
                                        channel: "IN_APP",
                                        status: "SENT",
                                        sentAt: now,
                                    },
                                },
                            },

                            select: {
                                id: true,
                            },
                        });

                    notificationIds.push(
                        notification.id
                    );

                    markRecipient(admin.id);

notifiedAdmins.add(admin.id);
                }

                // =====================================
                // 8. RETURN RESULT
                // =====================================

                return {
                    skipped:
                        notificationIds.length === 0,

                    resourceType,
                    resourceId,

                    totalRecipients:
                        admins.length,

                    createdCount:
                        notificationIds.length,

                    skippedCount,
                    duplicateCount,

                    failedCount: 0,

                    notificationIds,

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
                };
            },
            {
                isolationLevel: "ReadCommitted",
                maxWait: 5000,
                timeout: 15000,
            }
        );

    } catch (error) {

        // Notification failures must not replace
        // the original AI quota rejection response.

        console.error(
            "[AI LIMIT NOTIFICATION] Failed.",
            {
                userId,
                instituteId,
                code: error?.code || "UNKNOWN",
            }
        );

        return {
            skipped: true,
            reason: "AI_LIMIT_NOTIFICATION_FAILED",
        };
    }
}

// =====================================================
// EXPORTS
// =====================================================

module.exports = {
    publishAIDailyLimitNotification,
};