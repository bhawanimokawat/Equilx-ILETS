const { prisma } = require("../../../config/database");

const {
  notifySuperAdmins,
} = require("./notification-publisher.service");

// ============================================
// FORMAT AMOUNT
// ============================================

function formatAmount(amount, currency = "INR") {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
  }).format(Number(amount));
}

// ============================================
// SAFE NOTIFICATION PUBLISHER
// ============================================

async function publishCouponAlert(payload) {
  return notifySuperAdmins({
    type: "PAYMENT_UPDATE",
    sendEmail: false,
    ...payload,
  });
}

// ============================================
// 01. SUCCESSFUL COUPON REDEMPTION
// ============================================

async function publishCouponRedemptionNotification({
  paymentId,
}) {
  try {
    const redemption =
      await prisma.couponRedemption.findUnique({
        where: {
          paymentId,
        },

        include: {
          coupon: {
            select: {
              id: true,
              code: true,
              maxRedemptions: true,
            },
          },
        },
      });

    if (!redemption) {
      return {
        skipped: true,
        reason: "NO_COUPON_REDEMPTION",
      };
    }

    if (redemption.status !== "APPLIED") {
      return {
        skipped: true,
        reason: "COUPON_NOT_APPLIED",
        status: redemption.status,
      };
    }

    const discount = formatAmount(
      redemption.discountAmount,
      redemption.currency
    );

    const finalAmount = formatAmount(
      redemption.finalAmount,
      redemption.currency
    );

    const result = await publishCouponAlert({
      title: "Coupon Successfully Redeemed",

      body:
        `Coupon ${redemption.coupon.code} ` +
        `was successfully redeemed. ` +
        `Discount: ${discount}. ` +
        `Final amount: ${finalAmount}.`,

      resourceType: "COUPON_REDEEMED",

      resourceId: redemption.id,
    });

    // Check whether the coupon has reached
    // its confirmed redemption limit.

    const limitResult =
      await publishCouponLimitNotification({
        couponId: redemption.couponId,
      });

    return {
      ...result,
      limitResult,
    };
  } catch (error) {
    console.error(
      "[COUPON_NOTIFICATION] Redemption publishing failed",
      {
        paymentId,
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
// 02. COUPON USAGE LIMIT REACHED
// ============================================

async function publishCouponLimitNotification({
  couponId,
}) {
  try {
    const coupon = await prisma.coupon.findUnique({
      where: {
        id: couponId,
      },

      select: {
        id: true,
        code: true,
        maxRedemptions: true,
      },
    });

    if (!coupon) {
      return {
        skipped: true,
        reason: "COUPON_NOT_FOUND",
      };
    }

    if (coupon.maxRedemptions === null) {
      return {
        skipped: true,
        reason: "UNLIMITED_REDEMPTIONS",
      };
    }

    const appliedCount =
      await prisma.couponRedemption.count({
        where: {
          couponId,

          status: "APPLIED",
        },
      });

    if (appliedCount < coupon.maxRedemptions) {
      return {
        skipped: true,
        reason: "LIMIT_NOT_REACHED",

        appliedCount,

        maxRedemptions: coupon.maxRedemptions,
      };
    }

    return await publishCouponAlert({
      title: "Coupon Usage Limit Reached",

      body:
        `Coupon ${coupon.code} has reached ` +
        `its confirmed redemption limit. ` +
        `${appliedCount} of ` +
        `${coupon.maxRedemptions} redemptions used.`,

      resourceType: "COUPON_LIMIT_REACHED",

      resourceId: coupon.id,
    });
  } catch (error) {
    console.error(
      "[COUPON_NOTIFICATION] Limit publishing failed",
      {
        couponId,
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
// 03. COUPON EXPIRY NOTIFICATION
// ============================================

async function publishCouponExpiryNotification({
  couponId,
}) {
  try {
    const coupon = await prisma.coupon.findUnique({
      where: {
        id: couponId,
      },

      select: {
        id: true,
        code: true,
        expiresAt: true,
      },
    });

    if (!coupon) {
      return {
        skipped: true,
        reason: "COUPON_NOT_FOUND",
      };
    }

    if (
      !coupon.expiresAt ||
      coupon.expiresAt > new Date()
    ) {
      return {
        skipped: true,
        reason: "COUPON_NOT_EXPIRED",
      };
    }

    return await publishCouponAlert({
      title: "Coupon Expired",

      body:
        `Coupon ${coupon.code} has expired. ` +
        `Review its configuration before making ` +
        `it available again.`,

      resourceType: "COUPON_EXPIRED",

      resourceId: coupon.id,
    });
  } catch (error) {
    console.error(
      "[COUPON_NOTIFICATION] Expiry publishing failed",
      {
        couponId,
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
  publishCouponRedemptionNotification,
  publishCouponLimitNotification,
  publishCouponExpiryNotification,
};