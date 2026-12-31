const express = require("express");

const { requireAuth } = require("../../../middleware/auth.middleware");
const { requireInstituteAdminOnly } = require("../../memberships/middleware/membership.middleware");

const billingController = require("../controllers/institute-billing.controller");


const router = express.Router({ mergeParams: true });

// All institute billing routes require authentication.
router.use(requireAuth);

// Current subscription
router.get(
  "/subscription",
  requireInstituteAdminOnly,
  billingController.getCurrentSubscription
);

// Subscription history
router.get(
  "/subscription/history",
  requireInstituteAdminOnly,
  billingController.getSubscriptionHistory
);

// Create Razorpay payment order
router.post(
  "/payments/orders",
  billingController.createPaymentOrder
);

router.post(
  "/payments/verify",
  billingController.verifyPayment
);

// Invoice list
router.get(
  "/invoices",
  requireInstituteAdminOnly,
  billingController.getInvoices
);

// Invoice PDF download - keep before dynamic invoice ID route.
router.get(
  "/invoices/:invoiceId/download",
  requireInstituteAdminOnly,
  billingController.downloadInvoice
);

// Invoice details
router.get(
  "/invoices/:invoiceId",
  requireInstituteAdminOnly,
  billingController.getInvoiceById
);

module.exports = router;
