const dashboardService = require(
  "../services/dashboard.service"
);

const systemHealthService = require(
  "../services/system-health.service"
);

const backgroundJobsService = require(
  "../services/background-jobs.service"
);
// ============================================
// GET DASHBOARD SUMMARY
// ============================================

async function getSummary(req, res, next) {
  try {
    const data =
      await dashboardService.getDashboardSummary();

    return res.status(200).json({
      success: true,

      message:
        "Dashboard summary fetched successfully.",

      data,
    });
  } catch (error) {
    return next(error);
  }
}

// ============================================
// GET PLATFORM GROWTH ANALYTICS
// ============================================

async function getGrowth(req, res, next) {
  try {
    const data =
      await dashboardService.getGrowthAnalytics();

    return res.status(200).json({
      success: true,

      message:
        "Platform growth analytics fetched successfully.",

      data,
    });
  } catch (error) {
    return next(error);
  }
}

// ============================================
// GET REVENUE AND PLAN DISTRIBUTION
// ============================================

async function getRevenue(req, res, next) {
  try {
    const data =
      await dashboardService.getRevenueDistribution();

    return res.status(200).json({
      success: true,

      message:
        "Revenue and plan distribution fetched successfully.",

      data,
    });
  } catch (error) {
    return next(error);
  }
}

// ============================================
// CONTROLLER EXPORTS
// ============================================

// ============================================
// AUDIT LOG VALIDATION
// ============================================

const { z } = require("zod");

const auditFiltersSchema = z.object({
  search: z
    .string()
    .trim()
    .max(200)
    .optional(),

  action: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .optional(),

  resourceType: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .optional(),

  actorId: z
    .string()
    .uuid()
    .optional(),

  instituteId: z
    .string()
    .uuid()
    .optional(),

  from: z
    .string()
    .datetime({
      offset: true,
    })
    .optional(),

  to: z
    .string()
    .datetime({
      offset: true,
    })
    .optional(),
});

const validateAuditDateRange = (
  data,
  ctx
) => {
  if (
    data.from &&
    data.to &&
    new Date(data.from).getTime() >
      new Date(data.to).getTime()
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,

      path: ["to"],

      message:
        "End date must be after or equal to start date.",
    });
  }
};

// ============================================
// PAGINATION VALIDATION
// ============================================

const auditListSchema = auditFiltersSchema
  .extend({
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
  })
  .strict()
  .superRefine(
    validateAuditDateRange
  );

// Export does not accept pagination.

const auditExportSchema =
  auditFiltersSchema
    .strict()
    .superRefine(
      validateAuditDateRange
    );

const auditLogIdSchema = z.object({
  logId: z.string().uuid(),
});

// ============================================
// VALIDATION ERROR RESPONSE
// ============================================

function sendAuditValidationError(
  res,
  error
) {
  return res.status(400).json({
    success: false,

    error: {
      code: "VALIDATION_ERROR",

      message:
        "Invalid audit log request.",

      details: error.issues.map(
        (issue) => ({
          path: issue.path.join("."),

          message: issue.message,
        })
      ),
    },
  });
}

// ============================================
// GET AUDIT LOG LIST
// ============================================

async function listAuditLogs(
  req,
  res,
  next
) {
  const parsed =
    auditListSchema.safeParse(
      req.query
    );

  if (!parsed.success) {
    return sendAuditValidationError(
      res,
      parsed.error
    );
  }

  try {
    const data =
      await dashboardService.getAuditLogs(
        parsed.data
      );

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    return res.status(200).json({
      success: true,

      message:
        "Audit logs fetched successfully.",

      data,
    });
  } catch (error) {
    return next(error);
  }
}

// ============================================
// GET SINGLE AUDIT LOG
// ============================================

async function getAuditLogDetails(
  req,
  res,
  next
) {
  const parsed =
    auditLogIdSchema.safeParse(
      req.params
    );

  if (!parsed.success) {
    return sendAuditValidationError(
      res,
      parsed.error
    );
  }

  try {
    const data =
      await dashboardService.getAuditLogById(
        parsed.data.logId
      );

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    return res.status(200).json({
      success: true,

      message:
        "Audit log details fetched successfully.",

      data,
    });
  } catch (error) {
    return next(error);
  }
}

// ============================================
// EXPORT AUDIT LOGS
// ============================================

