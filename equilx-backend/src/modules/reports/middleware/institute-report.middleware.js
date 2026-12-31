const { prisma } = require("../../../config/database");

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function requireInstituteReportTrainer(req, res, next) {
  if (!UUID.test(req.params.instituteId || "") || !UUID.test(req.params.studentId || "")) {
    return res.status(400).json({ success: false, error: { code: "INVALID_REPORT_ID", message: "Valid institute and student IDs are required." } });
  }
  try {
    const membership = await prisma.instituteMembership.findFirst({
      where: {
        instituteId: req.params.instituteId,
        userId: req.user?.id,
        role: "TRAINER",
        status: "ACTIVE",
        institute: { status: "ACTIVE" },
        user: { isActive: true, emailVerifiedAt: { not: null } },
      },
      select: { id: true },
    });
    if (!membership) {
      return res.status(403).json({ success: false, error: { code: "INSTITUTE_ACCESS_DENIED", message: "You do not have trainer access to this institute." } });
    }
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = { requireInstituteReportTrainer };
