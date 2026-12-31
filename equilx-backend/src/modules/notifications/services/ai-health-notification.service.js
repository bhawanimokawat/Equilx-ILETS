const { prisma } = require("../../../config/database");

const {
    runNotificationTransaction,
} = require("./notification-transaction.service");

const {
    claimNotificationEvent,
} = require("./notification-deduplication.service");

// =====================================================
// MONITORING CONFIGURATION
// =====================================================

const AI_SETTINGS_ID =
    "00000000-0000-4000-8000-000000000001";

const FAILURE_WINDOW_MS = 15 * 60 * 1000;

const ALERT_COOLDOWN_MS = 60 * 60 * 1000;

const MONITOR_INTERVAL_MS = 60 * 1000;

const QUEUE_TIMEOUT_MS = 3000;

const ROUTING_FAILURE_THRESHOLD = 3;

const QUEUE_BACKLOG_THRESHOLD = 50;

let pendingQueueCheck = null;

let monitorInterval = null;

let activeMonitorCheck = null;

// =====================================================
// READ LIVE REDIS QUEUE COUNTS
// =====================================================

async function readAIQueueSnapshot() {
    const {
        aiQueue,
        connection,
    } = require("../../ai/queues/ai.queue");

    if (connection.status !== "ready") {
        return {
            status: "UNAVAILABLE",
            waiting: null,
            prioritized: null,
            backlog: null,
        };
    }

    let timer;

    try {
        // Avoid repeated unfinished Redis requests.

        if (!pendingQueueCheck) {
            const operation = aiQueue.getJobCounts(
                "wait",
                "prioritized"
            );

            pendingQueueCheck = operation;

            const clearPending = () => {
                if (pendingQueueCheck === operation) {
                    pendingQueueCheck = null;
                }
            };

            operation.then(
                clearPending,
                clearPending
            );
        }

        const counts = await Promise.race([
            pendingQueueCheck,

            new Promise((_, reject) => {
                timer = setTimeout(() => {
                    reject(
                        new Error("QUEUE_CHECK_TIMEOUT")
                    );
                }, QUEUE_TIMEOUT_MS);
            }),
        ]);

        const waiting =
            counts.wait ?? counts.waiting;

        const prioritized =
            counts.prioritized;

        if (
            !Number.isSafeInteger(waiting) ||
            waiting < 0 ||
            !Number.isSafeInteger(prioritized) ||
            prioritized < 0
        ) {
            return {
                status: "UNKNOWN",
                backlog: null,
                reason: "INVALID_QUEUE_COUNTS",
            };
        }

        return {
            status: "OPERATIONAL",

            waiting,

            prioritized,

            backlog:
                waiting + prioritized,

            checkedAt:
                new Date().toISOString(),
        };

    } catch (error) {
        return {
            status: "UNKNOWN",

            backlog: null,

            reason:
                error.message === "QUEUE_CHECK_TIMEOUT"
                    ? "QUEUE_CHECK_TIMEOUT"
                    : "QUEUE_CHECK_FAILED",
        };

    } finally {
        clearTimeout(timer);
    }
}

// =====================================================
// CHECK AI ROUTING FAILURES AND QUEUE BACKLOG
// =====================================================

