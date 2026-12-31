const { prisma } = require("../../../../config/database");

// ============================================
// CURRENT MONTH RANGE (UTC)
// ============================================

function getCurrentMonthRange(now = new Date()) {
  const start = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      1
    )
  );

  const end = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth() + 1,
      1
    )
  );

  return {
    start,
    end,
  };
}

// ============================================
// SUPER ADMIN DASHBOARD SUMMARY
// ============================================

async function getDashboardSummary() {
  const now = new Date();

  const { start, end } =
    getCurrentMonthRange(now);

  const activeSubscriptionFilter = {
    status: "ACTIVE",

    startsAt: {
      lte: now,
    },

    endsAt: {
      gt: now,
    },
  };

  const [
    activeSubscriptions,
    activeStudentSubscriptions,
    activeInstituteSubscriptions,
    monthlyPayments,
  ] = await prisma.$transaction([
    // Total currently active subscriptions.

    prisma.subscription.count({
      where: activeSubscriptionFilter,
    }),

    // Active individual subscriptions.

    prisma.subscription.count({
      where: {
        ...activeSubscriptionFilter,

        userId: {
          not: null,
        },

        instituteId: null,
      },
    }),

    // Active institute subscriptions.

    prisma.subscription.count({
      where: {
        ...activeSubscriptionFilter,

        instituteId: {
          not: null,
        },
      },
    }),

    // Gross captured payments by currency.
    // Refunded payments are included in gross
    // collections because they were initially paid.

    prisma.payment.groupBy({
      by: ["currency"],

      where: {
        status: {
          in: [
            "SUCCEEDED",
            "PARTIALLY_REFUNDED",
            "REFUNDED",
          ],
        },

        paidAt: {
          gte: start,
          lt: end,
          lte: now,
        },
      },

      _sum: {
        amountInclGst: true,
      },

      _count: {
        _all: true,
      },

      orderBy: {
        currency: "asc",
      },
    }),
  ]);

  const monthlyRevenue = monthlyPayments.map(
    (payment) => ({
      currency: payment.currency,

      amount:
        payment._sum.amountInclGst?.toFixed(2) ||
        "0.00",

      paymentCount: payment._count._all,
    })
  );

  return {
    activeSubscriptions,

    subscriptionBreakdown: {
      individual: activeStudentSubscriptions,

      institute: activeInstituteSubscriptions,
    },

    monthlyRevenue,

    revenueType: "GROSS_COLLECTIONS_INCLUDING_GST",

    refundsDeducted: false,

    month: {
      from: start.toISOString(),

      toExclusive: end.toISOString(),

      timezone: "UTC",
    },

    generatedAt: now.toISOString(),
  };
}

// ============================================
// USER & INSTITUTE GROWTH ANALYTICS
// ============================================

