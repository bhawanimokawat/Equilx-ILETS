const { Prisma } = require("@prisma/client");

class CouponCheckoutService {
  createError(message, statusCode, code) {
    const error = new Error(message);

    error.statusCode = statusCode;
    error.code = code;

    return error;
  }

  normalizeCode(code) {
    return String(code || "")
      .trim()
      .toUpperCase();
  }

  async calculateDiscount(
    tx,
    {
      couponCode,
      planVersion,
      userId,
      instituteId,
    }
  ) {
    const originalAmount = new Prisma.Decimal(
      planVersion.priceInclGst
    );

    const normalizedCode =
      this.normalizeCode(couponCode);

    if (!normalizedCode) {
      return {
        coupon: null,
        originalAmount,
        discountAmount: new Prisma.Decimal(0),
        finalAmount: originalAmount,
        currency: planVersion.currency,
      };
    }

    if (
      (!userId && !instituteId) ||
      (userId && instituteId)
    ) {
      throw this.createError(
        "Exactly one subscription owner is required.",
        400,
        "INVALID_COUPON_OWNER"
      );
    }

    const coupon = await tx.coupon.findUnique({
      where: {
        code: normalizedCode,
      },
    });

    if (!coupon) {
      throw this.createError(
        "Invalid coupon code.",
        404,
        "COUPON_NOT_FOUND"
      );
    }

    // Lock the coupon during checkout reservation.
    await tx.$queryRaw`
      SELECT id
      FROM "Coupon"
      WHERE id = ${coupon.id}::uuid
      FOR UPDATE
    `;

    const currentCoupon =
      await tx.coupon.findUnique({
        where: {
          id: coupon.id,
        },
      });

    if (!currentCoupon) {
      throw this.createError(
        "Coupon was not found.",
        404,
        "COUPON_NOT_FOUND"
      );
    }

    const now = new Date();

    // ============================================
    // COUPON STATUS VALIDATION
    // ============================================

    if (!currentCoupon.isActive) {
      throw this.createError(
        "This coupon is inactive.",
        400,
        "COUPON_INACTIVE"
      );
    }

    if (currentCoupon.startsAt > now) {
      throw this.createError(
        "This coupon is not available yet.",
        400,
        "COUPON_NOT_STARTED"
      );
    }

    if (
      currentCoupon.expiresAt &&
      currentCoupon.expiresAt <= now
    ) {
      throw this.createError(
        "This coupon has expired.",
        400,
        "COUPON_EXPIRED"
      );
    }

    // ============================================
    // PLAN VALIDATION
    // ============================================

    const ownerType = userId
      ? "INDIVIDUAL"
      : "INSTITUTE";

    if (
      planVersion.plan.ownerType !== ownerType
    ) {
      throw this.createError(
        "Selected plan does not match the account.",
        400,
        "PLAN_OWNER_MISMATCH"
      );
    }

    if (
      currentCoupon.applicableOwnerType &&
      currentCoupon.applicableOwnerType !==
        ownerType
    ) {
      throw this.createError(
        "This coupon is not available for your account type.",
        400,
        "COUPON_OWNER_MISMATCH"
      );
    }

    if (
      planVersion.plan.code === "FREE"
    ) {
      throw this.createError(
        "Coupons cannot be applied to free plans.",
        400,
        "COUPON_FREE_PLAN_NOT_ALLOWED"
      );
    }

    const applicablePlans =
      currentCoupon.applicablePlanCodes || [];

    if (
      applicablePlans.length > 0 &&
      !applicablePlans.includes(
        planVersion.plan.code
      )
    ) {
      throw this.createError(
        "This coupon is not applicable to the selected plan.",
        400,
        "COUPON_PLAN_MISMATCH"
      );
    }

    if (
      currentCoupon.currency !==
      planVersion.currency
    ) {
      throw this.createError(
        "Coupon currency does not match the plan.",
        400,
        "COUPON_CURRENCY_MISMATCH"
      );
    }

    // ============================================
    // MINIMUM ORDER AMOUNT
    // ============================================

    if (
      currentCoupon.minOrderAmount &&
      originalAmount.lt(
        currentCoupon.minOrderAmount
      )
    ) {
      throw this.createError(
        `Minimum order amount is ${currentCoupon.minOrderAmount.toFixed(2)}.`,
        400,
        "COUPON_MINIMUM_ORDER_REQUIRED"
      );
    }

    // ============================================
    // USAGE LIMIT VALIDATION
    // ============================================

    // Reserved redemptions remain counted until
    // payment reconciliation safely releases them.

    const committedWhere = {
      couponId: currentCoupon.id,

      status: {
        in: [
          "RESERVED",
          "APPLIED",
        ],
      },
    };

    const totalUsage =
      await tx.couponRedemption.count({
        where: committedWhere,
      });

    if (
      currentCoupon.maxRedemptions !== null &&
      totalUsage >=
        currentCoupon.maxRedemptions
    ) {
      throw this.createError(
        "This coupon has reached its usage limit.",
        409,
        "COUPON_USAGE_LIMIT_REACHED"
      );
    }

    const accountUsage =
      await tx.couponRedemption.count({
        where: {
          ...committedWhere,

          ...(userId
            ? {
                userId,
                instituteId: null,
              }
            : {
                instituteId,
                userId: null,
              }),
        },
      });

    if (
      accountUsage >=
      currentCoupon.maxUsesPerAccount
    ) {
      throw this.createError(
        "You have reached the usage limit for this coupon.",
        409,
        "COUPON_ACCOUNT_LIMIT_REACHED"
      );
    }

    // ============================================
    // DISCOUNT CALCULATION
    // ============================================

    const discountValue =
      new Prisma.Decimal(
        currentCoupon.discountValue
      );

    let discountAmount =
      new Prisma.Decimal(0);

    if (
      !discountValue.isFinite() ||
      discountValue.lte(0)
    ) {
      throw this.createError(
        "Coupon discount is invalid.",
        400,
        "INVALID_COUPON_DISCOUNT"
      );
    }

    if (
      currentCoupon.discountType ===
      "PERCENTAGE"
    ) {
      if (discountValue.gt(100)) {
        throw this.createError(
          "Invalid percentage discount.",
          400,
          "INVALID_COUPON_PERCENTAGE"
        );
      }

      discountAmount = originalAmount
        .mul(discountValue)
        .div(100);
    } else if (
      currentCoupon.discountType ===
      "FIXED_AMOUNT"
    ) {
      discountAmount = discountValue;
    } else {
      throw this.createError(
        "Unsupported coupon discount type.",
        400,
        "INVALID_COUPON_DISCOUNT_TYPE"
      );
    }

    if (
      currentCoupon.maxDiscountAmount &&
      discountAmount.gt(
        currentCoupon.maxDiscountAmount
      )
    ) {
      discountAmount =
        new Prisma.Decimal(
          currentCoupon.maxDiscountAmount
        );
    }

    if (
      discountAmount.gt(originalAmount)
    ) {
      discountAmount = originalAmount;
    }

    discountAmount =
      discountAmount.toDecimalPlaces(
        2,
        Prisma.Decimal.ROUND_HALF_UP
      );

    if (discountAmount.lte(0)) {
      throw this.createError(
        "Coupon discount is too small.",
        400,
        "COUPON_DISCOUNT_TOO_SMALL"
      );
    }

    const finalAmount = originalAmount
      .minus(discountAmount)
      .toDecimalPlaces(
        2,
        Prisma.Decimal.ROUND_HALF_UP
      );

    // Zero-value checkout requires a separate
    // subscription activation workflow.

    if (finalAmount.lte(0)) {
      throw this.createError(
        "This coupon requires a zero-payment checkout, which is not supported.",
        400,
        "ZERO_PAYMENT_NOT_SUPPORTED"
      );
    }

    return {
      coupon: currentCoupon,
      originalAmount,
      discountAmount,
      finalAmount,
      currency: planVersion.currency,
    };
  }

