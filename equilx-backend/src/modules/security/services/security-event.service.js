const { prisma } = require("../../../config/database");

const {
  notifySuperAdmins,
} = require(
  "../../notifications/services/notification-publisher.service"
);

// ============================================
// SUPPORTED SECURITY EVENTS
// ============================================

const EVENT_TYPES = new Set([
  "LOGIN_SUCCESS",
  "LOGIN_FAILURE",
  "LOGOUT",
  "TWO_FACTOR_FAILURE",
  "PASSWORD_CHANGED",
  "PASSWORD_RESET",
  "TOKEN_REVOKED",
  "ACCESS_DENIED",
  "SUSPICIOUS_ACTIVITY",
  "ACCOUNT_LOCKED",
  "ACCOUNT_UNLOCKED",
]);

const SEVERITY_LEVELS = new Set([
  "INFO",
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
]);

// ============================================
// SAFE FIELD HELPERS
// ============================================

function normalizeUUID(value) {
  if (typeof value !== "string") {
    return null;
  }

  const pattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  return pattern.test(value)
    ? value
    : null;
}

function normalizeText(value, maxLength) {
  if (typeof value !== "string") {
    return null;
  }

  const text = value
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim();

  return text
    ? text.slice(0, maxLength)
    : null;
}

// ============================================
// SECURITY NOTIFICATION
// ============================================

async function publishSecurityNotification({
  eventId,
  type,
  severity,
}) {
  const shouldNotify =
    severity === "HIGH" ||
    severity === "CRITICAL" ||
    type === "SUSPICIOUS_ACTIVITY" ||
    type === "ACCOUNT_LOCKED";

  if (!shouldNotify) {
    return;
  }

  let title = "Security Alert";

  if (severity === "CRITICAL") {
    title = "Critical Security Alert";
  } else if (type === "ACCOUNT_LOCKED") {
    title = "User Account Locked";
  } else if (type === "SUSPICIOUS_ACTIVITY") {
    title = "Suspicious Activity Detected";
  } else if (severity === "HIGH") {
    title = "High Priority Security Alert";
  }

  try {
    const result = await notifySuperAdmins({
      type: "SYSTEM",

      title,

      body:
        `A ${severity.toLowerCase()} severity ` +
        `security event has been recorded: ` +
        `${type.replace(/_/g, " ")}. ` +
        `Review Security Events for details.`,

      resourceType: "SECURITY_EVENT",

resourceId: eventId,

sendEmail: severity === "CRITICAL" || type === "SUSPICIOUS_ACTIVITY" || type === "ACCOUNT_LOCKED",

deduplication: {
  eventType: "SECURITY_EVENT",

  eventId,
},
    });

    if (result.failedCount > 0) {
      console.error(
        "[SECURITY_NOTIFICATION] Partial delivery failure",
        {
          eventId,
          failedCount: result.failedCount,
        }
      );
    }
  } catch (error) {
    // Notification failure must never interrupt
    // authentication or security event recording.

    console.error(
      "[SECURITY_NOTIFICATION] Publishing failed",
      {
        eventId,
        code: normalizeText(error?.code, 50),
      }
    );
  }
}

// ============================================
// RECORD SECURITY EVENT
// ============================================

async function recordSecurityEvent({
  req,
  type,
  severity = "INFO",
  success = false,
  userId = null,
  instituteId = null,
  reason = null,
  method = null,
}) {
  try {
    if (!EVENT_TYPES.has(type)) {
      throw new Error(
        "Unsupported security event type."
      );
    }

    if (!SEVERITY_LEVELS.has(severity)) {
      throw new Error(
        "Unsupported security severity."
      );
    }

    if (typeof success !== "boolean") {
      throw new Error(
        "Invalid security event outcome."
      );
    }

    const details = {};

    // Only application-defined reason codes.
    // Never pass request bodies or credentials.

    if (
      typeof reason === "string" &&
      /^[A-Z0-9_]{1,100}$/.test(reason)
    ) {
      details.reason = reason;
    }

    if (
      ["PASSWORD", "EMAIL_OTP", "GOOGLE"]
        .includes(method)
    ) {
      details.method = method;
    }

    const securityEvent =
      await prisma.securityEvent.create({
        data: {
          type,

          severity,

          success,

          userId: normalizeUUID(userId),

          instituteId:
            normalizeUUID(instituteId),

          ipAddress: normalizeText(
            req?.ip ||
              req?.socket?.remoteAddress,
            128
          ),

          userAgent: normalizeText(
            req?.headers?.["user-agent"],
            512
          ),

          requestId: normalizeText(
            req?.requestId || req?.id,
            128
          ),

          ...(Object.keys(details).length > 0
            ? { details }
            : {}),
        },

        select: {
          id: true,
        },
      });

    // Publish only after the security event
    // has been successfully stored.

    await publishSecurityNotification({
      eventId: securityEvent.id,
      type,
      severity,
    });

    return true;
  } catch (error) {
    // Security logging failure must not break
    // an existing authentication response.

    console.error(
      "[SECURITY_EVENT] Recording failed",
      {
        type: EVENT_TYPES.has(type)
          ? type
          : "UNKNOWN",

        code: normalizeText(
          error?.code,
          50
        ),
      }
    );

    return false;
  }
}

module.exports = {
  recordSecurityEvent,
};