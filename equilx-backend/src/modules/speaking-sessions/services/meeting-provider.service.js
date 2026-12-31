const crypto = require("node:crypto");
const { OAuth2Client } = require("google-auth-library");
const jwt = require("jsonwebtoken");
const { prisma } = require("../../../config/database");

const GOOGLE_SCOPES = [
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/userinfo.email",
];

function serviceError(message, statusCode = 400, code = "MEETING_PROVIDER_ERROR") {
  return Object.assign(new Error(message), { statusCode, code });
}

function providerName(provider) {
  if (provider === "GOOGLE_MEET" || provider === "ZOOM") return provider;
  throw serviceError("Choose Google Meet or Zoom.", 400, "INVALID_MEETING_PROVIDER");
}

function providerConfig(provider) {
  const apiOrigin = (process.env.API_ORIGIN || "http://localhost:5000").replace(/\/+$/, "");
  const apiBase = apiOrigin.endsWith("/api/v1") ? apiOrigin : `${apiOrigin}/api/v1`;
  const config = providerName(provider) === "GOOGLE_MEET"
    ? {
        clientId: process.env.GOOGLE_CALENDAR_CLIENT_ID || process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CALENDAR_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET,
        redirectUri: process.env.GOOGLE_CALENDAR_REDIRECT_URI || process.env.GOOGLE_REDIRECT_URI || `${apiBase}/speaking-session-oauth/GOOGLE_MEET/callback`,
      }
    : {
        clientId: process.env.ZOOM_OAUTH_CLIENT_ID || process.env.ZOOM_CLIENT_ID,
        clientSecret: process.env.ZOOM_OAUTH_CLIENT_SECRET || process.env.ZOOM_CLIENT_SECRET,
        redirectUri: process.env.ZOOM_OAUTH_REDIRECT_URI || process.env.ZOOM_REDIRECT_URI || "http://localhost:5000/api/zoom/callback",
      };

  if (!config.clientId || !config.clientSecret || !config.redirectUri) {
    throw serviceError(
      `${provider === "GOOGLE_MEET" ? "Google Calendar" : "Zoom"} connection is not configured on the server.`,
      503,
      "MEETING_PROVIDER_NOT_CONFIGURED"
    );
  }
  return config;
}

function tokenKey() {
  const secret = process.env.ACCESS_TOKEN_SECRET;
  if (!secret) throw serviceError("Token encryption is not configured.", 503, "TOKEN_ENCRYPTION_NOT_CONFIGURED");
  return crypto.createHash("sha256").update(secret).digest();
}

function encryptToken(value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", tokenKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map((part) => part.toString("base64url")).join(".");
}

function decryptToken(value) {
  const [iv, tag, encrypted] = String(value).split(".").map((part) => Buffer.from(part, "base64url"));
  if (!iv || !tag || !encrypted) throw serviceError("Saved provider credentials are invalid. Reconnect the account.", 409, "INVALID_PROVIDER_CREDENTIALS");
  const decipher = crypto.createDecipheriv("aes-256-gcm", tokenKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}

function googleClient(provider = "GOOGLE_MEET") {
  const config = providerConfig(provider);
  return new OAuth2Client(config.clientId, config.clientSecret, config.redirectUri);
}

function makeState({ instituteId, userId, provider }) {
  return jwt.sign(
    { purpose: "trainer-meeting-connect", instituteId, userId, provider },
    process.env.ACCESS_TOKEN_SECRET,
    { expiresIn: "10m" }
  );
}

function authorizationUrl({ instituteId, userId, provider }) {
  const state = makeState({ instituteId, userId, provider });
  if (provider === "GOOGLE_MEET") {
    return googleClient().generateAuthUrl({
      access_type: "offline",
      prompt: "consent",
      include_granted_scopes: true,
      scope: GOOGLE_SCOPES,
      state,
    });
  }

  const config = providerConfig(provider);
  const url = new URL("https://zoom.us/oauth/authorize");
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("state", state);
  url.searchParams.set("scope", "meeting:write:meeting user:read:user");
  return url.toString();
}

async function fetchProviderJson(url, options = {}) {
  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw serviceError("Could not connect to the meeting provider. Try again.", 502, "MEETING_PROVIDER_UNAVAILABLE");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data.error?.message || data.message || data.reason || "Provider request failed.";
    throw serviceError(message, response.status >= 500 ? 502 : 400, "MEETING_PROVIDER_REQUEST_FAILED");
  }
  return data;
}

