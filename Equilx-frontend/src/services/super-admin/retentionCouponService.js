import api from "../../api/axiosInstance";

// ==================================================
// VERIFIED BACKEND ROUTES
// ==================================================

const RETENTION_URL = "/admin/retention";

const COUPON_URL = "/admin/coupons";

// ==================================================
// COMMON HELPERS
// ==================================================

function encodeId(id) {
  if (
    typeof id !== "string" ||
    !id.trim()
  ) {
    throw new Error(
      "A valid record ID is required."
    );
  }

  return encodeURIComponent(id.trim());
}

function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) =>
        value !== undefined &&
        value !== null &&
        value !== "" &&
        value !== "ALL" &&
        value !== "all"
    )
  );
}

function readData(response) {
  const result = response?.data;

  if (result?.success !== true) {
    throw new Error(
      result?.error?.message ||
      result?.message ||
      "Unable to complete the request."
    );
  }

  return result.data;
}

function listParams(
  filters = {},
  allowedFields = []
) {
  const params = {
    page: filters.page ?? 1,

    limit: filters.limit ?? 20,
  };

  for (const field of allowedFields) {
    params[field] = filters[field];
  }

  return cleanParams(params);
}

async function getData(
  url,
  params = {},
  options = {}
) {
  const response = await api.get(
    url,
    {
      params: cleanParams(params),

      signal: options.signal,
    }
  );

  return readData(response);
}

async function postData(url, payload) {
  const response = await api.post(
    url,
    payload
  );

  return readData(response);
}

async function patchData(url, payload) {
  const response = await api.patch(
    url,
    payload
  );

  return readData(response);
}

// ==================================================
// RETENTION SUMMARY
// ==================================================

export async function getRetentionSummary(
  options = {}
) {
  return getData(
    `${RETENTION_URL}/summary`,
    {},
    options
  );
}

// ==================================================
// RETENTION JOBS
// ==================================================

export async function getRetentionJobs(
  filters = {},
  options = {}
) {
  return getData(
    `${RETENTION_URL}/jobs`,

    listParams(filters, [
      "status",
      "jobType",
    ]),

    options
  );
}

// ==================================================
// RETENTION JOB DETAILS
// ==================================================

export async function getRetentionJobDetails(
  jobId,
  options = {}
) {
  return getData(
    `${RETENTION_URL}/jobs/${encodeId(jobId)}`,
    {},
    options
  );
}

// ==================================================
// LEGAL HOLDS
// ==================================================

export async function getRetentionHolds(
  filters = {},
  options = {}
) {
  return getData(
    `${RETENTION_URL}/holds`,

    listParams(filters, [
      "scope",
      "status",
    ]),

    options
  );
}

// ==================================================
// HOLD DETAILS
// ==================================================

export async function getRetentionHoldDetails(
  holdId,
  options = {}
) {
  return getData(
    `${RETENTION_URL}/holds/${encodeId(holdId)}`,
    {},
    options
  );
}

// ==================================================
// CREATE LEGAL HOLD
// ==================================================

export async function createRetentionHold(
  payload
) {
  return postData(
    `${RETENTION_URL}/holds`,
    payload
  );
}

// ==================================================
// RELEASE LEGAL HOLD
// ==================================================

export async function releaseRetentionHold(
  holdId,
  reasonCode
) {
  return patchData(
    `${RETENTION_URL}/holds/${encodeId(holdId)}/release`,

    {
      reasonCode,
    }
  );
}

// ==================================================
// DELETION REQUESTS
// ==================================================

export async function getDeletionRequests(
  filters = {},
  options = {}
) {
  return getData(
    `${RETENTION_URL}/deletion-requests`,

    listParams(filters, [
      "status",
      "targetType",
    ]),

    options
  );
}

// ==================================================
// DELETION REQUEST DETAILS
// ==================================================

export async function getDeletionRequestDetails(
  requestId,
  options = {}
) {
  return getData(
    `${RETENTION_URL}/deletion-requests/${encodeId(requestId)}`,
    {},
    options
  );
}

// ==================================================
// CREATE DELETION REQUEST
// ==================================================

export async function createDeletionRequest(
  payload
) {
  return postData(
    `${RETENTION_URL}/deletion-requests`,
    payload
  );
}

// ==================================================
// VERIFY DELETION REQUEST
// ==================================================