async function downloadAuditLogs(
  req,
  res,
  next
) {
  const parsed =
    auditExportSchema.safeParse(
      req.query
    );

  if (!parsed.success) {
    return sendAuditValidationError(
      res,
      parsed.error
    );
  }

  try {
    const csv =
      await dashboardService.exportAuditLogs(
        parsed.data
      );

    const date = new Date()
      .toISOString()
      .slice(0, 10);

    res.setHeader(
      "Content-Type",
      "text/csv; charset=utf-8"
    );

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="equilx-audit-logs-${date}.csv"`
    );

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    res.setHeader(
      "X-Content-Type-Options",
      "nosniff"
    );

    return res.status(200).send(csv);
  } catch (error) {
    return next(error);
  }
}

// ============================================
// CONTROLLER EXPORTS
// ============================================

// ============================================
// RECENT ACTIVITIES VALIDATION
// ============================================

const recentActivitiesSchema = z
  .object({
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(50)
      .default(10),
  })
  .strict();

// ============================================
// GET RECENT ACTIVITIES
// ============================================

async function getRecentActivities(req, res, next) {
  const parsed = recentActivitiesSchema.safeParse(
    req.query
  );

  if (!parsed.success) {
    return res.status(400).json({
      success: false,

      error: {
        code: "VALIDATION_ERROR",

        message: "Invalid recent activities request.",

        details: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
    });
  }

  try {
    const data =
      await dashboardService.getRecentActivities(
        parsed.data
      );

    res.setHeader("Cache-Control", "no-store");

    return res.status(200).json({
      success: true,

      message: "Recent activities fetched successfully.",

      data,
    });
  } catch (error) {
    return next(error);
  }
}

// ============================================
// CONTROLLER EXPORTS
// ============================================

// ============================================
// SECURITY EVENT VALIDATION
// ============================================

const securityEventTypes = [
  "LOGIN_SUCCESS",
  "LOGIN_FAILURE",
  "LOGOUT",
  "TWO_FACTOR_FAILURE",
  "PASSWORD_CHANGED",
  "PASSWORD_RESET",
  "TOKEN_REVOKED",
  "ACCESS_DENIED",
  "SUSPICIOUS_ACTIVITY",
  "ACCOUNT_LOCKED",
  "ACCOUNT_UNLOCKED",
];

const securitySeverities = [
  "INFO",
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
];

const securityEventsSchema = z
  .object({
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

    search: z
      .string()
      .trim()
      .max(200)
      .optional(),

    type: z
      .enum(securityEventTypes)
      .optional(),

    severity: z
      .enum(securitySeverities)
      .optional(),

    success: z
      .enum(["true", "false"])
      .transform(
        (value) => value === "true"
      )
      .optional(),

    userId: z
      .string()
      .uuid()
      .optional(),

    instituteId: z
      .string()
      .uuid()
      .optional(),

    from: z
      .string()
      .datetime({
        offset: true,
      })
      .optional(),

    to: z
      .string()
      .datetime({
        offset: true,
      })
      .optional(),
  })
  .strict()
  .superRefine(
    validateAuditDateRange
  );

const securityEventIdSchema = z.object({
  eventId: z.string().uuid(),
});

// ============================================
// SECURITY VALIDATION RESPONSE
// ============================================

function sendSecurityValidationError(
  res,
  error
) {
  return res.status(400).json({
    success: false,

    error: {
      code: "VALIDATION_ERROR",

      message:
        "Invalid security event request.",

      details: error.issues.map(
        (issue) => ({
          path: issue.path.join("."),

          message: issue.message,
        })
      ),
    },
  });
}

// ============================================
// GET SECURITY EVENT LIST
// ============================================

async function listSecurityEvents(
  req,
  res,
  next
) {
  const parsed =
    securityEventsSchema.safeParse(
      req.query
    );

  if (!parsed.success) {
    return sendSecurityValidationError(
      res,
      parsed.error
    );
  }

  try {
    const data =
      await dashboardService.getSecurityEvents(
        parsed.data
      );

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    return res.status(200).json({
      success: true,

      message:
        "Security events fetched successfully.",

      data,
    });
  } catch (error) {
    return next(error);
  }
}

// ============================================
// GET SECURITY EVENT DETAILS
// ============================================

async function getSecurityEventDetails(
  req,
  res,
  next
) {
  const parsed =
    securityEventIdSchema.safeParse(
      req.params
    );

  if (!parsed.success) {
    return sendSecurityValidationError(
      res,
      parsed.error
    );
  }

  try {
    const data =
      await dashboardService.getSecurityEventById(
        parsed.data.eventId
      );

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    return res.status(200).json({
      success: true,

      message:
        "Security event details fetched successfully.",

      data,
    });
  } catch (error) {
    return next(error);
  }
}

// ============================================
// CONTROLLER EXPORTS
// ============================================

// ============================================
// GET PENDING REVIEWS
// ============================================

async function getPendingReviews(req, res, next) {
  try {
    const data =
      await dashboardService.getPendingReviews();

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    return res.status(200).json({
      success: true,

      message:
        "Pending reviews fetched successfully.",

      data,
    });
  } catch (error) {
    return next(error);
  }
}

// ============================================
// CONTROLLER EXPORTS
// ============================================

// ============================================
// GET SYSTEM HEALTH
// ============================================

async function getSystemHealth(req, res, next) {
  try {
    const data =
      await systemHealthService.getSystemHealth();

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    return res.status(200).json({
      success: true,

      message:
        "System health fetched successfully.",

      data,
    });
  } catch (error) {
    return next(error);
  }
}

// ============================================
// CONTROLLER EXPORTS
// ============================================

// ============================================
// GET RESOURCE METRICS
// ============================================

async function getResourceMetrics(
  req,
  res,
  next
) {
  try {
    const data =
      await systemHealthService
        .getResourceMetrics();

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    return res.status(200).json({
      success: true,

      message:
        "Resource metrics fetched successfully.",

      data,
    });
  } catch (error) {
    return next(error);
  }
}

// ============================================
// CONTROLLER EXPORTS
// ============================================

// ============================================
// BACKGROUND JOB VALIDATION
// ============================================

const backgroundJobsSchema = z
  .object({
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

    status: z
      .enum([
        "QUEUED",
        "PROCESSING",
        "COMPLETED",
        "FAILED",
        "CANCELLED",
      ])
      .optional(),

    jobType: z
      .enum([
        "WRITING_EVALUATION",
        "SPEAKING_EVALUATION",
        "TRANSCRIPTION",
        "FEEDBACK_GENERATION",
      ])
      .optional(),

    userId: z
      .string()
      .uuid()
      .optional(),
  })
  .strict();

const backgroundJobIdSchema = z.object({
  jobId: z.string().uuid(),
});

// ============================================
// VALIDATION ERROR
// ============================================

function sendBackgroundJobValidationError(
  res,
  error
) {
  return res.status(400).json({
    success: false,

    error: {
      code: "VALIDATION_ERROR",

      message:
        "Invalid background job request.",

      details: error.issues.map(
        (issue) => ({
          path: issue.path.join("."),

          message: issue.message,
        })
      ),
    },
  });
}

// ============================================
// GET BACKGROUND JOB LIST
// ============================================

async function listBackgroundJobs(
  req,
  res,
  next
) {
  const parsed =
    backgroundJobsSchema.safeParse(
      req.query
    );

  if (!parsed.success) {
    return sendBackgroundJobValidationError(
      res,

      parsed.error
    );
  }

  try {
    const data =
      await backgroundJobsService
        .getBackgroundJobs(parsed.data);

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    return res.status(200).json({
      success: true,

      message:
        "Background jobs fetched successfully.",

      data,
    });
  } catch (error) {
    return next(error);
  }
}

// ============================================
// GET INDIVIDUAL BACKGROUND JOB
// ============================================

async function getBackgroundJobDetails(
  req,
  res,
  next
) {
  const parsed =
    backgroundJobIdSchema.safeParse(
      req.params
    );

  if (!parsed.success) {
    return sendBackgroundJobValidationError(
      res,

      parsed.error
    );
  }

  try {
    const data =
      await backgroundJobsService
        .getBackgroundJobById(
          parsed.data.jobId
        );

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    return res.status(200).json({
      success: true,

      message:
        "Background job details fetched successfully.",

      data,
    });
  } catch (error) {
    return next(error);
  }
}

// ============================================
// CONTROLLER EXPORTS
// ============================================

// ============================================
// RETRY FAILED BACKGROUND JOB
// ============================================

async function retryBackgroundJob(
  req,
  res,
  next
) {
  const parsed =
    backgroundJobIdSchema.safeParse(
      req.params
    );

  if (!parsed.success) {
    return sendBackgroundJobValidationError(
      res,
      parsed.error
    );
  }

  try {
    const data =
      await backgroundJobsService.retryBackgroundJob({
        jobId: parsed.data.jobId,

        actorId: req.user.id,
      });

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    const isProcessing = [
      "QUEUED",
      "PROCESSING",
    ].includes(data.recovery.status);

    return res
      .status(isProcessing ? 202 : 200)
      .json({
        success: true,

        message: data.reused
          ? "Existing recovery job fetched successfully."
          : "Writing evaluation recovery requested successfully.",

        data,
      });
  } catch (error) {
    return next(error);
  }
}

// ============================================
// CONTROLLER EXPORTS
// ============================================

// ============================================
// GET CAMBRIDGE CONTENT STATISTICS
// ============================================

async function getCambridgeStatistics(
  req,
  res,
  next
) {
  try {
    const data =
      await dashboardService.getCambridgeStatistics();

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    return res.status(200).json({
      success: true,

      message:
        "Cambridge content statistics fetched successfully.",

      data,
    });
  } catch (error) {
    return next(error);
  }
}

// ============================================
// CONTROLLER EXPORTS
// ============================================

module.exports = {
  getSummary,
  getGrowth,
  getRevenue,
  listAuditLogs,
  getAuditLogDetails,
  downloadAuditLogs,
  getRecentActivities,
  listSecurityEvents,
  getSecurityEventDetails,
  getPendingReviews,
  getSystemHealth,
  getResourceMetrics,
  listBackgroundJobs,
  getBackgroundJobDetails,
  retryBackgroundJob,
  getCambridgeStatistics,
};