async function getGrowthAnalytics() {
  const now = new Date();

  const totalMonths = 12;

  const months = Array.from(
    { length: totalMonths },
    (_, index) => {
      const offset =
        index - (totalMonths - 1);

      const start = new Date(
        Date.UTC(
          now.getUTCFullYear(),
          now.getUTCMonth() + offset,
          1
        )
      );

      const end = new Date(
        Date.UTC(
          start.getUTCFullYear(),
          start.getUTCMonth() + 1,
          1
        )
      );

      const month = start
        .toISOString()
        .slice(0, 7);

      return {
        month,
        start,
        end,
      };
    }
  );

  const firstMonthStart =
    months[0].start;

  // ==========================================
  // COUNT EXISTING RECORDS BEFORE PERIOD
  // ==========================================

  const queries = [
    prisma.user.count({
      where: {
        createdAt: {
          lt: firstMonthStart,
        },
      },
    }),

    prisma.institute.count({
      where: {
        createdAt: {
          lt: firstMonthStart,
        },
      },
    }),
  ];

  // ==========================================
  // MONTHLY USER AND INSTITUTE COUNTS
  // ==========================================

  for (const month of months) {
    const dateFilter = {
      gte: month.start,
      lt: month.end,
      lte: now,
    };

    queries.push(
      prisma.user.count({
        where: {
          createdAt: dateFilter,
        },
      })
    );

    queries.push(
      prisma.institute.count({
        where: {
          createdAt: dateFilter,
        },
      })
    );
  }

  // Execute all queries against a consistent
  // PostgreSQL transaction snapshot.

  const results = await prisma.$transaction(
    queries,
    {
      isolationLevel: "RepeatableRead",
    }
  );

  // ==========================================
  // BUILD CUMULATIVE GROWTH
  // ==========================================

  const previousUsers = results[0];

  const previousInstitutes = results[1];

  let cumulativeUsers = previousUsers;

  let cumulativeInstitutes =
    previousInstitutes;

  const growth = months.map(
    (month, index) => {
      const resultIndex = 2 + index * 2;

      const newUsers =
        results[resultIndex];

      const newInstitutes =
        results[resultIndex + 1];

      cumulativeUsers += newUsers;

      cumulativeInstitutes +=
        newInstitutes;

      return {
        month: month.month,

        newUsers,

        newInstitutes,

        totalUsers: cumulativeUsers,

        totalInstitutes:
          cumulativeInstitutes,

        isPartialMonth:
          month.end.getTime() >
          now.getTime(),
      };
    }
  );

  // ==========================================
  // SUMMARY
  // ==========================================

  const newUsers = growth.reduce(
    (total, item) =>
      total + item.newUsers,
    0
  );

  const newInstitutes = growth.reduce(
    (total, item) =>
      total + item.newInstitutes,
    0
  );

  return {
    period: {
      months: totalMonths,

      from: firstMonthStart.toISOString(),

      to: now.toISOString(),

      timezone: "UTC",
    },

    summary: {
      previousUsers,

      previousInstitutes,

      newUsers,

      newInstitutes,

      totalUsers: cumulativeUsers,

      totalInstitutes:
        cumulativeInstitutes,
    },

    growth,

    generatedAt: now.toISOString(),
  };
}

// ============================================
// SERVICE EXPORTS
// ============================================

// ============================================
// REVENUE AND PLAN DISTRIBUTION
// ============================================

