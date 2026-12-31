const { prisma } = require("../../../config/database");

// ==================================================
// CONFIGURATION
// ==================================================

const MAX_ATTEMPTS = 3;

const BATCH_SIZE = 20;

const RETRY_DELAYS_MS = [
  60 * 1000,
  5 * 60 * 1000,
];

// ==================================================
// SMTP TRANSPORT
// ==================================================

async function sendNotificationEmail(message) {
  const nodemailer = require("nodemailer");

  const env = require("../../../config/env");

  const port = Number(env.SMTP_PORT);

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,

    port,

    secure: port === 465,

    requireTLS: port !== 465,

    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },

    connectionTimeout: 10000,

    greetingTimeout: 10000,

    socketTimeout: 30000,
  });

  try {
    return await transporter.sendMail({
      from: env.SMTP_FROM || env.SMTP_USER,

      ...message,
    });

  } finally {
    transporter.close();
  }
}

// ==================================================
// DELIVERY ELIGIBILITY
// ==================================================

function getEmailEligibility(notification) {
  const user = notification?.user;

  if (!user || !user.isActive) {
    return {
      eligible: false,
      code: "EMAIL_ACCOUNT_UNAVAILABLE",
    };
  }

  if (!user.emailVerifiedAt) {
    return {
      eligible: false,
      code: "EMAIL_NOT_VERIFIED",
    };
  }

  // Prevent invalid or multiple-recipient addresses.

  if (
    typeof user.email !== "string" ||
    !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(
      user.email
    )
  ) {
    return {
      eligible: false,
      code: "EMAIL_ADDRESS_INVALID",
    };
  }

  const preferences = user.notificationPreference;

  if (preferences?.emailEnabled === false) {
    return {
      eligible: false,
      code: "EMAIL_DISABLED",
    };
  }

  if (
    notification.type === "NEW_MESSAGE" &&
    preferences?.messageEmailEnabled === false
  ) {
    return {
      eligible: false,
      code: "MESSAGE_EMAIL_DISABLED",
    };
  }

  return {
    eligible: true,
    code: null,
  };
}

// ==================================================
// SAFE EMAIL CONTENT
// ==================================================

function buildEmailMessage(notification) {
  const adminEmail = require("./super-admin-email-policy.service").buildAdminEmail(notification);
  if (adminEmail) return adminEmail;
    if (notification.resourceType === "RETENTION_ATTEMPT") {
      return {
        to: notification.user.email,
        subject: "Equilx learning data retention notice",
        text: "Your old learning details will be removed after the retention period. Sign in to download your progress report before deletion. Your final mock bands are retained."
      };
    }

    return {
    to: notification.user.email,

    subject: "You have a new Equilx notification",

    text: [
      "Hello,",

      "You have a new notification in your Equilx account.",

     "Please sign in to Equilx to review the relevant account activity and alerts.",

      "You can manage your notification preferences in your account settings.",

      "Regards,",
      "Equilx Team",
    ].join("\n\n"),
  };
}

// ==================================================
// FAILURE CLASSIFICATION
// ==================================================

function classifyEmailFailure(error) {
  const responseCode = Number(error?.responseCode);

  // Retry explicit temporary SMTP rejections.
  // Do not automatically retry ambiguous network
  // failures because the email may already be accepted.

  if (
    Number.isInteger(responseCode) &&
    responseCode >= 400 &&
    responseCode < 500
  ) {
    return {
      retryable: true,
      code: "EMAIL_SMTP_TEMPORARY_REJECTION",
    };
  }

  if (
    Number.isInteger(responseCode) &&
    responseCode >= 500 &&
    responseCode < 600
  ) {
    return {
      retryable: false,
      code: "EMAIL_SMTP_PERMANENT_REJECTION",
    };
  }

  return {
    retryable: false,
    code: "EMAIL_DELIVERY_UNCONFIRMED",
  };
}

// ==================================================
// DUE DELIVERY FILTER
// ==================================================

function buildDueDeliveryFilter(now) {
  return {
    channel: "EMAIL",

    status: "PENDING",

    attemptCount: {
      lt: MAX_ATTEMPTS,
    },

    OR: [
      {
        nextAttemptAt: null,
      },

      {
        nextAttemptAt: {
          lte: now,
        },
      },
    ],
  };
}

// ==================================================
// ATOMIC DELIVERY CLAIM
// ==================================================

async function claimEmailDelivery({
  database,
  deliveryId,
  now,
}) {
  const claimed =
    await database.notificationDelivery.updateMany({
      where: {
        id: deliveryId,

        ...buildDueDeliveryFilter(now),
      },

      data: {
        status: "PROCESSING",

        attemptCount: {
          increment: 1,
        },

        nextAttemptAt: null,

        lastErrorCode: null,
      },
    });

  if (claimed.count !== 1) {
    return null;
  }

  return database.notificationDelivery.findUnique({
    where: {
      id: deliveryId,
    },

    select: {
      id: true,

      attemptCount: true,

      notification: {
        select: {
          id: true,

          type: true,
          resourceType: true,
          resourceId: true,
          body: true,

          user: {
            select: {
              id: true,
              platformRole: true,

              email: true,

              emailVerifiedAt: true,

              isActive: true,

              notificationPreference: {
                select: {
                  emailEnabled: true,

                  messageEmailEnabled: true,
                },
              },
            },
          },
        },
      },
    },
  });
}

