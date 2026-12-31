import { useEffect, useRef } from "react";
import { RefreshCw, X, AlertCircle, Loader2, Inbox } from "lucide-react";
import { surfaceClass, headingClass, mutedClass, primaryButton, secondaryButton, iconButton, tones } from "./styles.js";
import { humanize } from "./utils.js";

// ==================================================
// STATUS BADGE
// ==================================================

export function StatusBadge({ status }) {
  const green = [
    "ACTIVE",
    "APPLIED",
    "COMPLETED",
    "VERIFIED",
  ].includes(status);

  const red = [
    "FAILED",
    "REJECTED",
  ].includes(status);

  const gray = [
    "INACTIVE",
    "EXPIRED",
    "CANCELLED",
    "RELEASED",
  ].includes(status);

  const blue = [
    "APPROVED",
    "PROCESSING",
    "RUNNING",
  ].includes(status);

  const color = green
    ? tones.green
    : red
      ? tones.pink
      : gray
        ? "bg-slate-100 text-slate-600 dark:bg-[#393441] dark:text-[#B0A5BD]"
        : blue
          ? tones.blue
          : tones.orange;

  return (
    <span
      className={`
        inline-flex shrink-0 items-center
        gap-1.5 whitespace-nowrap
        rounded-full px-2.5 py-1.5
        text-[10px] font-semibold
        sm:text-[11px]
        ${color}
      `}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />

      {humanize(status)}
    </span>
  );
}

// ==================================================
// LOADING STATE
// ==================================================

export function LoadingState({
  label = "Loading records...",
}) {
  return (
    <div
      role="status"
      className={`flex items-center justify-center gap-2 px-5 py-14 text-sm ${mutedClass}`}
    >
      <Loader2
        size={21}
        className="animate-spin text-[#FF2454]"
      />

      {label}
    </div>
  );
}

// ==================================================
// ERROR STATE
// ==================================================

export function ErrorState({
  message,
  onRetry,
}) {
  return (
    <div
      role="alert"
      className="
        flex flex-col items-center gap-3
        rounded-xl border border-rose-100
        bg-rose-50/60 p-6 text-center
        dark:border-rose-900/40
        dark:bg-rose-950/20
      "
    >
      <AlertCircle
        size={25}
        className="text-[#FF2454]"
      />

      <h3 className={`text-sm ${headingClass}`}>
        Unable to load data
      </h3>

      <p className="max-w-lg break-words text-xs leading-5 text-rose-600 dark:text-rose-300">
        {message}
      </p>

      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className={secondaryButton}
        >
          <RefreshCw size={15} />

          Try Again
        </button>
      )}
    </div>
  );
}

// ==================================================
// EMPTY STATE
// ==================================================

export function EmptyState({
  title = "No records found",
  description = "There are no matching records.",
}) {
  return (
    <div className="flex flex-col items-center justify-center px-5 py-14 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-[#34303D]">
        <Inbox size={27} />
      </div>

      <h3 className={`mt-4 text-sm ${headingClass}`}>
        {title}
      </h3>

      <p className={`mt-2 max-w-md text-xs leading-5 ${mutedClass}`}>
        {description}
      </p>
    </div>
  );
}

// ==================================================
// SUMMARY CARD
// ==================================================

export function SummaryCard({
  title,
  value,
  description,
  icon: Icon,
  color,
  loading,
}) {
  return (
    <div className={`${surfaceClass} group p-4 sm:p-5`}>
      <div className="flex items-start justify-between gap-3">
        <div
          className={`
            rounded-xl p-3
            transition-all duration-300
            group-hover:scale-110
            group-hover:-rotate-3
            ${tones[color]}
          `}
        >
          <Icon size={23} />
        </div>

        <span className={`text-[10px] ${mutedClass}`}>
          Platform-wide
        </span>
      </div>

      <p className={`mt-4 text-sm ${mutedClass}`}>
        {title}
      </p>

      {loading ? (
        <div className="mt-2 h-9 w-24 animate-pulse rounded-lg bg-slate-100 dark:bg-[#393441]" />
      ) : (
        <h3 className={`mt-2 break-words text-2xl tabular-nums sm:text-3xl ${headingClass}`}>
          {value ?? "—"}
        </h3>
      )}

      <p className={`mt-2 text-xs leading-5 ${mutedClass}`}>
        {description}
      </p>
    </div>
  );
}

