const { z } = require("zod");

const {
  PaymentStatus,
  PlanOwnerType,
  InvoiceStatus,
} = require("@prisma/client");
// ============================================
// OPTIONAL SEARCH FILTER
// ============================================

const optionalText = (maxLength = 200) =>
  z.preprocess(
    (value) =>
      value === "" ? undefined : value,

    z.string()
      .trim()
      .min(1)
      .max(maxLength)
      .optional()
  );

// ============================================
// PAYMENT LIST VALIDATION
// ============================================

const listPaymentsSchema = z
  .object({
    page: z.coerce
      .number()
      .int()
      .min(1)
      .max(1000000)
      .default(1),

    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(100)
      .default(20),

    search: optionalText(),

    status: z
      .nativeEnum(PaymentStatus)
      .optional(),

    ownerType: z
      .nativeEnum(PlanOwnerType)
      .optional(),

    userId: z
      .string()
      .uuid()
      .optional(),

    instituteId: z
      .string()
      .uuid()
      .optional(),

    planId: z
      .string()
      .uuid()
      .optional(),

    currency: z
      .string()
      .trim()
      .length(3)
      .regex(/^[A-Z]{3}$/)
      .optional(),

    from: z
      .string()
      .datetime({ offset: true })
      .optional(),

    to: z
      .string()
      .datetime({ offset: true })
      .optional(),
  })
  .strict()
  .superRefine((data, context) => {
    if (
      data.from &&
      data.to &&
      new Date(data.from) > new Date(data.to)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,

        path: ["to"],

        message:
          "End date must be after start date.",
      });
    }
  });

// ============================================
// PAYMENT ID VALIDATION
// ============================================

const paymentIdSchema = z.object({
  paymentId: z.string().uuid(),
});


// ============================================
// REFUND LIST VALIDATION
// ============================================

const listRefundsSchema = z
  .object({
    page: z.coerce
      .number()
      .int()
      .min(1)
      .max(1000000)
      .default(1),

    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(100)
      .default(20),

    search: optionalText(),

    status: z
      .nativeEnum(PaymentStatus)
      .optional(),

    ownerType: z
      .nativeEnum(PlanOwnerType)
      .optional(),

    paymentId: z
      .string()
      .uuid()
      .optional(),

    userId: z
      .string()
      .uuid()
      .optional(),

    instituteId: z
      .string()
      .uuid()
      .optional(),

    currency: z
      .string()
      .trim()
      .regex(/^[A-Z]{3}$/)
      .optional(),

    from: z
      .string()
      .datetime({ offset: true })
      .optional(),

    to: z
      .string()
      .datetime({ offset: true })
      .optional(),
  })
  .strict()
  .superRefine((data, context) => {
    if (
      data.from &&
      data.to &&
      new Date(data.from) > new Date(data.to)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,

        path: ["to"],

        message:
          "End date must be after start date.",
      });
    }
  });

// ============================================
// REFUND ID VALIDATION
// ============================================

const refundIdSchema = z.object({
  refundId: z.string().uuid(),
});


// ============================================
// INVOICE LIST VALIDATION
// ============================================

const listInvoicesSchema = z
  .object({
    page: z.coerce
      .number()
      .int()
      .min(1)
      .max(1000000)
      .default(1),

    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(100)
      .default(20),

    search: optionalText(),

    status: z
      .nativeEnum(InvoiceStatus)
      .optional(),

    ownerType: z
      .nativeEnum(PlanOwnerType)
      .optional(),

    paymentId: z
      .string()
      .uuid()
      .optional(),

    subscriptionId: z
      .string()
      .uuid()
      .optional(),

    userId: z
      .string()
      .uuid()
      .optional(),

    instituteId: z
      .string()
      .uuid()
      .optional(),

    currency: z
      .string()
      .trim()
      .regex(/^[A-Z]{3}$/)
      .optional(),

    documentType: z
      .enum([
        "COMMERCIAL",
        "GST_TAX_INVOICE",
      ])
      .optional(),

    from: z
      .string()
      .datetime({ offset: true })
      .optional(),

    to: z
      .string()
      .datetime({ offset: true })
      .optional(),
  })
  .strict()
  .superRefine((data, context) => {
    if (
      data.from &&
      data.to &&
      new Date(data.from) > new Date(data.to)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,

        path: ["to"],

        message:
          "End date must be after start date.",
      });
    }
  });

// ============================================
// INVOICE ID VALIDATION
// ============================================

const invoiceIdSchema = z.object({
  invoiceId: z.string().uuid(),
});
// ============================================
// EXPORTS
// ============================================

module.exports = {
  listPaymentsSchema,
  paymentIdSchema,

  listRefundsSchema,
  refundIdSchema,

  listInvoicesSchema,
  invoiceIdSchema,
};