import api from "../../api/axiosInstance";

// ==================================================
// API BASE URLS
// ==================================================

const DASHBOARD_BASE_URL = "/admin/dashboard";
const AI_BASE_URL = "/admin/ai";
const USERS_BASE_URL = "/users";
const ORGANIZATIONS_BASE_URL = "/organizations";
const CMS_BASE_URL = "/cms";

// ==================================================
// RESPONSE HELPERS
// ==================================================

const readSuccess = (response, label) => {
  if (response?.success !== true) {
    throw new Error(
      response?.error?.message ||
      response?.message ||
      `${label} request failed.`
    );
  }

  return response;
};

const readData = (response, label) => {
  const result = readSuccess(response, label);

  if (
    result.data === null ||
    result.data === undefined
  ) {
    throw new Error(
      `${label} data is unavailable.`
    );
  }

  return result.data;
};

const readTotal = (pagination, label) => {
  const total = pagination?.total;

  if (
    !Number.isSafeInteger(total) ||
    total < 0
  ) {
    throw new Error(
      `Invalid ${label} count received.`
    );
  }

  return total;
};

const getErrorMessage = (error) => {
  return (
    error?.response?.data?.error?.message ||
    error?.response?.data?.message ||
    error?.message ||
    "Unable to load dashboard data."
  );
};

// ==================================================
// COMMON API REQUEST
// ==================================================

const getRequest = async (
  url,
  params = {},
  options = {}
) => {
  const response = await api.get(url, {
    params,
    ...options,
  });

  return response.data;
};

const getDashboardRequest = async (
  endpoint,
  params = {}
) => {
  return getRequest(
    `${DASHBOARD_BASE_URL}${endpoint}`,
    params
  );
};

// ==================================================
// ANALYTICS DATE RANGE
// ==================================================

const createDateRange = (days = 30) => {
  const allowedDays = [7, 30, 90, 365];

  const selectedDays = Number(days);

  if (!allowedDays.includes(selectedDays)) {
    throw new Error(
      "Invalid dashboard date range."
    );
  }

  const to = new Date();
  const from = new Date(to);

  from.setUTCDate(
    from.getUTCDate() - selectedDays
  );

  return {
    days: selectedDays,
    from: from.toISOString(),
    to: to.toISOString(),
  };
};

// ==================================================
// SUPER ADMIN DASHBOARD SERVICE
// ==================================================