// ==================================================
// MODAL
// ==================================================

export function Modal({
  title,
  description,
  children,
  onClose,
  busy = false,
  wide = false,
}) {
  const closeRef = useRef(null);

  useEffect(() => {
    const previousOverflow =
      document.body.style.overflow;

    const previousFocus =
      document.activeElement;

    document.body.style.overflow =
      "hidden";

    closeRef.current?.focus();

    return () => {
      document.body.style.overflow =
        previousOverflow;

      previousFocus?.focus?.();
    };
  }, []);

  return (
    <div
      className="
        fixed inset-0 z-[100]
        flex items-end justify-center
        bg-slate-950/50 backdrop-blur-sm
        sm:items-center sm:p-4
      "
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) =>
          event.stopPropagation()
        }
        onKeyDown={(event) => {
          if (
            event.key === "Escape" &&
            !busy
          ) {
            onClose();
          }

          if (event.key === "Tab") {
            const focusable = [
              ...event.currentTarget.querySelectorAll(
                'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]'
              ),
            ].filter(
              (element) =>
                element.getClientRects().length > 0
            );

            if (!focusable.length) return;

            const first = focusable[0];

            const last =
              focusable[focusable.length - 1];

            if (
              event.shiftKey &&
              document.activeElement === first
            ) {
              event.preventDefault();
              last.focus();
            } else if (
              !event.shiftKey &&
              document.activeElement === last
            ) {
              event.preventDefault();
              first.focus();
            }
          }
        }}
        className={`
          surface flex max-h-[94dvh]
          w-full flex-col overflow-hidden
          rounded-t-2xl border
          border-slate-200 bg-white shadow-2xl
          sm:rounded-2xl
          dark:border-[#3B3441]
          dark:bg-[#211E27]
          ${
            wide
              ? "max-w-3xl"
              : "max-w-lg"
          }
        `}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 p-5 dark:border-[#3B3441]">
          <div className="min-w-0">
            <h2 className={`text-lg ${headingClass}`}>
              {title}
            </h2>

            {description && (
              <p className={`mt-1 text-xs leading-5 ${mutedClass}`}>
                {description}
              </p>
            )}
          </div>

          <button
            ref={closeRef}
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close dialog"
            className={iconButton}
          >
            <X size={21} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          {children}
        </div>
      </div>
    </div>
  );
}

// ==================================================
// FORM FIELD
// ==================================================

export function FormField({
  label,
  description,
  children,
}) {
  return (
    <label className="block min-w-0">
      <span className={`mb-2 block text-xs font-semibold ${mutedClass}`}>
        {label}
      </span>

      {children}

      {description && (
        <span className={`mt-1.5 block text-[10px] leading-4 ${mutedClass}`}>
          {description}
        </span>
      )}
    </label>
  );
}

// ==================================================
// FORM FOOTER
// ==================================================

export function FormFooter({
  saving,
  onClose,
  label = "Save Changes",
  disabled = false,
}) {
  return (
    <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end dark:border-[#3B3441]">
      <button
        type="button"
        disabled={saving}
        onClick={onClose}
        className={secondaryButton}
      >
        Cancel
      </button>

      <button
        type="submit"
        disabled={saving || disabled}
        className={primaryButton}
      >
        {saving && (
          <Loader2
            size={16}
            className="animate-spin"
          />
        )}

        {saving ? "Saving..." : label}
      </button>
    </div>
  );
}

// ==================================================
// INLINE FORM ERROR
// ==================================================

export function FormError({ message }) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-xs leading-5 text-rose-700 dark:bg-rose-950/20 dark:text-rose-300"
    >
      <AlertCircle
        size={17}
        className="shrink-0"
      />

      <span className="min-w-0 break-words">
        {message}
      </span>
    </div>
  );
}
