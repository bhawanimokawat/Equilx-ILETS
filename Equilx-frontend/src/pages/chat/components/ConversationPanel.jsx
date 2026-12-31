import { MessagesSquare } from "lucide-react";

import ChatHeader from "./ChatHeader";
import MessageInput from "./MessageInput";
import MessageList from "./MessageList";
import { isGroupConversation } from "../../../services/chat/chatUtils";

export default function ConversationPanel({
  conversation,
  messages = [],
  currentUserId,
  instituteId,
  onSendMessage,
  onEditMessage,
  onDeleteMessage,
  onBack,
  loading = false,
  sending = false,
  messagesError = "",
  onRetryMessages,
  hasMore = false,
  loadingOlder = false,
  onLoadOlder,
  typingNames = [],
  onlineUserIds,
  onTypingChange,
  connectionStatus = "connecting",
}) {
  if (!conversation) {
    return (
      <section className="flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center bg-[var(--page-bg)] px-5 text-center">
        <div className="mb-3 grid size-14 place-items-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary-color)]">
          <MessagesSquare size={25} aria-hidden="true" />
        </div>
        <h2 className="text-base font-semibold text-[var(--text-primary)]">Select a conversation</h2>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="mt-3 rounded-lg px-3 py-2 text-sm font-semibold text-[var(--primary-color)] hover:bg-[var(--primary-soft)] lg:hidden"
          >
            Open conversations
          </button>
        )}
      </section>
    );
  }

  return (
    <section className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--page-bg)]">
      <ChatHeader
        conversation={conversation}
        currentUserId={currentUserId}
        onBack={onBack}
        typingNames={typingNames}
        onlineUserIds={onlineUserIds}
        connectionStatus={connectionStatus}
      />

      <MessageList
        messages={messages}
        currentUserId={currentUserId}
        instituteId={instituteId}
        conversationId={conversation.id}
        loading={loading}
        error={messagesError}
        onRetry={onRetryMessages}
        onLoadOlder={onLoadOlder}
        hasMore={hasMore}
        loadingOlder={loadingOlder}
        onEditMessage={onEditMessage}
        onDeleteMessage={onDeleteMessage}
        showSender={isGroupConversation(conversation)}
      />

      <div className="relative z-10 shrink-0 border-t border-[var(--border-color)] bg-[var(--card-bg)] px-3 py-2.5 sm:px-5">
        <div className="mx-auto w-full max-w-4xl">
          {conversation.status === "ARCHIVED" ? (
            <p className="py-2 text-center text-xs text-[var(--text-muted)]">This conversation is archived.</p>
          ) : (
            <MessageInput onSend={onSendMessage} onTypingChange={onTypingChange} sending={sending} />
          )}
        </div>
      </div>
    </section>
  );
}
