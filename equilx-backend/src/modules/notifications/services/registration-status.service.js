const { prisma } = require("../../../config/database");

const {
  dispatchNotificationChanged,
} = require("./notification-redis.service");

const pendingText = "Email verification pending.";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function syncRegistrationStatus(userId) {
  if (userId !== undefined && !uuidPattern.test(userId)) {
    throw new Error("Invalid user ID.");
  }

  let cursor = null;
  let scanned = 0;
  let updated = 0;

  const recipients = new Set();

  while (true) {
    const rows = await prisma.notification.findMany({
      where: {
        resourceType: "USER_REGISTERED",

        body: {
          endsWith: pendingText,
        },

        ...(userId
          ? { resourceId: userId }
          : {}),

        ...(cursor
          ? { id: { gt: cursor } }
          : {}),
      },

      orderBy: { id: "asc" },

      take: 100,

      select: {
        id: true,
        userId: true,
        resourceId: true,
        body: true,
      },
    });

    if (!rows.length) break;

    scanned += rows.length;
    cursor = rows[rows.length - 1].id;

    const ids = [...new Set(
      rows
        .map(row => row.resourceId)
        .filter(id => typeof id === "string" && uuidPattern.test(id))
    )];

    const verifiedUsers = await prisma.user.findMany({
      where: {
        id: { in: ids },
        emailVerifiedAt: { not: null },
      },

      select: {
        id: true,
      },
    });

    const verifiedIds = new Set(
      verifiedUsers.map(user => user.id)
    );

    for (const row of rows) {
      if (!verifiedIds.has(row.resourceId)) {
        continue;
      }

      const result = await prisma.notification.updateMany({
        where: {
          id: row.id,
          resourceType: "USER_REGISTERED",
          body: row.body,
        },

        data: {
          body:
            row.body.slice(0, -pendingText.length) +
            "Email verified.",
        },
      });

      if (result.count > 0) {
        updated += result.count;
        recipients.add(row.userId);
      }
    }
  }

  await Promise.allSettled(
    [...recipients].map(userId =>
      dispatchNotificationChanged({ userId })
    )
  );

  return {
    scanned,
    updated,
    recipientsRefreshed: recipients.size,
    newNotificationsCreated: 0,
  };
}

async function syncRegistrationStatusSafely(userId) {
  try {
    return await syncRegistrationStatus(userId);
  } catch (error) {
    console.error(
      "[REGISTRATION STATUS] Synchronization failed.",
      { code: error.code || "UNKNOWN" }
    );

    return {
      synchronized: false,
    };
  }
}

module.exports = {
  syncRegistrationStatus,
  syncRegistrationStatusSafely,
};
