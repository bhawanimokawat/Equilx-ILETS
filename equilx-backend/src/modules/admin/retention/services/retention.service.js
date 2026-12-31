const { prisma } = require(
  "../../../../config/database"
);

// ============================================
// PAGINATION
// ============================================

async function paginate(model, where, page, limit, orderBy) {
  const [items, total] = await prisma.$transaction([
    model.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy,
    }),

    model.count({ where }),
  ]);

  return {
    items,

    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPreviousPage: page > 1,
    },
  };
}

// ============================================
// RETENTION DASHBOARD SUMMARY
// ============================================

async function getRetentionSummary() {
  const now = new Date();

  const activeHoldWhere = {
    isActive: true,
    OR: [
      { expiresAt: null },
      { expiresAt: { gt: now } },
    ],
  };

  const [
    totalJobs,
    runningJobs,
    completedJobs,
    failedJobs,
    completedWithErrors,
    activeHolds,
    totalDeletionRequests,
    pendingDeletionRequests,
    completedDeletionRequests,
    failedDeletionRequests,
    jobTotals,
    recentJobs,
    jobsByType,
    deletionRequestsByStatus,
  ] = await prisma.$transaction([
    prisma.retentionJobRun.count(),

    prisma.retentionJobRun.count({
      where: { status: "RUNNING" },
    }),

    prisma.retentionJobRun.count({
      where: { status: "COMPLETED" },
    }),

    prisma.retentionJobRun.count({
      where: { status: "FAILED" },
    }),

    prisma.retentionJobRun.count({
      where: {
        status: "COMPLETED_WITH_ERRORS",
      },
    }),

    prisma.retentionHold.count({
      where: activeHoldWhere,
    }),

    prisma.dataDeletionRequest.count(),

    prisma.dataDeletionRequest.count({
      where: {
        status: {
          in: [
            "REQUESTED",
            "VERIFICATION_REQUIRED",
            "VERIFIED",
            "APPROVED",
          ],
        },
      },
    }),

    prisma.dataDeletionRequest.count({
      where: { status: "COMPLETED" },
    }),

    prisma.dataDeletionRequest.count({
      where: { status: "FAILED" },
    }),

    prisma.retentionJobRun.aggregate({
      _sum: {
        recordsScanned: true,
        recordsDeleted: true,
        recordsSkipped: true,
        errorCount: true,
      },
    }),

    prisma.retentionJobRun.findMany({
      take: 5,
      orderBy: [
        { startedAt: "desc" },
        { id: "desc" },
      ],
    }),

    prisma.retentionJobRun.groupBy({
      by: ["jobType"],
      _count: { _all: true },
      _sum: {
        recordsScanned: true,
        recordsDeleted: true,
        recordsSkipped: true,
        errorCount: true,
      },
    }),

    prisma.dataDeletionRequest.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
  ]);

  return {
    jobs: {
      total: totalJobs,
      running: runningJobs,
      completed: completedJobs,
      failed: failedJobs,
      completedWithErrors,
    },

    records: {
      scanned: jobTotals._sum.recordsScanned ?? 0,
      deleted: jobTotals._sum.recordsDeleted ?? 0,
      skipped: jobTotals._sum.recordsSkipped ?? 0,
      errors: jobTotals._sum.errorCount ?? 0,
    },

    holds: {
      active: activeHolds,
    },

    deletionRequests: {
      total: totalDeletionRequests,
      pending: pendingDeletionRequests,
      completed: completedDeletionRequests,
      failed: failedDeletionRequests,
    },

    jobsByType: jobsByType.map((item) => ({
      jobType: item.jobType,
      count: item._count._all,
      recordsScanned: item._sum.recordsScanned ?? 0,
      recordsDeleted: item._sum.recordsDeleted ?? 0,
      recordsSkipped: item._sum.recordsSkipped ?? 0,
      errorCount: item._sum.errorCount ?? 0,
    })),

    deletionRequestsByStatus:
      deletionRequestsByStatus.map((item) => ({
        status: item.status,
        count: item._count._all,
      })),

    recentJobs,

    generatedAt: now.toISOString(),
  };
}

// ============================================
// LIST RETENTION JOBS
// ============================================

async function listRetentionJobs(filters = {}) {
  const {
    page = 1,
    limit = 20,
    status,
    jobType,
  } = filters;

  const where = {};

  if (status) {
    where.status = status;
  }

  if (jobType) {
    where.jobType = jobType;
  }

  return paginate(
    prisma.retentionJobRun,
    where,
    page,
    limit,
    [
      { startedAt: "desc" },
      { id: "desc" },
    ]
  );
}

// ============================================
// GET SINGLE RETENTION JOB
// ============================================

async function getRetentionJobById(jobId) {
  return prisma.retentionJobRun.findUnique({
    where: {
      id: jobId,
    },
  });
}

// ============================================
// LIST RETENTION HOLDS
// ============================================

async function listRetentionHolds(filters = {}) {
  const {
    page = 1,
    limit = 20,
    scope,
    status,
  } = filters;

  const now = new Date();
  const where = {};

  if (scope) {
    where.scope = scope;
  }

  if (status === "ACTIVE") {
    where.isActive = true;

    where.OR = [
      { expiresAt: null },
      { expiresAt: { gt: now } },
    ];
  }

  if (status === "EXPIRED") {
    where.isActive = true;

    where.expiresAt = {
      lte: now,
    };
  }

  if (status === "RELEASED") {
    where.isActive = false;
    where.releasedAt = { not: null };
  }

  return paginate(
    prisma.retentionHold,
    where,
    page,
    limit,
    [
      { placedAt: "desc" },
      { id: "desc" },
    ]
  );
}

// ============================================
// LIST DATA DELETION REQUESTS
// ============================================

async function listDeletionRequests(filters = {}) {
  const {
    page = 1,
    limit = 20,
    status,
    targetType,
  } = filters;

  const where = {};

  if (status) {
    where.status = status;
  }

  if (targetType) {
    where.targetType = targetType;
  }

  return paginate(
    prisma.dataDeletionRequest,
    where,
    page,
    limit,
    [
      { requestedAt: "desc" },
      { id: "desc" },
    ]
  );
}

// ============================================
// GET SINGLE DELETION REQUEST
// ============================================

async function getDeletionRequestById(requestId) {
  return prisma.dataDeletionRequest.findUnique({
    where: {
      id: requestId,
    },
  });
}

// ============================================
// EXPORTS
// ============================================

module.exports = {
  getRetentionSummary,
  listRetentionJobs,
  getRetentionJobById,
  listRetentionHolds,
  listDeletionRequests,
  getDeletionRequestById,
};