import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AlertCircle, ArrowDown, Loader2, MessageCircle } from "lucide-react";

import MessageBubble from "./MessageBubble";

const BOTTOM_THRESHOLD = 96;

function MessageError({ error, onRetry }) {
  return (
    <div role="alert" className="flex min-w-0 items-start gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--card-bg)] px-3 py-2.5 text-xs text-[var(--text-primary)]">
      <AlertCircle size={15} className="shrink-0 text-[var(--primary-color)]" aria-hidden="true" />
      <p className="min-w-0 flex-1 wrap-break-word">{error}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="shrink-0 font-semibold text-[var(--primary-color)] underline">
          Try again
        </button>
      )}
    </div>
  );
}

export default function MessageList({
  messages = [],
  currentUserId,
  instituteId,
  conversationId,
  loading = false,
  error = "",
  onRetry,
  onLoadOlder,
  hasMore = false,
  loadingOlder = false,
  onEditMessage,
  onDeleteMessage,
  showSender = false,
}) {
  const scrollerRef = useRef(null);
  const contentRef = useRef(null);
  const previousRef = useRef(null);
  const nearBottomRef = useRef(true);
  const [showJump, setShowJump] = useState(false);

  const firstId = messages[0]?.id ?? messages[0]?.clientMessageId;
  const newest = messages[messages.length - 1];
  const lastId = newest?.id ?? newest?.clientMessageId;
  const ownLatest = newest?.senderId === currentUserId;

  useLayoutEffect(() => {
    const container = scrollerRef.current;
    const firstRow = contentRef.current?.querySelector("[data-message-id]");
    if (!container || !firstRow) {
      previousRef.current = null;
      return;
    }

    const previous = previousRef.current;
    if (!previous || (previous.lastId !== lastId && (nearBottomRef.current || ownLatest))) {
      container.scrollTop = container.scrollHeight;
    } else if (previous.firstId !== firstId) {
      const priorRow = Array.from(contentRef.current.querySelectorAll("[data-message-id]"))
        .find((row) => row.dataset.messageId === previous.firstId);
      if (priorRow) container.scrollTop += priorRow.offsetTop - previous.firstOffset;
    }

    previousRef.current = { firstId, lastId, firstOffset: firstRow.offsetTop };
  }, [firstId, lastId, ownLatest, hasMore]);

  useEffect(() => {
    const container = scrollerRef.current;
    const content = contentRef.current;
    if (!container || !content || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => {
      if (nearBottomRef.current) container.scrollTop = container.scrollHeight;
    });
    observer.observe(container);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  function handleScroll(event) {
    const container = event.currentTarget;
    const distance = container.scrollHeight - container.scrollTop - container.clientHeight;
    nearBottomRef.current = distance <= BOTTOM_THRESHOLD;
    setShowJump(distance > BOTTOM_THRESHOLD);
  }

  function jumpToLatest() {
    const container = scrollerRef.current;
    if (!container) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    container.scrollTo({ top: container.scrollHeight, behavior: reducedMotion ? "auto" : "smooth" });
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        role="region"
        aria-label="Conversation history"
        tabIndex={0}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-3 py-4 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--primary-color)] [overflow-anchor:none] sm:px-5"
      >
        <div ref={contentRef} className="relative mx-auto flex min-h-full w-full max-w-4xl shrink-0 flex-col">
          {error && <MessageError error={error} onRetry={onRetry} />}

          {loading && messages.length === 0 && (
            <div role="status" className="m-auto flex items-center gap-2 p-4 text-sm text-[var(--text-muted)]">
              <Loader2 size={17} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
              Loading messages…
            </div>
          )}

          {!loading && !error && messages.length === 0 && (
            <div className="m-auto px-3 py-6 text-center text-sm text-[var(--text-muted)]">
              <MessageCircle size={24} className="mx-auto mb-2 text-[var(--primary-color)]" aria-hidden="true" />
              No messages yet
            </div>
          )}

          {hasMore && onLoadOlder && (
            <div className="flex justify-center pb-3">
              <button
                type="button"
                onClick={onLoadOlder}
                disabled={loadingOlder}
                className="inline-flex items-center gap-2 rounded-full border border-[var(--border-color)] bg-[var(--card-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--primary-color)] hover:text-[var(--primary-color)] focus-visible:outline-2 focus-visible:outline-[var(--primary-color)] disabled:opacity-50"
              >
                {loadingOlder && <Loader2 size={13} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                {loadingOlder ? "Loading older messages…" : "Load older messages"}
              </button>
            </div>
          )}

          {messages.length > 0 && (
            <ol className="mt-auto flex flex-col gap-3">
              {messages.map((message) => (
                <li key={message.id ?? message.clientMessageId} data-message-id={message.id ?? message.clientMessageId}>
                  <MessageBubble
                    message={message}
                    currentUserId={currentUserId}
                    instituteId={instituteId}
                    conversationId={conversationId}
                    onEdit={onEditMessage}
                    onDelete={onDeleteMessage}
                    showSender={showSender}
                  />
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>

      {showJump && messages.length > 0 && (
        <button
          type="button"
          onClick={jumpToLatest}
          className="absolute bottom-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-color)] bg-[var(--card-bg)] px-3 py-2 text-xs font-semibold text-[var(--primary-color)] shadow-md hover:bg-[var(--primary-soft)] focus-visible:outline-2 focus-visible:outline-[var(--primary-color)]"
        >
          <ArrowDown size={15} aria-hidden="true" />
          Jump to latest
        </button>
      )}
    </div>
  );
}
