
const messageService = require("../services/message.service");
const { resolveChatImagePath } = require("../storage/chat-image.storage");
const { CHAT_EVENTS } = require("../socket/chat.events");
const { broadcastConversationMessage } = require("../socket/message.broadcast");

function broadcastMessage(req, event, message) {
  return broadcastConversationMessage({
    io: req.app.get("chatIo"),
    event,
    instituteId: req.validated.params.instituteId,
    message,
  });
}

// 1. List messages
async function listMessages(req, res, next) {
  try {
    const { params, query } = req.validated;

    const result = await messageService.listMessages({
      userId: req.user.id,
      instituteId: params.instituteId,
      conversationId: params.conversationId,
      limit: query.limit,
      beforeId: query.beforeId,
    });

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

// 2. Edit message
async function editMessage(req, res, next) {
  try {
    const { params, body } = req.validated;

    const result = await messageService.editMessage({
      userId: req.user.id,
      instituteId: params.instituteId,
      conversationId: params.conversationId,
      messageId: params.messageId,
      content: body.content,
    });
    await broadcastMessage(req, CHAT_EVENTS.MESSAGE_UPDATED, result);

    return res.status(200).json({
      success: true,
      message: "Message updated successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

// 3. Delete message
async function deleteMessage(req, res, next) {
  try {
    const { params } = req.validated;

    const result = await messageService.deleteMessage({
      userId: req.user.id,
      instituteId: params.instituteId,
      conversationId: params.conversationId,
      messageId: params.messageId,
    });
    await broadcastMessage(req, CHAT_EVENTS.MESSAGE_DELETED, result);

    return res.status(200).json({
      success: true,
      message: "Message deleted successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

// 4. Mark conversation as read
async function markConversationRead(req, res, next) {
  try {
    const { params, body } = req.validated;

    const result = await messageService.markConversationRead({
      userId: req.user.id,
      instituteId: params.instituteId,
      conversationId: params.conversationId,
      lastMessageId: body.lastMessageId,
    });

    return res.status(200).json({
      success: true,
      message: "Conversation marked as read.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

async function sendMessage(req, res, next) {
  try {
    return await sendAndBroadcast(req, res, messageService.sendMessage);
  } catch (error) {
    next(error);
  }
}

async function requireImageUploadAccess(req, _res, next) {
  try {
    await messageService.requireMessageAccess({
      userId: req.user.id,
      ...req.validated.params,
    });
    next();
  } catch (error) {
    next(error);
  }
}

async function sendImageMessage(req, res, next) {
  try {
    return await sendAndBroadcast(req, res, messageService.sendImageMessage);
  } catch (error) {
    next(error);
  }
}

async function sendAndBroadcast(req, res, send) {
  const { params, body } = req.validated;
  const { message, isNew } = await send({
    userId: req.user.id,
    ...params,
    ...body,
    file: req.file,
  });
  if (isNew) await broadcastMessage(req, CHAT_EVENTS.NEW_MESSAGE, message);

  return res.status(201).json({
    success: true,
    message: "Message sent successfully.",
    data: message,
  });
}

async function getChatImage(req, res, next) {
  try {
    const image = await messageService.getChatImage({
      userId: req.user.id,
      ...req.validated.params,
    });
    res.sendFile(
      resolveChatImagePath(image.storageKey),
      {
        acceptRanges: false,
        cacheControl: false,
        headers: {
          "Content-Type": image.mimeType,
          "Content-Disposition": "inline",
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      },
      (error) => {
        if (!error) return;
        if (error.code === "ENOENT") {
          return next(Object.assign(new Error("Chat image not found."), {
            statusCode: 404,
            code: "CHAT_IMAGE_NOT_FOUND",
          }));
        }
        next(error);
      }
    );
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listMessages,
  editMessage,
  deleteMessage,
  markConversationRead,
  sendMessage,
  requireImageUploadAccess,
  sendImageMessage,
  getChatImage,
};