export async function verifyDeletionRequest(
  requestId,
  verificationReference,
  confirmed
) {
  if (confirmed !== true) {
    throw new Error(
      "Identity verification must be explicitly confirmed."
    );
  }

  return patchData(
    `${RETENTION_URL}/deletion-requests/${encodeId(requestId)}/verify`,

    {
      verificationReference,

      confirmed,
    }
  );
}

// ==================================================
// APPROVE DELETION REQUEST
// ==================================================

export async function approveDeletionRequest(
  requestId,
  payload
) {
  return patchData(
    `${RETENTION_URL}/deletion-requests/${encodeId(requestId)}/approve`,

    {
      reasonCode: payload.reasonCode,

      scheduledFor: payload.scheduledFor,
    }
  );
}

// ==================================================
// REJECT DELETION REQUEST
// ==================================================

export async function rejectDeletionRequest(
  requestId,
  reasonCode
) {
  return patchData(
    `${RETENTION_URL}/deletion-requests/${encodeId(requestId)}/reject`,

    {
      reasonCode,
    }
  );
}

// ==================================================
// CANCEL DELETION REQUEST
// ==================================================

export async function cancelDeletionRequest(
  requestId,
  reasonCode
) {
  return patchData(
    `${RETENTION_URL}/deletion-requests/${encodeId(requestId)}/cancel`,

    {
      reasonCode,
    }
  );
}

// ==================================================
// COUPON SUMMARY
// ==================================================

export async function getCouponSummary(
  options = {}
) {
  return getData(
    `${COUPON_URL}/summary`,
    {},
    options
  );
}

// ==================================================
// COUPON LIST
// ==================================================

export async function getCoupons(
  filters = {},
  options = {}
) {
  return getData(
    COUPON_URL,

    listParams(filters, [
      "search",
      "status",
      "discountType",
      "ownerType",
    ]),

    options
  );
}

// ==================================================
// COUPON DETAILS
// ==================================================

export async function getCouponDetails(
  couponId,
  options = {}
) {
  return getData(
    `${COUPON_URL}/${encodeId(couponId)}`,
    {},
    options
  );
}

// ==================================================
// CREATE COUPON
// ==================================================

export async function createCoupon(
  payload
) {
  return postData(
    COUPON_URL,
    payload
  );
}

// ==================================================
// UPDATE COUPON
// ==================================================

export async function updateCoupon(
  couponId,
  payload
) {
  return patchData(
    `${COUPON_URL}/${encodeId(couponId)}`,
    payload
  );
}

// ==================================================
// ACTIVATE / DEACTIVATE COUPON
// ==================================================

export async function updateCouponStatus(
  couponId,
  isActive
) {
  if (typeof isActive !== "boolean") {
    throw new Error(
      "Coupon status must be a boolean."
    );
  }

  return patchData(
    `${COUPON_URL}/${encodeId(couponId)}/status`,

    {
      isActive,
    }
  );
}

// ==================================================
// COUPON REDEMPTION HISTORY
// ==================================================

export async function getCouponRedemptions(
  couponId,
  filters = {},
  options = {}
) {
  return getData(
    `${COUPON_URL}/${encodeId(couponId)}/redemptions`,

    listParams(filters, [
      "status",
    ]),

    options
  );
}

// ==================================================
// COMBINED DASHBOARD OVERVIEW
// ==================================================

export async function getRetentionCouponOverview(
  options = {}
) {
  const requests = {
    retention:
      getRetentionSummary(options),

    coupons:
      getCouponSummary(options),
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
        "Unable to load data.";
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
}

// ==================================================
// DEFAULT EXPORT
// ==================================================

const retentionCouponService = {
  getRetentionSummary,

  getRetentionJobs,

  getRetentionJobDetails,

  getRetentionHolds,

  getRetentionHoldDetails,

  createRetentionHold,

  releaseRetentionHold,

  getDeletionRequests,

  getDeletionRequestDetails,

  createDeletionRequest,

  verifyDeletionRequest,

  approveDeletionRequest,

  rejectDeletionRequest,

  cancelDeletionRequest,

  getCouponSummary,

  getCoupons,

  getCouponDetails,

  createCoupon,

  updateCoupon,

  updateCouponStatus,

  getCouponRedemptions,

  getRetentionCouponOverview,
};

export default retentionCouponService;