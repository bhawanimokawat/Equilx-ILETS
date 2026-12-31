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

const retentionController = require(
  "../controllers/retention.controller"
);

const managementController = require(
  "../controllers/retention-management.controller"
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
// RETENTION SUMMARY
// ============================================

router.get(
  "/summary",
  retentionController.getSummary
);

// ============================================
// RETENTION JOBS
// ============================================

router.get(
  "/jobs",
  retentionController.listJobs
);

router.get(
  "/jobs/:jobId",
  retentionController.getJobDetails
);

// ============================================
// RETENTION HOLDS — READ
// ============================================

router.get(
  "/holds",
  retentionController.listHolds
);

router.get(
  "/holds/:holdId",
  managementController.getHoldDetails
);

// ============================================
// RETENTION HOLDS — MANAGEMENT
// ============================================

router.post(
  "/holds",
  managementController.createHold
);

router.patch(
  "/holds/:holdId/release",
  managementController.releaseHold
);

// ============================================
// DELETION REQUESTS — READ
// ============================================

router.get(
  "/deletion-requests",
  retentionController.listDeletionRequests
);

router.get(
  "/deletion-requests/:requestId",
  retentionController.getDeletionRequestDetails
);

// ============================================
// DELETION REQUESTS — MANAGEMENT
// ============================================

router.post(
  "/deletion-requests",
  managementController.createDeletionRequest
);

router.patch(
  "/deletion-requests/:requestId/verify",
  managementController.verifyDeletionRequest
);

router.patch(
  "/deletion-requests/:requestId/approve",
  managementController.approveDeletionRequest
);

router.patch(
  "/deletion-requests/:requestId/reject",
  managementController.rejectDeletionRequest
);

router.patch(
  "/deletion-requests/:requestId/cancel",
  managementController.cancelDeletionRequest
);

module.exports = router;