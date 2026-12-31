const { z } = require("zod");

const {
  CouponDiscountType,
  CouponRedemptionStatus,
  PlanOwnerType,
  PlanCode,
} = require("@prisma/client");

// ============================================
// COMMON SCHEMAS
// ============================================

const idSchema = z.string().uuid();

const amountSchema = z.number()
  .finite()
  .positive()
  .max(9999999999.99)
  .refine(
    (value) =>
      Math.abs(value * 100 - Math.round(value * 100))
      < 0.00001,
    "Amount must have at most two decimal places."
  );

const paginationSchema = z.object({
  page: z.coerce.number()
    .int()
    .min(1)
    .max(100000)
    .default(1),

  limit: z.coerce.number()
    .int()
    .min(1)
    .max(100)
    .default(20),
});

const couponFields = z.object({
  code: z.string()
    .trim()
    .min(3)
    .max(50)
    .regex(
      /^[a-zA-Z0-9_-]+$/,
      "Coupon code can contain letters, numbers, hyphens and underscores."
    )
    .transform((value) => value.toUpperCase()),

  name: z.string()
    .trim()
    .min(2)
    .max(150),

  description: z.string()
    .trim()
    .max(2000)
    .nullable()
    .optional(),

  discountType: z.nativeEnum(
    CouponDiscountType
  ),

  discountValue: amountSchema,

  maxDiscountAmount: amountSchema
    .nullable()
    .optional(),

  minOrderAmount: amountSchema
    .nullable()
    .optional(),

  currency: z.literal("INR")
    .optional(),

  applicableOwnerType: z.nativeEnum(
    PlanOwnerType
  ).nullable().optional(),

  applicablePlanCodes: z.array(
    z.nativeEnum(PlanCode)
  ).max(4).optional(),

  maxRedemptions: z.number()
    .int()
    .min(1)
    .max(1000000)
    .nullable()
    .optional(),

  maxUsesPerAccount: z.number()
    .int()
    .min(1)
    .max(1000000)
    .optional(),

  startsAt: z.string()
    .datetime({ offset: true })
    .transform((value) => new Date(value))
    .optional(),

  expiresAt: z.string()
    .datetime({ offset: true })
    .transform((value) => new Date(value))
    .nullable()
    .optional(),

  isActive: z.boolean().optional(),
}).strict();

// ============================================
// CREATE COUPON
// ============================================

const createCouponSchema = couponFields;

// ============================================
// UPDATE COUPON
// ============================================

const updateCouponSchema = couponFields
  .partial()
  .refine(
    (value) => Object.keys(value).length > 0,
    "At least one field is required."
  );

// ============================================
// UPDATE STATUS
// ============================================

const couponStatusSchema = z.object({
  isActive: z.boolean(),
}).strict();

// ============================================
// LIST COUPONS
// ============================================

const listCouponsSchema = paginationSchema.extend({
  search: z.string()
    .trim()
    .max(100)
    .optional(),

  status: z.enum([
    "ACTIVE",
    "INACTIVE",
    "EXPIRED",
    "UPCOMING",
  ]).optional(),

  discountType: z.nativeEnum(
    CouponDiscountType
  ).optional(),

  ownerType: z.nativeEnum(
    PlanOwnerType
  ).optional(),
});

// ============================================
// REDEMPTION HISTORY
// ============================================

const listRedemptionsSchema =
  paginationSchema.extend({
    status: z.nativeEnum(
      CouponRedemptionStatus
    ).optional(),
  });

module.exports = {
  idSchema,
  createCouponSchema,
  updateCouponSchema,
  couponStatusSchema,
  listCouponsSchema,
  listRedemptionsSchema,
};