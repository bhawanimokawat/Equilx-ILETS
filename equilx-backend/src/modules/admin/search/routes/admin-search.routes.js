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
  getGlobalSearch,
} = require(
  "../controllers/admin-search.controller"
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
// GLOBAL SEARCH ROUTE
// ==================================================

router.get(
  "/",
  getGlobalSearch
);

module.exports = router;