async function getRevenueDistribution() {
  const { Prisma } = require("@prisma/client");

  const now = new Date();

  const { start, end } =
    getCurrentMonthRange(now);

  const activeSubscriptionFilter = {
    status: "ACTIVE",

    startsAt: {
      lte: now,
    },

    endsAt: {
      gt: now,
    },
  };

  const paymentDateFilter = {
    gte: start,
    lt: end,
    lte: now,
  };

  const successfulPaymentStatuses = [
    "SUCCEEDED",
    "PARTIALLY_REFUNDED",
    "REFUNDED",
  ];

  // ==========================================
  // CURRENCY AGGREGATION HELPERS
  // ==========================================

  function createCurrencyRecord(currency) {
    return {
      currency,

      grossCollections:
        new Prisma.Decimal(0),

      refundAmount:
        new Prisma.Decimal(0),

      paymentCount: 0,

      refundCount: 0,
    };
  }

  function getCurrencyRecord(map, currency) {
    if (!map.has(currency)) {
      map.set(
        currency,
        createCurrencyRecord(currency)
      );
    }

    return map.get(currency);
  }

  function serializeCurrencyRecord(record) {
    return {
      currency: record.currency,

      grossCollections:
        record.grossCollections.toFixed(2),

      refundAmount:
        record.refundAmount.toFixed(2),

      netCollections:
        record.grossCollections
          .minus(record.refundAmount)
          .toFixed(2),

      paymentCount: record.paymentCount,

      refundCount: record.refundCount,
    };
  }

  // ==========================================
  // LOAD DATABASE STATISTICS
  // ==========================================

  const result = await prisma.$transaction(
    async (tx) => {
      const plans = await tx.plan.findMany({
        select: {
          id: true,
          code: true,
          name: true,
          ownerType: true,
          isActive: true,
        },

        orderBy: {
          name: "asc",
        },
      });

      const activeSubscriptions =
        await tx.subscription.groupBy({
          by: ["planId"],

          where: activeSubscriptionFilter,

          _count: {
            _all: true,
          },
        });

      const activeCounts = new Map(
        activeSubscriptions.map((item) => [
          item.planId,
          item._count._all,
        ])
      );

      const totalActiveSubscriptions =
        activeSubscriptions.reduce(
          (total, item) =>
            total + item._count._all,
          0
        );

      const currencyTotals = new Map();

      const distribution = [];

      // ========================================
      // CALCULATE EACH PLAN
      // ========================================

      for (const plan of plans) {
        const subscriptions =
          activeCounts.get(plan.id) || 0;

        // Gross payments captured this month.

        const payments =
          await tx.payment.groupBy({
            by: ["currency"],

            where: {
              subscription: {
                planId: plan.id,
              },

              status: {
                in: successfulPaymentStatuses,
              },

              paidAt: paymentDateFilter,
            },

            _sum: {
              amountInclGst: true,
            },

            _count: {
              _all: true,
            },
          });

        // Refunds completed during this month.
        // Includes refunds of older payments.

        const refunds =
          await tx.paymentRefund.groupBy({
            by: ["currency"],

            where: {
              status: "REFUNDED",

              refundedAt: paymentDateFilter,

              payment: {
                subscription: {
                  planId: plan.id,
                },
              },
            },

            _sum: {
              amount: true,
            },

            _count: {
              _all: true,
            },
          });

        const planCurrencies = new Map();

        // ======================================
        // ADD GROSS PAYMENTS
        // ======================================

        for (const payment of payments) {
          const record = getCurrencyRecord(
            planCurrencies,
            payment.currency
          );

          record.grossCollections =
            record.grossCollections.plus(
              payment._sum.amountInclGst || 0
            );

          record.paymentCount +=
            payment._count._all;
        }

        // ======================================
        // ADD COMPLETED REFUNDS
        // ======================================

        for (const refund of refunds) {
          const record = getCurrencyRecord(
            planCurrencies,
            refund.currency
          );

          record.refundAmount =
            record.refundAmount.plus(
              refund._sum.amount || 0
            );

          record.refundCount +=
            refund._count._all;
        }

        // ======================================
        // UPDATE PLATFORM TOTALS
        // ======================================

        for (const record of planCurrencies.values()) {
          const total = getCurrencyRecord(
            currencyTotals,
            record.currency
          );

          total.grossCollections =
            total.grossCollections.plus(
              record.grossCollections
            );

          total.refundAmount =
            total.refundAmount.plus(
              record.refundAmount
            );

          total.paymentCount +=
            record.paymentCount;

          total.refundCount +=
            record.refundCount;
        }

        // ======================================
        // SUBSCRIPTION DISTRIBUTION
        // ======================================

        const subscriptionShare =
          totalActiveSubscriptions > 0
            ? Number(
                (
                  (subscriptions /
                    totalActiveSubscriptions) *
                  100
                ).toFixed(2)
              )
            : 0;

        distribution.push({
          planId: plan.id,

          planCode: plan.code,

          planName: plan.name,

          ownerType: plan.ownerType,

          isActive: plan.isActive,

          activeSubscriptions: subscriptions,

          subscriptionShare,

          revenue: Array.from(
            planCurrencies.values()
          )
            .sort((a, b) =>
              a.currency.localeCompare(
                b.currency
              )
            )
            .map(serializeCurrencyRecord),
        });
      }

      // ========================================
      // FINAL CURRENCY TOTALS
      // ========================================

      const totals = Array.from(
        currencyTotals.values()
      )
        .sort((a, b) =>
          a.currency.localeCompare(b.currency)
        )
        .map(serializeCurrencyRecord);

      return {
        totalActiveSubscriptions,

        totalPlans: plans.length,

        activePlans: plans.filter(
          (plan) => plan.isActive
        ).length,

        distribution,

        totals,
      };
    },
    {
      isolationLevel: "RepeatableRead",

      maxWait: 5000,

      timeout: 20000,
    }
  );

  // ==========================================
  // FINAL RESPONSE
  // ==========================================

  return {
    period: {
      from: start.toISOString(),

      toExclusive: end.toISOString(),

      asOf: now.toISOString(),

      timezone: "UTC",
    },

    revenueType:
      "NET_CASH_COLLECTIONS_INCLUDING_GST",

    refundsDeducted: true,

    refundBasis: "REFUNDED_AT",

    ...result,

    generatedAt: new Date().toISOString(),
  };
}

