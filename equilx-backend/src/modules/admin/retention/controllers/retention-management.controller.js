const managementService = require(
  "../services/retention-management.service"
);

const {
  publishDeletionRequestNotification,
} = require(
  "../../../notifications/services/retention-notification.service"
);

const {
  idSchema,
  createHoldSchema,
  releaseHoldSchema,
  createDeletionRequestSchema,
  verifyDeletionRequestSchema,
  approveDeletionRequestSchema,
  reviewReasonSchema,
} = require(
  "../validations/retention-management.validation"
);

// ============================================
// VALIDATION HELPER
// ============================================

function parseInput(schema, value) {
  const result = schema.safeParse(value);

  if (!result.success) {
    const error = new Error(
      "Invalid request parameters."
    );

    error.statusCode = 400;
    error.code = "VALIDATION_ERROR";
    error.isRetentionError = true;

    error.details = result.error.issues.map(
      (issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })
    );

    throw error;
  }

  return result.data;
}

// ============================================
// SUCCESS RESPONSE
// ============================================

function sendSuccess(
  res,
  message,
  data,
  statusCode = 200
) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

// ============================================
// ERROR HANDLER
// ============================================

function handleError(error, res, next) {
  if (error.isRetentionError) {
    return res.status(error.statusCode).json({
      success: false,

      error: {
        code: error.code,

        message: error.message,

        ...(error.details
          ? { details: error.details }
          : {}),
      },
    });
  }

  if (error.code === "P2034") {
    return res.status(409).json({
      success: false,

      error: {
        code: "RETENTION_CONCURRENT_UPDATE",

        message:
          "The record was modified concurrently. Please retry.",
      },
    });
  }

  return next(error);
}

// ============================================
// CREATE RETENTION HOLD
// ============================================

async function createHold(req, res, next) {
  try {
    const input = parseInput(
      createHoldSchema,
      req.body
    );

    const data =
      await managementService.createHold(
        input,
        req.user.id
      );

   return sendSuccess(
  res,
  "Retention hold created successfully.",
  data,
  201
);
  } catch (error) {
    return handleError(error, res, next);
  }
}

// ============================================
// GET HOLD DETAILS
// ============================================

async function getHoldDetails(req, res, next) {
  try {
    const holdId = parseInput(
      idSchema,
      req.params.holdId
    );

    const data =
      await managementService.getHoldDetails(
        holdId
      );

    return sendSuccess(
      res,
      "Retention hold fetched successfully.",
      data
    );
  } catch (error) {
    return handleError(error, res, next);
  }
}

// ============================================
// RELEASE RETENTION HOLD
// ============================================

async function releaseHold(req, res, next) {
  try {
    const holdId = parseInput(
      idSchema,
      req.params.holdId
    );

    const input = parseInput(
      releaseHoldSchema,
      req.body
    );

    const data =
      await managementService.releaseHold(
        holdId,
        input,
        req.user.id
      );

    return sendSuccess(
      res,
      "Retention hold released successfully.",
      data
    );
  } catch (error) {
    return handleError(error, res, next);
  }
}

// ============================================
// CREATE DELETION REQUEST
// ============================================

async function createDeletionRequest(
  req,
  res,
  next
) {
  try {
    const input = parseInput(
      createDeletionRequestSchema,
      req.body
    );

    const data =
      await managementService.createDeletionRequest(
        input,
        req.user.id
      );

    // Publish notification after successful
    // deletion request creation.

    await publishDeletionRequestNotification({
      requestId: data.id,

      event: "DELETION_REQUEST_CREATED",
    });

    return sendSuccess(
      res,
      "Deletion request created successfully.",
      data,
      201
    );

  } catch (error) {
    return handleError(error, res, next);
  }
}
    

   

// ============================================
// VERIFY DELETION REQUEST
// ============================================

async function verifyDeletionRequest(
  req,
  res,
  next
) {
  try {
    const requestId = parseInput(
      idSchema,
      req.params.requestId
    );

    const input = parseInput(
      verifyDeletionRequestSchema,
      req.body
    );

    const data =
      await managementService.verifyDeletionRequest(
        requestId,
        input,
        req.user.id
      );

   await publishDeletionRequestNotification({
  requestId: data.id,

  event: "DELETION_REQUEST_VERIFIED",
});

return sendSuccess(
  res,
  "Deletion request verified successfully.",
  data
);
  } catch (error) {
    return handleError(error, res, next);
  }
}

// ============================================
// APPROVE DELETION REQUEST
// ============================================

async function approveDeletionRequest(
  req,
  res,
  next
) {
  try {
    const requestId = parseInput(
      idSchema,
      req.params.requestId
    );

    const input = parseInput(
      approveDeletionRequestSchema,
      req.body
    );

    const data =
      await managementService.approveDeletionRequest(
        requestId,
        input,
        req.user.id
      );

    await publishDeletionRequestNotification({
  requestId: data.id,

  event: "DELETION_REQUEST_APPROVED",
});

return sendSuccess(
  res,
  "Deletion request approved successfully.",
  data
);
  } catch (error) {
    return handleError(error, res, next);
  }
}

// ============================================
// REJECT DELETION REQUEST
// ============================================

async function rejectDeletionRequest(
  req,
  res,
  next
) {
  try {
    const requestId = parseInput(
      idSchema,
      req.params.requestId
    );

    const input = parseInput(
      reviewReasonSchema,
      req.body
    );

    const data =
      await managementService.rejectDeletionRequest(
        requestId,
        input,
        req.user.id
      );

   await publishDeletionRequestNotification({
  requestId: data.id,

  event: "DELETION_REQUEST_REJECTED",
});

return sendSuccess(
  res,
  "Deletion request rejected successfully.",
  data
);
  } catch (error) {
    return handleError(error, res, next);
  }
}

// ============================================
// CANCEL DELETION REQUEST
// ============================================

async function cancelDeletionRequest(
  req,
  res,
  next
) {
  try {
    const requestId = parseInput(
      idSchema,
      req.params.requestId
    );

    const input = parseInput(
      reviewReasonSchema,
      req.body
    );

    const data =
      await managementService.cancelDeletionRequest(
        requestId,
        input,
        req.user.id
      );

  await publishDeletionRequestNotification({
  requestId: data.id,

  event: "DELETION_REQUEST_CANCELLED",
});

return sendSuccess(
  res,
  "Deletion request cancelled successfully.",
  data
);
  } catch (error) {
    return handleError(error, res, next);
  }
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