  // ============================================
  // RESERVE COUPON REDEMPTION
  // ============================================

  async reserveRedemption(
    tx,
    {
      pricing,
      userId,
      instituteId,
      subscriptionId,
      paymentId,
      expiresAt,
    }
  ) {
    if (!pricing.coupon) {
      return null;
    }

    return tx.couponRedemption.create({
      data: {
        couponId: pricing.coupon.id,

        userId: userId || null,

        instituteId: instituteId || null,

        subscriptionId,

        paymentId,

        status: "RESERVED",

        originalAmount:
          pricing.originalAmount,

        discountAmount:
          pricing.discountAmount,

        finalAmount:
          pricing.finalAmount,

        currency:
          pricing.currency,

        reservedAt:
          new Date(),

        reservationExpiresAt:
          expiresAt,
      },
    });
  }

  // ============================================
  // APPLY VERIFIED REDEMPTION
  // ============================================

  async applyRedemption(tx, paymentId) {
    const r = await tx.couponRedemption.findUnique({
      where: { paymentId }
    });

    if (!r || r.status === "APPLIED") return { count: 0 };

    if (!["RESERVED", "EXPIRED"].includes(r.status)) {
      throw this.createError(
        "Coupon requires review",
        409,
        "COUPON_STATE_CONFLICT"
      );
    }

    await tx.$queryRaw`
      SELECT id FROM "Coupon"
      WHERE id=${r.couponId}::uuid
      FOR UPDATE
    `;

    const changed = await tx.couponRedemption.updateMany({
      where: {
        id: r.id,
        status: r.status
      },
      data: {
        status: "APPLIED",
        appliedAt: new Date()
      }
    });

    if (changed.count && r.status === "EXPIRED") {
      await tx.auditLog.create({
        data: {
          action: "LATE_CAPTURE_COUPON_HONORED",
          resourceType: "COUPON_REDEMPTION",
          resourceId: r.id,
          metadata: {
            paymentId,
            previousStatus: "EXPIRED"
          }
        }
      });
    }

    return changed;
  }

  // ============================================
  // FORMAT PRICING RESPONSE
  // ============================================

  formatPricing(pricing) {
    return {
      couponCode:
        pricing.coupon?.code ?? null,

      originalAmount:
        pricing.originalAmount.toFixed(2),

      discountAmount:
        pricing.discountAmount.toFixed(2),

      finalAmount:
        pricing.finalAmount.toFixed(2),

      currency:
        pricing.currency,
    };
  }
}

module.exports =
  new CouponCheckoutService();