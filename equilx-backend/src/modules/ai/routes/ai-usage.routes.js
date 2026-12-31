const express = require("express");

const {
    requireAuth,
} = require("../../../middleware/auth.middleware");

const {
    getMyDailyAIUsage,
} = require("../controllers/ai-daily-usage.controller");

const router = express.Router();

// =====================================================
// AUTHENTICATED AI USAGE ROUTES
// =====================================================

router.use(requireAuth);

// GET /api/v1/ai/usage/daily

router.get(
    "/daily",
    getMyDailyAIUsage
);

module.exports = router;