async function runAIHealthAlerts({
    database = prisma,
    readQueue = readAIQueueSnapshot,
    now = null,
    dryRun = false,
} = {}) {
    try {
        const initialSettings =
            await database.aISettings.findUnique({
                where: {
                    id: AI_SETTINGS_ID,
                },

                select: {
                    alertsEnabled: true,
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

        // Redis monitoring failure must not prevent
        // PostgreSQL routing failure monitoring.

        let queue;

        try {
            queue = await readQueue();

        } catch {
            queue = {
                status: "UNKNOWN",
                backlog: null,
            };
        }

      return await runNotificationTransaction(
    database,
    async (tx, markRecipient) => {

                // Prevent concurrent alert creation
                // across backend instances.

                const lockKey =
                    "equilx:ai-health-notifications";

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
                        "Invalid health monitoring date."
                    );
                }

                const settings =
                    await tx.aISettings.findUnique({
                        where: {
                            id: AI_SETTINGS_ID,
                        },

                        select: {
                            alertsEnabled: true,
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

                const failureWindowStart =
                    new Date(
                        checkedAt.getTime() -
                        FAILURE_WINDOW_MS
                    );

                const cooldownStart =
                    new Date(
                        checkedAt.getTime() -
                        ALERT_COOLDOWN_MS
                    );

                // =====================================
                // 1. RECENT TERMINAL ROUTING FAILURES
                // =====================================

                const failureGroups =
                    await tx.aIJob.groupBy({
                        by: [
                            "jobType",
                            "errorCode",
                        ],

                        where: {
                            status: "FAILED",

                            completedAt: {
                                gte: failureWindowStart,
                                lte: checkedAt,
                            },

                            errorCode: {
                                in: [
                                    "AI_MODEL_ROUTE_NOT_FOUND",
                                    "AI_ALL_MODELS_FAILED",
                                ],
                            },
                        },

                        _count: {
                            _all: true,
                        },
                    });

                const candidates = [];

                for (const group of failureGroups) {
                    const failedJobs =
                        group._count._all;

                    if (
                        group.errorCode ===
                            "AI_MODEL_ROUTE_NOT_FOUND" &&
                        failedJobs >= 1
                    ) {
                        candidates.push({
                            resourceType:
                                "AI_MODEL_ROUTE_UNAVAILABLE",

                            resourceId:
                                group.jobType,

                            title:
                                "AI Model Route Unavailable",

                            body: [
                                `Job type: ${group.jobType}.`,
                                `Failed jobs in the last 15 minutes: ${failedJobs}.`,
                                "No enabled and configured AI model route was found.",
                                "Review AI model routing configuration.",
                            ].join(" "),
                        });
                    }

                    if (
                        group.errorCode ===
                            "AI_ALL_MODELS_FAILED" &&
                        failedJobs >=
                            ROUTING_FAILURE_THRESHOLD
                    ) {
                        candidates.push({
                            resourceType:
                                "AI_MODEL_ROUTING_FAILURES",

                            resourceId:
                                group.jobType,

                            title:
                                "Repeated AI Routing Failures",

                            body: [
                                `Job type: ${group.jobType}.`,
                                `Terminal routing failures in the last 15 minutes: ${failedJobs}.`,
                                "Configured model attempts failed.",
                                "Check AI provider configuration and error logs.",
                            ].join(" "),
                        });
                    }
                }

                // =====================================
                // 2. LIVE REDIS QUEUE BACKLOG
                // =====================================

                if (
                    queue?.status === "OPERATIONAL" &&
                    Number.isSafeInteger(queue.backlog) &&
                    queue.backlog >=
                        QUEUE_BACKLOG_THRESHOLD
                ) {
                    candidates.push({
                        resourceType:
                            "AI_QUEUE_BACKLOG_HIGH",

                        resourceId:
                            AI_SETTINGS_ID,

                        title:
                            "AI Queue Backlog High",

                        body: [
                            `Waiting jobs: ${queue.waiting}.`,
                            `Prioritized jobs: ${queue.prioritized}.`,
                            `Total backlog: ${queue.backlog}.`,
                            `Alert threshold: ${QUEUE_BACKLOG_THRESHOLD}.`,
                            "Review AI worker availability and background jobs.",
                        ].join(" "),
                    });
                }

                const result = {
                    dryRun,

                    checkedAt,

                    failureWindowStart,

                    failureGroups,

                    queue,

                    alertCandidates:
                        candidates,

                    createdCount: 0,

                    duplicateCount: 0,

                    skippedRecipients: 0,

                    notificationIds: [],
                };

                // Read-only monitoring.

                if (dryRun || !candidates.length) {
                    return {
                        ...result,
                        skipped: true,
                    };
                }

                // =====================================
                // 3. ACTIVE SUPER ADMIN RECIPIENTS
                // =====================================

                const admins =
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

                // =====================================
                // 4. COOLDOWN AND NOTIFICATIONS
                // =====================================

                for (const candidate of candidates) {

                    const existing =
                        await tx.notification.findMany({
                            where: {
                                userId: {
                                    in: admins.map(
                                        admin => admin.id
                                    ),
                                },

                                resourceType:
                                    candidate.resourceType,

                                resourceId:
                                    candidate.resourceId,

                                createdAt: {
                                    gte: cooldownStart,
                                    lte: checkedAt,
                                },
                            },

                            select: {
                                userId: true,
                            },
                        });

                    const notifiedAdmins = new Set(
                        existing.map(item => item.userId)
                    );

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

                       // Preserve cooldown protection for legacy alerts.

if (notifiedAdmins.has(admin.id)) {
    result.duplicateCount += 1;
    continue;
}

// Durable rolling cooldown for health notifications.

const claim = await claimNotificationEvent({
    database: tx,

    recipientId: admin.id,

    eventType: candidate.resourceType,

    eventId: String(candidate.resourceId),

    expiresAt: new Date(
        checkedAt.getTime() +
        ALERT_COOLDOWN_MS
    ),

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

                                    title:
                                        candidate.title,

                                    body:
                                        candidate.body,

                                    resourceType:
                                        candidate.resourceType,

                                    resourceId:
                                        candidate.resourceId,

                                    createdAt: checkedAt,

                                    deliveries: { create: deliveries },
                                },

                                select: {
                                    id: true,
                                },
                            });

                        result.createdCount += 1;

                        result.notificationIds.push(
                            notification.id
                        );

                       if (deliveries.some(item => item.channel === "IN_APP")) markRecipient(admin.id);

notifiedAdmins.add(admin.id);
                    }
                }

                return {
                    ...result,

                    skipped:
                        result.createdCount === 0,
                };
            },
            {
                isolationLevel: "ReadCommitted",
                maxWait: 5000,
                timeout: 15000,
            }
        );

    } catch (error) {
        console.error(
            "[AI HEALTH MONITOR] Failed.",
            {
                code: error?.code || "UNKNOWN",
            }
        );

        return {
            skipped: true,
            reason: "AI_HEALTH_MONITOR_FAILED",
        };
    }
}

// =====================================================
// MONITOR LIFECYCLE
// =====================================================

function runMonitorTick() {
    // Prevent overlapping checks in the same process.

    if (activeMonitorCheck) {
        return activeMonitorCheck;
    }

    activeMonitorCheck =
        runAIHealthAlerts()
            .then(result => {
                if (result.createdCount > 0) {
                    console.log(
                        `[AI HEALTH MONITOR] ${result.createdCount} notification(s) created.`
                    );
                }
            })
            .catch(error => {
                console.error(
                    "[AI HEALTH MONITOR] Scheduler failed.",
                    error?.code || "UNKNOWN"
                );
            })
            .finally(() => {
                activeMonitorCheck = null;
            });

    return activeMonitorCheck;
}

function startAIHealthMonitor() {
    if (monitorInterval) {
        return;
    }

    monitorInterval = setInterval(
        runMonitorTick,
        MONITOR_INTERVAL_MS
    );

    monitorInterval.unref();

    void runMonitorTick();

    console.log(
        "[AI HEALTH MONITOR] Started successfully."
    );
}

async function stopAIHealthMonitor() {
    if (monitorInterval) {
        clearInterval(monitorInterval);

        monitorInterval = null;
    }

    if (activeMonitorCheck) {
        await activeMonitorCheck;
    }

    console.log(
        "[AI HEALTH MONITOR] Stopped."
    );
}

// =====================================================
// EXPORTS
// =====================================================

module.exports = {
    FAILURE_WINDOW_MS,
    ALERT_COOLDOWN_MS,
    ROUTING_FAILURE_THRESHOLD,
    QUEUE_BACKLOG_THRESHOLD,
    readAIQueueSnapshot,
    runAIHealthAlerts,
    startAIHealthMonitor,
    stopAIHealthMonitor,
};