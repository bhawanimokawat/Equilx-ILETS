const { prisma } = require(
  "../../../../config/database"
);

const { Prisma } = require("@prisma/client");

// ============================================
// ERROR HELPER
// ============================================

function createError(statusCode, code, message) {
  const error = new Error(message);

  error.statusCode = statusCode;
  error.code = code;
  error.isRetentionError = true;

  return error;
}

// ============================================
// TRANSACTION
// ============================================

function transaction(callback) {
  return prisma.$transaction(callback, {
    isolationLevel:
      Prisma.TransactionIsolationLevel.Serializable,
  });
}

// ============================================
// AUDIT LOG
// ============================================

async function recordAudit(
  tx,
  actorId,
  action,
  resourceType,
  resourceId,
  metadata
) {
  return tx.auditLog.create({
    data: {
      actorId,
      action,
      resourceType,
      resourceId,
      metadata,
    },
  });
}

// ============================================
// VERIFY TARGET
// ============================================

async function verifyTarget(tx, type, targetId) {
  let target = null;

  if (type === "USER") {
    target = await tx.user.findUnique({
      where: { id: targetId },
      select: { id: true },
    });
  }

  if (type === "INSTITUTE") {
    target = await tx.institute.findUnique({
      where: { id: targetId },
      select: { id: true },
    });
  }

  if (!target) {
    throw createError(
      404,
      "RETENTION_TARGET_NOT_FOUND",
      "Retention target was not found."
    );
  }

  return target;
}

// ============================================
// GET ACTIVE HOLD FILTER
// ============================================

function activeHoldFilter(now = new Date()) {
  return {
    isActive: true,

    OR: [
      { expiresAt: null },
      { expiresAt: { gt: now } },
    ],
  };
}

// ============================================
// CREATE RETENTION HOLD
// ============================================

async function createHold(input, actorId) {
  return transaction(async (tx) => {
    const now = new Date();

    const {
      scope,
      targetId,
      dataCategory,
      reasonCode,
      expiresAt,
    } = input;

    if (expiresAt && expiresAt <= now) {
      throw createError(
        400,
        "INVALID_HOLD_EXPIRY",
        "Hold expiry must be in the future."
      );
    }

    if (
      ["USER", "INSTITUTE"].includes(scope)
    ) {
      await verifyTarget(
        tx,
        scope,
        targetId
      );
    }

    const existing =
      await tx.retentionHold.findFirst({
        where: {
          ...activeHoldFilter(now),

          scope,

          targetId: targetId ?? null,

          dataCategory: dataCategory ?? null,
        },
      });

    if (existing) {
      throw createError(
        409,
        "RETENTION_HOLD_ALREADY_EXISTS",
        "An active hold already exists for this target."
      );
    }

    const hold = await tx.retentionHold.create({
      data: {
        scope,

        targetId: targetId ?? null,

        dataCategory: dataCategory ?? null,

        reasonCode,

        expiresAt: expiresAt ?? null,

        placedByUserId: actorId,

        placedAt: now,

        isActive: true,
      },
    });

    await recordAudit(
      tx,
      actorId,
      "RETENTION_HOLD_CREATED",
      "RetentionHold",
      hold.id,
      {
        scope: hold.scope,
        targetId: hold.targetId,
        dataCategory: hold.dataCategory,
        reasonCode: hold.reasonCode,
        expiresAt:
          hold.expiresAt?.toISOString() ?? null,
      }
    );

    return hold;
  });
}

// ============================================
// GET HOLD DETAILS
// ============================================

async function getHoldDetails(holdId) {
  const hold =
    await prisma.retentionHold.findUnique({
      where: {
        id: holdId,
      },
    });

  if (!hold) {
    throw createError(
      404,
      "RETENTION_HOLD_NOT_FOUND",
      "Retention hold was not found."
    );
  }

  let status = "ACTIVE";

  if (!hold.isActive) {
    status = "RELEASED";
  } else if (
    hold.expiresAt &&
    hold.expiresAt <= new Date()
  ) {
    status = "EXPIRED";
  }

  return {
    ...hold,
    status,
  };
}

// ============================================
// RELEASE RETENTION HOLD
// ============================================

