import api from "../../api/axiosInstance";

// ==================================================
// ADMIN BILLING BASE URL
// ==================================================

const ADMIN_BILLING_URL = "/admin/payments";

// ==================================================
// COMMON HELPERS
// ==================================================

const encodeId = (id) => {
  if (!id || typeof id !== "string") {
    throw new Error("A valid record ID is required.");
  }

  return encodeURIComponent(id);
};

const cleanParams = (params = {}) => {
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
};

const getRequestConfig = (
  params = {},
  options = {}
) => ({
  params: cleanParams(params),
  signal: options.signal,
});

// ==================================================
// IDEMPOTENCY KEY
// ==================================================

export const createRefundIdempotencyKey = () => {
  if (globalThis.crypto?.randomUUID) {
    return `refund-${globalThis.crypto.randomUUID()}`;
  }

  if (globalThis.crypto?.getRandomValues) {
    const bytes = new Uint8Array(16);

    globalThis.crypto.getRandomValues(bytes);

    const randomValue = Array.from(
      bytes,
      (byte) =>
        byte.toString(16).padStart(2, "0")
    ).join("");

    return `refund-${randomValue}`;
  }

  throw new Error(
    "Secure refund request generation is unavailable."
  );
};

// ==================================================
// PUBLIC PLANS
// ==================================================

export const listPublicPlans = async (
  params = {},
  options = {}
) => {
  const response = await api.get(
    "/plans",
    getRequestConfig(params, options)
  );

  return response.data;
};

export const getPublicPlanByCode = async (
  code,
  options = {}
) => {
  const response = await api.get(
    `/plans/${encodeId(code)}`,
    {
      signal: options.signal,
    }
  );

  return response.data;
};

// ==================================================
// ADMIN PLANS
// ==================================================

export const listAdminPlans = async (
  params = {},
  options = {}
) => {
  const response = await api.get(
    "/plans/admin",
    getRequestConfig(params, options)
  );

  return response.data;
};

export const getAdminPlanById = async (
  planId,
  options = {}
) => {
  const response = await api.get(
    `/plans/admin/${encodeId(planId)}`,
    {
      signal: options.signal,
    }
  );

  return response.data;
};

// ==================================================
// CREATE PLAN
// ==================================================

export const createPlan = async (payload) => {
  const response = await api.post(
    "/plans/admin",
    payload
  );

  return response.data;
};

// ==================================================
// UPDATE PLAN
// ==================================================

export const updatePlan = async (
  planId,
  payload
) => {
  const response = await api.patch(
    `/plans/admin/${encodeId(planId)}`,
    payload
  );

  return response.data;
};

// ==================================================
// UPDATE PLAN STATUS
// ==================================================

export const updatePlanStatus = async (
  planId,
  isActive
) => {
  const response = await api.patch(
    `/plans/admin/${encodeId(planId)}/status`,
    {
      isActive,
    }
  );

  return response.data;
};

// ==================================================
// CREATE PLAN VERSION
// ==================================================

export const createPlanVersion = async (
  planId,
  payload
) => {
  const response = await api.post(
    `/plans/admin/${encodeId(planId)}/versions`,
    payload
  );

  return response.data;
};

// ==================================================
// SUPER ADMIN PAYMENT HISTORY
// ==================================================

export const getPaymentHistory = async (
  params = {},
  options = {}
) => {
  const response = await api.get(
    ADMIN_BILLING_URL,
    getRequestConfig(
      {
        page: 1,
        limit: 20,
        ...params,
      },
      options
    )
  );

  return response.data;
};

// ==================================================
// SUPER ADMIN PAYMENT DETAILS
// ==================================================

export const getPaymentById = async (
  paymentId,
  options = {}
) => {
  const response = await api.get(
    `${ADMIN_BILLING_URL}/${encodeId(paymentId)}`,
    {
      signal: options.signal,
    }
  );

  return response.data;
};

// ==================================================
// CREATE FULL / PARTIAL REFUND
// ==================================================

export const createRefund = async (
  paymentId,
  payload = {},
  options = {}
) => {
  const body = {};

  // Optional refund amount.
  // Omitting amount lets the backend determine
  // the applicable full refund amount.

  if (
    payload.amount !== undefined &&
    payload.amount !== null &&
    payload.amount !== ""
  ) {
    const amount = Number(payload.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error(
        "Refund amount must be greater than zero."
      );
    }

    const amountInPaise = Math.round(amount * 100);

    if (
      !Number.isSafeInteger(amountInPaise) ||
      Math.abs(amount * 100 - amountInPaise) > 0.000001
    ) {
      throw new Error(
        "Refund amount must have a maximum of two decimal places."
      );
    }

    body.amount = amount;
  }

  // Refund reason.

  if (
    payload.reason !== undefined &&
    payload.reason !== null
  ) {
    const reason = String(
      payload.reason
    ).trim();

    if (reason.length < 3) {
      throw new Error(
        "Refund reason must contain at least 3 characters."
      );
    }

    if (reason.length > 500) {
      throw new Error(
        "Refund reason cannot exceed 500 characters."
      );
    }

    body.reason = reason;
  }

  // The same key must be reused when retrying
  // the same refund operation.

  const idempotencyKey =
    options.idempotencyKey;

  if (
    typeof idempotencyKey !== "string" ||
    idempotencyKey.length < 16 ||
    idempotencyKey.length > 128
  ) {
    throw new Error(
      "A valid refund idempotency key is required."
    );
  }

  // Existing verified Super Admin refund endpoint.

  const response = await api.post(
    `/payments/${encodeId(paymentId)}/refund`,
    body,
    {
      headers: {
        "Idempotency-Key": idempotencyKey,
      },
    }
  );

  return response.data;
};

