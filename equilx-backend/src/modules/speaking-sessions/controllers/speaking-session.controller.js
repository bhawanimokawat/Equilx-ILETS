const env = require("../../../config/env");
const service = require("../services/speaking-session.service");
const meetingProvider = require("../services/meeting-provider.service");

function sendError(res, error) {
  return res.status(error.statusCode || 500).json({
    success: false,
    message: error.statusCode ? error.message : "An unexpected error occurred.",
    code: error.code || "INTERNAL_SERVER_ERROR",
  });
}

async function list(req, res) {
  try {
    const data = await service.listSessions({ instituteId: req.params.instituteId, trainerUserId: req.user.id, ...req.validated.query });
    return res.status(200).json({ success: true, data });
  } catch (error) { return sendError(res, error); }
}

async function connections(req, res) {
  try {
    const data = await service.listConnections({ instituteId: req.params.instituteId, trainerUserId: req.user.id });
    return res.status(200).json({ success: true, data });
  } catch (error) { return sendError(res, error); }
}

async function authorizeProvider(req, res) {
  try {
    await service.assertTrainer({ instituteId: req.params.instituteId, trainerUserId: req.user.id });
    const authorizationUrl = meetingProvider.authorizationUrl({ instituteId: req.params.instituteId, userId: req.user.id, provider: req.params.provider });
    return res.status(200).json({ success: true, data: { authorizationUrl } });
  } catch (error) { return sendError(res, error); }
}

async function providerCallback(req, res) {
  const frontend = env.FRONTEND_URL.replace(/\/+$/, "");
  const provider = req.params.provider;
  if (req.query.error) {
    return res.redirect(`${frontend}/trainer/live-speaking?meetingConnection=error&provider=${encodeURIComponent(provider)}&reason=${encodeURIComponent(String(req.query.error).slice(0, 80))}`);
  }
  try {
    await meetingProvider.completeAuthorization({ provider, code: req.query.code, state: req.query.state });
    return res.redirect(`${frontend}/trainer/live-speaking?meetingConnection=connected&provider=${encodeURIComponent(provider)}`);
  } catch (error) {
    const reason = error.code || "CONNECTION_FAILED";
    return res.redirect(`${frontend}/trainer/live-speaking?meetingConnection=error&provider=${encodeURIComponent(provider)}&reason=${encodeURIComponent(reason)}`);
  }
}

function zoomCallback(req, res) {
  req.params.provider = "ZOOM";
  return providerCallback(req, res);
}

async function disconnectProvider(req, res) {
  try {
    await service.disconnectProvider({ instituteId: req.params.instituteId, trainerUserId: req.user.id, provider: req.params.provider });
    return res.status(200).json({ success: true, data: { disconnected: true } });
  } catch (error) { return sendError(res, error); }
}

async function create(req, res) {
  try {
    const data = await service.createSession({ instituteId: req.params.instituteId, trainerUserId: req.user.id, data: req.validated.body });
    return res.status(201).json({ success: true, data });
  } catch (error) { return sendError(res, error); }
}

async function update(req, res) {
  try {
    const data = await service.updateSession({ instituteId: req.params.instituteId, trainerUserId: req.user.id, sessionId: req.params.sessionId, data: req.validated.body });
    return res.status(200).json({ success: true, data });
  } catch (error) { return sendError(res, error); }
}

async function cancel(req, res) {
  try {
    const data = await service.cancelSession({ instituteId: req.params.instituteId, trainerUserId: req.user.id, sessionId: req.params.sessionId });
    return res.status(200).json({ success: true, data });
  } catch (error) { return sendError(res, error); }
}

async function score(req, res) {
  try {
    const data = await service.saveScore({ instituteId: req.params.instituteId, trainerUserId: req.user.id, sessionId: req.params.sessionId, data: req.validated.body });
    return res.status(200).json({ success: true, data });
  } catch (error) { return sendError(res, error); }
}

module.exports = { list, connections, authorizeProvider, providerCallback, zoomCallback, disconnectProvider, create, update, cancel, score };
