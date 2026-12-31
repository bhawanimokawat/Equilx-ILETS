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

const couponController = require(
  "../controllers/coupon.controller"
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
// SUMMARY
// ============================================

router.get(
  "/summary",
  couponController.getSummary
);

// ============================================
// LIST COUPONS
// ============================================

router.get(
  "/",
  couponController.listCoupons
);

// ============================================
// CREATE COUPON
// ============================================

router.post(
  "/",
  couponController.createCoupon
);

// ============================================
// COUPON REDEMPTION HISTORY
// ============================================

router.get(
  "/:couponId/redemptions",
  couponController.listRedemptions
);

// ============================================
// COUPON DETAILS
// ============================================

router.get(
  "/:couponId",
  couponController.getCouponDetails
);

// ============================================
// UPDATE COUPON
// ============================================

router.patch(
  "/:couponId",
  couponController.updateCoupon
);

// ============================================
// ACTIVATE / DEACTIVATE
// ============================================

router.patch(
  "/:couponId/status",
  couponController.updateStatus
);

module.exports = router;