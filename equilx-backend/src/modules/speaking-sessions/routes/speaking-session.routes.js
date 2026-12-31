const express = require("express");
const { z } = require("zod");
const { requireAuth } = require("../../../middleware/auth.middleware");
const controller = require("../controllers/speaking-session.controller");
const { validate } = require("../../../middleware/validate.middleware");
const schemas = require("../validations/speaking-session.validation");

const router = express.Router();

// OAuth providers return to this signed-state callback without the app access token.
router.get("/speaking-session-oauth/:provider/callback", controller.providerCallback);

router.use(requireAuth);

router.get("/institutes/:instituteId/speaking-sessions", validate(z.object({ params: schemas.idParams, query: schemas.listQuery })), controller.list);
router.get("/institutes/:instituteId/speaking-sessions/connections", validate(z.object({ params: schemas.idParams })), controller.connections);
router.post("/institutes/:instituteId/speaking-sessions/connections/:provider/authorize", validate(z.object({ params: schemas.providerParams })), controller.authorizeProvider);
router.delete("/institutes/:instituteId/speaking-sessions/connections/:provider", validate(z.object({ params: schemas.providerParams })), controller.disconnectProvider);
router.post("/institutes/:instituteId/speaking-sessions", validate(z.object({ params: schemas.idParams, body: schemas.sessionBody })), controller.create);
router.patch("/institutes/:instituteId/speaking-sessions/:sessionId", validate(z.object({ params: schemas.sessionParams, body: schemas.sessionBody })), controller.update);
router.patch("/institutes/:instituteId/speaking-sessions/:sessionId/score", validate(z.object({ params: schemas.sessionParams, body: schemas.scoreBody })), controller.score);
router.delete("/institutes/:instituteId/speaking-sessions/:sessionId", validate(z.object({ params: schemas.sessionParams })), controller.cancel);

module.exports = router;
