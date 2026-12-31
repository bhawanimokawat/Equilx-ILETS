const { prisma } = require("../../../config/database");
const { getLatestMessageCreatedAt, lockConversationTimeline } = require("./conversation.service");
const {
  CHAT_IMAGE_TYPES,
  saveChatImage,
  removeChatImage,
} = require("../storage/chat-image.storage");

const CHAT_ROLES = ["INSTITUTE_ADMIN", "TRAINER", "INSTITUTE_STUDENT"];
const AVAILABLE_USER = { isActive: true, emailVerifiedAt: { not: null } };
const MESSAGE_INCLUDE = {
  sender: { select: { id: true, email: true, profile: { select: { name: true } } } },
  attachments: {
    select: { id: true, originalName: true, mimeType: true, sizeBytes: true, createdAt: true },
  },
};

function createServiceError(message, statusCode = 400, code = "CHAT_ERROR") {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

function visibleMessageWhere({ conversationId, historyClearedAt }) {
  return {
    conversationId,
    ...(historyClearedAt ? { createdAt: { gt: historyClearedAt } } : {}),
  };
}

function serializeMessage(message) {
  return {
    ...message,
    attachments: message.status === "DELETED" || message.deletedAt
      ? []
      : message.attachments.map((attachment) => ({
        ...attachment,
        sizeBytes: Number(attachment.sizeBytes),
      })),
  };
}

async function requireMessageAccess({
  tx = prisma,
  userId,
  instituteId,
  conversationId,
}) {
  const membership = await tx.instituteMembership.findFirst({
    where: {
      userId,
      instituteId,
      status: "ACTIVE",
      role: { in: CHAT_ROLES },
      user: AVAILABLE_USER,
    },
    select: { id: true },
  });

  if (!membership) {
    throw createServiceError(
      "Institute access denied.",
      403,
      "INSTITUTE_ACCESS_DENIED"
    );
  }

  const participant = await tx.conversationParticipant.findFirst({
    where: {
      conversationId,
      userId,
      leftAt: null,
      conversation: {
        instituteId,
        status: "ACTIVE",
      },
    },
    select: {
      id: true,
      conversationId: true,
      historyClearedAt: true,
    },
  });

  if (!participant) {
    throw createServiceError(
      "Conversation not found or access denied.",
      404,
      "CONVERSATION_NOT_FOUND"
    );
  }

  return participant;
}

async function listMessageRecipients({ instituteId, conversationId, createdAt }) {
  return prisma.conversationParticipant.findMany({
    where: {
      conversationId,
      leftAt: null,
      hiddenAt: null,
      OR: [
        { historyClearedAt: null },
        { historyClearedAt: { lt: createdAt } },
      ],
      conversation: { instituteId, status: "ACTIVE" },
      user: {
        ...AVAILABLE_USER,
        memberships: {
          some: { instituteId, status: "ACTIVE", role: { in: CHAT_ROLES } },
        },
      },
    },
    select: { userId: true },
  });
}

// 1. List conversation messages using cursor pagination
async function listMessages({
  userId,
  instituteId,
  conversationId,
  limit,
  beforeId,
}) {
  return prisma.$transaction(async (tx) => {
    const participant = await requireMessageAccess({
      tx,
      userId,
      instituteId,
      conversationId,
    });

    const where = visibleMessageWhere(participant);

    if (beforeId) {
      const cursorMessage = await tx.message.findFirst({
        where: {
          id: beforeId,
          ...where,
        },
        select: {
          id: true,
          createdAt: true,
        },
      });

      if (!cursorMessage) {
        throw createServiceError(
          "Message cursor not found in this conversation.",
          400,
          "INVALID_MESSAGE_CURSOR"
        );
      }

      where.OR = [
        {
          createdAt: {
            lt: cursorMessage.createdAt,
          },
        },
        {
          createdAt: cursorMessage.createdAt,
          id: { lt: cursorMessage.id },
        },
      ];
    }

    const messages = await tx.message.findMany({
      where,
      orderBy: [
        { createdAt: "desc" },
        { id: "desc" },
      ],
      take: limit + 1,
      include: MESSAGE_INCLUDE,
    });

    const hasMore = messages.length > limit;
    const items = messages.slice(0, limit).reverse().map(serializeMessage);

    return {
      items,
      pagination: {
        limit,
        hasMore,
        nextCursor: hasMore ? items[0]?.id || null : null,
      },
    };
  });
}

// 2. Edit own message
async function editMessage({
  userId,
  instituteId,
  conversationId,
  messageId,
  content,
}) {
  return prisma.$transaction(async (tx) => {
    const participant = await requireMessageAccess({
      tx,
      userId,
      instituteId,
      conversationId,
    });

    const message = await tx.message.findFirst({
      where: {
        id: messageId,
        ...visibleMessageWhere(participant),
      },
    });

    if (!message) {
      throw createServiceError(
        "Message not found.",
        404,
        "MESSAGE_NOT_FOUND"
      );
    }

    if (message.senderId !== userId) {
      throw createServiceError(
        "You can only edit your own messages.",
        403,
        "MESSAGE_EDIT_DENIED"
      );
    }

    if (message.status === "DELETED" || message.deletedAt) {
      throw createServiceError(
        "Deleted messages cannot be edited.",
        400,
        "MESSAGE_ALREADY_DELETED"
      );
    }

    const updated = await tx.message.update({
      where: { id: messageId },
      data: {
        content,
        status: "EDITED",
      },
      include: MESSAGE_INCLUDE,
    });
    return serializeMessage(updated);
  });
}

// 3. Soft-delete own message
async function deleteMessage({
  userId,
  instituteId,
  conversationId,
  messageId,
}) {
  return prisma.$transaction(async (tx) => {
    const participant = await requireMessageAccess({
      tx,
      userId,
      instituteId,
      conversationId,
    });

    const message = await tx.message.findFirst({
      where: {
        id: messageId,
        ...visibleMessageWhere(participant),
      },
    });

    if (!message) {
      throw createServiceError(
        "Message not found.",
        404,
        "MESSAGE_NOT_FOUND"
      );
    }

    if (message.senderId !== userId) {
      throw createServiceError(
        "You can only delete your own messages.",
        403,
        "MESSAGE_DELETE_DENIED"
      );
    }

    if (message.status === "DELETED" || message.deletedAt) {
      throw createServiceError(
        "Message has already been deleted.",
        400,
        "MESSAGE_ALREADY_DELETED"
      );
    }

    return tx.message.update({
      where: { id: messageId },
      data: {
        status: "DELETED",
        deletedAt: new Date(),
        content: "",
      },
      select: {
        id: true,
        conversationId: true,
        senderId: true,
        status: true,
        deletedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  });
}

// 4. Mark conversation messages as read
async function markConversationRead({
  userId,
  instituteId,
  conversationId,
  lastMessageId,
}) {
  return prisma.$transaction(async (tx) => {
    const participant = await requireMessageAccess({
      tx,
      userId,
      instituteId,
      conversationId,
    });

    let readAt = new Date();

    if (lastMessageId) {
      const message = await tx.message.findFirst({
        where: {
          id: lastMessageId,
          ...visibleMessageWhere(participant),
        },
        select: {
          createdAt: true,
        },
      });

      if (!message) {
        throw createServiceError(
          "Message not found in this conversation.",
          404,
          "MESSAGE_NOT_FOUND"
        );
      }

      readAt = message.createdAt;
    }

    const updated = await tx.conversationParticipant.update({
      where: { id: participant.id },
      data: {
        lastReadAt: readAt,
      },
      select: {
        conversationId: true,
        userId: true,
        lastReadAt: true,
      },
    });

    return updated;
  });
}
// 5. Send a new message
async function sendMessage({
  userId,
  instituteId,
  conversationId,
  content,
  clientMessageId,
  attachment,
}) {
  const scope = { userId, instituteId, conversationId };
  const findExistingMessage = async (tx, { historyClearedAt }) => {
    const message = await tx.message.findFirst({
      where: { senderId: userId, clientMessageId },
      include: MESSAGE_INCLUDE,
    });
    if (message && message.conversationId !== conversationId) {
      throw createServiceError(
        "This client message ID has already been used.",
        409,
        "DUPLICATE_CLIENT_MESSAGE_ID"
      );
    }
    if (message && historyClearedAt && message.createdAt <= historyClearedAt) {
      throw createServiceError("This message was cleared from your history.", 409, "MESSAGE_HISTORY_CLEARED");
    }
    return message ? { message: serializeMessage(message), isNew: false } : null;
  };

  try {
    return await prisma.$transaction(async (tx) => {
      const participant = await requireMessageAccess({ ...scope, tx });

      const existing = await findExistingMessage(tx, participant);
      if (existing) return existing;

      const updatedAt = await lockConversationTimeline(tx, conversationId);
      const lastMessageAt = await getLatestMessageCreatedAt(tx, conversationId);
      const createdAt = new Date(Math.max(
        Date.now(),
        updatedAt.getTime(),
        lastMessageAt ? lastMessageAt.getTime() + 1 : 0
      ));
      const message = await tx.message.create({
        data: {
          conversationId,
          senderId: userId,
          content,
          clientMessageId,
          createdAt,
          updatedAt: createdAt,
          ...(attachment ? { attachments: { create: attachment } } : {}),
        },
        include: MESSAGE_INCLUDE,
      });

      await tx.conversation.updateMany({
        where: { id: conversationId, updatedAt: { lt: message.createdAt } },
        data: { updatedAt: message.createdAt },
      });

      await tx.conversationParticipant.updateMany({
        where: { conversationId, leftAt: null, hiddenAt: { not: null } },
        data: { hiddenAt: null },
      });
      return { message: serializeMessage(message), isNew: true };
    });
  } catch (error) {
    if (error.code !== "P2002") throw error;

    // A concurrent retry can win the sender/clientMessageId unique insert.
    const participant = await requireMessageAccess(scope);
    const existing = await findExistingMessage(prisma, participant);
    if (!existing) throw error;
    return existing;
  }
}

async function discardUnreferencedImage(storageKey) {
  await removeChatImage(storageKey).catch((error) => {
    console.error("[CHAT] Attachment cleanup failed.", error.code);
  });
}

async function sendImageMessage({ file, ...message }) {
  const attachment = await saveChatImage(file);
  try {
    const result = await sendMessage({ ...message, attachment });
    if (!result.isNew) await discardUnreferencedImage(attachment.storageKey);
    return result;
  } catch (error) {
    // Keep bytes after an ambiguous connection failure, where a commit may already exist.
    if (error.statusCode < 500 || error.code === "P2002" || error.code === "P2003") {
      await discardUnreferencedImage(attachment.storageKey);
    }
    throw error;
  }
}

async function getChatImage({ userId, instituteId, conversationId, messageId, attachmentId }) {
  const participant = await requireMessageAccess({ userId, instituteId, conversationId });

  const attachment = await prisma.messageAttachment.findFirst({
    where: {
      id: attachmentId,
      messageId,
      mimeType: { in: Object.keys(CHAT_IMAGE_TYPES) },
      message: { ...visibleMessageWhere(participant), deletedAt: null, status: { not: "DELETED" } },
    },
    select: { storageKey: true, mimeType: true },
  });

  if (!attachment) throw createServiceError("Chat image not found.", 404, "CHAT_IMAGE_NOT_FOUND");
  return attachment;
}

module.exports = {
  requireMessageAccess,
  listMessageRecipients,
  listMessages,
  editMessage,
  deleteMessage,
  markConversationRead,
  sendMessage,
  sendImageMessage,
  getChatImage,
};
