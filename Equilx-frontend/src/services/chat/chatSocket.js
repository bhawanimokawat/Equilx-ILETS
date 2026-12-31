
import { io } from "socket.io-client";
import api, { getAccessToken } from "../../api/axiosInstance";

export const CHAT_EVENTS = Object.freeze({
  JOIN_CONVERSATION: "chat:join",
  LEAVE_CONVERSATION: "chat:leave",
  SEND_MESSAGE: "message:send",
  NEW_MESSAGE: "message:new",
  EDIT_MESSAGE: "message:edit",
  MESSAGE_UPDATED: "message:updated",
  DELETE_MESSAGE: "message:delete",
  MESSAGE_DELETED: "message:deleted",
  TYPING_START: "typing:start",
  TYPING_STOP: "typing:stop",
  MARK_READ: "message:read",
  READ_UPDATE: "message:read_update",
  USER_ONLINE: "presence:online",
  USER_OFFLINE: "presence:offline",
  PRESENCE_SNAPSHOT: "presence:snapshot",
});

export class ChatTransportError extends Error {}

export function createChatSocket() {
  const url = import.meta.env.VITE_SOCKET_URL ||
    new URL(api.defaults.baseURL, window.location.origin).origin;

  return io(url, {
    auth: (callback) => callback({ token: getAccessToken() }),
    autoConnect: false,
    withCredentials: true,
    reconnectionDelay: 1_000,
    reconnectionDelayMax: 5_000,
  });
}

export async function emitChatEvent(socket, event, payload) {
  if (!socket?.connected) throw new ChatTransportError("Live chat is disconnected.");

  let result;
  try {
    result = await socket.timeout(6_000).emitWithAck(event, payload);
  } catch {
    throw new ChatTransportError("Live chat did not respond.");
  }

  if (!result?.success) {
    throw new Error(result?.error?.message || result?.message || "The chat request could not be completed.");
  }
  return result;
}
