import axiosInstance from "../../api/axiosInstance";

const BASE_URL = (instituteId) =>
  `/institutes/${instituteId}/billing`;

const instituteBillingService = {
  // Get current institute subscription
  getCurrentSubscription(instituteId) {
    return axiosInstance.get(
      `${BASE_URL(instituteId)}/subscription`
    );
  },

  // Get subscription history
  getSubscriptionHistory(instituteId, params = {}) {
    return axiosInstance.get(
      `${BASE_URL(instituteId)}/subscription/history`,
      { params }
    );
  },

  // Create Razorpay payment order
  createPaymentOrder(instituteId, planVersionId, idempotencyKey, buyerName) {
    return axiosInstance.post(
      instituteId
        ? `${BASE_URL(instituteId)}/payments/orders`
        : "/institutes/checkout/billing/payments/orders",
      { planVersionId, ...(buyerName ? { buyerName } : {}) },
      {
        headers: {
          "Idempotency-Key": idempotencyKey,
        },
      }
    );
  },

  // Verify a Razorpay checkout response for this institute's subscription.
  verifyPayment(instituteId, paymentDetails) {
    return axiosInstance.post(
      instituteId
        ? `${BASE_URL(instituteId)}/payments/verify`
        : "/institutes/checkout/billing/payments/verify",
      paymentDetails
    );
  },

  // Get institute invoices
  getInvoices(instituteId, params = {}) {
    return axiosInstance.get(
      `${BASE_URL(instituteId)}/invoices`,
      { params }
    );
  },

  // Get invoice details
  getInvoiceById(instituteId, invoiceId) {
    return axiosInstance.get(
      `${BASE_URL(instituteId)}/invoices/${invoiceId}`
    );
  },

  // Download invoice PDF
  downloadInvoice(instituteId, invoiceId) {
    return axiosInstance.get(
      `${BASE_URL(instituteId)}/invoices/${invoiceId}/download`,
      {
        responseType: "blob",
      }
    );
  },
};

export default instituteBillingService;
