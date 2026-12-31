import api from "../../api/axiosInstance";

// ==============================================
// BASE URL
// ==============================================

const BASE_URL = "/admin/dashboard";

// ==============================================
// RESPONSE HELPER
// ==============================================

function readData(response) {
  const result = response?.data;

  if (result?.success !== true) {
    throw new Error(
      result?.error?.message ||
        result?.message ||
        "System monitoring request failed."
    );
  }

  if (result.data == null) {
    throw new Error(
      "Monitoring data is unavailable."
    );
  }

  return result.data;
}

// ==============================================
// SYSTEM HEALTH SERVICE
// ==============================================

const systemHealthService = {
  // ============================================
  // SYSTEM HEALTH
  // ============================================

  async getSystemHealth(options = {}) {
    const response = await api.get(
      `${BASE_URL}/system-health`,
      {
        signal: options.signal,
      }
    );

    return readData(response);
  },

  // ============================================
  // RESOURCE METRICS
  // ============================================

  async getResourceMetrics(options = {}) {
    const response = await api.get(
      `${BASE_URL}/resource-metrics`,
      {
        signal: options.signal,
      }
    );

    return readData(response);
  },

  // ============================================
  // BACKGROUND JOBS
  // ============================================

  async getBackgroundJobs(
    filters = {},
    options = {}
  ) {
    const params = {
      page: filters.page ?? 1,
      limit: filters.limit ?? 20,
    };

    const allowedFields = [
      "status",
      "jobType",
      "userId",
    ];

    allowedFields.forEach((field) => {
      const value = filters[field];

      if (
        value !== undefined &&
        value !== null &&
        String(value).trim() !== "" &&
        value !== "ALL"
      ) {
        params[field] = String(value).trim();
      }
    });

    const response = await api.get(
      `${BASE_URL}/background-jobs`,
      {
        params,
        signal: options.signal,
      }
    );

    const data = readData(response);

    if (
      !Array.isArray(data.items) ||
      !data.pagination
    ) {
      throw new Error(
        "Invalid background jobs response."
      );
    }

    return data;
  },

  // ============================================
  // BACKGROUND JOB DETAILS
  // ============================================

  async getBackgroundJobDetails(
    jobId,
    options = {}
  ) {
    if (!jobId) {
      throw new Error(
        "Background job ID is required."
      );
    }

    const response = await api.get(
      `${BASE_URL}/background-jobs/${encodeURIComponent(
        jobId
      )}`,
      {
        signal: options.signal,
      }
    );

    return readData(response);
  },

  // ============================================
  // SAFE WRITING JOB RECOVERY
  // ============================================

  async retryBackgroundJob(jobId) {
    if (!jobId) {
      throw new Error(
        "Background job ID is required."
      );
    }

    const response = await api.post(
      `${BASE_URL}/background-jobs/${encodeURIComponent(
        jobId
      )}/retry`,
      {}
    );

    return readData(response);
  },

  // ============================================
  // PARALLEL MONITORING REQUESTS
  // ============================================

  async getMonitoringData(
    filters = {},
    options = {}
  ) {
    const requests = {
      health:
        systemHealthService.getSystemHealth(
          options
        ),

      resources:
        systemHealthService.getResourceMetrics(
          options
        ),

      jobs:
        systemHealthService.getBackgroundJobs(
          filters,
          options
        ),
    };

    const keys = Object.keys(requests);

    const results = await Promise.allSettled(
      Object.values(requests)
    );

    const data = {};
    const errors = {};

    results.forEach((result, index) => {
      const key = keys[index];

      if (result.status === "fulfilled") {
        data[key] = result.value;
      } else {
        data[key] = null;

        errors[key] =
          result.reason?.message ||
          "Unable to load monitoring data.";
      }
    });

    return {
      ...data,

      errors,

      hasErrors:
        Object.keys(errors).length > 0,

      fetchedAt:
        new Date().toISOString(),
    };
  },
};

// ==============================================
// EXPORT
// ==============================================

export default systemHealthService;