async function releaseHold(
  holdId,
  input,
  actorId
) {
  return transaction(async (tx) => {
    const existing =
      await tx.retentionHold.findUnique({
        where: {
          id: holdId,
        },
      });

    if (!existing) {
      throw createError(
        404,
        "RETENTION_HOLD_NOT_FOUND",
        "Retention hold was not found."
      );
    }

    if (!existing.isActive) {
      throw createError(
        409,
        "RETENTION_HOLD_ALREADY_RELEASED",
        "This retention hold has already been released."
      );
    }

    const hold = await tx.retentionHold.update({
      where: {
        id: holdId,
      },

      data: {
        isActive: false,

        releasedAt: new Date(),

        releasedByUserId: actorId,
      },
    });

    await recordAudit(
      tx,
      actorId,
      "RETENTION_HOLD_RELEASED",
      "RetentionHold",
      hold.id,
      {
        scope: hold.scope,
        targetId: hold.targetId,
        releaseReason: input.reasonCode,
      }
    );

    return {
      ...hold,
      status: "RELEASED",
    };
  });
}

// ============================================
// GET DELETION REQUEST OR THROW
// ============================================

async function findDeletionRequest(tx, requestId) {
  const request =
    await tx.dataDeletionRequest.findUnique({
      where: {
        id: requestId,
      },
    });

  if (!request) {
    throw createError(
      404,
      "DELETION_REQUEST_NOT_FOUND",
      "Data deletion request was not found."
    );
  }

  return request;
}

// ============================================
// CREATE DELETION REQUEST
// ============================================

async function createDeletionRequest(
  input,
  actorId
) {
  return transaction(async (tx) => {
    const {
      targetType,
      targetId,
      reasonCode,
    } = input;

    await verifyTarget(
      tx,
      targetType,
      targetId
    );

    const existing =
      await tx.dataDeletionRequest.findFirst({
        where: {
          targetType,
          targetId,

          status: {
            in: [
              "REQUESTED",
              "VERIFICATION_REQUIRED",
              "VERIFIED",
              "APPROVED",
              "PROCESSING",
            ],
          },
        },
      });

    if (existing) {
      throw createError(
        409,
        "DELETION_REQUEST_ALREADY_EXISTS",
        "An open deletion request already exists."
      );
    }

    const request =
      await tx.dataDeletionRequest.create({
        data: {
          targetType,

          targetId,

          requestedByUserId: actorId,

          reasonCode,

          status: "VERIFICATION_REQUIRED",

          requestedAt: new Date(),
        },
      });

    await recordAudit(
      tx,
      actorId,
      "DELETION_REQUEST_CREATED",
      "DataDeletionRequest",
      request.id,
      {
        targetType,
        targetId,
        reasonCode,
      }
    );

    return request;
  });
}

// ============================================
// VERIFY DELETION REQUEST
// ============================================

async function verifyDeletionRequest(
  requestId,
  input,
  actorId
) {
  return transaction(async (tx) => {
    const existing = await findDeletionRequest(
      tx,
      requestId
    );

    if (
      ![
        "REQUESTED",
        "VERIFICATION_REQUIRED",
      ].includes(existing.status)
    ) {
      throw createError(
        409,
        "INVALID_DELETION_REQUEST_STATUS",
        "This request cannot be verified in its current status."
      );
    }

    const request =
      await tx.dataDeletionRequest.update({
        where: {
          id: requestId,
        },

        data: {
          status: "VERIFIED",

          verifiedAt: new Date(),
        },
      });

    await recordAudit(
      tx,
      actorId,
      "DELETION_REQUEST_VERIFIED",
      "DataDeletionRequest",
      request.id,
      {
        previousStatus: existing.status,

        verificationReference:
          input.verificationReference,
      }
    );

    return request;
  });
}

// ============================================
// APPROVE DELETION REQUEST
// ============================================

