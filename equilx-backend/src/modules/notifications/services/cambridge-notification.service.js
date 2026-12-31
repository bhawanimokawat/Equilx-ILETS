const {
  notifySuperAdmins,
} = require("./notification-publisher.service");

// ============================================
// CAMBRIDGE NOTIFICATION EVENTS
// ============================================

const CAMBRIDGE_EVENTS = {
  CAMBRIDGE_IMPORT_COMPLETED: {
    title: "Cambridge Import Completed",
    body: "Cambridge test content has been successfully imported.",
  },

  CAMBRIDGE_IMPORT_FAILED: {
    title: "Cambridge Import Failed",
    body: "Cambridge test content could not be imported.",
  },

  CAMBRIDGE_VALIDATION_FAILED: {
    title: "Cambridge Validation Failed",
    body: "A Cambridge test version failed content validation.",
  },

  CAMBRIDGE_TEST_PUBLISHED: {
    title: "Cambridge Test Published",
    body: "A Cambridge test version has been successfully published.",
  },

  CAMBRIDGE_PUBLISH_FAILED: {
    title: "Cambridge Publication Failed",
    body: "A Cambridge test version could not be published.",
  },
};

// ============================================
// SAFE CAMBRIDGE NOTIFICATION PUBLISHER
// ============================================

async function publishCambridgeNotification({
  event,
  versionId,
  description,
}) {
  try {
    if (
      !Object.prototype.hasOwnProperty.call(
        CAMBRIDGE_EVENTS,
        event
      )
    ) {
      return {
        skipped: true,
        reason: "INVALID_CAMBRIDGE_EVENT",
      };
    }

    if (
      typeof versionId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        versionId
      )
    ) {
      return {
        skipped: true,
        reason: "INVALID_TEST_VERSION_ID",
      };
    }

    const config = CAMBRIDGE_EVENTS[event];

    const body = [
      config.body,

      typeof description === "string"
        ? description.trim().slice(0, 500)
        : null,
    ]
      .filter(Boolean)
      .join(" ");

    const result = await notifySuperAdmins({
      type: "SYSTEM",

      title: config.title,

      body,

      resourceType: event,

      resourceId: versionId,

      sendEmail: false,
    });

    if (result.failedCount > 0) {
      console.error(
        "[CAMBRIDGE_NOTIFICATION] Partial failure",
        {
          event,
          versionId,
          failedCount: result.failedCount,
        }
      );
    }

    return result;
  } catch (error) {
    console.error(
      "[CAMBRIDGE_NOTIFICATION] Publishing failed",
      {
        event,
        versionId,
        code: error?.code || "UNKNOWN",
      }
    );

    return {
      skipped: true,
      reason: "NOTIFICATION_FAILED",
    };
  }
}

// ============================================
// EXPORTS
// ============================================

module.exports = {
  publishCambridgeNotification,
};