// ==================================================
// FINALIZE CLAIMED DELIVERY
// ==================================================

async function finalizeDelivery({
  database,
  delivery,
  data,
}) {
  const result =
    await database.notificationDelivery.updateMany({
      where: {
        id: delivery.id,

        channel: "EMAIL",

        status: "PROCESSING",

        attemptCount: delivery.attemptCount,
      },

      data,
    });

  if (result.count !== 1) {
    throw new Error(
      "EMAIL_DELIVERY_STATE_CHANGED"
    );
  }
}

// ==================================================
// PROCESS SINGLE EMAIL DELIVERY
// ==================================================

async function processEmailDelivery({
  database = prisma,

  deliveryId,

  sendEmail = sendNotificationEmail,
}) {
  const delivery = await claimEmailDelivery({
    database,

    deliveryId,

    now: new Date(),
  });

  if (!delivery) {
    return {
      status: "SKIPPED",
      reason: "DELIVERY_NOT_CLAIMED",
    };
  }

  // Recheck the latest account and preferences
  // immediately before attempting delivery.

  const eligibility = getEmailEligibility(
    delivery.notification
  );

  if (!eligibility.eligible) {
    await finalizeDelivery({
      database,

      delivery,

      data: {
        status: "FAILED",

        lastErrorCode: eligibility.code,

        nextAttemptAt: null,
      },
    });

    return {
      status: "SUPPRESSED",

      reason: eligibility.code,
    };
  }

  let sent;

  try {
    const detailed = await require(
      "./payment-email-details.service"
    ).buildPaymentReceivedEmail({
      database,
      notification: delivery.notification
    });

    sent = await sendEmail(
      detailed || buildEmailMessage(delivery.notification)
    );

    if (
      !Array.isArray(sent?.accepted) ||
      sent.accepted.length !== 1
    ) {
      throw new Error(
        "EMAIL_ACCEPTANCE_NOT_CONFIRMED"
      );
    }

  } catch (error) {
    const failure = classifyEmailFailure(error);

    const retry =
      failure.retryable &&
      delivery.attemptCount < MAX_ATTEMPTS;

    const nextAttemptAt = retry
      ? new Date(
          Date.now() +
          RETRY_DELAYS_MS[
            delivery.attemptCount - 1
          ]
        )
      : null;

    await finalizeDelivery({
      database,

      delivery,

      data: {
        status: retry ? "PENDING" : "FAILED",

        lastErrorCode: failure.code,

        nextAttemptAt,
      },
    });

    return {
      status: retry ? "RETRY_SCHEDULED" : "FAILED",

      reason: failure.code,
    };
  }

  // Keep this outside the SMTP catch block.
  // A database failure after SMTP acceptance
  // must not trigger another email attempt.

  await finalizeDelivery({
    database,

    delivery,

    data: {
      status: "SENT",

      providerRef:
        typeof sent.messageId === "string"
          ? sent.messageId.slice(0, 500)
          : null,

      sentAt: new Date(),

      lastErrorCode: null,

      nextAttemptAt: null,
    },
  });

  return {
    status: "SENT",
    reason: null,
  };
}

// ==================================================
// PROCESS PENDING EMAIL BATCH
// ==================================================

async function processNotificationEmails({
  database = prisma,

  sendEmail = sendNotificationEmail,

  dryRun = true,

  limit = BATCH_SIZE,
} = {}) {
  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    throw new Error(
      "INVALID_EMAIL_BATCH_SIZE"
    );
  }

  const deliveries =
    await database.notificationDelivery.findMany({
      where: buildDueDeliveryFilter(
        new Date()
      ),

      select: {
        id: true,
      },

      orderBy: [
        {
          createdAt: "asc",
        },

        {
          id: "asc",
        },
      ],

      take: limit,
    });

  const result = {
    dryRun,

    selectedCount: deliveries.length,

    sentCount: 0,

    retryScheduledCount: 0,

    suppressedCount: 0,

    failedCount: 0,

    skippedCount: 0,
  };

  if (dryRun) {
    return result;
  }

  // Sequential processing prevents an
  // uncontrolled burst of SMTP requests.

  for (const delivery of deliveries) {
    const processed = await processEmailDelivery({
      database,

      deliveryId: delivery.id,

      sendEmail,
    });

    switch (processed.status) {
      case "SENT":
        result.sentCount += 1;
        break;

      case "RETRY_SCHEDULED":
        result.retryScheduledCount += 1;
        break;

      case "SUPPRESSED":
        result.suppressedCount += 1;
        break;

      case "FAILED":
        result.failedCount += 1;
        break;

      default:
        result.skippedCount += 1;
    }
  }

  return result;
}

// ==================================================
// EXPORTS
// ==================================================

module.exports = {
  MAX_ATTEMPTS,

  BATCH_SIZE,

  getEmailEligibility,

  buildEmailMessage,

  classifyEmailFailure,

  processEmailDelivery,

  processNotificationEmails,
};