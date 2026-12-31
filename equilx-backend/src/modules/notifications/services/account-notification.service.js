const {
  notifySuperAdmins,
} = require("./notification-publisher.service");

// ============================================
// SUPPORTED EVENTS
// ============================================

const ACCOUNT_EVENTS = {
  USER_REGISTERED: {
    type: "SYSTEM",
    title: "New User Registration",
    body: "A new user has registered on the Equilx platform.",
  },

  USER_ACTIVATED: {
    type: "SYSTEM",
    title: "User Account Activated",
    body: "A user account has been activated.",
  },

  USER_DEACTIVATED: {
    type: "SYSTEM",
    title: "User Account Deactivated",
    body: "A user account has been deactivated.",
  },

  INSTITUTE_CREATED: {
    type: "ENROLLMENT_UPDATE",
    title: "New Institute Created",
    body: "A new institute has been created on the platform.",
  },

  MEMBERSHIP_PENDING_APPROVAL: {
    type: "ENROLLMENT_UPDATE",
    title: "Membership Approval Pending",
    body: "A new institute membership requires approval.",
  },

  MEMBERSHIP_ACTIVATED: {
    type: "ENROLLMENT_UPDATE",
    title: "Membership Activated",
    body: "An institute membership has been activated.",
  },
};

// ============================================
// SAFE ACCOUNT NOTIFICATION PUBLISHER
// ============================================

async function publishAccountNotification({
  event,
  resourceId,
  description,
}) {
  try {
    const config = ACCOUNT_EVENTS[event];

    if (!config || !resourceId) {
      return {
        skipped: true,
        reason: "INVALID_ACCOUNT_EVENT",
      };
    }

    const body = [
      config.body,
      description
        ? String(description).trim().slice(0, 500)
        : null,
    ]
      .filter(Boolean)
      .join(" ");

    const result = await notifySuperAdmins({
      type: config.type,

      title: config.title,

      body,

      resourceType: event,

      resourceId,

      sendEmail: false,

      ...(
        event === "USER_REGISTERED" ||
        event === "INSTITUTE_CREATED"
          ? {
              deduplication: {
                eventType: event,
                eventId: String(resourceId),
              },
            }
          : {}
      ),
    });

    if (result.failedCount > 0) {
      console.error(
        "[ACCOUNT_NOTIFICATION] Partial failure",
        {
          event,
          resourceId,
          failedCount: result.failedCount,
        }
      );
    }

    return result;
  } catch (error) {
    console.error(
      "[ACCOUNT_NOTIFICATION] Publishing failed",
      {
        event,
        resourceId,
        code: error?.code || "UNKNOWN",
      }
    );

    return {
      skipped: true,
      reason: "NOTIFICATION_FAILED",
    };
  }
}

module.exports = {
  publishAccountNotification,
};