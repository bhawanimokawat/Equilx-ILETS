const { prisma } = require("../../../config/database");

const {
  getEmailEligibility,
} = require("./notification-email.service");

const {
  dispatchNotificationChanged,
} = require("./notification-redis.service");

const {
  NotificationType,
  NotificationChannel,
  DeliveryStatus,
  PlatformRole,
} = require("@prisma/client");

const { z } = require("zod");

const {
    claimNotificationEvent,
} = require("./notification-deduplication.service");

// ==================================================
// INTERNAL NOTIFICATION VALIDATION
// ==================================================

const notificationSchema = z.object({
  userId: z.string().uuid(),

  type: z.nativeEnum(NotificationType),

  title: z.string().trim().min(1).max(200),

  body: z.string().trim().max(4000).nullable().optional(),

  resourceType: z.string().trim().max(100).nullable().optional(),

  resourceId: z.string().trim().max(200).nullable().optional(),

  sendEmail: z.boolean().default(false),

deduplication: z.object({
    eventType: z.string().trim().min(1).max(512),

    eventId: z.string().trim().min(1).max(512),

    expiresAt: z.date().nullable().optional(),
}).strict().optional(),

}).strict();

const adminNotificationSchema = notificationSchema.omit({
  userId: true,
});

// ==================================================
// CREATE NOTIFICATION FOR SINGLE USER
// ==================================================

async function createNotification(payload) {
  const input = notificationSchema.parse(payload);

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: {
        id: input.userId,
      },

     select: {
  id: true,
  isActive: true,
  email: true,
  emailVerifiedAt: true,

        notificationPreference: {
          
          select: {
            inAppEnabled: true,
            emailEnabled: true,
            messageEmailEnabled: true,
          },
        },
      },
    });

    if (!user || !user.isActive) {
      return {
        created: false,
        reason: "USER_UNAVAILABLE",
        notification: null,
      };
    }

    const preferences = user.notificationPreference || {
      inAppEnabled: true,
      emailEnabled: true,
      messageEmailEnabled: true,
    };

   const allowInApp =
  preferences.inAppEnabled === true;

// Reuse the same eligibility rules as
// the actual email delivery worker.

const emailEligibility = getEmailEligibility({
  type: input.type,

  user: {
    ...user,

    notificationPreference: preferences,
  },
});

const allowEmail =
  input.sendEmail === true &&
  emailEligibility.eligible === true;

// Create a notification only when at least
// one delivery channel is available.

if (!allowInApp && !allowEmail) {
  return {
    created: false,

    reason: input.sendEmail
      ? "NO_NOTIFICATION_CHANNEL_AVAILABLE"
      : "IN_APP_DISABLED",

    notification: null,
  };
}


  // Claim the event only after verifying
// the user account and notification preferences.

if (input.deduplication) {
    const claim = await claimNotificationEvent({
        database: tx,

        recipientId: user.id,

        eventType:
            input.deduplication.eventType,

        eventId:
            input.deduplication.eventId,

        expiresAt:
            input.deduplication.expiresAt ?? null,
    });

    if (!claim.claimed) {
        return {
            created: false,

            reason: "DUPLICATE_EVENT",

            notification: null,
        };
    }
}

const deliveries = [];

const now = new Date();

if (allowInApp) {
  deliveries.push({
    channel: NotificationChannel.IN_APP,

    status: DeliveryStatus.SENT,

    sentAt: now,
  });
}

if (allowEmail) {
  deliveries.push({
    channel: NotificationChannel.EMAIL,

    status: DeliveryStatus.PENDING,

    nextAttemptAt: now,
  });
}

   

    const notification = await tx.notification.create({
      data: {
        userId: input.userId,

        type: input.type,

        title: input.title,

        body: input.body ?? null,

        resourceType: input.resourceType ?? null,

        resourceId: input.resourceId ?? null,

        deliveries: {
          create: deliveries,
        },
      },

      include: {
        deliveries: true,
      },
    });

       return {
      created: true,

      reason: null,

      notification,
    };
  });

  // The notification and deduplication ledger
  // have now been successfully committed.

const hasInAppDelivery =
  result.created &&
  result.notification.deliveries.some(
    (delivery) =>
      delivery.channel === NotificationChannel.IN_APP &&
      delivery.status === DeliveryStatus.SENT
  );

if (hasInAppDelivery) {
  await dispatchNotificationChanged({
    userId: input.userId,
  });
}

  return result;
}

// ==================================================
// CREATE NOTIFICATION FOR MULTIPLE USERS
// ==================================================

async function notifyUsers(userIds, payload) {
  const input = adminNotificationSchema.parse(payload);

  const uniqueUserIds = [
    ...new Set(
      z.array(z.string().uuid()).parse(userIds)
    ),
  ];

  const summary = {
    totalRecipients: uniqueUserIds.length,
    createdCount: 0,
    skippedCount: 0,
    failedCount: 0,
    notificationIds: [],
    failures: [],
  };

  // Process recipients in small batches.
  const batchSize = 20;

  for (
    let index = 0;
    index < uniqueUserIds.length;
    index += batchSize
  ) {
    const batch = uniqueUserIds.slice(
      index,
      index + batchSize
    );

    const results = await Promise.allSettled(
      batch.map((userId) =>
        createNotification({
          ...input,
          userId,
        })
      )
    );

    results.forEach((result, resultIndex) => {
      if (result.status === "rejected") {
        summary.failedCount += 1;

        summary.failures.push({
          userId: batch[resultIndex],
          code: "NOTIFICATION_CREATION_FAILED",
        });

        return;
      }

      if (!result.value.created) {
        summary.skippedCount += 1;
        return;
      }

      summary.createdCount += 1;

      summary.notificationIds.push(
        result.value.notification.id
      );
    });
  }

  return summary;
}

// ==================================================
// NOTIFY ACTIVE SUPER ADMINS
// ==================================================

async function notifySuperAdmins(payload) {
  const { applyAdminEmailPolicy } = require("./super-admin-email-policy.service");
  const input = applyAdminEmailPolicy(adminNotificationSchema.parse(payload));

  const admins = await prisma.user.findMany({
    where: {
      platformRole: PlatformRole.SUPER_ADMIN,
      isActive: true,
    },

    select: {
      id: true,
    },
  });

  return notifyUsers(
    admins.map((admin) => admin.id),
    input
  );
}

// ==================================================
// EXPORTS
// ==================================================

module.exports = {
  createNotification,
  notifyUsers,
  notifySuperAdmins,
};