// ============================================
// SERVICE EXPORTS
// ============================================

// ============================================
// AUDIT LOG CONFIGURATION
// ============================================

const AUDIT_EXPORT_LIMIT = 10000;

const auditLogSelect = {
  id: true,
  instituteId: true,
  actorId: true,
  action: true,
  resourceType: true,
  resourceId: true,
  requestId: true,
  metadata: true,
  createdAt: true,

  actor: {
    select: {
      id: true,
      email: true,
      platformRole: true,
    },
  },

  institute: {
    select: {
      id: true,
      name: true,
    },
  },
};

// ============================================
// AUDIT SERVICE ERROR
// ============================================

function createAuditError(
  message,
  statusCode = 400,
  code = "INVALID_AUDIT_REQUEST"
) {
  const error = new Error(message);

  error.statusCode = statusCode;
  error.code = code;

  return error;
}

// ============================================
// BUILD AUDIT LOG FILTERS
// ============================================

function buildAuditLogFilters(filters = {}) {
  const where = {};

  if (filters.action) {
    where.action = {
      equals: filters.action,
      mode: "insensitive",
    };
  }

  if (filters.resourceType) {
    where.resourceType = {
      equals: filters.resourceType,
      mode: "insensitive",
    };
  }

  if (filters.actorId) {
    where.actorId = filters.actorId;
  }

  if (filters.instituteId) {
    where.instituteId = filters.instituteId;
  }

  // Date range filtering.

  if (filters.from || filters.to) {
    where.createdAt = {};

    if (filters.from) {
      where.createdAt.gte = new Date(
        filters.from
      );
    }

    if (filters.to) {
      where.createdAt.lte = new Date(
        filters.to
      );
    }
  }

  // Search administrative events.

  if (filters.search) {
    const search = filters.search.trim();

    if (search) {
      const contains = {
        contains: search,
        mode: "insensitive",
      };

      where.OR = [
        {
          action: contains,
        },

        {
          resourceType: contains,
        },

        {
          resourceId: contains,
        },

        {
          requestId: contains,
        },

        {
          actor: {
            is: {
              email: contains,
            },
          },
        },

        {
          institute: {
            is: {
              name: contains,
            },
          },
        },
      ];

      // UUID columns require exact matching.

      const uuidPattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      if (uuidPattern.test(search)) {
        where.OR.push(
          {
            id: search,
          },
          {
            actorId: search,
          },
          {
            instituteId: search,
          }
        );
      }
    }
  }

  return where;
}

// ============================================
// SAFE AUDIT METADATA
// ============================================

function sanitizeAuditMetadata(metadata) {
  if (
    !metadata ||
    typeof metadata !== "object" ||
    Array.isArray(metadata)
  ) {
    return null;
  }

  // Return only known non-secret fields.
  // Never expose tokens, passwords,
  // idempotency keys or arbitrary metadata.

  const allowedFields = [
    "previousStatus",
    "newStatus",
    "paymentId",
    "amount",
    "currency",
  ];

  const safeMetadata = {};

  for (const field of allowedFields) {
    const value = metadata[field];

    if (
      typeof value === "string" ||
      typeof value === "boolean" ||
      (
        typeof value === "number" &&
        Number.isFinite(value)
      )
    ) {
      safeMetadata[field] = value;
    }
  }

  return Object.keys(safeMetadata).length
    ? safeMetadata
    : null;
}

// ============================================
// SERIALIZE AUDIT EVENT
// ============================================

