const { createHash } = require("node:crypto");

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
// VALIDATE EVENT IDENTIFIER
// =====================================================

function validateEventValue(value, fieldName) {
    if (
        typeof value !== "string" ||
        !value.trim() ||
        value.length > 512
    ) {
        throw new Error(
            `Invalid notification ${fieldName}.`
        );
    }

    return value.trim();
}

// =====================================================
// GENERATE DETERMINISTIC EVENT KEY
// =====================================================

function createNotificationEventKey({
    eventType,
    eventId,
} = {}) {
    const type = validateEventValue(
        eventType,
        "event type"
    );

    const id = validateEventValue(
        eventId,
        "event identifier"
    );

    const canonicalValue = JSON.stringify([
        "notification-dedup-v1",
        type,
        id,
    ]);

    return createHash("sha256")
        .update(canonicalValue, "utf8")
        .digest("hex");
}

// =====================================================
// CLAIM NOTIFICATION DEDUPLICATION KEY
// =====================================================

async function claimNotificationEvent({
    database,
    recipientId,
    eventType,
    eventId,
    expiresAt = null,
    now = new Date(),
} = {}) {
    // This service must receive an existing
    // Prisma interactive transaction client.

    if (
        !database ||
        !database.notificationDeduplication ||
        typeof database.$transaction === "function"
    ) {
        throw new Error(
            "A database transaction is required for notification deduplication."
        );
    }

    if (!isValidUUID(recipientId)) {
        throw new Error(
            "A valid notification recipient ID is required."
        );
    }

    if (
        !(now instanceof Date) ||
        Number.isNaN(now.getTime())
    ) {
        throw new Error(
            "Invalid notification evaluation date."
        );
    }

    if (
        expiresAt !== null &&
        (
            !(expiresAt instanceof Date) ||
            Number.isNaN(expiresAt.getTime()) ||
            expiresAt <= now
        )
    ) {
        throw new Error(
            "Notification expiry must be later than the evaluation date."
        );
    }

    recipientId = recipientId.toLowerCase();

    const eventKeyHash =
        createNotificationEventKey({
            eventType,
            eventId,
        });

    // ================================================
    // 1. ATOMIC KEY INSERT
    // ================================================

    const inserted =
        await database.notificationDeduplication.createMany({
            data: [
                {
                    recipientId,

                    eventKeyHash,

                    createdAt: now,

                    expiresAt,
                },
            ],

            skipDuplicates: true,
        });

    if (inserted.count === 1) {
        return {
            claimed: true,

            duplicate: false,

            reason: "NEW_EVENT",

            eventKeyHash,
        };
    }

    // ================================================
    // 2. ATOMIC EXPIRED KEY RECLAIM
    // ================================================

    const reclaimed =
        await database.notificationDeduplication.updateMany({
            where: {
                recipientId,

                eventKeyHash,

                expiresAt: {
                    lte: now,
                },
            },

            data: {
                createdAt: now,

                expiresAt,
            },
        });

    if (reclaimed.count === 1) {
        return {
            claimed: true,

            duplicate: false,

            reason: "EXPIRED_EVENT_RECLAIMED",

            eventKeyHash,
        };
    }

    // ================================================
    // 3. EXISTING ACTIVE EVENT
    // ================================================

    return {
        claimed: false,

        duplicate: true,

        reason: "DUPLICATE_EVENT",

        eventKeyHash,
    };
}

// =====================================================
// EXPORTS
// =====================================================

module.exports = {
    createNotificationEventKey,
    claimNotificationEvent,
};