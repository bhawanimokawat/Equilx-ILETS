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

const {
  getReports,
  getReportDetails,
} = require(
  "../controllers/student-report.controller"
);

const router = express.Router();

// ==================================================
// SUPER ADMIN AUTHORIZATION
// ==================================================

router.use(
  requireAuth,
  requireSuperAdmin
);

// ==================================================
// REPORT ROUTES
// ==================================================

router.get(
  "/",
  getReports
);

router.get(
  "/:studentId",
  getReportDetails
);

module.exports = router;