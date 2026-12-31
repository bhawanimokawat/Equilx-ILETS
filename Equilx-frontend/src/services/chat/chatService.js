
import api from "../../api/axiosInstance";

// ==================================================
// CONVERSATIONS
// ==================================================

export const listConversations = async (instituteId, params = {}, { signal } = {}) => {
  const response = await api.get(
    `/${instituteId}/conversations`,
    { params, signal }
  );

  return response.data;
};

export const getConversationById = async (
  instituteId,
  conversationId,
  { signal } = {}
) => {
  const response = await api.get(
    `/${instituteId}/conversations/${conversationId}`,
    { signal }
  );

  return response.data;
};

export const listChatContacts = async (instituteId, params, { signal } = {}) => {
  const response = await api.get(`/${instituteId}/chat-contacts`, { params, signal });
  return response.data;
};

export const createDirectConversation = async (
  instituteId,
  payload
) => {
  const response = await api.post(
    `/${instituteId}/conversations/direct`,
    payload
  );

  return response.data;
};

export const createGroupConversation = async (
  instituteId,
  payload
) => {
  const response = await api.post(
    `/${instituteId}/conversations/groups`,
    payload
  );

  return response.data;
};

export const updateConversation = async (
  instituteId,
  conversationId,
  payload
) => {
  const response = await api.patch(
    `/${instituteId}/conversations/${conversationId}`,
    payload
  );

  return response.data;
};

export const archiveConversation = async (
  instituteId,
  conversationId
) => {
  const response = await api.post(
    `/${instituteId}/conversations/${conversationId}/archive`
  );

  return response.data;
};

export async function clearConversation(instituteId, conversationId) {
  const response = await api.post(`/${instituteId}/conversations/${conversationId}/clear`);
  return response.data;
}

export async function deleteConversation(instituteId, conversationId) {
  const response = await api.delete(`/${instituteId}/conversations/${conversationId}`);
  return response.data;
}

// ==================================================
// PARTICIPANTS
// ==================================================

export const addParticipants = async (
  instituteId,
  conversationId,
  payload
) => {
  const response = await api.post(
    `/${instituteId}/conversations/${conversationId}/participants`,
    payload
  );

  return response.data;
};

export const removeParticipant = async (
  instituteId,
  conversationId,
  userId
) => {
  const response = await api.delete(
    `/${instituteId}/conversations/${conversationId}/participants/${userId}`
  );

  return response.data;
};

// ==================================================
// MESSAGES
// ==================================================

export const listMessages = async (
  instituteId,
  conversationId,
  params = {},
  { signal } = {}
) => {
  const response = await api.get(
    `/${instituteId}/conversations/${conversationId}/messages`,
    { params, signal }
  );

  return response.data;
};

export const sendMessage = async (
  instituteId,
  conversationId,
  payload
) => {
  const response = await api.post(
    `/${instituteId}/conversations/${conversationId}/messages`,
    payload
  );

  return response.data;
};

export async function sendImageMessage(instituteId, conversationId, { image, content, clientMessageId }) {
  const body = new FormData();
  body.append("image", image);
  body.append("clientMessageId", clientMessageId);
  if (content) body.append("content", content);
  const response = await api.post(
    `/${instituteId}/conversations/${conversationId}/messages/image`,
    body,
    { timeout: 60_000 }
  );
  return response.data;
}

export async function getImageAttachment(instituteId, conversationId, messageId, attachmentId, { signal } = {}) {
  const response = await api.get(
    `/${instituteId}/conversations/${conversationId}/messages/${messageId}/attachments/${attachmentId}`,
    { responseType: "blob", signal }
  );
  return response.data;
}

export const editMessage = async (
  instituteId,
  conversationId,
  messageId,
  payload
) => {
  const response = await api.patch(
    `/${instituteId}/conversations/${conversationId}/messages/${messageId}`,
    payload
  );

  return response.data;
};

export const deleteMessage = async (
  instituteId,
  conversationId,
  messageId
) => {
  const response = await api.delete(
    `/${instituteId}/conversations/${conversationId}/messages/${messageId}`
  );

  return response.data;
};

// ==================================================
// READ RECEIPTS
// ==================================================

export const markConversationRead = async (
  instituteId,
  conversationId,
  payload = {}
) => {
  const response = await api.post(
    `/${instituteId}/conversations/${conversationId}/read`,
    payload
  );

  return response.data;
};

// ==================================================
// DEFAULT EXPORT
// ==================================================

const chatService = {
  listConversations,
  getConversationById,
  listChatContacts,
  createDirectConversation,
  createGroupConversation,
  updateConversation,
  archiveConversation,
  clearConversation,
  deleteConversation,
  addParticipants,
  removeParticipant,
  listMessages,
  sendMessage,
  sendImageMessage,
  getImageAttachment,
  editMessage,
  deleteMessage,
  markConversationRead,
};

export default chatService;