async function exchangeCode(provider, code) {
  if (provider === "GOOGLE_MEET") {
    const client = googleClient();
    const { tokens } = await client.getToken(code);
    if (!tokens.refresh_token) {
      throw serviceError("Google did not return offline access. Remove the app from your Google account and connect again.", 400, "GOOGLE_REFRESH_TOKEN_MISSING");
    }
    client.setCredentials(tokens);
    const profile = await fetchProviderJson("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    return { refreshToken: tokens.refresh_token, accountId: profile.id || null, email: profile.email || null };
  }

  const config = providerConfig(provider);
  const tokenData = await fetchProviderJson("https://zoom.us/oauth/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: config.redirectUri }),
  });
  const profile = await fetchProviderJson("https://api.zoom.us/v2/users/me", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });
  if (!tokenData.refresh_token) throw serviceError("Zoom did not return a refresh token.", 400, "ZOOM_REFRESH_TOKEN_MISSING");
  return { refreshToken: tokenData.refresh_token, accountId: profile.id || null, email: profile.email || null };
}

async function completeAuthorization({ provider, code, state }) {
  providerName(provider);
  let claims;
  try {
    claims = jwt.verify(state, process.env.ACCESS_TOKEN_SECRET);
  } catch {
    throw serviceError("This provider connection request expired. Try connecting again.", 400, "INVALID_OAUTH_STATE");
  }
  if (claims.purpose !== "trainer-meeting-connect" || claims.provider !== provider) {
    throw serviceError("Provider connection state did not match.", 400, "INVALID_OAUTH_STATE");
  }

  const membership = await prisma.instituteMembership.findFirst({
    where: {
      instituteId: claims.instituteId,
      userId: claims.userId,
      role: "TRAINER",
      status: "ACTIVE",
      institute: { status: "ACTIVE" },
    },
    select: { id: true },
  });
  if (!membership) throw serviceError("Trainer access to this institute has changed.", 403, "INSTITUTE_ACCESS_DENIED");

  const account = await exchangeCode(provider, code);
  const existing = await prisma.trainerMeetingConnection.findUnique({
    where: { instituteId_trainerUserId_provider: { instituteId: claims.instituteId, trainerUserId: claims.userId, provider } },
    select: { refreshTokenEncrypted: true },
  });
  const refreshTokenEncrypted = account.refreshToken
    ? encryptToken(account.refreshToken)
    : existing?.refreshTokenEncrypted;
  if (!refreshTokenEncrypted) throw serviceError("Provider authorization did not return a refresh token. Reconnect and grant offline access.", 400, "PROVIDER_REFRESH_TOKEN_MISSING");

  await prisma.trainerMeetingConnection.upsert({
    where: { instituteId_trainerUserId_provider: { instituteId: claims.instituteId, trainerUserId: claims.userId, provider } },
    create: { instituteId: claims.instituteId, trainerUserId: claims.userId, provider, providerAccountId: account.accountId, providerEmail: account.email, refreshTokenEncrypted },
    update: { providerAccountId: account.accountId, providerEmail: account.email, refreshTokenEncrypted },
  });
  return { instituteId: claims.instituteId, userId: claims.userId };
}

async function getConnection({ instituteId, trainerUserId, provider }) {
  const connection = await prisma.trainerMeetingConnection.findUnique({
    where: { instituteId_trainerUserId_provider: { instituteId, trainerUserId, provider } },
  });
  if (!connection) throw serviceError(`Connect your ${provider === "GOOGLE_MEET" ? "Google Calendar" : "Zoom"} account before booking this session.`, 409, "MEETING_PROVIDER_NOT_CONNECTED");
  return connection;
}

async function saveRotatedRefreshToken(connection, refreshToken) {
  if (!refreshToken) return;
  await prisma.trainerMeetingConnection.update({
    where: { id: connection.id },
    data: { refreshTokenEncrypted: encryptToken(refreshToken) },
  });
}

async function googleAccessToken(connection) {
  const client = googleClient();
  client.setCredentials({ refresh_token: decryptToken(connection.refreshTokenEncrypted) });
  let token;
  try {
    token = await client.getAccessToken();
  } catch {
    throw serviceError("Google Calendar access expired. Reconnect your Google account.", 401, "PROVIDER_REAUTH_REQUIRED");
  }
  if (client.credentials.refresh_token !== decryptToken(connection.refreshTokenEncrypted)) {
    await saveRotatedRefreshToken(connection, client.credentials.refresh_token);
  }
  if (!token?.token) throw serviceError("Could not refresh Google Calendar access. Reconnect your account.", 401, "PROVIDER_REAUTH_REQUIRED");
  return token.token;
}

async function zoomAccessToken(connection) {
  const config = providerConfig("ZOOM");
  const refreshToken = decryptToken(connection.refreshTokenEncrypted);
  const tokens = await fetchProviderJson("https://zoom.us/oauth/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refreshToken }),
  });
  await saveRotatedRefreshToken(connection, tokens.refresh_token);
  return tokens.access_token;
}