function serializeAuditLog(log) {
  return {
    id: log.id,

    action: log.action,

    resourceType: log.resourceType,

    resourceId: log.resourceId,

    requestId: log.requestId,

    actorId: log.actorId,

    actor: log.actor
      ? {
          id: log.actor.id,

          email: log.actor.email,

          platformRole:
            log.actor.platformRole,
        }
      : null,

    instituteId: log.instituteId,

    institute: log.institute
      ? {
          id: log.institute.id,

          name: log.institute.name,
        }
      : null,

    // AuditLog has no severity or IP columns.

    severity: null,

    ipAddress: null,

    metadata: sanitizeAuditMetadata(
      log.metadata
    ),

    createdAt: log.createdAt,

    source: "AUDIT_LOG",
  };
}

// ============================================
// GET PAGINATED AUDIT LOGS
// ============================================

async function getAuditLogs(filters = {}) {
  const page = filters.page ?? 1;

  const limit = filters.limit ?? 20;

  const skip = (page - 1) * limit;

  const where =
    buildAuditLogFilters(filters);

  const [
    total,
    items,
    totalEvents,
    actions,
    resourceTypes,
  ] = await prisma.$transaction(
    [
      // Filtered record count.

      prisma.auditLog.count({
        where,
      }),

      // Paginated audit records.

      prisma.auditLog.findMany({
        where,

        skip,

        take: limit,

        select: auditLogSelect,

        orderBy: [
          {
            createdAt: "desc",
          },
          {
            id: "desc",
          },
        ],
      }),

      // All-time administrative event count.

      prisma.auditLog.count(),

      // Available action filters.

      prisma.auditLog.groupBy({
        by: ["action"],

        _count: {
          _all: true,
        },

        orderBy: {
          action: "asc",
        },
      }),

      // Available resource type filters.

      prisma.auditLog.groupBy({
        by: ["resourceType"],

        _count: {
          _all: true,
        },

        orderBy: {
          resourceType: "asc",
        },
      }),
    ],
    {
      isolationLevel: "RepeatableRead",
    }
  );

  return {
    items: items.map(serializeAuditLog),

    pagination: {
      page,

      limit,

      total,

      totalPages: Math.ceil(
        total / limit
      ),

      hasNextPage:
        page * limit < total,

      hasPreviousPage:
        page > 1,
    },

    summary: {
      totalEvents,

      filteredEvents: total,

      // Available from SecurityEvent later.

      criticalEvents: null,

      warnings: null,

      errors: null,
    },

    filters: {
      actions: actions.map((item) => ({
        action: item.action,

        count: item._count._all,
      })),

      resourceTypes: resourceTypes.map(
        (item) => ({
          resourceType:
            item.resourceType,

          count: item._count._all,
        })
      ),
    },

    generatedAt: new Date().toISOString(),
  };
}

// ============================================
// GET AUDIT LOG DETAILS
// ============================================

async function getAuditLogById(logId) {
  const log = await prisma.auditLog.findUnique({
    where: {
      id: logId,
    },

    select: auditLogSelect,
  });

  if (!log) {
    throw createAuditError(
      "Audit log was not found.",
      404,
      "AUDIT_LOG_NOT_FOUND"
    );
  }

  return serializeAuditLog(log);
}

// ============================================
// SAFE CSV CELL
// ============================================

