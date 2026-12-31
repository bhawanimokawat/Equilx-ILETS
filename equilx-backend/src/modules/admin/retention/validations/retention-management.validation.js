const { z } = require("zod");

const {
  RetentionHoldScope,
  DeletionTargetType,
} = require("@prisma/client");

// ============================================
// COMMON VALIDATION
// ============================================

const idSchema = z.string().uuid();

const reasonSchema = z.string()
  .trim()
  .min(3)
  .max(200);

const dateSchema = z.string()
  .datetime({ offset: true })
  .transform((value) => new Date(value));

// ============================================
// CREATE HOLD
// ============================================

const createHoldSchema = z.object({
  scope: z.nativeEnum(
    RetentionHoldScope
  ),

  targetId: idSchema
    .nullable()
    .optional(),

  dataCategory: z.string()
    .trim()
    .min(2)
    .max(100)
    .nullable()
    .optional(),

  reasonCode: reasonSchema,

  expiresAt: dateSchema
    .nullable()
    .optional(),

}).strict().superRefine((data, ctx) => {
  if (
    [
      "USER",
      "INSTITUTE",
      "RECORD",
    ].includes(data.scope) &&
    !data.targetId
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["targetId"],
      message:
        "Target ID is required for this hold scope.",
    });
  }

  if (
    [
      "DATA_CATEGORY",
      "RECORD",
    ].includes(data.scope) &&
    !data.dataCategory
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["dataCategory"],
      message:
        "Data category is required for this hold scope.",
    });
  }

  if (
    data.scope === "DATA_CATEGORY" &&
    data.targetId
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["targetId"],
      message:
        "A data category hold must not contain a target ID.",
    });
  }
});

// ============================================
// RELEASE HOLD
// ============================================

const releaseHoldSchema = z.object({
  reasonCode: reasonSchema,
}).strict();

// ============================================
// CREATE DELETION REQUEST
// ============================================

const createDeletionRequestSchema = z.object({
  targetType: z.nativeEnum(
    DeletionTargetType
  ),

  targetId: idSchema,

  reasonCode: reasonSchema,
}).strict();

// ============================================
// VERIFY DELETION REQUEST
// ============================================

const verifyDeletionRequestSchema = z.object({
  verificationReference: z.string()
    .trim()
    .min(5)
    .max(200),

  confirmed: z.literal(true),
}).strict();

// ============================================
// APPROVE DELETION REQUEST
// ============================================

const approveDeletionRequestSchema = z.object({
  reasonCode: reasonSchema,

  scheduledFor: dateSchema,
}).strict();

// ============================================
// REJECT / CANCEL REQUEST
// ============================================

const reviewReasonSchema = z.object({
  reasonCode: reasonSchema,
}).strict();

// ============================================
// EXPORTS
// ============================================

module.exports = {
  idSchema,
  createHoldSchema,
  releaseHoldSchema,
  createDeletionRequestSchema,
  verifyDeletionRequestSchema,
  approveDeletionRequestSchema,
  reviewReasonSchema,
};