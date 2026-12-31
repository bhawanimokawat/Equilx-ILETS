const { Server } = require("socket.io");

const {
  createAdapter,
} = require("@socket.io/redis-adapter");

const {
  initializeRedis,
} = require("./redis");

const {
  authenticateChatSocket,
} = require(
  "../modules/chat/socket/chat.authorization"
);

const {
  registerChatSocketHandlers,
} = require(
  "../modules/chat/socket/chat.socket"
);

const {
  registerNotificationSocketHandlers,
} = require(
  "../modules/notifications/socket/notification.socket"
);

const {
  subscribeNotificationRefresh,
} = require(
  "../modules/notifications/services/notification-redis.service"
);

// ==================================================
// INITIALIZE SOCKET.IO SERVER
// ==================================================

async function initializeSocket(httpServer) {

  const {
    pubClient,
    subClient,
  } = await initializeRedis();

  const io = new Server(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL,

      methods: [
        "GET",
        "POST",
        "PATCH",
        "DELETE",
      ],

      credentials: true,
    },
  });

  // Support communication across
  // multiple backend instances.

  io.adapter(
    createAdapter(
      pubClient,
      subClient
    )
  );

  // Authenticate every socket connection.

  io.use(authenticateChatSocket);

 // Register private notification rooms.

registerNotificationSocketHandlers(io);

// Preserve existing chat functionality.

registerChatSocketHandlers(io);

// Receive refresh events from standalone workers.

const notificationSubscription =
  await subscribeNotificationRefresh({
    subscriber: subClient,

    io,
  });

if (!notificationSubscription.subscribed) {
  console.warn(
    "[SOCKET.IO] Cross-process notification refresh unavailable.",
    notificationSubscription.reason
  );
}

  console.log(
    "[SOCKET.IO] Initialized with Redis Adapter."
  );

  return io;
}

// ==================================================
// EXPORTS
// ==================================================

module.exports = {
  initializeSocket,
};