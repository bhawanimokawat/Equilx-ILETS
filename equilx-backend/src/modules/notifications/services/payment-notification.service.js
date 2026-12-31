const { prisma } = require("../../../config/database");

const {
  notifySuperAdmins,
} = require("./notification-publisher.service");

// ============================================
// PAYMENT NOTIFICATION TYPES
// ============================================

const PAYMENT_EVENTS = {
  SUCCEEDED: {
    title: "Payment Received",
    body: "A payment has been successfully verified and the subscription has been activated.",
    resourceType: "PAYMENT_SUCCEEDED",
  },

  FAILED: {
    title: "Payment Failed",
    body: "A payment has failed. Review the payment details for more information.",
    resourceType: "PAYMENT_FAILED",
  },

  EXPIRED: {
    title: "Payment Expired",
    body: "An unpaid payment order has expired.",
    resourceType: "PAYMENT_EXPIRED",
  },
};

// ============================================
// PUBLISH PAYMENT NOTIFICATION
// ============================================

async function publishPaymentNotification({
  paymentId,
  status,
}) {
  try {
    const event = PAYMENT_EVENTS[status];

    if (!event || !paymentId) {
      return {
        skipped: true,
        reason: "INVALID_PAYMENT_EVENT",
      };
    }

    // Verify actual payment state before publishing.
    const payment = await prisma.payment.findUnique({
      where: {
        id: paymentId,
      },

      select: {
        id: true,
        status: true,
        amountInclGst: true,
      },
    });

    if (!payment || payment.status !== status) {
      return {
        skipped: true,
        reason: "PAYMENT_STATUS_MISMATCH",
      };
    }

    const result = await notifySuperAdmins({
      type: "PAYMENT_UPDATE",

      title: event.title,

      body:
        `${event.body} ` +
        `Amount: ${payment.amountInclGst.toString()}.`,

      resourceType: event.resourceType,

      resourceId: payment.id,

      sendEmail: false,
    });

    if (result.failedCount > 0) {
      console.error(
        "[PAYMENT_NOTIFICATION] Partial failure",
        {
          paymentId,
          status,
          failedCount: result.failedCount,
        }
      );
    }

    return result;
  } catch (error) {
    // Notification failure must never interrupt
    // an already completed payment operation.

    console.error(
      "[PAYMENT_NOTIFICATION] Publishing failed",
      {
        paymentId,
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

module.exports = {
  publishPaymentNotification,
};