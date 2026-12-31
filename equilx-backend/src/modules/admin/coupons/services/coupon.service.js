const { prisma } = require(
  "../../../../config/database"
);

const { Prisma } = require("@prisma/client");

// ============================================
// ERROR HELPER
// ============================================

function createError(status, code, message) {
  const error = new Error(message);

  error.statusCode = status;
  error.code = code;
  error.isCouponError = true;

  return error;
}

// ============================================
// COUPON STATUS
// ============================================

function getCouponStatus(coupon, now = new Date()) {
  if (!coupon.isActive) {
    return "INACTIVE";
  }

  if (
    coupon.expiresAt &&
    coupon.expiresAt <= now
  ) {
    return "EXPIRED";
  }

  if (coupon.startsAt > now) {
    return "UPCOMING";
  }

  return "ACTIVE";
}

// ============================================
// BUSINESS VALIDATION
// ============================================

function validateCoupon(data) {
  const value = new Prisma.Decimal(
    data.discountValue
  );

  if (value.lte(0)) {
    throw createError(
      400,
      "INVALID_DISCOUNT",
      "Discount must be greater than zero."
    );
  }

  if (
    data.discountType === "PERCENTAGE" &&
    value.gt(100)
  ) {
    throw createError(
      400,
      "INVALID_PERCENTAGE",
      "Percentage discount cannot exceed 100."
    );
  }

  if (
    data.expiresAt &&
    data.expiresAt <= data.startsAt
  ) {
    throw createError(
      400,
      "INVALID_COUPON_DATES",
      "Expiry date must be after the start date."
    );
  }

  if (
    data.maxRedemptions != null &&
    data.maxUsesPerAccount > data.maxRedemptions
  ) {
    throw createError(
      400,
      "INVALID_USAGE_LIMIT",
      "Per-account limit cannot exceed the total limit."
    );
  }

  const codes = data.applicablePlanCodes || [];

  if (codes.includes("FREE")) {
    throw createError(
      400,
      "INVALID_COUPON_PLAN",
      "Coupons cannot be applied to the free plan."
    );
  }

  const planOwners = {
    STUDENT_PRO: "INDIVIDUAL",
    INSTITUTE_6_MONTH: "INSTITUTE",
    INSTITUTE_12_MONTH: "INSTITUTE",
  };

  if (data.applicableOwnerType) {
    const invalidPlan = codes.some(
      (code) =>
        planOwners[code] !== data.applicableOwnerType
    );

    if (invalidPlan) {
      throw createError(
        400,
        "INVALID_PLAN_OWNER",
        "Selected plans do not match the owner type."
      );
    }
  }
}

// ============================================
// PAGINATION
// ============================================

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

// ============================================
// AUDIT LOG
// ============================================

async function recordAudit(
  tx,
  actorId,
  action,
  resourceId,
  metadata
) {
  await tx.auditLog.create({
    data: {
      actorId,
      action,
      resourceType: "Coupon",
      resourceId,
      metadata,
    },
  });
}

// ============================================
// GET COUPON OR THROW
// ============================================

async function findCouponOrThrow(db, couponId) {
  const coupon = await db.coupon.findUnique({
    where: {
      id: couponId,
    },
  });

  if (!coupon) {
    throw createError(
      404,
      "COUPON_NOT_FOUND",
      "Coupon was not found."
    );
  }

  return coupon;
}

// ============================================
// COUPON SUMMARY
// ============================================

