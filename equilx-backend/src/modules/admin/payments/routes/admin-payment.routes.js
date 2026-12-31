const express = require("express");

const {
  requireAuth,
} = require(
  "../../../../middleware/auth.middleware"
);

const {
  requireSuperAdmin,
} = require(
  "../../../../middleware/role.middleware"
);

const adminPaymentController = require(
  "../controllers/admin-payment.controller"
);

const router = express.Router();

// ============================================
// SUPER ADMIN AUTHORIZATION
// ============================================

router.use(
  requireAuth,

  requireSuperAdmin
);

// ============================================
// PLATFORM PAYMENT LIST
// ============================================

router.get(
  "/",

  adminPaymentController.listPayments
);

// ============================================
// PLATFORM REFUND LIST
// ============================================

router.get(
  "/refunds",

  adminPaymentController.listRefunds
);

// ============================================
// REFUND DETAILS
// ============================================

router.get(
  "/refunds/:refundId",

  adminPaymentController.getRefundDetails
);

// ============================================
// PLATFORM INVOICE LIST
// ============================================

router.get(
  "/invoices",

  adminPaymentController.listInvoices
);

// ============================================
// INVOICE PDF DOWNLOAD
// ============================================

router.get(
  "/invoices/:invoiceId/download",

  adminPaymentController.downloadInvoice
);

// ============================================
// INVOICE DETAILS
// ============================================

router.get(
  "/invoices/:invoiceId",

  adminPaymentController.getInvoiceDetails
);

// ============================================
// PAYMENT DETAILS
// ============================================

router.get(
  "/:paymentId",

  adminPaymentController.getPaymentDetails
);

// ============================================
// EXPORT
// ============================================

module.exports = router;