const express = require("express");
const { requireAuth } = require("../../../middleware/auth.middleware");
const reportController = require("../controllers/institute-report.controller");
const { requireInstituteReportTrainer } = require("../middleware/institute-report.middleware");

const router = express.Router({ mergeParams: true });

router.use(requireAuth);
router.get("/analytics", reportController.getAnalytics);
router.get("/students/:studentId", requireInstituteReportTrainer, reportController.getTrainerStudentReport);

module.exports = router;