async function getCouponSummary() {
  const now = new Date();

  const activeWhere = {
    isActive: true,
    startsAt: {
      lte: now,
    },
    OR: [
      { expiresAt: null },
      { expiresAt: { gt: now } },
    ],
  };

  const [
    total,
    active,
    inactive,
    expired,
    upcoming,
    applied,
    reserved,
    cancelled,
    expiredRedemptions,
    savings,
    recentCoupons,
  ] = await prisma.$transaction([
    prisma.coupon.count(),

    prisma.coupon.count({
      where: activeWhere,
    }),

    prisma.coupon.count({
      where: {
        isActive: false,
      },
    }),

    prisma.coupon.count({
      where: {
        isActive: true,
        expiresAt: {
          lte: now,
        },
      },
    }),

    prisma.coupon.count({
      where: {
        isActive: true,
        startsAt: {
          gt: now,
        },
        OR: [
          { expiresAt: null },
          { expiresAt: { gt: now } },
        ],
      },
    }),

    prisma.couponRedemption.count({
      where: {
        status: "APPLIED",
      },
    }),

    prisma.couponRedemption.count({
      where: {
        status: "RESERVED",
      },
    }),

    prisma.couponRedemption.count({
      where: {
        status: "CANCELLED",
      },
    }),

    prisma.couponRedemption.count({
      where: {
        status: "EXPIRED",
      },
    }),

    prisma.couponRedemption.aggregate({
      where: {
        status: "APPLIED",
      },
      _sum: {
        originalAmount: true,
        discountAmount: true,
        finalAmount: true,
      },
    }),

    prisma.coupon.findMany({
      take: 5,
      orderBy: [
        { createdAt: "desc" },
        { id: "desc" },
      ],
    }),
  ]);

  return {
    coupons: {
      total,
      active,
      inactive,
      expired,
      upcoming,
    },

    redemptions: {
      total:
        applied +
        reserved +
        cancelled +
        expiredRedemptions,

      applied,
      reserved,
      cancelled,
      expired: expiredRedemptions,
    },

    revenue: {
      originalAmount:
        savings._sum.originalAmount?.toFixed(2) ??
        "0.00",

      totalDiscount:
        savings._sum.discountAmount?.toFixed(2) ??
        "0.00",

      finalAmount:
        savings._sum.finalAmount?.toFixed(2) ??
        "0.00",

      currency: "INR",
    },

    recentCoupons: recentCoupons.map((coupon) => ({
      ...coupon,
      status: getCouponStatus(coupon, now),
    })),

    generatedAt: now.toISOString(),
  };
}

// ============================================
// LIST COUPONS
// ============================================

async function listCoupons(filters = {}) {
  const {
    page = 1,
    limit = 20,
    search,
    status,
    discountType,
    ownerType,
  } = filters;

  const now = new Date();

  const conditions = [];

  if (search) {
    conditions.push({
      OR: [
        {
          code: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          name: {
            contains: search,
            mode: "insensitive",
          },
        },
      ],
    });
  }

  if (discountType) {
    conditions.push({ discountType });
  }

  if (ownerType) {
    conditions.push({
      OR: [
        { applicableOwnerType: ownerType },
        { applicableOwnerType: null },
      ],
    });
  }

  if (status === "ACTIVE") {
    conditions.push({
      isActive: true,

      startsAt: {
        lte: now,
      },

      OR: [
        { expiresAt: null },
        { expiresAt: { gt: now } },
      ],
    });
  }

  if (status === "INACTIVE") {
    conditions.push({
      isActive: false,
    });
  }

  if (status === "EXPIRED") {
    conditions.push({
      isActive: true,
      expiresAt: {
        lte: now,
      },
    });
  }

  if (status === "UPCOMING") {
    conditions.push({
      isActive: true,
      startsAt: {
        gt: now,
      },

      OR: [
        { expiresAt: null },
        { expiresAt: { gt: now } },
      ],
    });
  }

  const where = conditions.length
    ? { AND: conditions }
    : {};

  const [items, total] =
    await prisma.$transaction([
      prisma.coupon.findMany({
        where,

        skip: (page - 1) * limit,

        take: limit,

        include: {
          _count: {
            select: {
              redemptions: true,
            },
          },
        },

        orderBy: [
          { createdAt: "desc" },
          { id: "desc" },
        ],
      }),

      prisma.coupon.count({ where }),
    ]);

  return {
    items: items.map((coupon) => ({
      ...coupon,

      status: getCouponStatus(coupon, now),

      redemptionCount:
        coupon._count.redemptions,
    })),

    pagination: getPagination(
      page,
      limit,
      total
    ),
  };
}

// ============================================
// CREATE COUPON
// ============================================

async function createCoupon(input, actorId) {
  const data = {
    ...input,

    code: input.code.toUpperCase(),

    currency: "INR",

    applicablePlanCodes: [
      ...new Set(input.applicablePlanCodes || []),
    ],

    maxUsesPerAccount:
      input.maxUsesPerAccount ?? 1,

    startsAt:
      input.startsAt ?? new Date(),

    isActive:
      input.isActive ?? true,

    createdByUserId: actorId,
  };

  validateCoupon(data);

  return prisma.$transaction(async (tx) => {
    const coupon = await tx.coupon.create({
      data,
    });

    await recordAudit(
      tx,
      actorId,
      "COUPON_CREATED",
      coupon.id,
      {
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue.toString(),
      }
    );

    return {
      ...coupon,
      status: getCouponStatus(coupon),
    };
  });
}

// ============================================
// GET COUPON DETAILS
// ============================================

