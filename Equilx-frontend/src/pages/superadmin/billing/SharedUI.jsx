import { useEffect, useRef } from "react";
import { CreditCard, X, CheckCircle2, Clock3, AlertCircle, RefreshCw, Loader2 } from "lucide-react";
import { surfaceClass, headingClass, mutedClass, buttonClass, iconButton, toneClasses } from "./styles.js";
import { humanize } from "./formatters.js";

// ==================================================
// STATUS PILL
// ==================================================

export function StatusPill({ status }) {
  const value = String(
    status || "UNKNOWN"
  ).toUpperCase();

  const green = [
    "SUCCEEDED",
    "SUCCESS",
    "ACTIVE",
    "REFUNDED",
    "ISSUED",
    "PROCESSED",
  ].includes(value);

  const red = [
    "FAILED",
    "EXPIRED",
    "INACTIVE",
    "VOID",
  ].includes(value);

  const blue =
    value === "PARTIALLY_REFUNDED";

  const Icon = green
    ? CheckCircle2
    : red
      ? AlertCircle
      : Clock3;

  const color = green
    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
    : red
      ? "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"
      : blue
        ? "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300"
        : "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300";

  return (
    <span
      className={`
        inline-flex shrink-0 items-center
        gap-1.5 whitespace-nowrap
        rounded-full px-2.5 py-1.5
        text-[11px] font-semibold
        ${color}
      `}
    >
      <Icon size={13} />

      {humanize(status)}
    </span>
  );
}

// ==================================================
// LOADING
// ==================================================

export function LoadingState({
  label = "Loading records...",
}) {
  return (
    <div
      role="status"
      className={`
        flex items-center justify-center
        gap-2 px-5 py-14 text-sm
        ${mutedClass}
      `}
    >
      <Loader2
        size={20}
        className="animate-spin text-[#FF2454]"
      />

      {label}
    </div>
  );
}

// ==================================================
// ERROR STATE
// ==================================================

export function ErrorState({ message, onRetry }) {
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
        size={26}
        className="text-[#FF2454]"
      />

      <p className={`text-sm ${headingClass}`}>
        Unable to load records
      </p>

      <p className="max-w-xl break-words text-xs leading-5 text-rose-600 dark:text-rose-300">
        {message}
      </p>

      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className={buttonClass}
        >
          <RefreshCw size={14} />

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
  description = "Try changing your search or filters.",
  onReset,
}) {
  return (
    <div className="px-6 py-14 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-[#34303D]">
        <CreditCard size={27} />
      </div>

      <h3 className={`mt-4 text-sm ${headingClass}`}>
        {title}
      </h3>

      <p className={`mt-2 text-xs ${mutedClass}`}>
        {description}
      </p>

      {onReset && (
        <button
          type="button"
          onClick={onReset}
          className="mt-4 text-sm font-semibold text-[#FF2454] hover:underline"
        >
          Clear Filters
        </button>
      )}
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
  label,
  icon: Icon,
  color,
  loading,
}) {
  return (
    <div className={`${surfaceClass} group p-4 sm:p-5`}>
      <div className="flex items-center justify-between gap-2">
        <div
          className={`
            shrink-0 rounded-xl p-3
            transition-all duration-300
            group-hover:scale-110
            group-hover:-rotate-3
            ${toneClasses[color]}
          `}
        >
          <Icon size={22} />
        </div>

        <span className={`text-right text-[10px] ${mutedClass}`}>
          {label}
        </span>
      </div>

      <p className={`mt-4 text-sm ${mutedClass}`}>
        {title}
      </p>

      {loading ? (
        <div className="mt-2 h-9 w-24 animate-pulse rounded-lg bg-slate-100 dark:bg-[#393441]" />
      ) : (
        <h2 className={`mt-1 break-words text-2xl tabular-nums sm:text-3xl ${headingClass}`}>
          {value ?? "—"}
        </h2>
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
  children,
  onClose,
  busy = false,
  wide = false,
}) {
  const closeRef = useRef(null);

  useEffect(() => {
    const previous =
      document.body.style.overflow;

    const previousFocus =
      document.activeElement;

    document.body.style.overflow = "hidden";

    closeRef.current?.focus();

    return () => {
      document.body.style.overflow =
        previous;

      previousFocus?.focus?.();
    };
  }, []);

  return (
    <div
      className="
        fixed inset-0 z-[80]
        flex items-end justify-center
        bg-slate-950/50
        backdrop-blur-sm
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
        }}
        className={`
          surface flex max-h-[94dvh]
          w-full flex-col overflow-hidden
          rounded-t-2xl border
          border-slate-100 bg-white
          shadow-2xl sm:rounded-2xl
          dark:border-[#3B3441]
          dark:bg-[#211E27]
          ${wide ? "max-w-3xl" : "max-w-lg"}
        `}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 p-5 dark:border-[#3B3441]">
          <h2 className={`text-lg ${headingClass}`}>
            {title}
          </h2>

          <button
            ref={closeRef}
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close modal"
            className={iconButton}
          >
            <X size={20} />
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
  children,
}) {
  return (
    <label className="block min-w-0">
      <span className={`mb-2 block text-sm font-semibold ${mutedClass}`}>
        {label}
      </span>

      {children}
    </label>
  );
}

// ==================================================
// DETAIL ROW
// ==================================================

export function DetailRow({ label, value }) {
  return (
    <div className="flex flex-col justify-between gap-2 rounded-xl bg-slate-50 p-3 transition-all duration-300 hover:bg-rose-50/70 sm:flex-row dark:bg-[#292530] dark:hover:bg-rose-950/20">
      <span className={`shrink-0 text-xs ${mutedClass}`}>
        {label}
      </span>

      <span className={`min-w-0 break-all text-sm font-semibold sm:max-w-[68%] sm:text-right ${headingClass}`}>
        {value ?? "—"}
      </span>
    </div>
  );
}

// ==================================================
// DETAIL SECTION
// ==================================================

export function DetailSection({
  title,
  fields,
}) {
  return (
    <section className="space-y-2">
      <h3 className={`mb-3 text-sm ${headingClass}`}>
        {title}
      </h3>

      {fields.map(([label, value]) => (
        <DetailRow
          key={label}
          label={label}
          value={value}
        />
      ))}
    </section>
  );
}
