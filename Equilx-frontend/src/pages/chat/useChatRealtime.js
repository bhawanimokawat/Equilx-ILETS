import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { refreshSession } from "../../api/axiosInstance";
import {
  CHAT_EVENTS,
  createChatSocket,
  emitChatEvent,
} from "../../services/chat/chatSocket";

const TYPING_IDLE_MS = 1_800;
const TYPING_REFRESH_MS = 2_500;
const TYPING_EXPIRY_MS = 5_000;

export default function useChatRealtime({
  instituteId,
  conversationId,
  currentUserId,
  onMessage,
  onRead,
  onReconnect,
}) {
  const socketRef = useRef(null);
  const requestedRoom = useRef(null);
  const joinedRoom = useRef(null);
  const localTyping = useRef(null);
  const typingTimers = useRef(new Map());
  const [connectionStatus, setConnectionStatus] = useState("connecting");
  const [connectionEpoch, setConnectionEpoch] = useState(0);
  const [onlineUserIds, setOnlineUserIds] = useState(() => new Set());
  const [typing, setTyping] = useState({ conversationId: null, userIds: [] });

  const stopTyping = useCallback(() => {
    const previous = localTyping.current;
    if (!previous) return;
    clearTimeout(previous.timer);
    localTyping.current = null;
    if (previous.socket.connected) {
      previous.socket.volatile.emit(CHAT_EVENTS.TYPING_STOP, previous.scope);
    }
  }, []);

  const changeTyping = useCallback((active) => {
    const socket = socketRef.current;
    if (!active || !socket?.connected || joinedRoom.current !== conversationId) {
      stopTyping();
      return;
    }

    const previous = localTyping.current;
    const now = Date.now();
    const scope = { instituteId, conversationId };
    if (!previous || now - previous.lastSent >= TYPING_REFRESH_MS) {
      socket.volatile.emit(CHAT_EVENTS.TYPING_START, scope);
    }
    clearTimeout(previous?.timer);
    localTyping.current = {
      socket,
      scope,
      lastSent: !previous || now - previous.lastSent >= TYPING_REFRESH_MS ? now : previous.lastSent,
      timer: setTimeout(stopTyping, TYPING_IDLE_MS),
    };
  }, [conversationId, instituteId, stopTyping]);

  const deliverMessage = useEffectEvent((event, kind) => {
    if (event?.instituteId && event.instituteId !== instituteId) return;
    if (event?.data?.conversationId) onMessage(event.data, kind);
  });

  const deliverRead = useEffectEvent(({ data } = {}) => {
    if (data?.conversationId) onRead(data);
  });

  const reconnect = useEffectEvent(() => onReconnect());

  const applySnapshot = useEffectEvent((snapshot) => {
    if (snapshot?.conversationId !== conversationId || !Array.isArray(snapshot?.users)) return;
    setOnlineUserIds((current) => {
      const next = new Set(current);
      for (const { userId, online } of snapshot.users) {
        if (online) next.add(userId);
        else next.delete(userId);
      }
      return next;
    });
  });

  const showTyping = useEffectEvent((data, active) => {
    if (data?.conversationId !== conversationId || !data?.userId || data.userId === currentUserId) return;

    const { userId } = data;
    const key = `${conversationId}:${userId}`;
    const remove = () => {
      typingTimers.current.delete(key);
      setTyping((current) => current.conversationId === conversationId
        ? { ...current, userIds: current.userIds.filter((id) => id !== userId) }
        : current);
    };

    clearTimeout(typingTimers.current.get(key));
    if (!active) {
      remove();
      return;
    }

    typingTimers.current.set(key, setTimeout(remove, TYPING_EXPIRY_MS));
    setTyping((current) => {
      const ids = current.conversationId === conversationId ? current.userIds : [];
      return ids.includes(userId) ? current : { conversationId, userIds: [...ids, userId] };
    });
  });

  useEffect(() => {
    const socket = createChatSocket();
    socketRef.current = socket;
    const timers = typingTimers.current;
    let disposed = false;
    let hadConnection = false;
    let attemptedRefresh = false;

    const clearLiveState = () => {
      joinedRoom.current = null;
      stopTyping();
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
      setOnlineUserIds(new Set());
      setTyping({ conversationId: null, userIds: [] });
    };

    const updatePresence = (event) => {
      if (event?.instituteId !== instituteId || !event.userId) return;
      setOnlineUserIds((current) => {
        if (current.has(event.userId) === event.online) return current;
        const next = new Set(current);
        if (event.online) next.add(event.userId);
        else next.delete(event.userId);
        return next;
      });
    };

    socket.on("connect", () => {
      setConnectionStatus("live");
      setConnectionEpoch((epoch) => epoch + 1);
      attemptedRefresh = false;
      if (hadConnection) reconnect();
      hadConnection = true;
    });
    socket.on("disconnect", () => {
      clearLiveState();
      setConnectionStatus("offline");
    });
    socket.on("connect_error", async (error) => {
      setConnectionStatus("offline");
      if (attemptedRefresh || !/access token|authentication required|jwt expired/i.test(error.message)) return;
      attemptedRefresh = true;
      try {
        await refreshSession();
        if (!disposed) socket.connect();
      } catch {
        // HTTP remains available and uses the shared session recovery path.
      }
    });
    socket.on(CHAT_EVENTS.NEW_MESSAGE, (event) => deliverMessage(event, "new"));
    socket.on(CHAT_EVENTS.MESSAGE_UPDATED, (event) => deliverMessage(event, "update"));
    socket.on(CHAT_EVENTS.MESSAGE_DELETED, (event) => deliverMessage(event, "update"));
    socket.on(CHAT_EVENTS.READ_UPDATE, (event) => deliverRead(event));
    socket.on(CHAT_EVENTS.USER_ONLINE, updatePresence);
    socket.on(CHAT_EVENTS.USER_OFFLINE, updatePresence);
    socket.on(CHAT_EVENTS.PRESENCE_SNAPSHOT, (event) => applySnapshot(event));
    socket.on(CHAT_EVENTS.TYPING_START, (event) => showTyping(event?.data, true));
    socket.on(CHAT_EVENTS.TYPING_STOP, (event) => showTyping(event?.data, false));
    socket.connect();

    return () => {
      disposed = true;
      stopTyping();
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [instituteId, stopTyping]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!conversationId || connectionStatus !== "live" || !socket?.connected) return;

    const scope = { instituteId, conversationId };
    requestedRoom.current = scope;
    const leave = () => {
      if (socket.connected) socket.emit(CHAT_EVENTS.LEAVE_CONVERSATION, scope);
    };

    emitChatEvent(socket, CHAT_EVENTS.JOIN_CONVERSATION, scope)
      .then(() => {
        if (requestedRoom.current === scope) joinedRoom.current = conversationId;
        else if (requestedRoom.current?.conversationId !== conversationId) leave();
      })
      .catch(() => { /* The conversation remains usable over HTTP. */ });

    return () => {
      stopTyping();
      if (requestedRoom.current === scope) requestedRoom.current = null;
      if (joinedRoom.current === conversationId) joinedRoom.current = null;
      leave();
    };
  }, [connectionEpoch, connectionStatus, conversationId, instituteId, stopTyping]);

  const request = useCallback((event, scope, payload) => {
    const socket = socketRef.current;
    if (!socket?.connected || scope.conversationId !== joinedRoom.current) return null;
    return emitChatEvent(socket, event, { ...scope, ...payload });
  }, []);

  return {
    connectionStatus,
    onlineUserIds,
    typingUserIds: typing.conversationId === conversationId ? typing.userIds : [],
    changeTyping,
    request,
  };
}