const dashboardService = {

  // ==================================================
  // EXISTING USERS API
  // ==================================================

  getUsers: async (params = {}) => {
    return getRequest(
      USERS_BASE_URL,
      params
    );
  },

  getTotalUsers: async () => {
    const response =
      await dashboardService.getUsers({
        page: 1,
        limit: 1,
      });

    const data = readData(
      response,
      "Users"
    );

    return readTotal(
      data.pagination,
      "users"
    );
  },

  // ==================================================
  // EXISTING ORGANIZATIONS API
  // ==================================================

  getOrganizations: async (params = {}) => {
    return getRequest(
      ORGANIZATIONS_BASE_URL,
      params
    );
  },

  getTotalInstitutes: async () => {
    const response =
      await dashboardService.getOrganizations({
        page: 1,
        limit: 1,
      });

    const result = readSuccess(
      response,
      "Institutes"
    );

    return readTotal(
      result.pagination,
      "institutes"
    );
  },

  // ==================================================
  // EXISTING CAMBRIDGE BOOKS API
  // ==================================================

  getBooks: async (params = {}) => {
    return getRequest(
      `${CMS_BASE_URL}/books`,
      params
    );
  },

  getTotalBooks: async () => {
    const response =
      await dashboardService.getBooks({
        page: 1,
        limit: 1,
      });

    const data = readData(
      response,
      "Cambridge books"
    );

    return readTotal(
      data.pagination,
      "Cambridge books"
    );
  },

  // ==================================================
  // SA-B01 — SUBSCRIPTION & REVENUE
  // ==================================================

  getSummary: async () => {
    return getDashboardRequest(
      "/summary"
    );
  },

  // ==================================================
  // SA-B02 — GROWTH ANALYTICS
  // ==================================================

  getGrowth: async () => {
    return getDashboardRequest(
      "/growth"
    );
  },

  // ==================================================
  // SA-B03 — REVENUE DISTRIBUTION
  // ==================================================

  getRevenue: async () => {
    return getDashboardRequest(
      "/revenue"
    );
  },

  // ==================================================
  // SA-B04 — AUDIT LOGS
  // ==================================================

  getAuditLogs: async (params = {}) => {
    return getDashboardRequest(
      "/audit-logs",
      params
    );
  },

  getAuditLogDetails: async (logId) => {
    if (!logId) {
      throw new Error(
        "Audit log ID is required."
      );
    }

    return getDashboardRequest(
      `/audit-logs/${encodeURIComponent(logId)}`
    );
  },

  exportAuditLogs: async (params = {}) => {
    return getRequest(
      `${DASHBOARD_BASE_URL}/audit-logs/export`,
      params,
      {
        responseType: "blob",
      }
    );
  },

  // ==================================================
  // SA-B05 — RECENT ACTIVITIES
  // ==================================================

  getRecentActivities: async (
    params = {}
  ) => {
    return getDashboardRequest(
      "/recent-activities",
      params
    );
  },

  // ==================================================
  // SA-B06 — SECURITY EVENTS
  // ==================================================

  getSecurityEvents: async (
    params = {}
  ) => {
    return getDashboardRequest(
      "/security-events",
      params
    );
  },

  getSecurityEventDetails: async (
    eventId
  ) => {
    if (!eventId) {
      throw new Error(
        "Security event ID is required."
      );
    }

    return getDashboardRequest(
      `/security-events/${encodeURIComponent(eventId)}`
    );
  },

  // ==================================================
  // SA-B07 — PENDING REVIEWS
  // ==================================================

  getPendingReviews: async () => {
    return getDashboardRequest(
      "/pending-reviews"
    );
  },

  // ==================================================
  // SA-B08 — SYSTEM HEALTH
  // ==================================================

  getSystemHealth: async () => {
    return getDashboardRequest(
      "/system-health"
    );
  },

  // ==================================================
  // SA-B09 — RESOURCE MONITORING
  // ==================================================

  getResourceMetrics: async () => {
    return getDashboardRequest(
      "/resource-metrics"
    );
  },

  // ==================================================
  // SA-B10 — BACKGROUND JOBS
  // ==================================================

  getBackgroundJobs: async (
    params = {}
  ) => {
    return getDashboardRequest(
      "/background-jobs",
      params
    );
  },

  getBackgroundJobDetails: async (
    jobId
  ) => {
    if (!jobId) {
      throw new Error(
        "Background job ID is required."
      );
    }

    return getDashboardRequest(
      `/background-jobs/${encodeURIComponent(jobId)}`
    );
  },

  retryBackgroundJob: async (
    jobId,
    payload = {}
  ) => {
    if (!jobId) {
      throw new Error(
        "Background job ID is required."
      );
    }

    const response = await api.post(
      `${DASHBOARD_BASE_URL}/background-jobs/${encodeURIComponent(jobId)}/retry`,
      payload
    );

    return readSuccess(
      response.data,
      "Retry background job"
    );
  },

  // ==================================================
  // SA-B11 — CAMBRIDGE STATISTICS
  // ==================================================

  getCambridgeStatistics: async () => {
    return getDashboardRequest(
      "/cambridge-statistics"
    );
  },

  // ==================================================
  // EXISTING AI USAGE SUMMARY
  // ==================================================

  getAIUsageSummary: async (
    params = {}
  ) => {
    return getRequest(
      `${AI_BASE_URL}/usage/summary`,
      params
    );
  },

  // ==================================================
  // EXISTING AI USAGE BREAKDOWN
  // ==================================================

  getAIUsageBreakdown: async (
    params = {}
  ) => {
    return getRequest(
      `${AI_BASE_URL}/usage/breakdown`,
      params
    );
  },

  // ==================================================
  // EXISTING AI USAGE TRENDS
  // ==================================================

  getAIUsageTrends: async (
    params = {}
  ) => {
    return getRequest(
      `${AI_BASE_URL}/usage/trends`,
      params
    );
  },

  // ==================================================
  // EXISTING AI CSV EXPORT
  // ==================================================

  exportAIUsage: async (
    params = {}
  ) => {
    return getRequest(
      `${AI_BASE_URL}/usage/export`,
      params,
      {
        responseType: "blob",
      }
    );
  },

  // ==================================================
  // EXISTING API SERVER HEALTH
  // ==================================================

  getHealth: async () => {
    return getRequest(
      "/health"
    );
  },

  // ==================================================
  // SA-B13 — RETENTION SUMMARY
  // ==================================================

  getRetentionSummary: async () => {
    return getRequest(
      "/admin/retention/summary"
    );
  },

  // ==================================================
  // SA-B13 — COUPON SUMMARY
  // ==================================================

  getCouponSummary: async () => {
    return getRequest(
      "/admin/coupons/summary"
    );
  },

  // ==================================================
  // AGGREGATED DASHBOARD DATA
  // ==================================================

  getDashboardData: async (
    { days = 30 } = {}
  ) => {
    const dateRange =
      createDateRange(days);

    const analyticsParams = {
      from: dateRange.from,
      to: dateRange.to,
    };

    // Each request runs independently.
    // One failed API will not crash the dashboard.

    const requests = {

      // Existing user and institute data.

      totalUsers:
        dashboardService.getTotalUsers(),

      totalInstitutes:
        dashboardService.getTotalInstitutes(),

      totalBooks:
        dashboardService.getTotalBooks(),

      // Subscription and monthly revenue.

      summary:
        dashboardService
          .getSummary()
          .then((response) =>
            readData(
              response,
              "Dashboard summary"
            )
          ),

      // Platform growth.

      growth:
        dashboardService
          .getGrowth()
          .then((response) =>
            readData(
              response,
              "Platform growth"
            )
          ),

      // Revenue distribution.

      revenue:
        dashboardService
          .getRevenue()
          .then((response) =>
            readData(
              response,
              "Revenue distribution"
            )
          ),

      // Recent platform activities.

      activities:
        dashboardService
          .getRecentActivities({
            limit: 10,
          })
          .then((response) =>
            readData(
              response,
              "Recent activities"
            )
          ),

      // Security events.

      security:
        dashboardService
          .getSecurityEvents({
            page: 1,
            limit: 10,
          })
          .then((response) =>
            readData(
              response,
              "Security events"
            )
          ),

      // Pending reviews.

      reviews:
        dashboardService
          .getPendingReviews()
          .then((response) =>
            readData(
              response,
              "Pending reviews"
            )
          ),

      // System health.

      systemHealth:
        dashboardService
          .getSystemHealth()
          .then((response) =>
            readData(
              response,
              "System health"
            )
          ),

      // Resource monitoring.

      resourceMetrics:
        dashboardService
          .getResourceMetrics()
          .then((response) =>
            readData(
              response,
              "Resource metrics"
            )
          ),

      // Background jobs.

      backgroundJobs:
        dashboardService
          .getBackgroundJobs({
            page: 1,
            limit: 10,
          })
          .then((response) =>
            readData(
              response,
              "Background jobs"
            )
          ),

      // Cambridge statistics.

      cambridgeStatistics:
        dashboardService
          .getCambridgeStatistics()
          .then((response) =>
            readData(
              response,
              "Cambridge statistics"
            )
          ),

      // AI usage summary.

      aiSummary:
        dashboardService
          .getAIUsageSummary(
            analyticsParams
          )
          .then((response) =>
            readData(
              response,
              "AI usage summary"
            )
          ),

      // AI usage trends.

      aiTrends:
        dashboardService
          .getAIUsageTrends(
            analyticsParams
          )
          .then((response) => {
            const data = readData(
              response,
              "AI usage trends"
            );

            if (!Array.isArray(data)) {
              throw new Error(
                "Invalid AI usage trends response."
              );
            }

            return data;
          }),

      // AI usage breakdown.

      aiBreakdown:
        dashboardService
          .getAIUsageBreakdown(
            analyticsParams
          )
          .then((response) =>
            readData(
              response,
              "AI usage breakdown"
            )
          ),

      // API server health.

      apiHealth:
        dashboardService
          .getHealth()
          .then((response) =>
            readSuccess(
              response,
              "API health"
            )
          ),

      // Retention statistics.

      retentionSummary:
        dashboardService
          .getRetentionSummary()
          .then((response) =>
            readData(
              response,
              "Retention summary"
            )
          ),

      // Coupon statistics.

      couponSummary:
        dashboardService
          .getCouponSummary()
          .then((response) =>
            readData(
              response,
              "Coupon summary"
            )
          ),
    };

    // ==================================================
    // EXECUTE ALL REQUESTS IN PARALLEL
    // ==================================================

    const keys =
      Object.keys(requests);

    const results =
      await Promise.allSettled(
        Object.values(requests)
      );

    const data = {};
    const errors = {};

    results.forEach(
      (result, index) => {
        const key = keys[index];

        if (
          result.status === "fulfilled"
        ) {
          data[key] = result.value;
        } else {
          data[key] = null;

          errors[key] =
            getErrorMessage(
              result.reason
            );
        }
      }
    );

    // ==================================================
    // MAP BACKEND RESPONSE
    // ==================================================

    const summary =
      data.summary;

    const growth =
      data.growth;

    const revenue =
      data.revenue;

    const activities =
      data.activities;

    const security =
      data.security;

    const reviews =
      data.reviews;

    const systemHealth =
      data.systemHealth;

    const services =
      systemHealth?.services;

    const findHealthService = (
      serviceName
    ) => {
      if (!services) {
        return null;
      }

      if (!Array.isArray(services)) {
        return (
          services[serviceName] ??
          null
        );
      }

      return (
        services.find((service) => {
          const identifier = String(
            service.key ??
            service.id ??
            service.name ??
            ""
          ).toLowerCase();

          return (
            identifier ===
            serviceName.toLowerCase()
          );
        }) ?? null
      );
    };

    // ==================================================
    // FINAL DASHBOARD RESPONSE
    // ==================================================

    return {
      dateRange,

      // ================================================
      // USERS & INSTITUTES
      // ================================================

      totalUsers:
        data.totalUsers ??
        growth?.summary?.totalUsers ??
        null,

      totalInstitutes:
        data.totalInstitutes ??
        growth?.summary?.totalInstitutes ??
        null,

      // ================================================
      // CAMBRIDGE CONTENT
      // ================================================

      totalBooks:
        data.cambridgeStatistics
          ?.totalBooks ??
        data.totalBooks ??
        null,

      cambridgeStatistics:
        data.cambridgeStatistics ??
        null,

      // ================================================
      // SUBSCRIPTIONS & REVENUE
      // ================================================

      activeSubscriptions:
        summary?.activeSubscriptions ??
        null,

      subscriptionBreakdown:
        summary?.subscriptionBreakdown ??
        null,

      monthlyRevenue:
        summary?.monthlyRevenue ??
        null,

      revenueType:
        summary?.revenueType ??
        null,

      revenueMonth:
        summary?.month ??
        null,

      subscriptionSummary:
        summary ??
        null,

      // ================================================
      // PLATFORM GROWTH
      // ================================================

      platformGrowth:
        growth?.growth ??
        null,

      growthSummary:
        growth?.summary ??
        null,

      growthPeriod:
        growth?.period ??
        null,

      // ================================================
      // REVENUE DISTRIBUTION
      // ================================================

      revenueDistribution:
        revenue ??
        null,

      // ================================================
      // RECENT ACTIVITIES
      // ================================================

      recentActivities:
        activities?.items ??
        null,

      recentActivitiesSummary:
        activities ??
        null,

      // ================================================
      // SECURITY EVENTS
      // ================================================

      securityEvents:
        security ??
        null,

      securityEventItems:
        security?.items ??
        null,

      securitySummary:
        security?.summary ??
        null,

      // ================================================
      // PENDING REVIEWS
      // ================================================

      pendingReviews:
        reviews ??
        null,

      totalPendingReviews:
        reviews?.totalPendingReviews ??
        null,

      reviewTypes:
        reviews?.reviewTypes ??
        null,

      // ================================================
      // SYSTEM HEALTH
      // ================================================

      apiHealth:
        data.apiHealth ??
        null,

      systemHealth:
        systemHealth ??
        null,

      databaseHealth:
        findHealthService(
          "database"
        ),

      redisHealth:
        findHealthService(
          "redis"
        ),

      storageHealth:
        findHealthService(
          "storage"
        ),

      backgroundJobsHealth:
        findHealthService(
          "queueRedis"
        ),

      // ================================================
      // RESOURCE MONITORING
      // ================================================

      resourceMetrics:
        data.resourceMetrics ??
        null,

      // ================================================
      // BACKGROUND JOBS
      // ================================================

      backgroundJobs:
        data.backgroundJobs ??
        null,

      // ================================================
      // AI USAGE
      // ================================================

      aiSummary:
        data.aiSummary ??
        null,

      aiTrends:
        data.aiTrends ??
        null,

      aiBreakdown:
        data.aiBreakdown ??
        null,

      // ================================================
      // RETENTION & COUPONS
      // ================================================

      retentionSummary:
        data.retentionSummary ??
        null,

      couponSummary:
        data.couponSummary ??
        null,

      // ================================================
      // ORIGINAL API DATA
      // ================================================

      raw: data,

      // ================================================
      // ERROR HANDLING
      // ================================================

      errors,

      hasErrors:
        Object.keys(errors).length > 0,

      allRequestsFailed:
        Object.keys(errors).length ===
        keys.length,

      fetchedAt:
        new Date().toISOString(),
    };
  },
};

// ==================================================
// EXPORT
// ==================================================

export default dashboardService;