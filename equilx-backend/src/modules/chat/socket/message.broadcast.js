const { listMessageRecipients } = require("../services/message.service");

async function broadcastConversationMessage({
  io,
  event,
  instituteId,
  message,
  excludeSocketId,
}) {
  if (!io) return;

  try {
    const { conversationId, createdAt } = message;
    const recipients = await listMessageRecipients({ instituteId, conversationId, createdAt });
    if (recipients.length === 0) return;

    const rooms = recipients.map(({ userId }) => `user:${userId}`);
    const target = io.to(rooms);
    const broadcast = excludeSocketId ? target.except(excludeSocketId) : target;
    broadcast.emit(event, { success: true, instituteId, data: message });
  } catch (error) {
    // The message is already persisted. The client can sync it from history.
    console.error("[CHAT] Live message delivery failed.", error.code);
  }
}

module.exports = { broadcastConversationMessage };