function escapeAuditCSV(value) {
  let text =
    value === null ||
    value === undefined
      ? ""
      : String(value);

  // Prevent spreadsheet formula injection.

  if (
    /^[\s\uFEFF]*[=+\-@]/.test(text) ||
    /^[\t\r\n]/.test(text)
  ) {
    text = "'" + text;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

// ============================================
// EXPORT FILTERED AUDIT LOGS
// ============================================

async function exportAuditLogs(filters = {}) {
  const where =
    buildAuditLogFilters(filters);

  const records =
    await prisma.auditLog.findMany({
      where,

      take: AUDIT_EXPORT_LIMIT + 1,

      select: auditLogSelect,

      orderBy: [
        {
          createdAt: "desc",
        },
        {
          id: "desc",
        },
      ],
    });

  // Avoid unlimited memory usage.
  // Do not silently truncate exports.

  if (records.length > AUDIT_EXPORT_LIMIT) {
    throw createAuditError(
      "Export exceeds 10,000 records. Please narrow your filters.",
      400,
      "AUDIT_EXPORT_LIMIT_EXCEEDED"
    );
  }

  const headers = [
    "Event ID",
    "Action",
    "Resource Type",
    "Resource ID",
    "Actor ID",
    "Actor Email",
    "Actor Role",
    "Institute ID",
    "Institute Name",
    "Request ID",
    "Created At (UTC)",
  ];

  const rows = records.map((log) => [
    log.id,

    log.action,

    log.resourceType,

    log.resourceId,

    log.actorId,

    log.actor?.email,

    log.actor?.platformRole,

    log.instituteId,

    log.institute?.name,

    log.requestId,

    log.createdAt.toISOString(),
  ]);

  const csv = [headers, ...rows]
    .map((row) =>
      row.map(escapeAuditCSV).join(",")
    )
    .join("\r\n");

  // UTF-8 BOM for spreadsheet compatibility.

  return "\uFEFF" + csv;
}

// ============================================
// SERVICE EXPORTS
// ============================================

// ============================================
// RECENT ADMINISTRATIVE ACTIVITIES
// ============================================

async function getRecentActivities({ limit = 10 } = {}) {
  const records = await prisma.auditLog.findMany({
    take: limit,

    select: {
      id: true,
      action: true,
      resourceType: true,
      resourceId: true,
      createdAt: true,

      actor: {
        select: {
          id: true,
          email: true,
          platformRole: true,
        },
      },

      institute: {
        select: {
          id: true,
          name: true,
        },
      },
    },

    orderBy: [
      {
        createdAt: "desc",
      },
      {
        id: "desc",
      },
    ],
  });

  const activityTitles = {
    PAYMENT_REFUND_INITIATED: "Payment refund initiated",
  };

  const items = records.map((record) => ({
    id: record.id,

    title:
      activityTitles[record.action] ||
      record.action.replace(/_/g, " "),

    action: record.action,

    resourceType: record.resourceType,

    resourceId: record.resourceId,

    actor: record.actor,

    institute: record.institute,

    createdAt: record.createdAt,

    source: "AUDIT_LOG",
  }));

  return {
    items,

    count: items.length,

    limit,

    generatedAt: new Date().toISOString(),
  };
}

// ============================================
// SERVICE EXPORTS
// ============================================

// ============================================
// SECURITY EVENT FILTERS
// ============================================

function buildSecurityEventFilters(filters = {}) {
  const where = {};

  if (filters.type) {
    where.type = filters.type;
  }

  if (filters.severity) {
    where.severity = filters.severity;
  }

  if (typeof filters.success === "boolean") {
    where.success = filters.success;
  }

  if (filters.userId) {
    where.userId = filters.userId;
  }

  if (filters.instituteId) {
    where.instituteId = filters.instituteId;
  }

  // Date range.

  if (filters.from || filters.to) {
    where.createdAt = {};

    if (filters.from) {
      where.createdAt.gte = new Date(
        filters.from
      );
    }

    if (filters.to) {
      where.createdAt.lte = new Date(
        filters.to
      );
    }
  }

  // Search.

  if (filters.search?.trim()) {
    const search = filters.search.trim();

    const contains = {
      contains: search,
      mode: "insensitive",
    };

    where.OR = [
      {
        ipAddress: contains,
      },
      {
        requestId: contains,
      },
      {
        user: {
          is: {
            email: contains,
          },
        },
      },
      {
        institute: {
          is: {
            name: contains,
          },
        },
      },
    ];

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (uuidPattern.test(search)) {
      where.OR.push(
        { id: search },
        { userId: search },
        { instituteId: search }
      );
    }
  }

  return where;
}

// ============================================
// SECURITY EVENT SELECT
// ============================================

const securityEventSelect = {
  id: true,
  userId: true,
  instituteId: true,
  type: true,
  severity: true,
  success: true,
  ipAddress: true,
  requestId: true,
  createdAt: true,

  user: {
    select: {
      id: true,
      email: true,
      platformRole: true,
    },
  },

  institute: {
    select: {
      id: true,
      name: true,
    },
  },
};

// ============================================
// SECURITY EVENT SERIALIZATION
// ============================================

function serializeSecurityEvent(event) {
  return {
    ...event,

    source: "SECURITY_EVENT",
  };
}

// ============================================
// GET SECURITY EVENTS
// ============================================

async function getSecurityEvents(filters = {}) {
  const page = filters.page ?? 1;

  const limit = filters.limit ?? 20;

  const where =
    buildSecurityEventFilters(filters);

  const [
    items,
    filteredTotal,
    totalEvents,
    severityGroups,
    failedEvents,
    typeGroups,
  ] = await prisma.$transaction(
    [
      // Paginated security records.

      prisma.securityEvent.findMany({
        where,

        skip: (page - 1) * limit,

        take: limit,

        select: securityEventSelect,

        orderBy: [
          { createdAt: "desc" },
          { id: "desc" },
        ],
      }),

      // Total matching records.

      prisma.securityEvent.count({
        where,
      }),

      // All-time security event count.

      prisma.securityEvent.count(),

      // All-time severity statistics.

      prisma.securityEvent.groupBy({
        by: ["severity"],

        _count: {
          _all: true,
        },
      }),

      // Events with unsuccessful outcomes.

      prisma.securityEvent.count({
        where: {
          success: false,
        },
      }),

      // Available event types.

      prisma.securityEvent.groupBy({
        by: ["type"],

        _count: {
          _all: true,
        },

        orderBy: {
          type: "asc",
        },
      }),
    ],
    {
      isolationLevel: "RepeatableRead",
    }
  );

  // ==========================================
  // SEVERITY COUNTS
  // ==========================================

  const severityCounts = {
    INFO: 0,
    LOW: 0,
    MEDIUM: 0,
    HIGH: 0,
    CRITICAL: 0,
  };

  for (const item of severityGroups) {
    severityCounts[item.severity] =
      item._count._all;
  }

  // ==========================================
  // FINAL RESPONSE
  // ==========================================

  return {
    items: items.map(
      serializeSecurityEvent
    ),

    pagination: {
      page,

      limit,

      total: filteredTotal,

      totalPages: Math.ceil(
        filteredTotal / limit
      ),

      hasNextPage:
        page * limit < filteredTotal,

      hasPreviousPage:
        page > 1,
    },

    summary: {
      scope: "ALL_TIME",

      totalEvents,

      filteredEvents: filteredTotal,

      criticalEvents:
        severityCounts.CRITICAL,

      highSeverityEvents:
        severityCounts.HIGH,

      failedEvents,

      severityCounts,
    },

    filters: {
      types: typeGroups.map((item) => ({
        type: item.type,

        count: item._count._all,
      })),

      severities: Object.entries(
        severityCounts
      ).map(([severity, count]) => ({
        severity,
        count,
      })),
    },

    generatedAt: new Date().toISOString(),
  };
}

// ============================================
// GET INDIVIDUAL SECURITY EVENT
// ============================================

async function getSecurityEventById(eventId) {
  const event =
    await prisma.securityEvent.findUnique({
      where: {
        id: eventId,
      },

      select: securityEventSelect,
    });

  if (!event) {
    const error = new Error(
      "Security event was not found."
    );

    error.statusCode = 404;

    error.code = "SECURITY_EVENT_NOT_FOUND";

    throw error;
  }

  return serializeSecurityEvent(event);
}

// ============================================
// SERVICE EXPORTS
// ============================================

// ============================================
// PENDING REVIEWS
// ============================================

async function getPendingReviews() {
  const [
    contentReviews,
    writingReviews,
    speakingReviews,
  ] = await prisma.$transaction(
    [
      // Cambridge content versions
      // currently marked for review.

      prisma.testVersion.count({
        where: {
          status: "IN_REVIEW",

          test: {
            status: {
              not: "ARCHIVED",
            },

            book: {
              isActive: true,
            },
          },
        },
      }),

      // Writing evaluation records
      // requiring review.

      prisma.writingEvaluation.count({
        where: {
          status: "NEEDS_REVIEW",
        },
      }),

      // Speaking evaluation records
      // requiring review.

      prisma.speakingEvaluation.count({
        where: {
          status: "NEEDS_REVIEW",
        },
      }),
    ],

    {
      isolationLevel: "RepeatableRead",
    }
  );

  const evaluationReviews =
    writingReviews + speakingReviews;

  const totalPendingReviews =
    contentReviews + evaluationReviews;

  return {
    totalPendingReviews,

    breakdown: {
      contentReviews,

      writingReviews,

      speakingReviews,

      evaluationReviews,
    },

    reviewTypes: [
      {
        type: "CAMBRIDGE_CONTENT",

        label: "Cambridge Content",

        count: contentReviews,

        status: "IN_REVIEW",
      },

      {
        type: "WRITING_EVALUATION",

        label: "Writing Evaluation",

        count: writingReviews,

        status: "NEEDS_REVIEW",
      },

      {
        type: "SPEAKING_EVALUATION",

        label: "Speaking Evaluation",

        count: speakingReviews,

        status: "NEEDS_REVIEW",
      },
    ],

    countBasis: "RECORDS_BY_REVIEW_STATUS",

    generatedAt: new Date().toISOString(),
  };
}

// ============================================
// SERVICE EXPORTS
// ============================================

// ============================================
// CAMBRIDGE CONTENT STATISTICS
// ============================================

async function getCambridgeStatistics() {
  const [
    totalBooks,
    activeBooks,
    totalTests,
    totalVersions,
    totalQuestions,
    totalModules,
    testStatusGroups,
    versionStatusGroups,
    moduleGroups,
  ] = await prisma.$transaction(
    [
      prisma.book.count(),

      prisma.book.count({
        where: {
          isActive: true,
        },
      }),

      prisma.test.count(),

      prisma.testVersion.count(),

      prisma.question.count(),

      prisma.testModule.count(),

      prisma.test.groupBy({
        by: ["status"],
        _count: {
          _all: true,
        },
      }),

      prisma.testVersion.groupBy({
        by: ["status"],
        _count: {
          _all: true,
        },
      }),

      prisma.testModule.groupBy({
        by: ["section"],
        _count: {
          _all: true,
        },
      }),
    ],
    {
      isolationLevel: "RepeatableRead",
    }
  );

  // ==========================================
  // TEST STATUS BREAKDOWN
  // ==========================================

  const testStatuses = {
    DRAFT: 0,
    IN_REVIEW: 0,
    PUBLISHED: 0,
    ARCHIVED: 0,
  };

  for (const item of testStatusGroups) {
    testStatuses[item.status] =
      item._count._all;
  }

  // ==========================================
  // VERSION STATUS BREAKDOWN
  // ==========================================

  const versionStatuses = {
    DRAFT: 0,
    IN_REVIEW: 0,
    PUBLISHED: 0,
    ARCHIVED: 0,
  };

  for (const item of versionStatusGroups) {
    versionStatuses[item.status] =
      item._count._all;
  }

  // ==========================================
  // IELTS MODULE BREAKDOWN
  // ==========================================

  const moduleCounts = {
    LISTENING: 0,
    READING: 0,
    WRITING: 0,
    SPEAKING: 0,
  };

  for (const item of moduleGroups) {
    moduleCounts[item.section] =
      item._count._all;
  }

  // ==========================================
  // FINAL RESPONSE
  // ==========================================

  return {
    totalBooks,

    activeBooks,

    inactiveBooks:
      totalBooks - activeBooks,

    totalTests,

    totalVersions,

    totalQuestions,

    totalModules,

    testsByStatus: testStatuses,

    versionsByStatus: versionStatuses,

    modulesBySection: moduleCounts,

    countBasis: "ALL_CMS_RECORDS",

    generatedAt: new Date().toISOString(),
  };
}

// ============================================
// SERVICE EXPORTS
// ============================================

module.exports = {
  getDashboardSummary,
  getGrowthAnalytics,
  getRevenueDistribution,
  getAuditLogs,
  getAuditLogById,
  exportAuditLogs,
  getRecentActivities,
  getSecurityEvents,
  getSecurityEventById,
  getPendingReviews,
  getCambridgeStatistics,
};