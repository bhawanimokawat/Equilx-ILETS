const { prisma } = require("../../../config/database");

const {
  notifySuperAdmins,
} = require("./notification-publisher.service");

// ============================================
// SUBSCRIPTION NOTIFICATION EVENTS
// ============================================

const SUBSCRIPTION_EVENTS = {
  ACTIVATED: {
    title: "New Subscription Activated",
    body: "A paid subscription has been successfully activated.",
    expectedStatus: "ACTIVE",
    resourceType: "SUBSCRIPTION_ACTIVATED",
  },

  RENEWED: {
    title: "Subscription Renewed",
    body: "An existing subscription has been successfully renewed.",
    expectedStatus: "ACTIVE",
    resourceType: "SUBSCRIPTION_RENEWED",
  },

  EXPIRED: {
    title: "Subscription Expired",
    body: "A subscription has expired.",
    expectedStatus: "EXPIRED",
    resourceType: "SUBSCRIPTION_EXPIRED",
  },
};

// ============================================
// REFUND NOTIFICATION EVENTS
// ============================================

const REFUND_EVENTS = {
  PENDING: {
    title: "Refund Pending",
    body: "A payment refund is awaiting processing.",
    resourceType: "REFUND_PENDING",
  },

  REFUNDED: {
    title: "Refund Completed",
    body: "A payment refund has been successfully processed.",
    resourceType: "REFUND_COMPLETED",
  },

  FAILED: {
    title: "Refund Failed",
    body: "A payment refund could not be processed.",
    resourceType: "REFUND_FAILED",
  },
};

// ============================================
// FORMAT BILLING AMOUNT
// ============================================

function formatAmount(amount, currency) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: currency || "INR",
  }).format(Number(amount));
}

// ============================================
// REPORT PARTIAL NOTIFICATION FAILURE
// ============================================

function reportPartialFailure(
  scope,
  resourceId,
  result
) {
  if (result.failedCount > 0) {
    console.error(
      `[${scope}] Partial notification failure`,
      {
        resourceId,
        failedCount: result.failedCount,
      }
    );
  }
}

// ============================================
// PUBLISH SUBSCRIPTION NOTIFICATION
// ============================================

async function publishSubscriptionNotification({
  subscriptionId,
  event,
}) {
  try {
    const config = SUBSCRIPTION_EVENTS[event];

    if (!config || !subscriptionId) {
      return {
        skipped: true,
        reason: "INVALID_SUBSCRIPTION_EVENT",
      };
    }

    const subscription =
      await prisma.subscription.findUnique({
        where: {
          id: subscriptionId,
        },

        select: {
          id: true,
          status: true,
          priceInclGst: true,
          currency: true,
          startsAt: true,
          endsAt: true,
          renewalOfSubscriptionId: true,
        },
      });

    if (
      !subscription ||
      subscription.status !== config.expectedStatus
    ) {
      return {
        skipped: true,
        reason: "SUBSCRIPTION_STATUS_MISMATCH",
      };
    }

    if (
      event === "RENEWED" &&
      !subscription.renewalOfSubscriptionId
    ) {
      return {
        skipped: true,
        reason: "NOT_A_RENEWAL_SUBSCRIPTION",
      };
    }

    if (
      event === "ACTIVATED" &&
      subscription.renewalOfSubscriptionId
    ) {
      return {
        skipped: true,
        reason: "RENEWAL_EVENT_REQUIRED",
      };
    }

    const amount = formatAmount(
      subscription.priceInclGst,
      subscription.currency
    );

    const endDate = subscription.endsAt
      ? subscription.endsAt.toISOString().slice(0, 10)
      : null;

    const body = [
      config.body,
      `Subscription value: ${amount}.`,
      endDate ? `End date: ${endDate}.` : null,
    ]
      .filter(Boolean)
      .join(" ");

    const result = await notifySuperAdmins({
      type: "PAYMENT_UPDATE",

      title: config.title,

      body,

      resourceType: config.resourceType,

      resourceId: subscription.id,

      sendEmail: false,
    });

    reportPartialFailure(
      "SUBSCRIPTION_NOTIFICATION",
      subscription.id,
      result
    );

    return result;
  } catch (error) {
    console.error(
      "[SUBSCRIPTION_NOTIFICATION] Publishing failed",
      {
        subscriptionId,
        event,
        code: error?.code || "UNKNOWN",
      }
    );

    return {
      skipped: true,
      reason: "NOTIFICATION_FAILED",
    };
  }
}

// ============================================
// PUBLISH REFUND NOTIFICATION
// ============================================

async function publishRefundNotification({
  refundId,
  status,
}) {
  try {
    const config = REFUND_EVENTS[status];

    if (!config || !refundId) {
      return {
        skipped: true,
        reason: "INVALID_REFUND_EVENT",
      };
    }

    const refund =
      await prisma.paymentRefund.findUnique({
        where: {
          id: refundId,
        },

        select: {
          id: true,
          paymentId: true,
          amount: true,
          currency: true,
          status: true,
        },
      });

    if (
      !refund ||
      refund.status !== status
    ) {
      return {
        skipped: true,
        reason: "REFUND_STATUS_MISMATCH",
      };
    }

    const amount = formatAmount(
      refund.amount,
      refund.currency
    );

    const result = await notifySuperAdmins({
      type: "PAYMENT_UPDATE",

      title: config.title,

      body: `${config.body} Refund amount: ${amount}.`,

      resourceType: config.resourceType,

      resourceId: refund.id,

      sendEmail: false,
    });

    reportPartialFailure(
      "REFUND_NOTIFICATION",
      refund.id,
      result
    );

    return result;
  } catch (error) {
    console.error(
      "[REFUND_NOTIFICATION] Publishing failed",
      {
        refundId,
        status,
        code: error?.code || "UNKNOWN",
      }
    );

    return {
      skipped: true,
      reason: "NOTIFICATION_FAILED",
    };
  }
}

// ============================================
// EXPORTS
// ============================================

module.exports = {
  publishSubscriptionNotification,
  publishRefundNotification,
};