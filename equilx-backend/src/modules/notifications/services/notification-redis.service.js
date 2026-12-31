const {
  NOTIFICATION_EVENTS,
  getNotificationRoom,
  emitNotificationChanged,
} = require("../socket/notification.socket");

// ==================================================
// REDIS NOTIFICATION CONFIGURATION
// ==================================================

const PUBLISH_TIMEOUT_MS = 2500;

function getNotificationRefreshChannel() {
  const environment =
    process.env.NODE_ENV || "development";

  return `equilx:${environment}:notifications:refresh:v1`;
}

// ==================================================
// VALIDATE AND NORMALIZE RECIPIENT
// ==================================================

function normalizeRecipientId(userId) {
  // Reuse existing UUID validation.

  getNotificationRoom(userId);

  return userId.toLowerCase();
}

// ==================================================
// STANDALONE WORKER REDIS PUBLISHER
// ==================================================

async function publishNotificationRefresh({
  userId,
} = {}) {
  let client = null;
  let timeout = null;

  try {
    const recipientId =
      normalizeRecipientId(userId);

    const { createClient } = require("redis");

    const redisUrl =
      process.env.REDIS_URL ||
      "redis://127.0.0.1:6379";

    // Use a short-lived publisher for standalone
    // processes. Do not leave Redis handles open.

    client = createClient({
      url: redisUrl,

      disableOfflineQueue: true,

      socket: {
        connectTimeout: 1500,

        reconnectStrategy: false,
      },
    });

    client.on("error", () => {
      // Never expose Redis credentials.
    });

    const operation = async () => {
      await client.connect();

      return client.publish(
        getNotificationRefreshChannel(),

        JSON.stringify({
          userId: recipientId,
        })
      );
    };

    // Bound the complete connection and
    // publishing operation.

    const subscribers = await Promise.race([
      operation(),

      new Promise((resolve, reject) => {
        timeout = setTimeout(() => {
          reject(
            new Error("REDIS_REFRESH_TIMEOUT")
          );
        }, PUBLISH_TIMEOUT_MS);
      }),
    ]);

    return {
      emitted: subscribers > 0,

      transport: "REDIS_PUBSUB",

      subscriberCount: subscribers,

      reason:
        subscribers > 0
          ? null
          : "NO_REDIS_SUBSCRIBERS",
    };

  } catch {
    console.error(
      "[NOTIFICATION REDIS] Refresh publishing failed."
    );

    return {
      emitted: false,

      transport: "REDIS_PUBSUB",

      reason: "REDIS_REFRESH_FAILED",
    };

  } finally {
    if (timeout) {
      clearTimeout(timeout);
    }

    if (client?.isOpen) {
      try {
        client.destroy();
      } catch {
        // Notification already exists in PostgreSQL.
      }
    }
  }
}

// ==================================================
// PROCESS INTERNAL REDIS REFRESH MESSAGE
// ==================================================

function forwardNotificationRefresh(
  io,
  message
) {
  try {
    if (
      typeof message !== "string" ||
      message.length > 256
    ) {
      return false;
    }

    const payload = JSON.parse(message);

    if (
      !payload ||
      typeof payload !== "object" ||
      Array.isArray(payload) ||
      Object.keys(payload).length !== 1
    ) {
      return false;
    }

    const userId =
      normalizeRecipientId(payload.userId);

    // IMPORTANT:
    // Redis delivers this message to every API
    // subscriber. Use local broadcast only.
    //
    // A normal io.to() broadcast would use the
    // Redis adapter again and could duplicate events.

    io.local
      .to(getNotificationRoom(userId))
      .emit(
        NOTIFICATION_EVENTS.CHANGED,
        {
          refreshRequired: true,
        }
      );

    return true;

  } catch {
    return false;
  }
}

// ==================================================
// API SERVER REDIS SUBSCRIBER
// ==================================================

async function subscribeNotificationRefresh({
  subscriber,
  io,
} = {}) {
  try {
    if (
      !subscriber?.isReady ||
      typeof subscriber.subscribe !== "function" ||
      !io
    ) {
      return {
        subscribed: false,

        reason: "REDIS_SUBSCRIBER_UNAVAILABLE",
      };
    }

    const channel =
      getNotificationRefreshChannel();

    await subscriber.subscribe(
      channel,

      (message) => {
        forwardNotificationRefresh(
          io,
          message
        );
      }
    );

    console.log(
      "[NOTIFICATION REDIS] Refresh subscriber initialized."
    );

    return {
      subscribed: true,
      reason: null,
    };

  } catch {
    console.error(
      "[NOTIFICATION REDIS] Subscription failed."
    );

    return {
      subscribed: false,

      reason: "REDIS_SUBSCRIPTION_FAILED",
    };
  }
}

// ==================================================
// UNIVERSAL POST-COMMIT NOTIFICATION DISPATCHER
// ==================================================

async function dispatchNotificationChanged(
  { userId } = {},

  {
    publish = publishNotificationRefresh,
  } = {}
) {
  try {
    const recipientId =
      normalizeRecipientId(userId);

    // Prefer the existing Socket.IO instance
    // when running inside the API process.

    const direct = emitNotificationChanged({
      userId: recipientId,
    });

    if (direct.emitted) {
      return {
        ...direct,

        transport: "SOCKET_IO",
      };
    }

    // Standalone workers have no local Socket.IO
    // instance. Deliver through Redis instead.

    if (
      direct.reason ===
      "SOCKET_SERVER_UNAVAILABLE"
    ) {
      return await publish({
        userId: recipientId,
      });
    }

    return direct;

  } catch {
    return {
      emitted: false,

      reason: "NOTIFICATION_DISPATCH_FAILED",
    };
  }
}

// ==================================================
// EXPORTS
// ==================================================

module.exports = {
  getNotificationRefreshChannel,

  publishNotificationRefresh,

  forwardNotificationRefresh,

  subscribeNotificationRefresh,

  dispatchNotificationChanged,
};