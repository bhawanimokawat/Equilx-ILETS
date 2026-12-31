import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, Send, Smile, X } from "lucide-react";

import { CHAT_IMAGE_MAX_BYTES, CHAT_IMAGE_TYPES } from "../../../services/chat/chatUtils";

const MAX_MESSAGE_LENGTH = 5000;
const EMOJIS = [
  "😀", "😂", "😊", "😍", "🤔", "🔥", "❤️", "👍", "👏", "🙏", "🎉", "💯",
  "✨", "💪", "🙌", "🤝", "🚀", "✅",
];

function formatImageSize(bytes) {
  const megabyte = 1024 * 1024;
  return bytes < megabyte
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / megabyte).toFixed(1)} MB`;
}

export default function MessageInput({ onSend, onTypingChange, sending = false, disabled = false }) {
  const [message, setMessage] = useState("");
  const [image, setImage] = useState(null);
  const [imageError, setImageError] = useState("");
  const [sendError, setSendError] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);

  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const emojiPickerRef = useRef(null);
  const previewRef = useRef(null);
  const sendingRef = useRef(false);
  const isDisabled = disabled || sending;

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.style.height = "auto";
    textarea.style.height = Math.min(textarea.scrollHeight, 112) + "px";
  }, [message]);

  useEffect(() => () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
  }, []);

  useEffect(() => {
    if (!emojiOpen) return;

    const closeOutside = (event) => {
      if (!emojiPickerRef.current?.contains(event.target)) setEmojiOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setEmojiOpen(false);
    };

    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [emojiOpen]);

  function removeImage() {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = null;
    setImage(null);
    setImageError("");
  }

  function handleAttachment(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setSendError("");
    if (!CHAT_IMAGE_TYPES.includes(file.type)) {
      setImageError("Choose a PNG, JPEG, WebP, or GIF image.");
      return;
    }
    if (file.size > CHAT_IMAGE_MAX_BYTES) {
      setImageError("Images must be 5 MB or smaller.");
      return;
    }
    if (file.size === 0) {
      setImageError("This image file is empty.");
      return;
    }

    removeImage();
    const url = URL.createObjectURL(file);
    previewRef.current = url;
    setImage({ file, url });
  }

  function changeMessage(content) {
    setMessage(content);
    setSendError("");
    onTypingChange?.(Boolean(content.trim()));
  }

  function insertEmoji(emoji) {
    const textarea = textareaRef.current;
    const start = textarea?.selectionStart ?? message.length;
    const end = textarea?.selectionEnd ?? start;
    const updated = message.slice(0, start) + emoji + message.slice(end);

    if (updated.length > MAX_MESSAGE_LENGTH) return;

    changeMessage(updated);
    setEmojiOpen(false);
    requestAnimationFrame(() => {
      if (textareaRef.current !== textarea || !textarea) return;
      textarea.focus();
      const cursor = start + emoji.length;
      textarea.setSelectionRange(cursor, cursor);
    });
  }

  async function submit() {
    const content = message.trim();
    if ((!content && !image) || !onSend || isDisabled || sendingRef.current) return;

    sendingRef.current = true;
    setSendError("");
    onTypingChange?.(false);

    try {
      const sent = await onSend({ content, image: image?.file ?? null });
      if (sent !== false) {
        setMessage("");
        removeImage();
        setEmojiOpen(false);
        requestAnimationFrame(() => textareaRef.current?.focus());
      }
    } catch (error) {
      setSendError(error?.message || "Message could not be sent. Try again.");
    } finally {
      sendingRef.current = false;
    }
  }

  function handleKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submit();
    }
  }

  const canSend = Boolean((message.trim() || image) && onSend && !isDisabled);

  return (
    <form onSubmit={(event) => {
      event.preventDefault();
      void submit();
    }}>
      {image && (
        <div className="mb-2 flex min-w-0 items-center gap-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--surface-bg)] p-2">
          <img src={image.url} alt="" className="size-11 shrink-0 rounded-lg object-cover" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[var(--text-primary)]">{image.file.name}</p>
            <p className="text-[11px] text-[var(--text-muted)]">{formatImageSize(image.file.size)}</p>
          </div>
          <button type="button" onClick={removeImage} disabled={isDisabled} aria-label="Remove attached image" className="grid size-8 shrink-0 place-items-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary-color)] disabled:opacity-40">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      {(imageError || sendError) && (
        <p role="alert" className="mb-2 wrap-break-word text-xs text-red-700 dark:text-red-300">{imageError || sendError}</p>
      )}

      <div className="flex items-end gap-1 rounded-2xl border border-[var(--border-color)] bg-[var(--input-bg)] p-1.5 focus-within:border-[var(--primary-color)] focus-within:ring-2 focus-within:ring-[var(--primary-soft)] sm:gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept={CHAT_IMAGE_TYPES.join(",")}
          disabled={isDisabled}
          onChange={handleAttachment}
          hidden
        />
        <button
          type="button"
          disabled={isDisabled}
          onClick={() => fileInputRef.current?.click()}
          aria-label="Attach an image, up to 5 MB"
          title="Attach an image up to 5 MB"
          className="grid size-9 shrink-0 place-items-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-bg)] hover:text-[var(--primary-color)] focus-visible:outline-2 focus-visible:outline-[var(--primary-color)] disabled:opacity-40"
        >
          <ImagePlus size={19} aria-hidden="true" />
        </button>

        <textarea
          ref={textareaRef}
          value={message}
          onChange={(event) => changeMessage(event.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => onTypingChange?.(false)}
          disabled={isDisabled}
          rows={1}
          maxLength={MAX_MESSAGE_LENGTH}
          placeholder={image ? "Add a caption" : "Write a message"}
          aria-label={image ? "Image caption" : "Write a message"}
          className="max-h-28 min-h-9 min-w-0 flex-1 resize-none overflow-y-auto bg-transparent px-1 py-2 text-sm leading-5 text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
        />

        <div ref={emojiPickerRef} className="relative shrink-0">
          {emojiOpen && (
            <div role="group" aria-label="Choose an emoji" className="absolute bottom-full right-0 z-20 mb-3 grid w-52 grid-cols-6 gap-1 rounded-xl border border-[var(--border-color)] bg-[var(--card-bg)] p-2 shadow-lg">
              {EMOJIS.map((emoji) => (
                <button key={emoji} type="button" disabled={isDisabled} onClick={() => insertEmoji(emoji)} className="grid size-7 place-items-center rounded-md text-lg hover:bg-[var(--surface-bg)]">
                  {emoji}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            disabled={isDisabled}
            onClick={() => setEmojiOpen((open) => !open)}
            aria-label="Add emoji"
            aria-expanded={emojiOpen}
            className="grid size-9 place-items-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-bg)] hover:text-[var(--primary-color)] focus-visible:outline-2 focus-visible:outline-[var(--primary-color)] disabled:opacity-40"
          >
            <Smile size={19} aria-hidden="true" />
          </button>
        </div>

        <button
          type="submit"
          disabled={!canSend}
          aria-label={sending ? "Sending message" : "Send message"}
          className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--primary-color)] text-white transition-colors hover:bg-[var(--primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-color)] disabled:opacity-40"
        >
          {sending ? <Loader2 size={16} aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : <Send size={16} aria-hidden="true" />}
        </button>
      </div>

      {message.length >= MAX_MESSAGE_LENGTH - 200 && (
        <p className="mt-1 text-right text-[11px] tabular-nums text-[var(--text-muted)]">
          {message.length.toLocaleString()} / {MAX_MESSAGE_LENGTH.toLocaleString()}
        </p>
      )}
    </form>
  );
}
