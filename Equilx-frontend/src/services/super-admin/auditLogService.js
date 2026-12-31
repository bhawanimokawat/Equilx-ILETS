import api from "../../api/axiosInstance";

// ==================================================
// BASE API
// ==================================================

const BASE_URL = "/admin/dashboard/audit-logs";

// ==================================================
// RESPONSE HELPER
// ==================================================

function readData(response) {
  const result = response?.data;

  if (result?.success !== true) {
    throw new Error(
      result?.error?.message ||
        result?.message ||
        "Audit log request failed."
    );
  }

  if (result.data == null) {
    throw new Error("Audit log data is unavailable.");
  }

  return result.data;
}

// ==================================================
// FILTER BUILDER
// ==================================================

function buildFilters(filters = {}) {
  const params = {};

  const allowedFields = [
    "search",
    "action",
    "resourceType",
    "actorId",
    "instituteId",
    "from",
    "to",
  ];

  allowedFields.forEach((field) => {
    const value = filters[field];

    if (
      value !== undefined &&
      value !== null &&
      String(value).trim() !== "" &&
      value !== "All"
    ) {
      params[field] = String(value).trim();
    }
  });

  return params;
}

// ==================================================
// AUDIT LOG SERVICE
// ==================================================

const auditLogService = {
  // ================================================
  // GET ALL AUDIT LOGS
  // ================================================

  async getAuditLogs(filters = {}, options = {}) {
    const params = {
      ...buildFilters(filters),

      page: filters.page ?? 1,

      limit: filters.limit ?? 20,
    };

    const response = await api.get(BASE_URL, {
      params,
      signal: options.signal,
    });

    const data = readData(response);

    if (
      !Array.isArray(data.items) ||
      !data.pagination
    ) {
      throw new Error(
        "Invalid audit logs response."
      );
    }

    return data;
  },

  // ================================================
  // GET SINGLE AUDIT LOG DETAILS
  // ================================================

  async getAuditLogDetails(logId, options = {}) {
    if (!logId) {
      throw new Error("Audit log ID is required.");
    }

    const response = await api.get(
      `${BASE_URL}/${encodeURIComponent(logId)}`,
      {
        signal: options.signal,
      }
    );

    return readData(response);
  },

  // ================================================
  // EXPORT FILTERED AUDIT LOGS
  // ================================================

  async exportAuditLogs(filters = {}) {
    const response = await api.get(
      `${BASE_URL}/export`,
      {
        params: buildFilters(filters),

        responseType: "blob",

        timeout: 60000,
      }
    );

    if (!(response.data instanceof Blob)) {
      throw new Error("Invalid CSV response.");
    }

    const blob = response.data;

    const contentType =
      response.headers?.["content-type"] ||
      blob.type ||
      "";

    if (contentType.includes("application/json")) {
      const result = JSON.parse(await blob.text());

      throw new Error(
        result?.error?.message ||
          result?.message ||
          "CSV export failed."
      );
    }

    return blob;
  },

  // ================================================
  // DOWNLOAD CSV
  // ================================================

  async downloadAuditLogs(filters = {}) {
    const blob =
      await auditLogService.exportAuditLogs(
        filters
      );

    const url = URL.createObjectURL(blob);

    const link =
      document.createElement("a");

    const date =
      new Date().toISOString().slice(0, 10);

    link.href = url;

    link.download =
      `equilx-audit-logs-${date}.csv`;

    document.body.appendChild(link);

    link.click();

    link.remove();

    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  },
};

// ==================================================
// EXPORTS
// ==================================================

export default auditLogService;