async function createMeeting({ connection, session, studentEmail, studentName }) {
  if (session.provider === "GOOGLE_MEET") {
    const accessToken = await googleAccessToken(connection);
    let calendarEvent = await fetchProviderJson(
      "https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1&sendUpdates=all",
      {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          summary: `IELTS Speaking Test — ${studentName}`,
          description: session.notes || "IELTS speaking practice session",
          start: { dateTime: session.scheduledStart.toISOString() },
          end: { dateTime: session.scheduledEnd.toISOString() },
          attendees: [{ email: studentEmail }],
          conferenceData: {
            createRequest: {
              requestId: crypto.randomUUID(),
              conferenceSolutionKey: { type: "hangoutsMeet" },
            },
          },
        }),
      }
    );
    let meetingLink = calendarEvent.conferenceData?.entryPoints?.find((item) => item.entryPointType === "video")?.uri || calendarEvent.hangoutLink;
    for (let attempt = 0; !meetingLink && attempt < 5; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      calendarEvent = await fetchProviderJson(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(calendarEvent.id)}?conferenceDataVersion=1`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      meetingLink = calendarEvent.conferenceData?.entryPoints?.find((item) => item.entryPointType === "video")?.uri || calendarEvent.hangoutLink;
    }
    if (!calendarEvent.id || !meetingLink) {
      if (calendarEvent.id) {
        await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(calendarEvent.id)}?sendUpdates=all`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${accessToken}` },
        }).catch(() => {});
      }
      throw serviceError("Google Calendar did not return a Meet link. Check that Meet is enabled for this account.", 502, "GOOGLE_MEET_LINK_MISSING");
    }
    return { providerMeetingId: calendarEvent.id, meetingLink };
  }

  const accessToken = await zoomAccessToken(connection);
  const meeting = await fetchProviderJson("https://api.zoom.us/v2/users/me/meetings", {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      topic: `IELTS Speaking Test — ${studentName}`,
      type: 2,
      start_time: session.scheduledStart.toISOString(),
      duration: Math.round((session.scheduledEnd - session.scheduledStart) / 60000),
      timezone: "UTC",
      agenda: session.notes || "IELTS speaking practice session",
      settings: { waiting_room: true },
    }),
  });
  if (!meeting.id || !meeting.join_url) throw serviceError("Zoom did not return a participant join link.", 502, "ZOOM_MEETING_LINK_MISSING");
  return { providerMeetingId: String(meeting.id), meetingLink: meeting.join_url };
}

async function updateMeeting({ connection, session, studentName }) {
  const duration = Math.round((session.scheduledEnd - session.scheduledStart) / 60000);
  if (session.provider === "GOOGLE_MEET") {
    const accessToken = await googleAccessToken(connection);
    return fetchProviderJson(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(session.providerMeetingId)}?conferenceDataVersion=1&sendUpdates=all`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ summary: `IELTS Speaking Test — ${studentName}`, description: session.notes || "IELTS speaking practice session", start: { dateTime: session.scheduledStart.toISOString() }, end: { dateTime: session.scheduledEnd.toISOString() } }),
    });
  }
  const accessToken = await zoomAccessToken(connection);
  const response = await fetch(`https://api.zoom.us/v2/meetings/${encodeURIComponent(session.providerMeetingId)}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ topic: `IELTS Speaking Test — ${studentName}`, start_time: session.scheduledStart.toISOString(), duration, agenda: session.notes || "IELTS speaking practice session" }),
  });
  if (!response.ok) {
    const details = await response.json().catch(() => ({}));
    throw serviceError(details.message || "Could not reschedule the Zoom meeting.", response.status >= 500 ? 502 : 400, "MEETING_PROVIDER_UPDATE_FAILED");
  }
  return { ok: true };
}

async function deleteMeeting(connection, session) {
  if (!session.providerMeetingId || !session.provider) return;
  const accessToken = session.provider === "GOOGLE_MEET"
    ? await googleAccessToken(connection)
    : await zoomAccessToken(connection);
  const url = session.provider === "GOOGLE_MEET"
    ? `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(session.providerMeetingId)}?sendUpdates=all`
    : `https://api.zoom.us/v2/meetings/${encodeURIComponent(session.providerMeetingId)}`;
  const response = await fetch(url, { method: "DELETE", headers: { Authorization: `Bearer ${accessToken}` } });
  if (!response.ok && response.status !== 404) {
    const details = await response.json().catch(() => ({}));
    throw serviceError(details.message || "Could not cancel the meeting with its provider.", response.status >= 500 ? 502 : 400, "MEETING_PROVIDER_CANCEL_FAILED");
  }
}

module.exports = {
  providerName,
  providerConfig,
  authorizationUrl,
  completeAuthorization,
  getConnection,
  createMeeting,
  updateMeeting,
  deleteMeeting,
  serviceError,
};