async function approveDeletionRequest(
  requestId,
  input,
  actorId
) {
  return transaction(async (tx) => {
    const existing = await findDeletionRequest(
      tx,
      requestId
    );

    if (
      existing.status !== "VERIFIED" ||
      !existing.verifiedAt
    ) {
      throw createError(
        409,
        "DELETION_REQUEST_NOT_VERIFIED",
        "The request must be verified before approval."
      );
    }

    const now = new Date();

    const scheduledFor = input.scheduledFor;

    if (scheduledFor <= now) {
      throw createError(
        400,
        "INVALID_DELETION_SCHEDULE",
        "The deletion schedule must be in the future."
      );
    }

    await verifyTarget(
      tx,
      existing.targetType,
      existing.targetId
    );

    // Conservative protection:
    // Block approval if any potentially relevant
    // retention hold exists.
    const activeHold =
      await tx.retentionHold.findFirst({
        where: {
          AND: [
            activeHoldFilter(now),

            {
              OR: [
                {
                  scope: existing.targetType,
                  targetId: existing.targetId,
                },
                {
                  scope: "DATA_CATEGORY",
                },
                {
                  scope: "RECORD",
                },
                {
                  scope:
                    existing.targetType === "USER"
                      ? "INSTITUTE"
                      : "USER",
                },
              ],
            },
          ],
        },
      });

    if (activeHold) {
      throw createError(
        409,
        "ACTIVE_RETENTION_HOLD",
        "A potentially relevant retention hold requires review before approval."
      );
    }

    const request =
      await tx.dataDeletionRequest.update({
        where: {
          id: requestId,
        },

        data: {
          status: "APPROVED",

          approvedAt: now,

          scheduledFor,
        },
      });

    await recordAudit(
      tx,
      actorId,
      "DELETION_REQUEST_APPROVED",
      "DataDeletionRequest",
      request.id,
      {
        previousStatus: existing.status,
        scheduledFor: scheduledFor.toISOString(),
        approvalReason: input.reasonCode,
      }
    );

    return request;
  });
}

// ============================================
// REJECT DELETION REQUEST
// ============================================

async function rejectDeletionRequest(
  requestId,
  input,
  actorId
) {
  return transaction(async (tx) => {
    const existing = await findDeletionRequest(
      tx,
      requestId
    );

    const allowedStatuses = [
      "REQUESTED",
      "VERIFICATION_REQUIRED",
      "VERIFIED",
    ];

    if (
      !allowedStatuses.includes(existing.status)
    ) {
      throw createError(
        409,
        "INVALID_DELETION_REQUEST_STATUS",
        "This request cannot be rejected in its current status."
      );
    }

    const request =
      await tx.dataDeletionRequest.update({
        where: {
          id: requestId,
        },

        data: {
          status: "REJECTED",
        },
      });

    await recordAudit(
      tx,
      actorId,
      "DELETION_REQUEST_REJECTED",
      "DataDeletionRequest",
      request.id,
      {
        previousStatus: existing.status,
        rejectionReason: input.reasonCode,
      }
    );

    return request;
  });
}

// ============================================
// CANCEL DELETION REQUEST
// ============================================

async function cancelDeletionRequest(
  requestId,
  input,
  actorId
) {
  return transaction(async (tx) => {
    const existing = await findDeletionRequest(
      tx,
      requestId
    );

    if (
      ![
        "REQUESTED",
        "VERIFICATION_REQUIRED",
        "VERIFIED",
        "APPROVED",
      ].includes(existing.status)
    ) {
      throw createError(
        409,
        "INVALID_DELETION_REQUEST_STATUS",
        "This request cannot be cancelled."
      );
    }

    const request =
      await tx.dataDeletionRequest.update({
        where: {
          id: requestId,
        },

        data: {
          status: "CANCELLED",

          scheduledFor: null,
        },
      });

    await recordAudit(
      tx,
      actorId,
      "DELETION_REQUEST_CANCELLED",
      "DataDeletionRequest",
      request.id,
      {
        previousStatus: existing.status,
        cancellationReason: input.reasonCode,
      }
    );

    return request;
  });
}

// ============================================
// EXPORTS
// ============================================

module.exports = {
  createHold,
  getHoldDetails,
  releaseHold,
  createDeletionRequest,
  verifyDeletionRequest,
  approveDeletionRequest,
  rejectDeletionRequest,
  cancelDeletionRequest,
};