import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MessageCircle } from "lucide-react";

import useAuth from "../../context/useAuth";
import chatService from "../../services/chat/chatService";
import { CHAT_EVENTS, ChatTransportError } from "../../services/chat/chatSocket";
import {
  generateClientMessageId,
  getConversationDisplayName,
  getLastMessage,
  getMessagePreview,
  isGroupConversation,
  mergeChatMessages,
  mergeMessage,
} from "../../services/chat/chatUtils";
import { getErrorMessage } from "../../utils/getErrorMessage";
import InstituteSidebar from "../institute/Sidebar";
import InstituteNavbar from "../institute/Navbar";
import StudentLayout from "../student/StudentLayout";
import TrainerSidebar from "../trainer/Sidebar";
import TrainerNavbar from "../trainer/Navbar";
import ChatSidebar from "./components/ChatSidebar";
import ConversationPanel from "./components/ConversationPanel";
import NewConversationModal from "./components/NewConversationModal";
import useChatRealtime from "./useChatRealtime";

const CONVERSATION_LIMIT = 40;
const HISTORY_LIMIT = 35;

const emptyHistory = (id = null, historyClearedAt = null) => ({
  id,
  historyClearedAt,
  items: [],
  nextCursor: null,
  loadedOlder: false,
  loading: Boolean(id),
  loadingOlder: false,
  error: "",
});

const isAfterClear = (message, historyClearedAt) =>
  Boolean(message && (!historyClearedAt || message.createdAt > historyClearedAt));

function moreRecent(message, other) {
  if (!message || !other) return message || other;
  if (message.id === other.id) return mergeMessage(message, other);
  const order = message.createdAt.localeCompare(other.createdAt) ||
    message.id.localeCompare(other.id);
  return order > 0 ? message : other;
}

function sortConversations(conversations) {
  return conversations.sort((first, second) => {
    const firstDate = getLastMessage(first)?.createdAt || first.updatedAt;
    const secondDate = getLastMessage(second)?.createdAt || second.updatedAt;
    return (secondDate || "").localeCompare(firstDate || "");
  });
}

function mergeConversations(current, incoming) {
  const byId = new Map(current.map((conversation) => [conversation.id, conversation]));
  for (const conversation of incoming) {
    const previous = byId.get(conversation.id);
    const newest = moreRecent(getLastMessage(previous), getLastMessage(conversation));
    const previousView = previous?.viewerState;
    const incomingView = conversation.viewerState;
    const viewerState = !incomingView ||
      (previousView?.historyClearedAt || "") > (incomingView.historyClearedAt || "")
      ? previousView : incomingView;
    const latestVisible = isAfterClear(newest, viewerState?.historyClearedAt) ? newest : null;
    const participants = conversation.participants?.map((participant) => {
      const lastReadAt = previous?.participants?.find(
        ({ userId }) => userId === participant.userId
      )?.lastReadAt;
      return lastReadAt && (!participant.lastReadAt || lastReadAt > participant.lastReadAt)
        ? { ...participant, lastReadAt }
        : participant;
    });
    byId.set(conversation.id, {
      ...previous,
      ...conversation,
      participants: participants ?? previous?.participants ?? [],
      viewerState: viewerState?.hiddenAt && latestVisible
        ? { ...viewerState, hiddenAt: null }
        : viewerState,
      messages: latestVisible ? [latestVisible] : [],
    });
  }
  return sortConversations([...byId.values()]);
}

function unreadMarker(conversation, currentUserId) {
  const latest = getLastMessage(conversation);
  const ownRead = conversation.participants?.find(({ userId }) => userId === currentUserId)?.lastReadAt;
  return !conversation.viewerState?.hiddenAt && conversation.status === "ACTIVE" &&
    latest && latest.status !== "DELETED" &&
    latest.senderId !== currentUserId && (!ownRead || latest.createdAt > ownRead);
}

