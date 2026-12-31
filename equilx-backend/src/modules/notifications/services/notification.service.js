const {
  prisma,
} = require("../../../config/database");

const {
  runNotificationTransaction,
} = require("./notification-transaction.service");

// ==================================================
// SHARED SELECT
// ==================================================

const notificationSelect = {
  id: true,

  type: true,

  title: true,

  body: true,

  resourceType: true,

  resourceId: true,

  readAt: true,

  createdAt: true,
};

const preferenceSelect = {
  inAppEnabled: true,

  emailEnabled: true,

  messageEmailEnabled: true,

  createdAt: true,

  updatedAt: true,
};

// ==================================================
// DEFAULT PREFERENCES
// Same defaults as the existing Prisma schema.
// ==================================================

const defaultPreferences = {
  inAppEnabled: true,

  emailEnabled: true,

  messageEmailEnabled: true,
};

// ==================================================
// ERROR HELPER
// ==================================================

function createError(
  statusCode,
  code,
  message
) {
  const error = new Error(message);

  error.statusCode = statusCode;

  error.code = code;

  return error;
}

// ==================================================
// SERIALIZE NOTIFICATION
// ==================================================

function serializeNotification(notification) {
  return {
    ...notification,

    isRead: notification.readAt !== null,
  };
}

// ==================================================
// PAGINATION HELPER
// ==================================================

function getPagination(page, limit, total) {
  return {
    page,

    limit,

    total,

    totalPages: Math.ceil(total / limit),

    hasNextPage: page * limit < total,

    hasPreviousPage: page > 1,
  };
}

// ==================================================
// BUILD USER-SCOPED FILTER
// ==================================================

const inAppDeliveryFilter = {
  deliveries: {
    some: {
      channel: "IN_APP",
      status: "SENT",
    },
  },
};

function buildNotificationFilter(
  userId,
  filters
) {
  // Ownership must always be determined
  // by the authenticated user.

  const where = {
    userId,
    ...inAppDeliveryFilter,
  };

  if (filters.type) {
    where.type = filters.type;
  }

  if (filters.resourceType) {
    where.resourceType = filters.resourceType;
  }

  if (filters.status === "UNREAD") {
    where.readAt = null;
  }

  if (filters.status === "READ") {
    where.readAt = {
      not: null,
    };
  }

  if (filters.search) {
    where.OR = [
      {
        title: {
          contains: filters.search,

          mode: "insensitive",
        },
      },
      {
        body: {
          contains: filters.search,

          mode: "insensitive",
        },
      },
    ];
  }

  return where;
}

// ==================================================
// 01. LIST NOTIFICATIONS
// ==================================================

async function listNotifications(
  userId,
  filters = {}
) {
  const page = filters.page ?? 1;

  const limit = filters.limit ?? 20;

  const where = buildNotificationFilter(
    userId,
    filters
  );

  const [items, total, unreadCount] =
    await prisma.$transaction([
      prisma.notification.findMany({
        where,

        select: notificationSelect,

        orderBy: [
          {
            createdAt: "desc",
          },
          {
            id: "desc",
          },
        ],

        skip: (page - 1) * limit,

        take: limit,
      }),

      prisma.notification.count({
        where,
      }),

      prisma.notification.count({
        where: {
          userId,
          ...inAppDeliveryFilter,

          readAt: null,
        },
      }),
    ], {
      isolationLevel: "RepeatableRead",
    });

  return {
    items: items.map(
      serializeNotification
    ),

    unreadCount,

    pagination: getPagination(
      page,
      limit,
      total
    ),
  };
}

// ==================================================
// 02. GET UNREAD COUNT
// ==================================================

async function getUnreadCount(userId) {
  const unreadCount =
    await prisma.notification.count({
      where: {
        userId,
        ...inAppDeliveryFilter,

        readAt: null,
      },
    });

  return {
    unreadCount,
  };
}

// ==================================================
// 03. GET NOTIFICATION DETAILS
// ==================================================

async function getNotificationDetails(
  userId,
  notificationId
) {
  const notification =
    await prisma.notification.findFirst({
      where: {
        id: notificationId,

        userId,
        ...inAppDeliveryFilter,
      },

      select: notificationSelect,
    });

  if (!notification) {
    throw createError(
      404,

      "NOTIFICATION_NOT_FOUND",

      "The requested notification was not found."
    );
  }

  return serializeNotification(
    notification
  );
}

