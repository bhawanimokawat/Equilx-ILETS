const { z } = require("zod");

const {
  listStudentReports,
  getStudentReport,
} = require("../services/student-report.service");

// ==================================================
// VALIDATION
// ==================================================

const listQuerySchema = z.object({
  page: z.coerce
    .number()
    .int()
    .min(1)
    .max(10000)
    .default(1),

  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(50)
    .default(20),

  search: z.string()
    .trim()
    .max(100)
    .optional(),

  status: z.enum([
    "ALL",
    "ACTIVE",
    "INACTIVE",
  ]).default("ALL"),
}).strict();

const studentParamsSchema = z.object({
  studentId: z.string().uuid(),
});

// ==================================================
// VALIDATION ERROR
// ==================================================

function validationError(res, error) {
  return res.status(400).json({
    success: false,

    error: {
      code: "VALIDATION_ERROR",

      message:
        "Invalid student report request.",

      details: error.issues.map(
        issue => ({
          path: issue.path.join("."),

          message: issue.message,
        })
      ),
    },
  });
}

// ==================================================
// LIST REPORTS
// ==================================================

async function getReports(req, res, next) {
  const parsed = listQuerySchema.safeParse(
    req.query
  );

  res.setHeader(
    "Cache-Control",
    "no-store"
  );

  if (!parsed.success) {
    return validationError(
      res,
      parsed.error
    );
  }

  try {
    const data = await listStudentReports(
      parsed.data
    );

    return res.status(200).json({
      success: true,

      message:
        "Student reports fetched successfully.",

      data,
    });

  } catch (error) {
    return next(error);
  }
}

// ==================================================
// STUDENT REPORT DETAILS
// ==================================================

async function getReportDetails(
  req,
  res,
  next
) {
  res.setHeader(
    "Cache-Control",
    "no-store"
  );

  const parsed =
    studentParamsSchema.safeParse(
      req.params
    );

  if (!parsed.success) {
    return validationError(
      res,
      parsed.error
    );
  }

  try {
    const data = await getStudentReport(
      parsed.data
    );

    return res.status(200).json({
      success: true,

      message:
        "Student report fetched successfully.",

      data,
    });

  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getReports,

  getReportDetails,
};