async function getCouponDetails(couponId) {
  const coupon = await findCouponOrThrow(
    prisma,
    couponId
  );

  const grouped =
    await prisma.couponRedemption.groupBy({
      by: ["status"],

      where: {
        couponId,
      },

      _count: {
        _all: true,
      },
    });

  const redemptions = {
    RESERVED: 0,
    APPLIED: 0,
    CANCELLED: 0,
    EXPIRED: 0,
  };

  grouped.forEach((item) => {
    redemptions[item.status] =
      item._count._all;
  });

  return {
    ...coupon,

    status: getCouponStatus(coupon),

    redemptions,
  };
}

// ============================================
// UPDATE COUPON
// ============================================

async function updateCoupon(
  couponId,
  input,
  actorId
) {
  return prisma.$transaction(async (tx) => {
    const existing = await findCouponOrThrow(
      tx,
      couponId
    );

    const data = {
      ...input,
    };

    if (data.applicablePlanCodes) {
      data.applicablePlanCodes = [
        ...new Set(data.applicablePlanCodes),
      ];
    }

    validateCoupon({
      ...existing,
      ...data,
    });

    const committedRedemptions =
      await tx.couponRedemption.count({
        where: {
          couponId,
          status: {
            in: ["RESERVED", "APPLIED"],
          },
        },
      });

    const protectedFields = [
      "code",
      "discountType",
      "discountValue",
      "currency",
    ];

    if (
      committedRedemptions > 0 &&
      protectedFields.some(
        (field) => Object.hasOwn(data, field)
      )
    ) {
      throw createError(
        409,
        "COUPON_ALREADY_USED",
        "Discount terms cannot be changed after a coupon has been reserved or applied."
      );
    }

    if (
      data.maxRedemptions != null &&
      data.maxRedemptions < committedRedemptions
    ) {
      throw createError(
        409,
        "INVALID_REDEMPTION_LIMIT",
        "Usage limit cannot be lower than existing committed redemptions."
      );
    }

    const coupon = await tx.coupon.update({
      where: {
        id: couponId,
      },

      data,
    });

    await recordAudit(
      tx,
      actorId,
      "COUPON_UPDATED",
      coupon.id,
      {
        code: coupon.code,
        changedFields: Object.keys(data),
      }
    );

    return {
      ...coupon,
      status: getCouponStatus(coupon),
    };
  }, {
    isolationLevel:
      Prisma.TransactionIsolationLevel.Serializable,
  });
}

// ============================================
// ACTIVATE / DEACTIVATE COUPON
// ============================================

async function updateCouponStatus(
  couponId,
  isActive,
  actorId
) {
  return prisma.$transaction(async (tx) => {
    const existing = await findCouponOrThrow(
      tx,
      couponId
    );

    if (
      isActive &&
      existing.expiresAt &&
      existing.expiresAt <= new Date()
    ) {
      throw createError(
        400,
        "COUPON_EXPIRED",
        "Extend the expiry date before activating this coupon."
      );
    }

    const coupon = await tx.coupon.update({
      where: {
        id: couponId,
      },

      data: {
        isActive,
      },
    });

    await recordAudit(
      tx,
      actorId,

      isActive
        ? "COUPON_ACTIVATED"
        : "COUPON_DEACTIVATED",

      coupon.id,

      {
        code: coupon.code,
        isActive,
      }
    );

    return {
      ...coupon,
      status: getCouponStatus(coupon),
    };
  }, {
    isolationLevel:
      Prisma.TransactionIsolationLevel.Serializable,
  });
}

// ============================================
// COUPON REDEMPTION HISTORY
// ============================================

async function listRedemptions(
  couponId,
  filters = {}
) {
  await findCouponOrThrow(
    prisma,
    couponId
  );

  const {
    page = 1,
    limit = 20,
    status,
  } = filters;

  const where = {
    couponId,
  };

  if (status) {
    where.status = status;
  }

  const [items, total] =
    await prisma.$transaction([
      prisma.couponRedemption.findMany({
        where,

        skip: (page - 1) * limit,

        take: limit,

        orderBy: [
          { createdAt: "desc" },
          { id: "desc" },
        ],
      }),

      prisma.couponRedemption.count({
        where,
      }),
    ]);

  return {
    items,

    pagination: getPagination(
      page,
      limit,
      total
    ),
  };
}

// ============================================
// EXPORTS
// ============================================

module.exports = {
  getCouponSummary,
  listCoupons,
  createCoupon,
  getCouponDetails,
  updateCoupon,
  updateCouponStatus,
  listRedemptions,
};