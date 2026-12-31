const couponService = require(
  "../services/coupon.service"
);

const {
  idSchema,
  createCouponSchema,
  updateCouponSchema,
  couponStatusSchema,
  listCouponsSchema,
  listRedemptionsSchema,
} = require(
  "../validations/coupon.validation"
);

// ============================================
// RESPONSE HELPERS
// ============================================

function sendSuccess(
  res,
  message,
  data,
  status = 200
) {
  return res.status(status).json({
    success: true,
    message,
    data,
  });
}

function parseInput(schema, value) {
  const result = schema.safeParse(value);

  if (!result.success) {
    const error = new Error(
      "Invalid request parameters."
    );

    error.statusCode = 400;
    error.code = "VALIDATION_ERROR";
    error.isCouponError = true;

    error.details = result.error.issues.map(
      (issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })
    );

    throw error;
  }

  return result.data;
}

function handleError(error, res, next) {
  if (error.isCouponError) {
    return res.status(error.statusCode).json({
      success: false,

      error: {
        code: error.code,
        message: error.message,

        ...(error.details
          ? { details: error.details }
          : {}),
      },
    });
  }

  if (error.code === "P2002") {
    return res.status(409).json({
      success: false,

      error: {
        code: "COUPON_CODE_EXISTS",
        message: "This coupon code already exists.",
      },
    });
  }

  if (error.code === "P2034") {
    return res.status(409).json({
      success: false,

      error: {
        code: "COUPON_UPDATE_CONFLICT",
        message: "Coupon was modified concurrently. Please retry.",
      },
    });
  }

  return next(error);
}

// ============================================
// SUMMARY
// ============================================

async function getSummary(req, res, next) {
  try {
    const data =
      await couponService.getCouponSummary();

    return sendSuccess(
      res,
      "Coupon summary fetched successfully.",
      data
    );
  } catch (error) {
    return handleError(error, res, next);
  }
}

// ============================================
// LIST COUPONS
// ============================================

async function listCoupons(req, res, next) {
  try {
    const filters = parseInput(
      listCouponsSchema,
      req.query
    );

    const data =
      await couponService.listCoupons(filters);

    return sendSuccess(
      res,
      "Coupons fetched successfully.",
      data
    );
  } catch (error) {
    return handleError(error, res, next);
  }
}

// ============================================
// CREATE COUPON
// ============================================

async function createCoupon(req, res, next) {
  try {
    const input = parseInput(
      createCouponSchema,
      req.body
    );

    const data =
      await couponService.createCoupon(
        input,
        req.user.id
      );

    return sendSuccess(
      res,
      "Coupon created successfully.",
      data,
      201
    );
  } catch (error) {
    return handleError(error, res, next);
  }
}

// ============================================
// COUPON DETAILS
// ============================================

async function getCouponDetails(req, res, next) {
  try {
    const couponId = parseInput(
      idSchema,
      req.params.couponId
    );

    const data =
      await couponService.getCouponDetails(
        couponId
      );

    return sendSuccess(
      res,
      "Coupon fetched successfully.",
      data
    );
  } catch (error) {
    return handleError(error, res, next);
  }
}

// ============================================
// UPDATE COUPON
// ============================================

async function updateCoupon(req, res, next) {
  try {
    const couponId = parseInput(
      idSchema,
      req.params.couponId
    );

    const input = parseInput(
      updateCouponSchema,
      req.body
    );

    const data =
      await couponService.updateCoupon(
        couponId,
        input,
        req.user.id
      );

    return sendSuccess(
      res,
      "Coupon updated successfully.",
      data
    );
  } catch (error) {
    return handleError(error, res, next);
  }
}

// ============================================
// UPDATE COUPON STATUS
// ============================================

async function updateStatus(req, res, next) {
  try {
    const couponId = parseInput(
      idSchema,
      req.params.couponId
    );

    const input = parseInput(
      couponStatusSchema,
      req.body
    );

    const data =
      await couponService.updateCouponStatus(
        couponId,
        input.isActive,
        req.user.id
      );

    return sendSuccess(
      res,

      input.isActive
        ? "Coupon activated successfully."
        : "Coupon deactivated successfully.",

      data
    );
  } catch (error) {
    return handleError(error, res, next);
  }
}

// ============================================
// REDEMPTIONS
// ============================================

async function listRedemptions(req, res, next) {
  try {
    const couponId = parseInput(
      idSchema,
      req.params.couponId
    );

    const filters = parseInput(
      listRedemptionsSchema,
      req.query
    );

    const data =
      await couponService.listRedemptions(
        couponId,
        filters
      );

    return sendSuccess(
      res,
      "Coupon redemptions fetched successfully.",
      data
    );
  } catch (error) {
    return handleError(error, res, next);
  }
}

// ============================================
// EXPORTS
// ============================================

module.exports = {
  getSummary,
  listCoupons,
  createCoupon,
  getCouponDetails,
  updateCoupon,
  updateStatus,
  listRedemptions,
};