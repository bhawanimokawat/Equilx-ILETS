import { useState } from "react";
import { AlertCircle, Eraser, Inbox, Loader2, MoreHorizontal, Plus, Search, Trash2, Users, X } from "lucide-react";

import {
  formatConversationDate,
  getConversationDisplayName,
  getLastMessage,
  getMessagePreview,
  isGroupConversation,
} from "../../../services/chat/chatUtils";

const filters = [
  ["all", "All"],
  ["unread", "Unread"],
  ["groups", "Groups"],
  ["archived", "Archived"],
];

const connectionLabels = {
  connecting: "Connecting",
  live: "Live",
  offline: "Live updates paused",
};

const emptyLabels = {
  all: "No conversations yet",
  unread: "You're all caught up",
  groups: "No group conversations",
  archived: "No archived conversations",
};

function ConversationRow({
  conversation,
  currentUserId,
  selected,
  unreadCount,
  onlineUserIds,
  onSelect,
  actionsOpen,
  actionsBusy,
  onToggleActions,
  onManage,
}) {
  const isGroup = isGroupConversation(conversation);
  const name = getConversationDisplayName(conversation, currentUserId);
  const peer = !isGroup && conversation.participants?.find(
    (participant) => participant.userId !== currentUserId && !participant.leftAt
  );
  const online = peer && onlineUserIds?.has(peer.userId);
  const avatarUrl = peer?.user?.profile?.avatarUrl;
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const message = getLastMessage(conversation);
  const date = message?.createdAt;
  const preview = getMessagePreview(message);

  return (
    <li className={`rounded-xl border ${
      selected
        ? "border-[var(--primary-color)]/20 bg-[var(--primary-soft)]"
        : "border-transparent hover:bg-[var(--surface-bg)]"
    }`}>
      <div className="flex min-w-0 items-center gap-1 pr-1.5">
      <button
        type="button"
        aria-pressed={selected}
        onClick={() => onSelect(conversation)}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2.5 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-[var(--primary-color)]"
      >
        <span className="relative shrink-0">
          <span className={`flex size-10 items-center justify-center overflow-hidden rounded-full text-sm font-bold ${
            selected
              ? "bg-[var(--primary-color)] text-white"
              : "bg-[var(--surface-bg)] text-[var(--text-secondary)]"
          }`}>
            {avatarUrl ? (
              <img src={avatarUrl} alt="" loading="lazy" className="size-full object-cover" />
            ) : isGroup ? (
              <Users size={18} aria-hidden="true" />
            ) : initials}
          </span>
          {online && (
            <span
              className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-[var(--card-bg)] bg-emerald-500"
              aria-label="Online"
              role="img"
            />
          )}
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center justify-between gap-2">
            <span className="truncate text-sm font-semibold text-[var(--text-primary)]">{name}</span>
            {date && (
              <time dateTime={date} className="shrink-0 text-[10px] tabular-nums text-[var(--text-muted)]">
                {formatConversationDate(date)}
              </time>
            )}
          </span>
          <span className="mt-0.5 flex min-w-0 items-center justify-between gap-2">
            <span className={`truncate text-xs ${unreadCount ? "font-semibold text-[var(--text-secondary)]" : "text-[var(--text-muted)]"}`}>
              {message?.senderId === currentUserId ? "You: " : ""}
              {preview}
            </span>
            {unreadCount > 0 && (
              <span className="size-2 shrink-0 rounded-full bg-[var(--primary-color)]" aria-label="Unread conversation" role="img" />
            )}
          </span>
        </span>
      </button>
      {onManage && (
        <button
          type="button"
          aria-label={`Chat actions for ${name}`}
          aria-expanded={actionsOpen}
          title="Chat actions"
          disabled={actionsBusy}
          onClick={onToggleActions}
          className="grid size-8 shrink-0 place-items-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--card-bg)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--primary-color)] disabled:opacity-50"
        >
          <MoreHorizontal size={18} aria-hidden="true" />
        </button>
      )}
      </div>
      {actionsOpen && onManage && (
        <div role="group" aria-label={`Manage ${name}`} className="mx-2 mb-2 flex flex-wrap justify-end gap-1 border-t border-[var(--border-color)] pt-1.5">
          <button
            type="button"
            disabled={actionsBusy}
            onClick={() => onManage(conversation, "clear")}
            className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--card-bg)] focus-visible:outline-2 focus-visible:outline-[var(--primary-color)] disabled:opacity-50"
          >
            <Eraser size={14} aria-hidden="true" />
            Clear chat
          </button>
          <button
            type="button"
            disabled={actionsBusy}
            onClick={() => onManage(conversation, "delete")}
            className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-semibold text-rose-700 hover:bg-[var(--card-bg)] focus-visible:outline-2 focus-visible:outline-[var(--primary-color)] disabled:opacity-50 dark:text-rose-300"
          >
            <Trash2 size={14} aria-hidden="true" />
            Delete chat
          </button>
        </div>
      )}
    </li>
  );
}

