const reportService = require("../services/institute-report.service");

async function getAnalytics(req, res, next) {
  try {
    const data = await reportService.getAnalytics({
      instituteId: req.params.instituteId,
      userId: req.user.id,
      period: req.query.period,
    });

    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

async function getTrainerStudentReport(req, res, next) {
  try {
    const data = await reportService.getTrainerStudentReport({
      instituteId: req.params.instituteId,
      trainerUserId: req.user.id,
      studentId: req.params.studentId,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

module.exports = { getAnalytics, getTrainerStudentReport };
