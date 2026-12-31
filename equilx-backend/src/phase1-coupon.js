const { prisma: db } = require("./config/database");
const api = require("./config/razorpay");

const web = require(
  "./modules/payments/services/payment-webhook.service"
);

async function release(r) {
  if (
    process.env.EQUILX_COUPON_LATE_POLICY !== "HONOR_CAPTURED"
  ) {
    return false;
  }

  const p = await db.payment.findUnique({
    where: { id: r.paymentId }
  });

  if (
    !p ||
    p.subscriptionId !== r.subscriptionId ||
    p.status !== "EXPIRED" ||
    p.providerPaymentId ||
    !p.providerOrderId ||
    !p.expiresAt ||
    p.expiresAt > new Date()
  ) {
    return false;
  }

  const result = await api.orders.fetchPayments(
    p.providerOrderId
  );

  if (
    !Array.isArray(result.items) ||
    result.items.length !== result.count ||
    !result.items.every(
      x =>
        web.validatePaymentDetails(p, x) &&
        x.status === "failed" &&
        !x.captured
    )
  ) {
    return false;
  }

  return db.$transaction(async tx => {
    await tx.$queryRaw`
      SELECT id FROM "Payment"
      WHERE id=${p.id}::uuid
      FOR UPDATE
    `;

    await tx.$queryRaw`
      SELECT id FROM "Coupon"
      WHERE id=${r.couponId}::uuid
      FOR UPDATE
    `;

    const current = await tx.payment.findUnique({
      where: { id: p.id }
    });

    if (
      current.status !== "EXPIRED" ||
      current.providerPaymentId ||
      current.providerOrderId !== p.providerOrderId
    ) {
      return false;
    }

    const changed = await tx.couponRedemption.updateMany({
      where: {
        id: r.id,
        paymentId: p.id,
        subscriptionId: p.subscriptionId,
        status: "RESERVED",
        reservationExpiresAt: {
          lte: new Date()
        }
      },
      data: {
        status: "EXPIRED",
        cancelledAt: new Date()
      }
    });

    if (changed.count) {
      await tx.auditLog.create({
        data: {
          action: "UNPAID_COUPON_RESERVATION_RELEASED",
          resourceType: "COUPON_REDEMPTION",
          resourceId: r.id,
          metadata: {
            paymentId: p.id,
            lateCapturePolicy: "HONOR_CAPTURED"
          }
        }
      });
    }

    return Boolean(changed.count);
  });
}

module.exports = { release };
