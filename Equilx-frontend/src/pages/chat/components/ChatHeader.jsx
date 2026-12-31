import { ArrowLeft, Users } from "lucide-react";

import { getConversationDisplayName, isGroupConversation } from "../../../services/chat/chatUtils";

function formatTyping(names) {
  if (names.length === 1) return `${names[0]} is typing…`;
  if (names.length === 2) return `${names.join(" and ")} are typing…`;
  return `${names.length} people are typing…`;
}

export default function ChatHeader({
  conversation,
  currentUserId,
  onlineUserIds,
  typingNames,
  connectionStatus,
  onBack,
}) {
  const title = getConversationDisplayName(conversation, currentUserId);
  const isGroup = isGroupConversation(conversation);
  const archived = conversation.status === "ARCHIVED";
  const participants = conversation.participants?.filter((participant) => !participant.leftAt) ?? [];
  const peer = participants.find((participant) => participant.userId !== currentUserId);
  const initials = title.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const live = connectionStatus === "live";
  const peerOnline = live && !isGroup && onlineUserIds?.has(peer?.userId);
  const onlineCount = live && isGroup
    ? participants.filter(({ userId }) => userId !== currentUserId && onlineUserIds?.has(userId)).length
    : 0;

  let subtitle = isGroup ? `${participants.length} members` : "Direct message";
  if (onlineCount > 0) subtitle += ` · ${onlineCount} online`;
  if (peerOnline) subtitle = "Online";
  if (archived) subtitle = "Archived conversation";

  const isTyping = live && !archived && typingNames.length > 0;

  return (
    <header className="flex min-h-16 shrink-0 items-center gap-2 border-b border-[var(--border-color)] bg-[var(--card-bg)] px-3 py-2.5 sm:gap-3 sm:px-5">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to conversations"
          className="grid size-9 shrink-0 place-items-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-bg)] focus-visible:outline-2 focus-visible:outline-[var(--primary-color)] lg:hidden"
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
      )}
      <div className="relative shrink-0">
        <div className="grid size-10 place-items-center overflow-hidden rounded-full bg-[var(--primary-soft)] text-sm font-bold text-[var(--primary-color)]">
          {isGroup ? (
            <Users size={19} aria-hidden="true" />
          ) : peer?.user?.profile?.avatarUrl ? (
            <img src={peer.user.profile.avatarUrl} alt="" className="size-full object-cover" />
          ) : initials}
        </div>
        {peerOnline && (
          <span aria-hidden="true" className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-[var(--card-bg)] bg-emerald-500" />
        )}
      </div>
      <div className="min-w-0">
        <h2 className="truncate text-sm font-bold text-[var(--text-primary)] sm:text-base">{title}</h2>
        <p
          role="status"
          className={`mt-0.5 truncate text-xs ${isTyping ? "font-semibold text-[var(--primary-color)]" : "text-[var(--text-muted)]"}`}
        >
          {isTyping ? formatTyping(typingNames) : subtitle}
        </p>
      </div>
    </header>
  );
}
