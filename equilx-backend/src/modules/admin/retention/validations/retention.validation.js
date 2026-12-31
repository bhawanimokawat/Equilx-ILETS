const { z } = require("zod");

const {
  RetentionJobType,
  RetentionJobStatus,
  RetentionHoldScope,
  DeletionRequestStatus,
  DeletionTargetType,
} = require("@prisma/client");

// ============================================
// COMMON PAGINATION VALIDATION
// ============================================

const paginationSchema = z.object({
  page: z.coerce
    .number()
    .int()
    .min(1)
    .max(100000)
    .default(1),

  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(100)
    .default(20),
});

// ============================================
// RETENTION JOB FILTERS
// ============================================

const retentionJobsSchema = paginationSchema.extend({
  status: z.nativeEnum(
    RetentionJobStatus
  ).optional(),

  jobType: z.nativeEnum(
    RetentionJobType
  ).optional(),
});

// ============================================
// RETENTION HOLD FILTERS
// ============================================

const retentionHoldsSchema = paginationSchema.extend({
  scope: z.nativeEnum(
    RetentionHoldScope
  ).optional(),

  status: z.enum([
    "ACTIVE",
    "EXPIRED",
    "RELEASED",
  ]).optional(),
});

// ============================================
// DELETION REQUEST FILTERS
// ============================================

const deletionRequestsSchema = paginationSchema.extend({
  status: z.nativeEnum(
    DeletionRequestStatus
  ).optional(),

  targetType: z.nativeEnum(
    DeletionTargetType
  ).optional(),
});

// ============================================
// UUID VALIDATION
// ============================================

const idSchema = z.string().uuid();

// ============================================
// EXPORTS
// ============================================

module.exports = {
  retentionJobsSchema,
  retentionHoldsSchema,
  deletionRequestsSchema,
  idSchema,
};