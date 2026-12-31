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

const dashboardController = require(
  "../controllers/dashboard.controller"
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
// DASHBOARD ROUTES
// ============================================

router.get(
  "/summary",
  dashboardController.getSummary
);

// ============================================
// PLATFORM GROWTH ANALYTICS
// ============================================

router.get(
  "/growth",
  dashboardController.getGrowth
);

// ============================================
// REVENUE AND PLAN DISTRIBUTION
// ============================================

router.get(
  "/revenue",
  dashboardController.getRevenue
);

// ============================================
// AUDIT LOG MANAGEMENT
// ============================================

// List administrative audit events.

router.get(
  "/audit-logs",
  dashboardController.listAuditLogs
);

// Export must be registered before :logId.

router.get(
  "/audit-logs/export",
  dashboardController.downloadAuditLogs
);

// Fetch individual audit log details.

router.get(
  "/audit-logs/:logId",
  dashboardController.getAuditLogDetails
);


// ============================================
// RECENT ACTIVITIES
// ============================================

router.get(
  "/recent-activities",
  dashboardController.getRecentActivities
);

// ============================================
// SECURITY EVENTS
// ============================================

router.get(
  "/security-events",
  dashboardController.listSecurityEvents
);

router.get(
  "/security-events/:eventId",
  dashboardController.getSecurityEventDetails
);

// ============================================
// PENDING REVIEWS
// ============================================

router.get(
  "/pending-reviews",
  dashboardController.getPendingReviews
);

// ============================================
// SYSTEM HEALTH
// ============================================

router.get(
  "/system-health",
  dashboardController.getSystemHealth
);

// ============================================
// RESOURCE MONITORING
// ============================================

router.get(
  "/resource-metrics",
  dashboardController.getResourceMetrics
);

// ============================================
// BACKGROUND JOB MONITORING
// ============================================

router.get(
  "/background-jobs",
  dashboardController.listBackgroundJobs
);

router.get(
  "/background-jobs/:jobId",
  dashboardController.getBackgroundJobDetails
);


// ============================================
// SAFE BACKGROUND JOB RETRY
// ============================================

router.post(
  "/background-jobs/:jobId/retry",
  dashboardController.retryBackgroundJob
);

// ============================================
// CAMBRIDGE CONTENT STATISTICS
// ============================================

router.get(
  "/cambridge-statistics",
  dashboardController.getCambridgeStatistics
);
module.exports = router;