export default function ChatSidebar({
  conversations = [],
  loading = false,
  error = "",
  onRetry,
  activeFilter = "all",
  onFilterChange,
  onNewConversation,
  onClose,
  canCreateConversation = false,
  searchQuery = "",
  onSearchChange,
  selectedConversationId,
  onSelectConversation,
  currentUserId,
  onlineUserIds,
  unreadCounts = {},
  connectionStatus = "connecting",
  hasMore = false,
  loadingMore = false,
  onLoadMore,
  onManageConversation,
  managingConversation = false,
  managementNotice = "",
}) {
  const [actionsId, setActionsId] = useState(null);

  return (
    <aside aria-label="Conversations" className="flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden bg-[var(--card-bg)]">
      <div className="shrink-0 border-b border-[var(--border-color)] px-3 pb-3 pt-3 sm:px-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-[1.05rem] font-bold tracking-tight text-[var(--text-primary)]">Conversations</h2>
            <p role="status" className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${
                connectionStatus === "live" ? "bg-emerald-500" :
                  connectionStatus === "offline" ? "bg-amber-500" : "bg-slate-400"
              }`} />
              {connectionLabels[connectionStatus] ?? connectionLabels.connecting}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {canCreateConversation && onNewConversation && (
              <button
                type="button"
                onClick={onNewConversation}
                aria-label="Start a conversation"
                title="Start a conversation"
                className="grid size-9 place-items-center rounded-xl bg-[var(--primary-color)] text-white transition-colors hover:bg-[var(--primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-color)]"
              >
                <Plus size={20} aria-hidden="true" />
              </button>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close conversations"
                className="grid size-9 place-items-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-bg)] lg:hidden"
              >
                <X size={18} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="relative">
          <Search size={17} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            aria-label="Search conversations"
            placeholder="Search conversations"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            className="h-10 w-full min-w-0 rounded-xl border border-[var(--border-color)] bg-[var(--surface-bg)] pl-9 pr-2.5 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--primary-color)] focus:ring-2 focus:ring-[var(--primary-soft)]"
          />
        </div>

        <div role="group" aria-label="Filter conversations" className="mt-2.5 flex items-center gap-1 overflow-x-auto pb-0.5">
          {filters.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={activeFilter === id}
              onClick={() => {
                setActionsId(null);
                onFilterChange(id);
              }}
              className={`shrink-0 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--primary-color)] ${
                activeFilter === id
                  ? "bg-[var(--primary-soft)] text-[var(--primary-color)]"
                  : "text-[var(--text-muted)] hover:bg-[var(--surface-bg)] hover:text-[var(--text-primary)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
        {managementNotice && (
          <p role="status" className="m-1 rounded-lg bg-[var(--surface-bg)] px-3 py-2 text-xs text-[var(--text-secondary)]">
            {managementNotice}
          </p>
        )}
        {error && (
          <div role="alert" className="m-1 flex items-start gap-2 rounded-xl bg-[var(--primary-soft)] p-3 text-xs text-[var(--text-primary)]">
            <AlertCircle size={15} className="shrink-0 text-[var(--primary-color)]" aria-hidden="true" />
            <div className="min-w-0">
              <p className="wrap-break-word">{error}</p>
              {onRetry && (
                <button type="button" onClick={onRetry} className="mt-1.5 font-semibold text-[var(--primary-color)] hover:underline">
                  Try again
                </button>
              )}
            </div>
          </div>
        )}
        {loading && conversations.length === 0 ? (
          <div role="status" className="flex items-center justify-center gap-2 px-3 py-8 text-sm text-[var(--text-muted)]">
            <Loader2 size={17} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
            Loading conversations…
          </div>
        ) : conversations.length > 0 ? (
          <ul className="space-y-0.5">
            {conversations.map((conversation) => (
              <ConversationRow
                key={conversation.id}
                conversation={conversation}
                currentUserId={currentUserId}
                selected={selectedConversationId === conversation.id}
                onlineUserIds={connectionStatus === "live" ? onlineUserIds : undefined}
                unreadCount={unreadCounts[conversation.id] ?? 0}
                onSelect={(item) => {
                  setActionsId(null);
                  onSelectConversation(item);
                }}
                actionsOpen={actionsId === conversation.id}
                actionsBusy={managingConversation}
                onToggleActions={() => setActionsId((current) => current === conversation.id ? null : conversation.id)}
                onManage={onManageConversation && ((item, action) => {
                  setActionsId(null);
                  void onManageConversation(item, action);
                })}
              />
            ))}
          </ul>
        ) : !error && (
          <div className="flex flex-col items-center px-3 py-9 text-center">
            <Inbox size={21} className="mb-2 text-[var(--text-muted)]" aria-hidden="true" />
            <p className="text-sm font-medium text-[var(--text-secondary)]">
              {searchQuery.trim() ? "No matching conversations" : emptyLabels[activeFilter]}
            </p>
          </div>
        )}
        {hasMore && onLoadMore && (
          <button
            type="button"
            disabled={loadingMore}
            onClick={onLoadMore}
            className="mt-2 w-full rounded-lg py-2 text-xs font-semibold text-[var(--primary-color)] hover:bg-[var(--primary-soft)] focus-visible:outline-2 focus-visible:outline-[var(--primary-color)] disabled:opacity-50"
          >
            {loadingMore ? "Loading conversations…" : "Load more conversations"}
          </button>
        )}
      </div>
    </aside>
  );
}
