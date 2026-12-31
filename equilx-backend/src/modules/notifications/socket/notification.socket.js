const NOTIFICATION_EVENTS = Object.freeze({
  READY: "notification:ready",

  CHANGED: "notification:changed",
});

let socketServer = null;

// ==================================================
// UUID VALIDATION
// ==================================================

function isValidUUID(value) {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value
    )
  );
}

// ==================================================
// PRIVATE NOTIFICATION ROOM
// ==================================================

function getNotificationRoom(userId) {
  if (!isValidUUID(userId)) {
    throw new Error(
      "Invalid notification recipient ID."
    );
  }

  return `notifications:user:${userId.toLowerCase()}`;
}

// ==================================================
// REGISTER AUTHENTICATED SOCKET CONNECTIONS
// ==================================================

function registerNotificationSocketHandlers(io) {
  if (
    !io ||
    typeof io.on !== "function" ||
    typeof io.to !== "function"
  ) {
    throw new Error(
      "A valid Socket.IO server is required."
    );
  }

  // Prevent duplicate registration.

  if (socketServer === io) {
    return;
  }

  socketServer = io;

  io.on("connection", (socket) => {

    const userId = socket.data?.user?.id;

    // Never accept a recipient ID or room
    // name from client-provided payloads.

    if (!isValidUUID(userId)) {
      socket.disconnect(true);
      return;
    }

    async function initializeNotificationRoom() {
      try {
        await socket.join(
          getNotificationRoom(userId)
        );

        if (!socket.connected) {
          return;
        }

        socket.emit(
          NOTIFICATION_EVENTS.READY,
          {
            success: true,
          }
        );

      } catch (error) {

        console.error(
          "[NOTIFICATION SOCKET] Room registration failed.",
          {
            code: error?.code || "UNKNOWN",
          }
        );
      }
    }

    void initializeNotificationRoom();
  });

  console.log(
    "[NOTIFICATION SOCKET] Registered successfully."
  );
}

// ==================================================
// NOTIFY RECIPIENT AFTER DATABASE COMMIT
// ==================================================

function emitNotificationChanged({
  userId,
} = {}) {
  try {
    if (!isValidUUID(userId)) {
      return {
        emitted: false,

        reason: "INVALID_RECIPIENT_ID",
      };
    }

    if (!socketServer) {
      return {
        emitted: false,

        reason: "SOCKET_SERVER_UNAVAILABLE",
      };
    }

    socketServer
      .to(
        getNotificationRoom(userId)
      )
      .emit(
        NOTIFICATION_EVENTS.CHANGED,
        {
          refreshRequired: true,
        }
      );

    return {
      emitted: true,
      reason: null,
    };

  } catch (error) {

    // A socket failure must never invalidate
    // an already committed notification.

    console.error(
      "[NOTIFICATION SOCKET] Emit failed.",
      {
        code: error?.code || "UNKNOWN",
      }
    );

    return {
      emitted: false,

      reason: "SOCKET_EMIT_FAILED",
    };
  }
}

// ==================================================
// EXPORTS
// ==================================================

module.exports = {
  NOTIFICATION_EVENTS,

  getNotificationRoom,

  registerNotificationSocketHandlers,

  emitNotificationChanged,
};