function ChatWorkspace({ instituteId, membershipRole, userId }) {
  const [conversations, setConversations] = useState([]);
  const [conversationPage, setConversationPage] = useState(1);
  const [hasMoreConversations, setHasMoreConversations] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [listError, setListError] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [history, setHistory] = useState(() => emptyHistory());
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [mobileThreadOpen, setMobileThreadOpen] = useState(false);
  const [newConversationOpen, setNewConversationOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [sending, setSending] = useState(false);
  const [managingConversation, setManagingConversation] = useState(false);
  const [managementNotice, setManagementNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [visible, setVisible] = useState(() => document.visibilityState !== "hidden");
  const listGeneration = useRef(0);
  const viewRevision = useRef(0);
  const lastConversationPage = useRef(1);
  const conversationIndex = useRef([]);
  const pendingConversations = useRef(new Map());
  const pendingSend = useRef(null);
  const sendingRef = useRef(false);
  const managingRef = useRef(null);
  const lastReadRequest = useRef(null);

  const canCreate = membershipRole === "INSTITUTE_ADMIN" || membershipRole === "TRAINER";
  const conversation = conversations.find((item) => item.id === selectedId && !item.viewerState?.hiddenAt) || null;
  const activeId = conversation?.status === "ACTIVE" ? selectedId : null;
  const mobileThreadVisible = mobileThreadOpen && Boolean(conversation);
  const visibleRoomId = mobileThreadVisible ? activeId : null;

  const updateConversations = useCallback((update) => {
    const next = update(conversationIndex.current);
    conversationIndex.current = next;
    setConversations(next);
  }, []);

  const loadConversations = useCallback(async ({ page = 1, signal, quiet = false } = {}) => {
    const generation = ++listGeneration.current;
    const revision = viewRevision.current;
    try {
      const { data } = await chatService.listConversations(
        instituteId, { page, limit: CONVERSATION_LIMIT }, { signal }
      );
      if (signal?.aborted || generation !== listGeneration.current || revision !== viewRevision.current) return;
      updateConversations((current) => mergeConversations(current, data.items));

      // A background refresh only updates recent entries. Keep any older pages already loaded.
      if (!quiet) {
        setConversationPage(page);
        lastConversationPage.current = page;
      }
      setHasMoreConversations(lastConversationPage.current < data.pagination.totalPages);
      setListError("");
    } catch (error) {
      if (!quiet && !signal?.aborted && generation === listGeneration.current) {
        setListError(getErrorMessage(error, "Could not load conversations."));
      }
    } finally {
      if (!signal?.aborted && generation === listGeneration.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [instituteId, updateConversations]);

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) void loadConversations({ signal: controller.signal });
    });
    return () => controller.abort();
  }, [loadConversations]);

  const loadHistory = useCallback(async (id, { cursor, signal, quiet = false } = {}) => {
    if (!id) return;
    const cutoffAtRequest = conversationIndex.current.find((item) => item.id === id)
      ?.viewerState?.historyClearedAt ?? null;
    const loadingKey = cursor ? "loadingOlder" : "loading";
    try {
      const { data } = await chatService.listMessages(
        instituteId,
        id,
        { limit: HISTORY_LIMIT, ...(cursor ? { beforeId: cursor } : {}) },
        { signal }
      );
      if (signal?.aborted) return;
      setHistory((current) => {
        if (current.id !== id || current.historyClearedAt !== cutoffAtRequest) return current;
        const visibleItems = data.items.filter((message) => isAfterClear(message, cutoffAtRequest));
        const oldestFetched = visibleItems[0];
        // If the latest page and the loaded history diverged during a disconnect,
        // restart paging at the latest page instead of showing a gap in the thread.
        const overlaps = visibleItems.some((message) => current.items.some(({ id }) => id === message.id));
        const reset = quiet && oldestFetched && current.items.length > 0 && !overlaps;
        const base = reset ? current.items.filter((message) => message.createdAt >= oldestFetched.createdAt) : current.items;
        return {
          ...current,
          items: mergeChatMessages(base, visibleItems),
          [loadingKey]: false,
          error: "",
          nextCursor: cursor || reset || !current.loadedOlder ? data.pagination.nextCursor : current.nextCursor,
          loadedOlder: Boolean(cursor) || (!reset && current.loadedOlder),
        };
      });
    } catch (error) {
      if (quiet || signal?.aborted) return;
      setHistory((current) => current.id === id && current.historyClearedAt === cutoffAtRequest
        ? { ...current, [loadingKey]: false, error: getErrorMessage(error, "Could not load messages.") }
        : current);
    }
  }, [instituteId]);

  useEffect(() => {
    if (!activeId) return;
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) void loadHistory(activeId, { signal: controller.signal });
    });
    return () => controller.abort();
  }, [activeId, loadHistory]);

  useEffect(() => {
    const pending = pendingConversations.current;
    return () => {
      for (const { controller } of pending.values()) controller.abort();
      pending.clear();
    };
  }, []);

  useEffect(() => {
    const showVisible = () => setVisible(document.visibilityState !== "hidden");
    document.addEventListener("visibilitychange", showVisible);
    return () => document.removeEventListener("visibilitychange", showVisible);
  }, []);

  const applyMessage = (message, kind) => {
    const id = message?.conversationId;
    if (!id) return;
    const target = conversationIndex.current.find((item) => item.id === id);
    if (!isAfterClear(message, target?.viewerState?.historyClearedAt)) return;
    if (target?.viewerState?.hiddenAt && kind !== "new") return;
    setHistory((current) => {
      if (current.id !== id) return current;
      if (!isAfterClear(message, current.historyClearedAt)) return current;
      if (kind === "update" && !current.items.some((item) => item.id === message.id)) return current;
      return { ...current, items: mergeChatMessages(current.items, [message]) };
    });

    if (target) {
      const latest = getLastMessage(target);
      if (kind === "update" && latest?.id !== message.id) return;
      updateConversations((current) => mergeConversations(current, [{ id, messages: [message] }]));
      return;
    }

    const pending = pendingConversations.current.get(id);
    if (pending) {
      if (kind === "new" || pending.latestMessage.id === message.id) {
        pending.latestMessage = moreRecent(pending.latestMessage, message);
      }
      return;
    }

    if (kind !== "new") return;
    const controller = new AbortController();
    const request = { controller, latestMessage: message };
    pendingConversations.current.set(id, request);
    void chatService.getConversationById(instituteId, id, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted && data?.id) {
          updateConversations((current) => mergeConversations(current, [{
            ...data,
            messages: [request.latestMessage],
          }]));
        }
      })
      .catch(() => { /* A conversation can become inaccessible before its details arrive. */ })
      .finally(() => {
        if (pendingConversations.current.get(id) === request) pendingConversations.current.delete(id);
      });
  };

  const applyRead = useCallback(({ conversationId, userId: readerId, lastReadAt }) => {
    if (!lastReadAt) return;
    updateConversations((current) => current.map((item) => item.id !== conversationId
      ? item
      : {
          ...item,
          participants: item.participants.map((participant) =>
            participant.userId === readerId && (!participant.lastReadAt || lastReadAt > participant.lastReadAt)
              ? { ...participant, lastReadAt }
              : participant
          ),
        }));
  }, [updateConversations]);

  const realtime = useChatRealtime({
    instituteId,
    conversationId: visibleRoomId,
    currentUserId: userId,
    onMessage: applyMessage,
    onRead: applyRead,
    onReconnect: () => {
      void loadConversations({ quiet: true });
      if (activeId) void loadHistory(activeId, { quiet: true });
    },
  });
  const { request: requestRealtime } = realtime;

  const mutate = useCallback(async (event, id, payload, http) => {
    const liveRequest = requestRealtime(event, { instituteId, conversationId: id }, payload);
    if (liveRequest) {
      try {
        return (await liveRequest).data;
      } catch (error) {
        if (!(error instanceof ChatTransportError)) throw error;
      }
    }
    return (await http()).data;
  }, [instituteId, requestRealtime]);

  const lastVisibleMessage = history.id === visibleRoomId ? history.items.at(-1) : null;
  const hasUnread = conversation && unreadMarker(conversation, userId);

  useEffect(() => {
    if (!visible || !visibleRoomId || !lastVisibleMessage || !hasUnread) return;
    const key = `${visibleRoomId}:${lastVisibleMessage.id}`;
    if (lastReadRequest.current === key) return;
    lastReadRequest.current = key;
    const payload = { lastMessageId: lastVisibleMessage.id };

    void mutate(CHAT_EVENTS.MARK_READ, visibleRoomId, payload, () =>
      chatService.markConversationRead(instituteId, visibleRoomId, payload)
    ).then(applyRead).catch(() => {
      if (lastReadRequest.current === key) lastReadRequest.current = null;
    });
  }, [visible, visibleRoomId, lastVisibleMessage, hasUnread, mutate, applyRead, instituteId]);

  const selectConversation = (target) => {
    if (target.id !== selectedId) {
      setSelectedId(target.id);
      setHistory(emptyHistory(
        target.status === "ACTIVE" ? target.id : null,
        target.viewerState?.historyClearedAt
      ));
      setActionError("");
    }
    setMobileThreadOpen(true);
  };

  const sendMessage = async ({ content = "", image = null }) => {
    if (!activeId || sendingRef.current || managingRef.current === activeId) return false;
    const text = content.trim();
    if (!text && !image) return false;

    const previous = pendingSend.current;
    const clientMessageId = previous?.conversationId === activeId &&
      previous.content === text && previous.image === image
      ? previous.clientMessageId : generateClientMessageId();
    pendingSend.current = { conversationId: activeId, content: text, image, clientMessageId };
    sendingRef.current = true;
    setSending(true);
    setActionError("");
    realtime.changeTyping(false);

    try {
      const payload = { content: text, clientMessageId };
      const message = image
        ? (await chatService.sendImageMessage(instituteId, activeId, { ...payload, image })).data
        : await mutate(CHAT_EVENTS.SEND_MESSAGE, activeId, payload, () =>
            chatService.sendMessage(instituteId, activeId, payload)
          );
      applyMessage(message, "new");
      pendingSend.current = null;
      return true;
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  const manageConversation = async (target, action) => {
    if (managingRef.current || sendingRef.current) return;
    const deleting = action === "delete";
    const name = getConversationDisplayName(target, userId);
    const confirmation = deleting
      ? `Delete “${name}” from your list and clear your message history?`
      : `Clear your message history in “${name}”?`;
    if (!window.confirm(confirmation)) return;

    managingRef.current = target.id;
    setManagingConversation(true);
    setManagementNotice("");
    setListError("");

    try {
      const { data } = await (deleting
        ? chatService.deleteConversation(instituteId, target.id)
        : chatService.clearConversation(instituteId, target.id));
      viewRevision.current += 1;
      updateConversations((current) => mergeConversations(current, [{
        id: target.id,
        viewerState: data,
      }]));
      const updated = conversationIndex.current.find((item) => item.id === target.id);
      const hidden = Boolean(updated.viewerState.hiddenAt);
      const cutoff = updated.viewerState.historyClearedAt;
      setHistory((current) => {
        if (current.id !== target.id) return current;
        if (hidden) return emptyHistory();
        return {
          ...emptyHistory(target.id, cutoff),
          loading: false,
          items: current.items.filter((message) => isAfterClear(message, cutoff)),
        };
      });
      if (hidden) {
        setSelectedId((current) => current === target.id ? null : current);
        if (hasMoreConversations) {
          setLoadingMore(true);
          void loadConversations({ page: lastConversationPage.current, quiet: true });
        }
      }
      if (pendingSend.current?.conversationId === target.id) pendingSend.current = null;
      setManagementNotice(hidden ? "Chat removed from your list." : "Chat history cleared.");
    } catch (error) {
      setListError(getErrorMessage(error, deleting ? "Could not delete the chat." : "Could not clear the chat."));
    } finally {
      managingRef.current = null;
      setManagingConversation(false);
    }
  };

  const editMessage = async (message) => {
    if (!activeId) return;
    const updated = window.prompt("Edit message", message.content || "")?.trim();
    if (!updated || updated === message.content) return;
    setActionError("");
    try {
      const result = await mutate(
        CHAT_EVENTS.EDIT_MESSAGE, activeId, { messageId: message.id, content: updated },
        () => chatService.editMessage(instituteId, activeId, message.id, { content: updated })
      );
      applyMessage(result, "update");
    } catch (error) {
      setActionError(getErrorMessage(error, "Could not edit the message."));
    }
  };

  const deleteMessage = async (message) => {
    if (!activeId || !window.confirm("Delete this message?")) return;
    setActionError("");
    try {
      const result = await mutate(
        CHAT_EVENTS.DELETE_MESSAGE, activeId, { messageId: message.id },
        () => chatService.deleteMessage(instituteId, activeId, message.id)
      );
      applyMessage(result, "update");
    } catch (error) {
      setActionError(getErrorMessage(error, "Could not delete the message."));
    }
  };

  const createConversation = async (kind, payload) => {
    setCreating(true);
    try {
      const { data } = await (kind === "direct"
        ? chatService.createDirectConversation(instituteId, payload)
        : chatService.createGroupConversation(instituteId, payload));
      const created = data.conversation ?? data;
      if (!created?.id) throw new Error("Could not open the new conversation.");

      // Creation responses can include participants without display profiles.
      const { data: hydrated } = await chatService.getConversationById(instituteId, created.id)
        .catch(() => ({ data: created }));
      updateConversations((current) => mergeConversations(current, [hydrated]));
      setFilter("all");
      setSearch("");
      setNewConversationOpen(false);
      selectConversation(hydrated);
    } finally {
      setCreating(false);
    }
  };

  const refreshList = (page = 1) => {
    if (page === 1) setLoading(true);
    else setLoadingMore(true);
    setListError("");
    return loadConversations({ page });
  };

  const refreshHistory = (cursor) => {
    if (!activeId) return;
    const loadingKey = cursor ? "loadingOlder" : "loading";
    setHistory((current) => ({ ...current, [loadingKey]: true, error: "" }));
    return loadHistory(activeId, { cursor });
  };

  const unreadCounts = useMemo(() => Object.fromEntries(
    conversations.filter((item) => unreadMarker(item, userId)).map(({ id }) => [id, 1])
  ), [conversations, userId]);

  const query = search.trim().toLowerCase();
  const filtered = conversations.filter((item) => {
    if (item.viewerState?.hiddenAt) return false;
    if (filter === "archived" ? item.status !== "ARCHIVED" : item.status !== "ACTIVE") return false;
    if (filter === "groups" && !isGroupConversation(item)) return false;
    if (filter === "unread" && !unreadCounts[item.id]) return false;

    return !query || [
      getConversationDisplayName(item, userId),
      getMessagePreview(getLastMessage(item)),
    ].some((value) => value.toLowerCase().includes(query));
  });

  const typingNames = realtime.typingUserIds.map((id) => {
    const member = conversation?.participants?.find(({ userId }) => userId === id);
    return member?.user?.profile?.name || member?.user?.email || "Someone";
  });

  return (
    <>
      <section aria-label="Institute chat" className="flex h-[calc(100dvh-118px)] min-h-[420px] overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] shadow-sm sm:h-[calc(100dvh-124px)]">
        <div className={`${mobileThreadVisible ? "hidden" : "flex"} min-h-0 w-full shrink-0 md:flex md:w-[min(38%,315px)] md:border-r md:border-[var(--border-color)]`}>
          <ChatSidebar
            conversations={filtered}
            loading={loading}
            error={listError}
            onRetry={() => refreshList()}
            activeFilter={filter}
            onFilterChange={setFilter}
            onNewConversation={() => setNewConversationOpen(true)}
            canCreateConversation={canCreate}
            searchQuery={search}
            onSearchChange={setSearch}
            selectedConversationId={selectedId}
            onSelectConversation={selectConversation}
            currentUserId={userId}
            onlineUserIds={realtime.onlineUserIds}
            unreadCounts={unreadCounts}
            connectionStatus={realtime.connectionStatus}
            hasMore={hasMoreConversations}
            loadingMore={loadingMore}
            onLoadMore={() => refreshList(conversationPage + 1)}
            onManageConversation={manageConversation}
            managingConversation={managingConversation || sending}
            managementNotice={managementNotice}
          />
        </div>

        <div className={`${mobileThreadVisible ? "flex" : "hidden"} min-h-0 min-w-0 flex-1 flex-col md:flex`}>
          {actionError && (
            <p role="alert" className="border-b border-[var(--border-color)] px-4 py-2 text-sm text-rose-700 dark:text-rose-300">
              {actionError}
            </p>
          )}
          <ConversationPanel
            key={conversation?.id ?? "empty"}
            conversation={conversation}
            messages={history.id === activeId && activeId ? history.items : []}
            currentUserId={userId}
            instituteId={instituteId}
            onSendMessage={sendMessage}
            onEditMessage={editMessage}
            onDeleteMessage={deleteMessage}
            onBack={() => {
              realtime.changeTyping(false);
              setMobileThreadOpen(false);
            }}
            loading={Boolean(activeId && history.loading)}
            sending={sending}
            messagesError={history.error}
            onRetryMessages={() => refreshHistory()}
            hasMore={Boolean(history.nextCursor)}
            loadingOlder={history.loadingOlder}
            onLoadOlder={() => refreshHistory(history.nextCursor)}
            typingNames={typingNames}
            onlineUserIds={realtime.onlineUserIds}
            onTypingChange={realtime.changeTyping}
            connectionStatus={realtime.connectionStatus}
          />
        </div>
      </section>

      {newConversationOpen && (
        <NewConversationModal
          isOpen
          instituteId={instituteId}
          onClose={() => setNewConversationOpen(false)}
          onCreateDirect={(payload) => createConversation("direct", payload)}
          onCreateGroup={(payload) => createConversation("group", payload)}
          loading={creating}
        />
      )}
    </>
  );
}

export default function ChatPage() {
  const { user, memberships, role } = useAuth();
  const membershipRole = role === "STUDENT" ? "INSTITUTE_STUDENT" : role;
  const membership = memberships.find((item) =>
    item.role === membershipRole && item.status === "ACTIVE"
  );
  const content = membership ? (
    <ChatWorkspace
      key={`${user.id}:${membership.instituteId}`}
      instituteId={membership.instituteId}
      membershipRole={membershipRole}
      userId={user.id}
    />
  ) : (
    <section className="flex min-h-56 flex-col items-center justify-center gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-6 text-center">
      <MessageCircle className="text-[var(--primary-color)]" aria-hidden="true" />
      <h1 className="text-lg font-bold text-[var(--text-primary)]">Institute chat</h1>
      <p className="text-sm text-[var(--text-secondary)]">An active institute membership is required to use this chat.</p>
    </section>
  );

  if (role === "STUDENT") return <StudentLayout>{content}</StudentLayout>;

  const Sidebar = role === "TRAINER" ? TrainerSidebar : InstituteSidebar;
  const Navbar = role === "TRAINER" ? TrainerNavbar : InstituteNavbar;
  return (
    <div className="min-h-screen bg-[var(--page-bg)]">
      <Sidebar />
      <div className="min-w-0 lg:ml-[260px]">
        <Navbar />
        <main className="min-w-0 p-3 sm:p-5 lg:p-6">{content}</main>
      </div>
    </div>
  );
}
