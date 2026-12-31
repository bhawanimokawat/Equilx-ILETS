import { AlertCircle, Inbox, LoaderCircle } from "lucide-react";
import { panelClass, headingClass, mutedClass, iconColors } from "./styles.js";

// ==================================================
// LOADING SKELETON
// ==================================================

export function Skeleton({ className = "" }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-slate-100 dark:bg-[#34303D] ${className}`}
    />
  );
}

// ==================================================
// EMPTY / ERROR STATE
// ==================================================

export function EmptyState({
  icon: Icon = Inbox,
  title = "No data available",
  description,
  loading = false,
  error = false,
  className = "",
}) {
  return (
    <div
      className={`
        flex min-w-0 flex-col items-center
        justify-center rounded-xl border
        border-dashed border-[#E4EAF8]
        px-4 py-6 text-center
        dark:border-[#3B3441]
        ${className}
      `}
    >
      <div
        className={`
          mb-3 flex h-11 w-11 items-center
          justify-center rounded-xl
          ${error ? iconColors.pink : iconColors.blue}
        `}
      >
        {loading ? (
          <LoaderCircle
            size={21}
            className="animate-spin"
          />
        ) : error ? (
          <AlertCircle size={21} />
        ) : (
          <Icon size={21} />
        )}
      </div>

      <p className={`text-sm font-bold ${headingClass}`}>
        {loading ? "Loading..." : title}
      </p>

      {!loading && description && (
        <p
          className={`mt-1 max-w-[300px] break-words text-[11px] leading-5 ${mutedClass}`}
        >
          {description}
        </p>
      )}
    </div>
  );
}

// ==================================================
// STATUS LABEL
// ==================================================

export function StatusLabel({
  status = "unavailable",
  children,
}) {
  const styles = {
    success:
      "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30",

    error:
      "bg-rose-50 text-rose-600 dark:bg-rose-950/30",

    warning:
      "bg-amber-50 text-amber-600 dark:bg-amber-950/30",

    loading:
      "bg-blue-50 text-blue-600 dark:bg-blue-950/30",

    unavailable:
      "bg-slate-100 text-slate-500 dark:bg-[#34303D] dark:text-[#B0A5BD]",
  };

  return (
    <span
      className={`
        inline-flex items-center gap-1.5
        rounded-lg px-2.5 py-1.5
        text-[10px] font-semibold
        ${styles[status] || styles.unavailable}
      `}
    >
      {status === "loading" ? (
        <LoaderCircle
          size={11}
          className="animate-spin"
        />
      ) : (
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
      )}

      {children}
    </span>
  );
}

export function DataStatus({
  loading,
  error,
  available,
}) {
  return (
    <StatusLabel
      status={
        loading
          ? "loading"
          : error
            ? "error"
            : available
              ? "success"
              : "unavailable"
      }
    >
      {loading
        ? "Loading"
        : error
          ? "Request failed"
          : available
            ? "Live data"
            : "Unavailable"}
    </StatusLabel>
  );
}

// ==================================================
// REUSABLE PANEL
// ==================================================

export function Panel({
  title,
  subtitle,
  action,
  children,
  className = "",
}) {
  return (
    <section className={`${panelClass} ${className}`}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            className={`text-sm font-bold sm:text-base ${headingClass}`}
          >
            {title}
          </h2>

          {subtitle && (
            <p
              className={`mt-1 text-xs leading-5 ${mutedClass}`}
            >
              {subtitle}
            </p>
          )}
        </div>

        {action}
      </div>

      {children}
    </section>
  );
}
