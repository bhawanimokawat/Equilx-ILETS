const retentionService = require(
  "../services/retention.service"
);

const {
  retentionJobsSchema,
  retentionHoldsSchema,
  deletionRequestsSchema,
  idSchema,
} = require(
  "../validations/retention.validation"
);

// ============================================
// RESPONSE HELPERS
// ============================================

function sendSuccess(res, message, data) {
  return res.status(200).json({
    success: true,
    message,
    data,
  });
}

function sendValidationError(res, error) {
  return res.status(400).json({
    success: false,

    error: {
      code: "VALIDATION_ERROR",
      message: "Invalid request parameters.",

      details: error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    },
  });
}

function sendNotFound(res, code, message) {
  return res.status(404).json({
    success: false,
    error: {
      code,
      message,
    },
  });
}

// ============================================
// RETENTION SUMMARY
// ============================================

async function getSummary(req, res, next) {
  try {
    const data =
      await retentionService.getRetentionSummary();

    return sendSuccess(
      res,
      "Retention summary fetched successfully.",
      data
    );
  } catch (error) {
    return next(error);
  }
}

// ============================================
// LIST RETENTION JOBS
// ============================================

async function listJobs(req, res, next) {
  try {
    const validation =
      retentionJobsSchema.safeParse(req.query);

    if (!validation.success) {
      return sendValidationError(
        res,
        validation.error
      );
    }

    const data =
      await retentionService.listRetentionJobs(
        validation.data
      );

    return sendSuccess(
      res,
      "Retention jobs fetched successfully.",
      data
    );
  } catch (error) {
    return next(error);
  }
}

// ============================================
// RETENTION JOB DETAILS
// ============================================

async function getJobDetails(req, res, next) {
  try {
    const validation =
      idSchema.safeParse(req.params.jobId);

    if (!validation.success) {
      return sendValidationError(
        res,
        validation.error
      );
    }

    const data =
      await retentionService.getRetentionJobById(
        validation.data
      );

    if (!data) {
      return sendNotFound(
        res,
        "RETENTION_JOB_NOT_FOUND",
        "Retention job was not found."
      );
    }

    return sendSuccess(
      res,
      "Retention job fetched successfully.",
      data
    );
  } catch (error) {
    return next(error);
  }
}

// ============================================
// LIST RETENTION HOLDS
// ============================================

async function listHolds(req, res, next) {
  try {
    const validation =
      retentionHoldsSchema.safeParse(req.query);

    if (!validation.success) {
      return sendValidationError(
        res,
        validation.error
      );
    }

    const data =
      await retentionService.listRetentionHolds(
        validation.data
      );

    return sendSuccess(
      res,
      "Retention holds fetched successfully.",
      data
    );
  } catch (error) {
    return next(error);
  }
}

// ============================================
// LIST DELETION REQUESTS
// ============================================

async function listDeletionRequests(req, res, next) {
  try {
    const validation =
      deletionRequestsSchema.safeParse(req.query);

    if (!validation.success) {
      return sendValidationError(
        res,
        validation.error
      );
    }

    const data =
      await retentionService.listDeletionRequests(
        validation.data
      );

    return sendSuccess(
      res,
      "Deletion requests fetched successfully.",
      data
    );
  } catch (error) {
    return next(error);
  }
}

// ============================================
// DELETION REQUEST DETAILS
// ============================================

async function getDeletionRequestDetails(
  req,
  res,
  next
) {
  try {
    const validation =
      idSchema.safeParse(req.params.requestId);

    if (!validation.success) {
      return sendValidationError(
        res,
        validation.error
      );
    }

    const data =
      await retentionService.getDeletionRequestById(
        validation.data
      );

    if (!data) {
      return sendNotFound(
        res,
        "DELETION_REQUEST_NOT_FOUND",
        "Deletion request was not found."
      );
    }

    return sendSuccess(
      res,
      "Deletion request fetched successfully.",
      data
    );
  } catch (error) {
    return next(error);
  }
}

// ============================================
// EXPORTS
// ============================================

module.exports = {
  getSummary,
  listJobs,
  getJobDetails,
  listHolds,
  listDeletionRequests,
  getDeletionRequestDetails,
};