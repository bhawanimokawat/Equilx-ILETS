import { useEffect, useRef, useState } from "react";
import { Check, CheckCheck, Clock, Image as ImageIcon, MoreVertical, Pencil, Trash2 } from "lucide-react";

import chatService from "../../../services/chat/chatService";
import { CHAT_IMAGE_MAX_BYTES, CHAT_IMAGE_TYPES, formatMessageTime } from "../../../services/chat/chatUtils";

function ChatImage({ instituteId, conversationId, messageId, attachment }) {
  const imageRef = useRef(null);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const { id: attachmentId, originalName } = attachment;
  const current = result?.attempt === attempt ? result : null;

  useEffect(() => {
    if (!instituteId || !conversationId || !messageId || !attachmentId) return;

    const request = new AbortController();
    const imageBox = imageRef.current;
    let observer;
    let url;

    async function loadImage() {
      try {
        const blob = await chatService.getImageAttachment(
          instituteId, conversationId, messageId, attachmentId, { signal: request.signal }
        );
        if (request.signal.aborted) return;
        if (!CHAT_IMAGE_TYPES.includes(blob.type) || blob.size > CHAT_IMAGE_MAX_BYTES || blob.size === 0) {
          setResult({ attempt, failed: true });
          return;
        }

        url = URL.createObjectURL(blob);
        setResult({ attempt, url });
      } catch {
        if (!request.signal.aborted) setResult({ attempt, failed: true });
      }
    }

    if (typeof IntersectionObserver !== "undefined" && imageBox) {
      observer = new IntersectionObserver((entries) => {
        if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
        observer.disconnect();
        void loadImage();
      }, { rootMargin: "160px" });
      observer.observe(imageBox);
    } else {
      void loadImage();
    }

    return () => {
      observer?.disconnect();
      request.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [attachmentId, attempt, instituteId, conversationId, messageId]);

  return (
    <div ref={imageRef} className="w-64 max-w-full overflow-hidden rounded-lg bg-black/10">
      <div className="grid aspect-[4/3] place-items-center">
        {current?.url ? (
          <a
            href={current.url}
            target="_blank"
            rel="noreferrer"
            aria-label={originalName ? `Open image ${originalName}` : "Open image"}
            className="grid size-full place-items-center overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-current"
          >
            <img
              src={current.url}
              alt={originalName || "Shared image"}
              onError={() => setResult({ attempt, failed: true })}
              className="h-full max-h-64 w-full object-contain"
            />
          </a>
        ) : current?.failed ? (
          <button
            type="button"
            onClick={() => setAttempt((value) => value + 1)}
            className="px-1 text-center text-xs font-semibold underline underline-offset-2"
          >
            Image unavailable · Retry
          </button>
        ) : (
          <span role="status" className="flex items-center gap-1.5 text-xs">
            <ImageIcon size={15} aria-hidden="true" />
            Loading image…
          </span>
        )}
      </div>
    </div>
  );
}

export default function MessageBubble({
  message,
  currentUserId,
  instituteId,
  conversationId,
  onEdit,
  onDelete,
  showSender = false,
}) {
  const [menuPlacement, setMenuPlacement] = useState(null);
  const menuOpen = Boolean(menuPlacement);
  const menuRef = useRef(null);
  const senderId = message.senderId ?? message.sender?.id;
  const own = Boolean(currentUserId && senderId === currentUserId);
  const deleted = message.status === "DELETED" || Boolean(message.deletedAt);
  const edited = message.status === "EDITED" || Boolean(message.isEdited);
  const senderName = message.sender?.profile?.name || message.sender?.name || message.sender?.email || "Member";
  const avatar = message.sender?.profile?.avatarUrl;
  const content = deleted ? "This message was deleted" : message.content;
  const images = deleted
    ? []
    : (message.attachments ?? []).filter(({ mimeType, sizeBytes }) =>
      CHAT_IMAGE_TYPES.includes(mimeType) && sizeBytes <= CHAT_IMAGE_MAX_BYTES
    );
  const canEdit = own && !deleted && Boolean(content?.trim()) && Boolean(onEdit);
  const canDelete = own && !deleted && Boolean(onDelete);

  useEffect(() => {
    if (!menuOpen) return;

    function closeOutside(event) {
      if (!menuRef.current?.contains(event.target)) setMenuPlacement(null);
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") setMenuPlacement(null);
    }

    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [menuOpen]);

  function toggleMenu(event) {
    if (menuOpen) {
      setMenuPlacement(null);
      return;
    }

    const trigger = event.currentTarget;
    const history = trigger.closest('[aria-label="Conversation history"]');
    const bottom = history?.getBoundingClientRect().bottom ?? window.innerHeight;
    setMenuPlacement(bottom - trigger.getBoundingClientRect().bottom < 100 ? "above" : "below");
  }

  return (
    <div className={`group flex min-w-0 gap-2 ${own ? "justify-end" : "justify-start"}`}>
      {showSender && !own && (
        <span className="mt-5 grid size-7 shrink-0 place-items-center overflow-hidden rounded-full bg-[var(--primary-soft)] text-xs font-bold text-[var(--primary-color)]">
          {avatar ? <img src={avatar} alt="" loading="lazy" className="size-full object-cover" /> : senderName[0].toUpperCase()}
        </span>
      )}
      <div className={`relative min-w-0 max-w-[88%] sm:max-w-[75%] ${(canEdit || canDelete) ? "mr-8" : ""}`}>
        {showSender && !own && (
          <p className="mb-1 max-w-full truncate pl-1 text-xs font-semibold text-[var(--primary-color)]">{senderName}</p>
        )}

        <div className={`min-w-0 rounded-2xl px-3 py-2 shadow-xs ${
          own
            ? "rounded-br-sm bg-[var(--primary-color)] text-white"
            : "rounded-bl-sm border border-[var(--border-color)] bg-[var(--card-bg)] text-[var(--text-primary)]"
        }`}>
          {images.length > 0 && (
            <div className="space-y-1.5">
              {images.map((attachment) => (
                <ChatImage
                  key={attachment.id}
                  instituteId={instituteId}
                  conversationId={conversationId}
                  messageId={message.id}
                  attachment={attachment}
                />
              ))}
            </div>
          )}
          {content && (
            <p className={`whitespace-pre-wrap wrap-anywhere text-sm leading-5 ${deleted ? "italic opacity-75" : ""} ${images.length > 0 ? "mt-1.5" : ""}`}>
              {content}
            </p>
          )}
          {!content && images.length === 0 && message.attachments?.length > 0 && (
            <p className="text-xs opacity-75">Attachment unavailable</p>
          )}
          <div className={`mt-1 flex items-center justify-end gap-1 text-[10px] tabular-nums ${own ? "text-white/85" : "text-[var(--text-muted)]"}`}>
            {!deleted && edited && <span>Edited</span>}
            {message.createdAt && (
              <time dateTime={message.createdAt}>{formatMessageTime(message.createdAt)}</time>
            )}
            {own && !deleted && (
              message.deliveryStatus === "PROCESSING"
                ? <Clock size={12} role="img" aria-label="Sending" />
                : message.isRead || ["DELIVERED", "READ"].includes(message.deliveryStatus)
                  ? <CheckCheck size={13} role="img" aria-label={message.isRead || message.deliveryStatus === "READ" ? "Read" : "Delivered"} />
                  : <Check size={13} role="img" aria-label="Sent" />
            )}
          </div>
        </div>

        {(canEdit || canDelete) && (
          <div ref={menuRef} className="absolute -right-8 top-1 z-10">
            <button
              type="button"
              onClick={toggleMenu}
              aria-label="Message options"
              aria-expanded={menuOpen}
              className={`grid size-7 place-items-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-bg)] focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-[var(--primary-color)] ${menuOpen ? "" : "sm:opacity-0 sm:group-hover:opacity-100"}`}
            >
              <MoreVertical size={15} aria-hidden="true" />
            </button>
            {menuOpen && (
              <div className={`absolute right-0 w-36 rounded-xl border border-[var(--border-color)] bg-[var(--card-bg)] p-1 shadow-lg ${menuPlacement === "above" ? "bottom-8" : "top-8"}`}>
                {canEdit && (
                  <button type="button" onClick={() => { setMenuPlacement(null); onEdit(message); }} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--surface-bg)]">
                    <Pencil size={13} aria-hidden="true" /> Edit message
                  </button>
                )}
                {canDelete && (
                  <button type="button" onClick={() => { setMenuPlacement(null); onDelete(message); }} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-xs text-red-700 hover:bg-[var(--surface-bg)] dark:text-red-300">
                    <Trash2 size={13} aria-hidden="true" /> Delete message
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