// ==================================================
// SUPER ADMIN REFUND HISTORY
// ==================================================

export const getRefundHistory = async (
  params = {},
  options = {}
) => {
  const response = await api.get(
    `${ADMIN_BILLING_URL}/refunds`,
    getRequestConfig(
      {
        page: 1,
        limit: 20,
        ...params,
      },
      options
    )
  );

  return response.data;
};

// ==================================================
// SUPER ADMIN REFUND DETAILS
// ==================================================

export const getRefundById = async (
  refundId,
  options = {}
) => {
  const response = await api.get(
    `${ADMIN_BILLING_URL}/refunds/${encodeId(refundId)}`,
    {
      signal: options.signal,
    }
  );

  return response.data;
};

// ==================================================
// PAYMENT-SPECIFIC REFUNDS
// ==================================================

export const getPaymentRefunds = async (
  paymentId,
  params = {},
  options = {}
) => {
  return getRefundHistory(
    {
      ...params,
      paymentId: encodeId(paymentId),
    },
    options
  );
};

// ==================================================
// SUPER ADMIN INVOICE LIST
// ==================================================

export const getInvoices = async (
  params = {},
  options = {}
) => {
  const response = await api.get(
    `${ADMIN_BILLING_URL}/invoices`,
    getRequestConfig(
      {
        page: 1,
        limit: 20,
        ...params,
      },
      options
    )
  );

  return response.data;
};

// ==================================================
// SUPER ADMIN INVOICE DETAILS
// ==================================================

export const getInvoiceById = async (
  invoiceId,
  options = {}
) => {
  const response = await api.get(
    `${ADMIN_BILLING_URL}/invoices/${encodeId(invoiceId)}`,
    {
      signal: options.signal,
    }
  );

  return response.data;
};

// ==================================================
// PAYMENT-SPECIFIC INVOICES
// ==================================================

export const getPaymentInvoices = async (
  paymentId,
  params = {},
  options = {}
) => {
  return getInvoices(
    {
      ...params,
      paymentId: encodeId(paymentId),
    },
    options
  );
};

// ==================================================
// DOWNLOAD INVOICE PDF BLOB
// ==================================================

export const downloadInvoice = async (
  invoiceId,
  options = {}
) => {
  const response = await api.get(
    `${ADMIN_BILLING_URL}/invoices/${encodeId(invoiceId)}/download`,
    {
      responseType: "blob",
      signal: options.signal,

      headers: {
        Accept: "application/pdf",
      },
    }
  );

  const blob = response.data;

  if (!(blob instanceof Blob) || blob.size === 0) {
    throw new Error(
      "The invoice PDF is empty or unavailable."
    );
  }

  const contentType = String(
    response.headers?.["content-type"] ||
      blob.type ||
      ""
  ).toLowerCase();

  if (!contentType.includes("application/pdf")) {
    throw new Error(
      "The server did not return a valid PDF response."
    );
  }

  const signature = await blob.slice(0, 5).text();

  if (signature !== "%PDF-") {
    throw new Error(
      "The downloaded invoice is not a valid PDF."
    );
  }

  return blob;
};

// ==================================================
// SAFE PDF FILE NAME
// ==================================================

function getInvoiceFileName(invoiceNumber) {
  const name = String(
    invoiceNumber || "Equilx-Invoice"
  )
    .replace(/\.pdf$/i, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 150);

  return `${name || "Equilx-Invoice"}.pdf`;
}

// ==================================================
// SAVE INVOICE PDF TO DEVICE
// ==================================================

export const saveInvoicePdf = async (
  invoiceId,
  invoiceNumber,
  options = {}
) => {
  const blob = await downloadInvoice(
    invoiceId,
    options
  );

  const objectUrl = URL.createObjectURL(blob);

  const link = document.createElement("a");

  try {
    link.href = objectUrl;

    link.download = getInvoiceFileName(
      invoiceNumber
    );

    document.body.appendChild(link);

    link.click();
  } finally {
    link.remove();

    window.setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 30000);
  }
};

// ==================================================
// BILLING OVERVIEW
// ==================================================

export const getBillingOverview = async (
  options = {}
) => {
  const requests = {
    plans: listAdminPlans(
      {},
      options
    ),

    payments: getPaymentHistory(
      {
        page: 1,
        limit: 1,
      },
      options
    ),

    refunds: getRefundHistory(
      {
        page: 1,
        limit: 1,
      },
      options
    ),

    invoices: getInvoices(
      {
        page: 1,
        limit: 1,
      },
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

    if (
      result.status === "fulfilled" &&
      result.value?.success === true
    ) {
      data[key] = result.value.data;
    } else {
      data[key] = null;

      errors[key] =
        result.status === "rejected"
          ? result.reason?.message ||
            "Request failed."
          : result.value?.error?.message ||
            result.value?.message ||
            "Invalid server response.";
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
};