// ==================================================
// 04. MARK ONE NOTIFICATION AS READ
// ==================================================

async function markNotificationAsRead(
  userId,
  notificationId
) {
  return runNotificationTransaction(
    prisma,

    async (transaction, markRecipient) => {
      // Update only an unread notification
      // owned by the authenticated user.

      const result =
        await transaction.notification.updateMany({
          where: {
            id: notificationId,

            userId,
            ...inAppDeliveryFilter,

            readAt: null,
          },

          data: {
            readAt: new Date(),
          },
        });

      const notification =
        await transaction.notification.findFirst({
          where: {
            id: notificationId,

            userId,
            ...inAppDeliveryFilter,
          },

          select: notificationSelect,
        });

      if (!notification) {
        throw createError(
          404,

          "NOTIFICATION_NOT_FOUND",

          "The requested notification was not found."
        );
      }

      const unreadCount =
        await transaction.notification.count({
          where: {
            userId,
            ...inAppDeliveryFilter,

            readAt: null,
          },
        });

      // Register the recipient only when
      // the notification actually changed.

      if (result.count > 0) {
        markRecipient(userId);
      }

      return {
        notification:
          serializeNotification(
            notification
          ),

        alreadyRead: result.count === 0,

        unreadCount,
      };
    }
  );
}
  


// ==================================================
// 05. MARK ALL NOTIFICATIONS AS READ
// ==================================================

async function markAllNotificationsAsRead(
  userId
) {
  return runNotificationTransaction(
    prisma,

    async (transaction, markRecipient) => {
      const result =
        await transaction.notification.updateMany({
          where: {
            userId,
            ...inAppDeliveryFilter,

            readAt: null,
          },

          data: {
            readAt: new Date(),
          },
        });

      const unreadCount =
        await transaction.notification.count({
          where: {
            userId,
            ...inAppDeliveryFilter,

            readAt: null,
          },
        });

      // One refresh signal for all updated
      // notifications belonging to this user.

      if (result.count > 0) {
        markRecipient(userId);
      }

      return {
        updatedCount: result.count,

        unreadCount,
      };
    }
  );
}


// ==================================================
// 06. GET NOTIFICATION PREFERENCES
// ==================================================

async function getNotificationPreferences(
  userId
) {
  const preferences =
    await prisma.notificationPreference.findUnique({
      where: {
        userId,
      },

      select: preferenceSelect,
    });

  if (!preferences) {
    return {
      ...defaultPreferences,

      createdAt: null,

      updatedAt: null,

      isDefault: true,
    };
  }

  return {
    ...preferences,

    isDefault: false,
  };
}

// ==================================================
// 07. UPDATE NOTIFICATION PREFERENCES
// ==================================================

async function updateNotificationPreferences(
  userId,
  payload
) {
  const data = {};

  // Explicit allow-list.
  // Never overwrite existing marketing consent.

  if (
    typeof payload.inAppEnabled === "boolean"
  ) {
    data.inAppEnabled =
      payload.inAppEnabled;
  }

  if (
    typeof payload.emailEnabled === "boolean"
  ) {
    data.emailEnabled =
      payload.emailEnabled;
  }

  if (
    typeof payload.messageEmailEnabled === "boolean"
  ) {
    data.messageEmailEnabled =
      payload.messageEmailEnabled;
  }

  if (Object.keys(data).length === 0) {
    throw createError(
      400,

      "INVALID_NOTIFICATION_PREFERENCES",

      "At least one notification preference is required."
    );
  }

  const preferences =
    await prisma.notificationPreference.upsert({
      where: {
        userId,
      },

      create: {
        userId,

        ...defaultPreferences,

        ...data,
      },

      update: data,

      select: preferenceSelect,
    });

  return {
    ...preferences,

    isDefault: false,
  };
}

// ==================================================
// EXPORTS
// ==================================================

module.exports = {
  listNotifications,

  getUnreadCount,

  getNotificationDetails,

  markNotificationAsRead,

  markAllNotificationsAsRead,

  getNotificationPreferences,

  updateNotificationPreferences,
};