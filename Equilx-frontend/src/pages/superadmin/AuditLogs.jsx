import { useEffect, useRef, useState } from "react";

import {
  ShieldCheck,
  Search,
  Download,
  Eye,
  X,
  FileText,
  Clock3,
  AlertTriangle,
  Filter,
  Activity,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  AlertCircle,
  Inbox,
  RotateCcw,
  CalendarDays,
  Copy,
  Check,
} from "lucide-react";

import Sidebar from "./Sidebar.jsx";
import Navbar from "./Navbar.jsx";

import auditLogService from "../../services/super-admin/auditLogService";

// ==================================================
// SHARED STYLES
// ==================================================

const cardClass = `
  min-w-0 rounded-2xl
  border border-slate-200
  bg-white shadow-sm
  transition-all duration-300 ease-out
  hover:-translate-y-[3px]
  hover:border-[#FF2454]/25
  hover:shadow-[0_8px_30px_rgba(255,36,84,0.10)]
  dark:border-[#3B3441]
  dark:bg-[#211E27]
  dark:hover:border-[#FF2454]/30
  dark:hover:shadow-[0_8px_30px_rgba(255,36,84,0.14)]
  motion-reduce:transform-none
  motion-reduce:transition-none
`;

const inputClass = `
  w-full min-w-0 rounded-xl
  border border-slate-200
  bg-white px-3 py-2.5
  text-sm text-slate-800
  outline-none transition-all duration-300
  placeholder:text-slate-400
  hover:border-rose-200
  focus:border-[#FF2454]/50
  focus:ring-2 focus:ring-[#FF2454]/10
  dark:border-[#3B3441]
  dark:bg-[#211E27]
  dark:text-white
  dark:placeholder:text-[#82778D]
  dark:hover:border-[#FF2454]/30
`;

const primaryButton = `
  inline-flex items-center justify-center gap-2
  rounded-xl bg-[#10265F] px-4 py-2.5
  text-sm font-semibold text-white
  transition-all duration-300
  hover:-translate-y-0.5
  hover:bg-[#1B397D]
  hover:shadow-[0_6px_20px_rgba(255,36,84,0.18)]
  disabled:cursor-not-allowed
  disabled:opacity-50
  dark:bg-[#FF2454]
  dark:hover:bg-[#E51E49]
`;

const secondaryButton = `
  inline-flex items-center justify-center gap-2
  rounded-xl border border-slate-200
  bg-white px-3 py-2.5
  text-sm font-semibold text-slate-600
  transition-all duration-300
  hover:border-rose-200
  hover:bg-rose-50
  hover:text-[#FF2454]
  hover:shadow-[0_4px_15px_rgba(255,36,84,0.08)]
  disabled:cursor-not-allowed
  disabled:opacity-40
  dark:border-[#3B3441]
  dark:bg-[#292530]
  dark:text-[#B0A5BD]
  dark:hover:bg-rose-950/20
`;

const mutedClass =
  "text-slate-500 dark:text-[#B0A5BD]";

const headingClass =
  "text-[#10265F] dark:text-white";

const defaultFilters = {
  search: "",
  action: "",
  resourceType: "",
  actorId: "",
  instituteId: "",
  from: "",
  to: "",
};

// ==================================================
// FORMATTERS
// ==================================================

function formatNumber(value) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "—";
  }

  const number = Number(value);

  return Number.isFinite(number)
    ? new Intl.NumberFormat("en-IN").format(number)
    : "—";
}

function formatLabel(value) {
  if (!value) return "—";

  return String(value)
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

function formatShortDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatTime(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

// ==================================================
// PREPARE DATE FILTERS
// ==================================================

function buildRequestFilters(filters) {
  const result = {
    search: filters.search.trim(),

    action: filters.action,

    resourceType: filters.resourceType,

    actorId: filters.actorId.trim(),

    instituteId: filters.instituteId.trim(),
  };

  if (filters.from) {
    result.from = new Date(
      `${filters.from}T00:00:00.000`
    ).toISOString();
  }

  if (filters.to) {
    result.to = new Date(
      `${filters.to}T23:59:59.999`
    ).toISOString();
  }

  return result;
}

// ==================================================
// LOADING SKELETON
// ==================================================

function Skeleton({ className = "" }) {
  return (
    <div
      aria-hidden="true"
      className={`
        animate-pulse rounded-lg
        bg-slate-100 dark:bg-[#34303D]
        ${className}
      `}
    />
  );
}

// ==================================================
// SEVERITY BADGE
// ==================================================

function SeverityBadge({ severity }) {
  const normalized =
    String(severity || "").toUpperCase();

  const styles = {
    INFO: `
      bg-blue-50 text-blue-700
      dark:bg-blue-950/40 dark:text-blue-300
    `,

    WARNING: `
      bg-amber-50 text-amber-700
      dark:bg-amber-950/40 dark:text-amber-300
    `,

    ERROR: `
      bg-rose-50 text-rose-700
      dark:bg-rose-950/40 dark:text-rose-300
    `,

    CRITICAL: `
      bg-red-100 text-red-700
      dark:bg-red-950/40 dark:text-red-300
    `,
  };

  if (!severity) {
    return (
      <span
        title="Severity is not recorded by the AuditLog API."
        className="
          inline-flex items-center rounded-lg
          bg-slate-100 px-2.5 py-1
          text-xs text-slate-500
          dark:bg-[#34303D]
          dark:text-[#B0A5BD]
        "
      >
        —
      </span>
    );
  }

  return (
    <span
      className={`
        inline-flex items-center gap-1.5
        rounded-full px-2.5 py-1
        text-xs font-semibold
        ${
          styles[normalized] ||
          "bg-slate-100 text-slate-600 dark:bg-[#393441] dark:text-[#D0C7D8]"
        }
      `}
    >
      <span
        className="
          h-1.5 w-1.5 shrink-0
          rounded-full bg-current
        "
      />

      {formatLabel(severity)}
    </span>
  );
}

// ==================================================
// SUMMARY CARD
// ==================================================

function SummaryCard({
  title,
  value,
  description,
  icon: Icon,
  tone,
  loading,
}) {
  const styles = {
    blue: `
      bg-blue-50 text-blue-700
      dark:bg-blue-950/40 dark:text-blue-300
    `,

    amber: `
      bg-amber-50 text-amber-700
      dark:bg-amber-950/40 dark:text-amber-300
    `,

    rose: `
      bg-rose-50 text-rose-700
      dark:bg-rose-950/40 dark:text-rose-300
    `,

    green: `
      bg-emerald-50 text-emerald-700
      dark:bg-emerald-950/40 dark:text-emerald-300
    `,
  };

  return (
    <div className={`${cardClass} group p-5`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className={`text-sm ${mutedClass}`}>
            {title}
          </p>

          {loading ? (
            <Skeleton className="mt-3 h-8 w-24" />
          ) : (
            <h3
              className={`
                mt-2 break-words text-2xl
                font-bold ${headingClass}
              `}
            >
              {formatNumber(value)}
            </h3>
          )}
        </div>

        <div
          className={`
            shrink-0 rounded-xl p-3
            transition-all duration-300
            group-hover:scale-110
            group-hover:-rotate-3
            ${styles[tone]}
          `}
        >
          <Icon size={21} />
        </div>
      </div>

      <p
        className={`
          mt-3 text-xs leading-5
          ${mutedClass}
        `}
      >
        {description}
      </p>
    </div>
  );
}

// ==================================================
// ERROR STATE
// ==================================================

function ErrorState({
  message,
  onRetry,
}) {
  return (
    <div
      role="alert"
      className="
        flex flex-col items-center
        justify-center gap-3
        px-5 py-12 text-center
      "
    >
      <div
        className="
          flex h-12 w-12 items-center
          justify-center rounded-xl
          bg-rose-50 text-[#FF2454]
          dark:bg-rose-950/30
        "
      >
        <AlertCircle size={23} />
      </div>

      <h3 className={`font-bold ${headingClass}`}>
        Unable to load audit logs
      </h3>

      <p
        className={`
          max-w-md break-words text-sm
          ${mutedClass}
        `}
      >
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

function EmptyState({ onReset }) {
  return (
    <div
      className="
        flex flex-col items-center
        justify-center gap-3
        px-5 py-14 text-center
      "
    >
      <div
        className="
          flex h-14 w-14 items-center
          justify-center rounded-2xl
          bg-slate-100 text-slate-400
          dark:bg-[#34303D]
          dark:text-[#B0A5BD]
        "
      >
        <Inbox size={26} />
      </div>

      <h3 className={`font-bold ${headingClass}`}>
        No audit events found
      </h3>

      <p className={`text-sm ${mutedClass}`}>
        No database records match the current filters.
      </p>

      <button
        type="button"
        onClick={onReset}
        className={secondaryButton}
      >
        <RotateCcw size={15} />
        Reset Filters
      </button>
    </div>
  );
}

// ==================================================
// COPYABLE VALUE
// ==================================================

function CopyableValue({ value }) {
  const [copied, setCopied] = useState(false);

  const copyTimer = useRef(null);

  useEffect(() => {
    return () => {
      window.clearTimeout(copyTimer.current);
    };
  }, []);

  if (!value) {
    return <span>—</span>;
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(
        String(value)
      );

      setCopied(true);

      window.clearTimeout(copyTimer.current);

      copyTimer.current =
        window.setTimeout(() => {
          setCopied(false);
        }, 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex min-w-0 items-center justify-end gap-2">
      <span className="break-all">
        {value}
      </span>

      <button
        type="button"
        onClick={handleCopy}
        aria-label="Copy value"
        title={copied ? "Copied" : "Copy value"}
        className="
          shrink-0 rounded-md p-1.5
          text-slate-400
          transition-all duration-300
          hover:bg-rose-50
          hover:text-[#FF2454]
          dark:hover:bg-rose-950/30
        "
      >
        {copied ? (
          <Check size={14} className="text-emerald-500" />
        ) : (
          <Copy size={14} />
        )}
      </button>
    </div>
  );
}

// ==================================================
// DETAIL FIELD
// ==================================================

function DetailField({
  label,
  value,
  copyable = false,
}) {
  return (
    <div
      className="
        flex flex-col justify-between
        gap-2 rounded-lg
        border-b border-slate-100
        px-2 py-3
        transition-all duration-300
        hover:bg-rose-50/50
        sm:flex-row sm:items-start
        dark:border-[#3B3441]
        dark:hover:bg-rose-950/20
      "
    >
      <span
        className={`
          shrink-0 text-xs font-medium
          ${mutedClass}
        `}
      >
        {label}
      </span>

      <div
        className="
          min-w-0 break-words
          text-sm font-semibold
          text-slate-800
          sm:max-w-[70%] sm:text-right
          dark:text-white
        "
      >
        {copyable ? (
          <CopyableValue value={value} />
        ) : (
          value ?? "—"
        )}
      </div>
    </div>
  );
}

// ==================================================
// AUDIT EVENT DETAILS MODAL
// ==================================================

function AuditDetailsModal({
  logId,
  onClose,
}) {
  const [snapshot, setSnapshot] =
    useState(null);

  const [retryVersion, setRetryVersion] =
    useState(0);

  const closeButtonRef = useRef(null);

  const loading =
    snapshot?.version !== retryVersion;

  const log = loading
    ? null
    : snapshot?.data;

  const error = loading
    ? ""
    : snapshot?.error;

  // ================================================
  // FETCH SINGLE AUDIT LOG
  // ================================================

  useEffect(() => {
    let active = true;

    const controller =
      new AbortController();

    async function fetchDetails() {
      try {
        const result =
          await auditLogService.getAuditLogDetails(
            logId,
            {
              signal: controller.signal,
            }
          );

        if (active) {
          setSnapshot({
            version: retryVersion,
            data: result,
            error: "",
          });
        }
      } catch (requestError) {
        if (active) {
          setSnapshot({
            version: retryVersion,
            data: null,
            error:
              requestError?.message ||
              "Unable to fetch audit event.",
          });
        }
      }
    }

    fetchDetails();

    return () => {
      active = false;
      controller.abort();
    };
  }, [logId, retryVersion]);

  // ================================================
  // MODAL SCROLL AND KEYBOARD CONTROL
  // ================================================

  useEffect(() => {
    const previousOverflow =
      document.body.style.overflow;

    const previousFocus =
      document.activeElement;

    document.body.style.overflow = "hidden";

    closeButtonRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        onClose();
      }

      if (event.key === "Tab") {
        const dialog =
          closeButtonRef.current?.closest(
            '[role="dialog"]'
          );

        const focusable = Array.from(
          dialog?.querySelectorAll(
            'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]'
          ) || []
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
    }

    window.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      document.body.style.overflow =
        previousOverflow;

      window.removeEventListener(
        "keydown",
        handleKeyDown
      );

      previousFocus?.focus?.();
    };
  }, [onClose]);

  return (
    <div
      className="
        fixed inset-0 z-[100]
        flex items-center justify-center
        bg-slate-950/50 p-3
        backdrop-blur-[3px]
        sm:p-5
      "
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="audit-modal-title"
        className="
          flex max-h-[92vh] w-full
          max-w-2xl flex-col
          overflow-hidden rounded-2xl
          border border-white/30
          bg-white
          shadow-[0_15px_70px_rgba(255,36,84,0.15)]
          dark:border-[#3B3441]
          dark:bg-[#211E27]
        "
        onClick={(event) =>
          event.stopPropagation()
        }
      >
        {/* Modal Header */}

        <div
          className="
            flex shrink-0 items-start
            justify-between gap-4
            border-b border-slate-100
            p-4 sm:p-6
            dark:border-[#3B3441]
          "
        >
          <div className="flex min-w-0 items-start gap-3">
            <div
              className="
                flex h-11 w-11 shrink-0
                items-center justify-center
                rounded-xl bg-rose-50
                text-[#FF2454]
                dark:bg-rose-950/30
              "
            >
              <FileText size={22} />
            </div>

            <div className="min-w-0">
              <p
                className={`
                  text-[10px] font-semibold
                  uppercase tracking-wider
                  ${mutedClass}
                `}
              >
                Audit Event Details
              </p>

              <h2
                id="audit-modal-title"
                className={`
                  mt-1 break-words text-lg
                  font-bold sm:text-xl
                  ${headingClass}
                `}
              >
                {log
                  ? formatLabel(log.action)
                  : "Audit Record"}
              </h2>

              <p
                className={`
                  mt-1 break-all text-[10px]
                  ${mutedClass}
                `}
              >
                {logId}
              </p>
            </div>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="
              shrink-0 rounded-lg p-2
              text-slate-500
              transition-all duration-300
              hover:bg-rose-50
              hover:text-[#FF2454]
              dark:text-[#B0A5BD]
              dark:hover:bg-rose-950/30
            "
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Body */}

        <div
          className="
            min-h-0 flex-1
            overflow-y-auto p-4 sm:p-6
          "
        >
          {loading ? (
            <div className="space-y-4 py-3">
              <div
                className="
                  flex items-center justify-center
                  gap-2 py-3 text-sm
                  text-[#FF2454]
                "
              >
                <LoaderCircle
                  size={18}
                  className="animate-spin"
                />

                Loading audit details...
              </div>

              {Array.from(
                { length: 6 },
                (_, index) => (
                  <Skeleton
                    key={index}
                    className="h-11 w-full"
                  />
                )
              )}
            </div>
          ) : error ? (
            <ErrorState
              message={error}
              onRetry={() =>
                setRetryVersion(
                  (previous) => previous + 1
                )
              }
            />
          ) : log ? (
            <>
              {/* Event Information */}

              <div
                className="
                  mb-4 rounded-xl
                  border border-rose-100
                  bg-rose-50/50 p-3
                  dark:border-rose-900/30
                  dark:bg-rose-950/15
                "
              >
                <div
                  className="
                    flex flex-wrap items-center
                    justify-between gap-2
                  "
                >
                  <p
                    className="
                      break-all text-xs
                      font-semibold text-[#FF2454]
                    "
                  >
                    {log.action}
                  </p>

                  <SeverityBadge
                    severity={log.severity}
                  />
                </div>

                <p
                  className={`
                    mt-2 text-xs leading-5
                    ${mutedClass}
                  `}
                >
                  Source: {formatLabel(log.source)}
                </p>
              </div>

              {/* Detailed Fields */}

              <div className="space-y-1">
                <DetailField
                  label="Event ID"
                  value={log.id}
                  copyable
                />

                <DetailField
                  label="Action"
                  value={log.action}
                />

                <DetailField
                  label="Actor"
                  value={log.actor?.email}
                />

                <DetailField
                  label="Actor ID"
                  value={log.actorId}
                  copyable
                />

                <DetailField
                  label="Platform Role"
                  value={formatLabel(
                    log.actor?.platformRole
                  )}
                />

                <DetailField
                  label="Category"
                  value={log.resourceType}
                />

                <DetailField
                  label="Resource ID"
                  value={log.resourceId}
                  copyable
                />

                <DetailField
                  label="Institute"
                  value={log.institute?.name}
                />

                <DetailField
                  label="Institute ID"
                  value={log.instituteId}
                  copyable
                />

                <DetailField
                  label="Severity"
                  value={formatLabel(
                    log.severity
                  )}
                />

                <DetailField
                  label="IP Address"
                  value={log.ipAddress}
                />

                <DetailField
                  label="Request ID"
                  value={log.requestId}
                  copyable
                />

                <DetailField
                  label="Timestamp"
                  value={formatDate(
                    log.createdAt
                  )}
                />
              </div>

              {/* Real Backend Metadata */}

              <div className="mt-5">
                <div
                  className="
                    mb-3 flex items-center
                    gap-2
                  "
                >
                  <FileText
                    size={16}
                    className="text-[#FF2454]"
                  />

                  <h3
                    className={`
                      text-sm font-bold
                      ${headingClass}
                    `}
                  >
                    Event Metadata
                  </h3>
                </div>

                {log.metadata != null ? (
                  <pre
                    className="
                      max-h-72 overflow-auto
                      whitespace-pre-wrap
                      break-all rounded-xl
                      border border-slate-200
                      bg-slate-50 p-4
                      text-xs leading-6
                      text-slate-700
                      dark:border-[#3B3441]
                      dark:bg-[#17151B]
                      dark:text-[#D0C7D8]
                    "
                  >
                    {JSON.stringify(
                      log.metadata,
                      null,
                      2
                    )}
                  </pre>
                ) : (
                  <p
                    className={`
                      rounded-xl border
                      border-dashed
                      border-slate-200
                      p-4 text-xs
                      dark:border-[#3B3441]
                      ${mutedClass}
                    `}
                  >
                    No metadata recorded for this event.
                  </p>
                )}
              </div>
            </>
          ) : null}
        </div>

        {/* Modal Footer */}

        <div
          className="
            shrink-0 border-t
            border-slate-100
            p-4 sm:p-5
            dark:border-[#3B3441]
          "
        >
          <button
            type="button"
            onClick={onClose}
            className={`
              ${primaryButton}
              w-full
            `}
          >
            Close Details
          </button>
        </div>
      </div>
    </div>
  );
}

// ==================================================
// MAIN AUDIT LOGS PAGE
// ==================================================

export default function AuditLogs() {
  // ================================================
  // STATE
  // ================================================

  const [filters, setFilters] =
    useState(defaultFilters);

  const [appliedFilters, setAppliedFilters] =
    useState(defaultFilters);

  const [page, setPage] =
    useState(1);

  const [limit, setLimit] =
    useState(20);

  const [refreshVersion, setRefreshVersion] =
    useState(0);

  const [showAdvancedFilters, setShowAdvancedFilters] =
    useState(false);

  const [snapshot, setSnapshot] =
    useState(null);

  const [selectedLogId, setSelectedLogId] =
    useState(null);

  const [exporting, setExporting] =
    useState(false);

  const [exportError, setExportError] =
    useState("");

  const [filterError, setFilterError] =
    useState("");

  const [exportSuccess, setExportSuccess] =
    useState(false);

  // ================================================
  // REQUEST STATE
  // ================================================

  const requestKey = JSON.stringify({
    appliedFilters,
    page,
    limit,
    refreshVersion,
  });

  const loading =
    snapshot?.requestKey !== requestKey;

  const data = loading
    ? null
    : snapshot?.data;

  const error = loading
    ? ""
    : snapshot?.error || "";

  const logs = Array.isArray(data?.items)
    ? data.items
    : [];

  const summary = data?.summary;

  const pagination = data?.pagination;

  const availableActions = Array.isArray(
    snapshot?.data?.filters?.actions
  )
    ? snapshot.data.filters.actions
    : [];

  const availableCategories = Array.isArray(
    snapshot?.data?.filters?.resourceTypes
  )
    ? snapshot.data.filters.resourceTypes
    : [];

  // ================================================
  // FETCH REAL AUDIT LOGS
  // ================================================

  useEffect(() => {
    let active = true;

    const controller =
      new AbortController();

    async function fetchLogs() {
      try {
        const requestFilters =
          buildRequestFilters(appliedFilters);

        const result =
          await auditLogService.getAuditLogs(
            {
              ...requestFilters,
              page,
              limit,
            },
            {
              signal: controller.signal,
            }
          );

        if (!active) return;

        // Return to the last available page
        // if records changed during pagination.

        if (
          page > 1 &&
          page > result.pagination.totalPages
        ) {
          setPage(
            Math.max(
              1,
              result.pagination.totalPages
            )
          );

          return;
        }

        setSnapshot({
          requestKey,

          data: result,

          error: "",
        });
      } catch (requestError) {
        if (active) {
          setSnapshot({
            requestKey,

            data: null,

            error:
              requestError?.message ||
              "Unable to load audit logs.",
          });
        }
      }
    }

    fetchLogs();

    return () => {
      active = false;

      controller.abort();
    };
  }, [
    appliedFilters,
    page,
    limit,
    requestKey,
  ]);

  // ================================================
  // UPDATE FILTER INPUTS
  // ================================================

  function updateFilter(field, value) {
    setFilters((previous) => ({
      ...previous,
      [field]: value,
    }));

    setFilterError("");
  }

  // ================================================
  // APPLY SERVER-SIDE FILTERS
  // ================================================

  function handleApplyFilters(event) {
    event.preventDefault();

    if (
      filters.from &&
      filters.to &&
      filters.from > filters.to
    ) {
      setFilterError(
        "End date must be after or equal to start date."
      );

      return;
    }

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (
      filters.actorId.trim() &&
      !uuidPattern.test(
        filters.actorId.trim()
      )
    ) {
      setFilterError(
        "Please enter a valid Actor UUID."
      );

      return;
    }

    if (
      filters.instituteId.trim() &&
      !uuidPattern.test(
        filters.instituteId.trim()
      )
    ) {
      setFilterError(
        "Please enter a valid Institute UUID."
      );

      return;
    }

    setFilterError("");

    setPage(1);

    setAppliedFilters({
      ...filters,
    });
  }

  // ================================================
  // RESET FILTERS
  // ================================================

  function handleResetFilters() {
    setFilters({
      ...defaultFilters,
    });

    setAppliedFilters({
      ...defaultFilters,
    });

    setFilterError("");

    setExportError("");

    setExportSuccess(false);

    setPage(1);
  }

  // ================================================
  // REFRESH
  // ================================================

  function handleRefresh() {
    setRefreshVersion(
      (previous) => previous + 1
    );
  }

  // ================================================
  // EXPORT REAL BACKEND CSV
  // ================================================

  async function handleExport() {
    if (exporting || loading) {
      return;
    }

    setExporting(true);

    setExportError("");

    setExportSuccess(false);

    try {
      await auditLogService.downloadAuditLogs(
        buildRequestFilters(appliedFilters)
      );

      setExportSuccess(true);
    } catch (requestError) {
      setExportError(
        requestError?.message ||
          "Unable to export audit logs."
      );
    } finally {
      setExporting(false);
    }
  }

  // ================================================
  // PAGINATION
  // ================================================

  const totalRecords =
    pagination?.total ?? 0;

  const totalPages =
    pagination?.totalPages ?? 0;

  const firstRecord =
    logs.length > 0
      ? (page - 1) * limit + 1
      : 0;

  const lastRecord =
    logs.length > 0
      ? (page - 1) * limit + logs.length
      : 0;

  const hasActiveFilters =
    Object.values(appliedFilters).some(
      (value) => Boolean(value)
    );

  const hasUnappliedFilters =
    JSON.stringify(filters) !==
    JSON.stringify(appliedFilters);

  // ================================================
  // SUMMARY CARDS
  // ================================================

  const summaryCards = [
    {
      title: "Total Events",

      value: summary?.totalEvents,

      description:
        "All-time administrative audit records",

      icon: Activity,

      tone: "blue",
    },

    {
      title: "Critical Events",

      value: summary?.criticalEvents,

      description:
        summary?.criticalEvents == null
          ? "Severity data not recorded in audit logs"
          : "Events requiring urgent review",

      icon: AlertTriangle,

      tone: "rose",
    },

    {
      title: "Warnings",

      value: summary?.warnings,

      description:
        summary?.warnings == null
          ? "Warning count unavailable in this API"
          : "Events requiring review",

      icon: ShieldCheck,

      tone: "amber",
    },

    {
      title: "Errors",

      value: summary?.errors,

      description:
        summary?.errors == null
          ? "Error count unavailable in this API"
          : "Recorded error events",

      icon: FileText,

      tone: "green",
    },
  ];

  // ================================================
  // RENDER PAGE
  // ================================================

  return (
    <div
      className="
        min-h-screen overflow-x-hidden
        bg-[#F5F7FF] text-slate-800
        dark:bg-[#17151B] dark:text-white
      "
    >
      {/* Sidebar */}

      <Sidebar />

      {/* Main Layout */}

      <div className="min-h-screen min-w-0 lg:ml-[260px]">
        <Navbar />

        <main
          aria-busy={loading}
          className="
            mx-auto max-w-[1600px]
            min-w-0 space-y-6
            p-4 sm:p-6 lg:p-8
          "
        >
          {/* ====================================== */}
          {/* PAGE HEADER */}
          {/* ====================================== */}

          <section
            className="
              flex flex-col justify-between
              gap-4 md:flex-row md:items-center
            "
          >
            <div className="min-w-0">
              <p
                className={`
                  mb-2 text-sm
                  ${mutedClass}
                `}
              >
                Super Admin / Audit Logs
              </p>

              <h1
                className={`
                  text-2xl font-bold
                  sm:text-3xl
                  ${headingClass}
                `}
              >
                Audit{" "}
                <span className="text-[#FF2454]">
                  Logs
                </span>
              </h1>

              <p
                className={`
                  mt-2 text-sm leading-6
                  ${mutedClass}
                `}
              >
                Track administrative actions,
                account changes and platform activity.
              </p>
            </div>

            <div
              className="
                flex flex-wrap items-center
                gap-2 sm:gap-3
              "
            >
              <button
                type="button"
                onClick={handleRefresh}
                disabled={loading}
                className={secondaryButton}
              >
                <RefreshCw
                  size={16}
                  className={
                    loading
                      ? "animate-spin"
                      : ""
                  }
                />

                Refresh
              </button>

              <button
                type="button"
                onClick={handleExport}
                disabled={
                  exporting ||
                  loading ||
                  Boolean(error) ||
                  !totalRecords ||
                  hasUnappliedFilters
                }
                className={primaryButton}
              >
                {exporting ? (
                  <LoaderCircle
                    size={17}
                    className="animate-spin"
                  />
                ) : (
                  <Download size={17} />
                )}

                {exporting
                  ? "Exporting..."
                  : "Export CSV"}
              </button>
            </div>
          </section>

          {/* ====================================== */}
          {/* DATA CONNECTION STATUS */}
          {/* ====================================== */}

          <section
            className="
              flex flex-wrap items-center
              justify-between gap-3
              rounded-xl border
              border-slate-200
              bg-white px-4 py-3
              dark:border-[#3B3441]
              dark:bg-[#211E27]
            "
          >
            <div className="flex flex-wrap items-center gap-3">
              {loading ? (
                <span
                  className="
                    inline-flex items-center
                    gap-2 rounded-lg
                    bg-blue-50 px-2.5 py-1.5
                    text-xs font-semibold
                    text-blue-600
                    dark:bg-blue-950/30
                  "
                >
                  <LoaderCircle
                    size={13}
                    className="animate-spin"
                  />

                  Fetching Data
                </span>
              ) : error ? (
                <span
                  className="
                    inline-flex items-center
                    gap-2 rounded-lg
                    bg-rose-50 px-2.5 py-1.5
                    text-xs font-semibold
                    text-rose-600
                    dark:bg-rose-950/30
                  "
                >
                  <AlertCircle size={13} />

                  Request Failed
                </span>
              ) : (
                <span
                  className="
                    inline-flex items-center
                    gap-2 rounded-lg
                    bg-emerald-50
                    px-2.5 py-1.5
                    text-xs font-semibold
                    text-emerald-600
                    dark:bg-emerald-950/30
                  "
                >
                  <span
                    className="
                      h-2 w-2 rounded-full
                      bg-emerald-500
                    "
                  />

                  Live API Data
                </span>
              )}

              <span className={`text-xs ${mutedClass}`}>
                Administrative audit records
              </span>
            </div>

            <div
              className={`
                flex items-center gap-1.5
                text-[11px] ${mutedClass}
              `}
            >
              <Clock3 size={13} />

              {data?.generatedAt
                ? `Updated: ${formatDate(
                    data.generatedAt
                  )}`
                : "Waiting for response"}
            </div>
          </section>

          {/* ====================================== */}
          {/* EXPORT FEEDBACK */}
          {/* ====================================== */}

          {exportError && (
            <div
              role="alert"
              className="
                flex items-start gap-3
                rounded-xl border
                border-rose-200
                bg-rose-50 p-4
                text-sm text-rose-700
                dark:border-rose-900/40
                dark:bg-rose-950/20
                dark:text-rose-400
              "
            >
              <AlertCircle
                size={18}
                className="shrink-0"
              />

              <p className="min-w-0 flex-1 break-words">
                {exportError}
              </p>

              <button
                type="button"
                onClick={() =>
                  setExportError("")
                }
                aria-label="Dismiss export error"
              >
                <X size={17} />
              </button>
            </div>
          )}

          {exportSuccess && (
            <div
              role="status"
              className="
                flex items-center gap-3
                rounded-xl border
                border-emerald-200
                bg-emerald-50 p-4
                text-sm text-emerald-700
                dark:border-emerald-900/40
                dark:bg-emerald-950/20
                dark:text-emerald-400
              "
            >
              <Check size={18} />

              <span className="flex-1">
                CSV download started successfully.
              </span>

              <button
                type="button"
                onClick={() =>
                  setExportSuccess(false)
                }
                aria-label="Dismiss export message"
              >
                <X size={17} />
              </button>
            </div>
          )}

          {/* ====================================== */}
          {/* SUMMARY CARDS */}
          {/* ====================================== */}

          <section
            className="
              grid grid-cols-1 gap-4
              sm:grid-cols-2 xl:grid-cols-4
            "
          >
            {summaryCards.map((item) => (
              <SummaryCard
                key={item.title}
                {...item}
                loading={loading}
              />
            ))}
          </section>

          {/* ====================================== */}
          {/* AUDIT LOG TABLE PANEL */}
          {/* ====================================== */}

          <section className={cardClass}>
            {/* Panel Heading */}

            <div
              className="
                flex flex-wrap items-start
                justify-between gap-3
                border-b border-slate-100
                p-4 sm:p-5
                dark:border-[#3B3441]
              "
            >
              <div className="min-w-0">
                <h2
                  className={`
                    flex items-center gap-2
                    text-lg font-bold
                    ${headingClass}
                  `}
                >
                  <Activity
                    size={19}
                    className="text-[#FF2454]"
                  />

                  Administrative Events
                </h2>

                <p
                  className={`
                    mt-1 text-xs leading-5
                    ${mutedClass}
                  `}
                >
                  View and filter recorded platform actions.
                </p>
              </div>

              <div
                className="
                  rounded-lg bg-rose-50
                  px-3 py-2 text-xs
                  font-semibold text-[#FF2454]
                  dark:bg-rose-950/30
                "
              >
                {loading
                  ? "Loading..."
                  : error
                    ? "Unavailable"
                    : `${formatNumber(
                        summary?.filteredEvents
                      )} events`}
              </div>
            </div>

            {/* ==================================== */}
            {/* FILTERS */}
            {/* ==================================== */}

            <form
              onSubmit={handleApplyFilters}
              className="
                space-y-4 border-b
                border-slate-100
                p-4 sm:p-5
                dark:border-[#3B3441]
              "
            >
              <div
                className="
                  grid grid-cols-1 gap-3
                  md:grid-cols-2
                  xl:grid-cols-4
                "
              >
                {/* Search */}

                <div className="min-w-0 xl:col-span-2">
                  <label
                    htmlFor="audit-search"
                    className={`
                      mb-2 block text-xs
                      font-semibold ${mutedClass}
                    `}
                  >
                    Search Events
                  </label>

                  <div className="relative">
                    <Search
                      size={17}
                      className="
                        pointer-events-none
                        absolute left-3
                        top-1/2 -translate-y-1/2
                        text-slate-400
                      "
                    />

                    <input
                      id="audit-search"
                      type="search"
                      maxLength={200}
                      value={filters.search}
                      onChange={(event) =>
                        updateFilter(
                          "search",
                          event.target.value
                        )
                      }
                      placeholder="Search actions, actors or IDs..."
                      className={`
                        ${inputClass}
                        pl-10
                      `}
                    />
                  </div>
                </div>

                {/* Action Filter */}

                <div className="min-w-0">
                  <label
                    htmlFor="audit-action"
                    className={`
                      mb-2 block text-xs
                      font-semibold ${mutedClass}
                    `}
                  >
                    Action
                  </label>

                  <select
                    id="audit-action"
                    value={filters.action}
                    onChange={(event) =>
                      updateFilter(
                        "action",
                        event.target.value
                      )
                    }
                    className={inputClass}
                  >
                    <option value="">
                      All Actions
                    </option>

                    {availableActions.map((item) => (
                      <option
                        key={item.action}
                        value={item.action}
                      >
                        {formatLabel(item.action)}
                        {" "}
                        ({item.count})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Resource Type Filter */}

                <div className="min-w-0">
                  <label
                    htmlFor="audit-category"
                    className={`
                      mb-2 block text-xs
                      font-semibold ${mutedClass}
                    `}
                  >
                    Category
                  </label>

                  <select
                    id="audit-category"
                    value={filters.resourceType}
                    onChange={(event) =>
                      updateFilter(
                        "resourceType",
                        event.target.value
                      )
                    }
                    className={inputClass}
                  >
                    <option value="">
                      All Categories
                    </option>

                    {availableCategories.map(
                      (item) => (
                        <option
                          key={item.resourceType}
                          value={item.resourceType}
                        >
                          {item.resourceType}
                          {" "}
                          ({item.count})
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              {/* Filter Actions */}

              <div
                className="
                  flex flex-wrap items-center
                  justify-between gap-3
                "
              >
                <button
                  type="button"
                  aria-expanded={showAdvancedFilters}
                  aria-controls="advanced-audit-filters"
                  onClick={() =>
                    setShowAdvancedFilters(
                      (previous) => !previous
                    )
                  }
                  className={secondaryButton}
                >
                  <Filter size={15} />

                  {showAdvancedFilters
                    ? "Hide Advanced Filters"
                    : "Advanced Filters"}
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className={secondaryButton}
                  >
                    <RotateCcw size={14} />

                    Reset
                  </button>

                  <button
                    type="submit"
                    className={primaryButton}
                  >
                    <Search size={15} />

                    Apply Filters
                  </button>
                </div>
              </div>

              {/* ================================== */}
              {/* ADVANCED FILTERS */}
              {/* ================================== */}

              {showAdvancedFilters && (
                <div
                  id="advanced-audit-filters"
                  className="
                    grid grid-cols-1 gap-4
                    rounded-xl border
                    border-slate-200
                    bg-slate-50/70 p-4
                    sm:grid-cols-2
                    xl:grid-cols-4
                    dark:border-[#3B3441]
                    dark:bg-[#292530]
                  "
                >
                  {/* Start Date */}

                  <div className="min-w-0">
                    <label
                      htmlFor="audit-from"
                      className={`
                        mb-2 flex items-center
                        gap-1.5 text-xs
                        font-semibold ${mutedClass}
                      `}
                    >
                      <CalendarDays size={13} />

                      From Date
                    </label>

                    <input
                      id="audit-from"
                      type="date"
                      value={filters.from}
                      onChange={(event) =>
                        updateFilter(
                          "from",
                          event.target.value
                        )
                      }
                      className={inputClass}
                    />
                  </div>

                  {/* End Date */}

                  <div className="min-w-0">
                    <label
                      htmlFor="audit-to"
                      className={`
                        mb-2 flex items-center
                        gap-1.5 text-xs
                        font-semibold ${mutedClass}
                      `}
                    >
                      <CalendarDays size={13} />

                      To Date
                    </label>

                    <input
                      id="audit-to"
                      type="date"
                      min={filters.from || undefined}
                      value={filters.to}
                      onChange={(event) =>
                        updateFilter(
                          "to",
                          event.target.value
                        )
                      }
                      className={inputClass}
                    />
                  </div>

                  {/* Actor ID */}

                  <div className="min-w-0">
                    <label
                      htmlFor="audit-actor-id"
                      className={`
                        mb-2 block text-xs
                        font-semibold ${mutedClass}
                      `}
                    >
                      Actor ID
                    </label>

                    <input
                      id="audit-actor-id"
                      type="text"
                      value={filters.actorId}
                      onChange={(event) =>
                        updateFilter(
                          "actorId",
                          event.target.value
                        )
                      }
                      placeholder="Actor UUID"
                      className={inputClass}
                    />
                  </div>

                  {/* Institute ID */}

                  <div className="min-w-0">
                    <label
                      htmlFor="audit-institute-id"
                      className={`
                        mb-2 block text-xs
                        font-semibold ${mutedClass}
                      `}
                    >
                      Institute ID
                    </label>

                    <input
                      id="audit-institute-id"
                      type="text"
                      value={filters.instituteId}
                      onChange={(event) =>
                        updateFilter(
                          "instituteId",
                          event.target.value
                        )
                      }
                      placeholder="Institute UUID"
                      className={inputClass}
                    />
                  </div>
                </div>
              )}

              {/* Validation Error */}

              {filterError && (
                <p
                  role="alert"
                  className="
                    flex items-center gap-2
                    text-xs text-rose-600
                  "
                >
                  <AlertCircle size={15} />

                  {filterError}
                </p>
              )}

              {/* Applied Filter Indicator */}

              {hasActiveFilters && (
                <div
                  className="
                    flex flex-wrap items-center
                    gap-2
                  "
                >
                  <span className={`text-xs ${mutedClass}`}>
                    Active filters:
                  </span>

                  {Object.entries(
                    appliedFilters
                  )
                    .filter(([, value]) =>
                      Boolean(value)
                    )
                    .map(([field, value]) => (
                      <span
                        key={field}
                        className="
                          max-w-full break-all
                          rounded-lg bg-rose-50
                          px-2.5 py-1.5
                          text-[10px] font-medium
                          text-[#FF2454]
                          dark:bg-rose-950/30
                        "
                      >
                        {field}: {value}
                      </span>
                    ))}
                </div>
              )}

              {hasUnappliedFilters && (
                <p
                  className={`
                    text-[11px] ${mutedClass}
                  `}
                >
                  Click Apply Filters to update the results.
                </p>
              )}
            </form>

            {/* ==================================== */}
            {/* AUDIT LOG TABLE */}
            {/* ==================================== */}

            <div className="w-full overflow-x-auto">
              <table
                className="
                  w-full min-w-[1050px]
                  text-left text-sm
                "
              >
                <thead
                  className="
                    bg-[#F8FAFF]
                    text-xs uppercase
                    tracking-wide text-slate-500
                    dark:bg-[#292530]
                    dark:text-[#B0A5BD]
                  "
                >
                  <tr>
                    <th
                      scope="col"
                      className="px-5 py-4 font-semibold"
                    >
                      Event
                    </th>

                    <th
                      scope="col"
                      className="px-5 py-4 font-semibold"
                    >
                      Actor
                    </th>

                    <th
                      scope="col"
                      className="px-5 py-4 font-semibold"
                    >
                      Category
                    </th>

                    <th
                      scope="col"
                      className="px-5 py-4 font-semibold"
                    >
                      Severity
                    </th>

                    <th
                      scope="col"
                      className="px-5 py-4 font-semibold"
                    >
                      Timestamp
                    </th>

                    <th
                      scope="col"
                      className="px-5 py-4 font-semibold"
                    >
                      IP Address
                    </th>

                    <th
                      scope="col"
                      className="
                        px-5 py-4 text-right
                        font-semibold
                      "
                    >
                      Details
                    </th>
                  </tr>
                </thead>

                <tbody
                  className="
                    divide-y divide-slate-100
                    dark:divide-[#3B3441]
                  "
                >
                  {/* Loading Rows */}

                  {loading &&
                    Array.from(
                      { length: 6 },
                      (_, index) => (
                        <tr key={`loading-${index}`}>
                          {Array.from(
                            { length: 7 },
                            (_, cellIndex) => (
                              <td
                                key={cellIndex}
                                className="px-5 py-5"
                              >
                                <Skeleton
                                  className="
                                    h-5 w-full
                                    min-w-[45px]
                                    max-w-[160px]
                                  "
                                />
                              </td>
                            )
                          )}
                        </tr>
                      )
                    )}

                  {/* Error State */}

                  {!loading && error && (
                    <tr>
                      <td colSpan={7}>
                        <ErrorState
                          message={error}
                          onRetry={handleRefresh}
                        />
                      </td>
                    </tr>
                  )}

                  {/* Empty State */}

                  {!loading &&
                    !error &&
                    logs.length === 0 && (
                      <tr>
                        <td colSpan={7}>
                          <EmptyState
                            onReset={handleResetFilters}
                          />
                        </td>
                      </tr>
                    )}

                  {/* Real API Records */}

                  {!loading &&
                    !error &&
                    logs.map((log) => (
                      <tr
                        key={log.id}
                        className="
                          transition-all duration-300
                          hover:bg-rose-50/60
                          dark:hover:bg-rose-950/20
                        "
                      >
                        {/* Event */}

                        <td className="px-5 py-4">
                          <div className="flex items-start gap-3">
                            <div
                              className="
                                flex h-9 w-9 shrink-0
                                items-center
                                justify-center
                                rounded-lg
                                bg-rose-50
                                text-[#FF2454]
                                dark:bg-rose-950/30
                              "
                            >
                              <Activity size={17} />
                            </div>

                            <div className="min-w-0">
                              <p
                                className={`
                                  max-w-[260px]
                                  break-words
                                  font-semibold
                                  ${headingClass}
                                `}
                              >
                                {formatLabel(
                                  log.action
                                )}
                              </p>

                              <p
                                title={log.id}
                                className="
                                  mt-1 max-w-[180px]
                                  truncate
                                  font-mono text-[10px]
                                  text-slate-400
                                  dark:text-[#91869D]
                                "
                              >
                                {log.id}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Actor */}

                        <td className="px-5 py-4">
                          <p
                            className="
                              max-w-[220px]
                              break-all text-xs
                              font-semibold
                              text-slate-700
                              dark:text-[#E7E1EC]
                            "
                          >
                            {log.actor?.email ||
                              log.actorId ||
                              "—"}
                          </p>

                          <p
                            className="
                              mt-1 text-[10px]
                              text-slate-400
                              dark:text-[#91869D]
                            "
                          >
                            {formatLabel(
                              log.actor?.platformRole
                            )}
                          </p>
                        </td>

                        {/* Category */}

                        <td className="px-5 py-4">
                          <span
                            className="
                              inline-flex
                              max-w-[200px]
                              break-all rounded-lg
                              bg-blue-50 px-2.5 py-1.5
                              text-xs font-medium
                              text-blue-700
                              dark:bg-blue-950/30
                              dark:text-blue-300
                            "
                          >
                            {log.resourceType || "—"}
                          </span>

                          {log.institute?.name && (
                            <p
                              className={`
                                mt-1 max-w-[200px]
                                break-words
                                text-[10px]
                                ${mutedClass}
                              `}
                            >
                              {log.institute.name}
                            </p>
                          )}
                        </td>

                        {/* Severity */}

                        <td className="px-5 py-4">
                          <SeverityBadge
                            severity={log.severity}
                          />
                        </td>

                        {/* Timestamp */}

                        <td
                          className="
                            whitespace-nowrap
                            px-5 py-4
                          "
                        >
                          <p
                            className="
                              text-xs font-medium
                              text-slate-700
                              dark:text-[#D0C7D8]
                            "
                          >
                            {formatShortDate(
                              log.createdAt
                            )}
                          </p>

                          <p
                            className={`
                              mt-1 text-[10px]
                              ${mutedClass}
                            `}
                          >
                            {formatTime(
                              log.createdAt
                            )}
                          </p>
                        </td>

                        {/* IP Address */}

                        <td
                          className="
                            whitespace-nowrap
                            px-5 py-4
                            font-mono text-xs
                            text-slate-500
                            dark:text-[#B0A5BD]
                          "
                        >
                          {log.ipAddress || "—"}
                        </td>

                        {/* View Details */}

                        <td className="px-5 py-4 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedLogId(
                                log.id
                              )
                            }
                            aria-label={
                              `View details for ${log.id}`
                            }
                            title="View Details"
                            className="
                              inline-flex
                              items-center
                              justify-center gap-1.5
                              rounded-lg
                              border border-transparent
                              p-2.5 text-slate-500
                              transition-all duration-300
                              hover:-translate-y-0.5
                              hover:border-rose-200
                              hover:bg-rose-50
                              hover:text-[#FF2454]
                              hover:shadow-[0_4px_15px_rgba(255,36,84,0.12)]
                              dark:text-[#B0A5BD]
                              dark:hover:border-rose-900/40
                              dark:hover:bg-rose-950/30
                              dark:hover:text-[#FF4778]
                            "
                          >
                            <Eye size={17} />
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            {/* ==================================== */}
            {/* TABLE FOOTER & PAGINATION */}
            {/* ==================================== */}

            <div
              className="
                flex flex-col justify-between
                gap-4 border-t
                border-slate-100
                p-4 sm:p-5
                xl:flex-row xl:items-center
                dark:border-[#3B3441]
              "
            >
              <div
                className={`
                  flex flex-wrap items-center
                  gap-3 text-xs
                  ${mutedClass}
                `}
              >
                <span>
                  {loading
                    ? "Loading records..."
                    : error
                      ? "Records unavailable"
                      : `Showing ${firstRecord}–${lastRecord} of ${formatNumber(
                          totalRecords
                        )} events`}
                </span>

                <div className="flex items-center gap-2">
                  <label htmlFor="audit-page-size">
                    Rows:
                  </label>

                  <select
                    id="audit-page-size"
                    value={limit}
                    disabled={loading}
                    onChange={(event) => {
                      setLimit(
                        Number(event.target.value)
                      );

                      setPage(1);
                    }}
                    className="
                      rounded-lg border
                      border-slate-200
                      bg-white px-2 py-2
                      text-xs text-slate-600
                      outline-none transition-all
                      hover:border-rose-300
                      focus:border-[#FF2454]
                      dark:border-[#3B3441]
                      dark:bg-[#292530]
                      dark:text-[#D0C7D8]
                    "
                  >
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                </div>
              </div>

              <div
                className="
                  flex flex-wrap items-center
                  justify-between gap-2
                  sm:justify-start
                "
              >
                <button
                  type="button"
                  disabled={
                    loading ||
                    Boolean(error) ||
                    page <= 1
                  }
                  onClick={() => setPage(1)}
                  className={secondaryButton}
                >
                  First
                </button>

                <button
                  type="button"
                  disabled={
                    loading ||
                    Boolean(error) ||
                    page <= 1
                  }
                  onClick={() =>
                    setPage(
                      (previous) =>
                        Math.max(
                          1,
                          previous - 1
                        )
                    )
                  }
                  aria-label="Previous page"
                  className={secondaryButton}
                >
                  <ChevronLeft size={16} />

                  <span className="hidden sm:inline">
                    Previous
                  </span>
                </button>

                <div
                  className="
                    rounded-lg bg-rose-50
                    px-3 py-2.5
                    text-xs font-semibold
                    text-[#FF2454]
                    dark:bg-rose-950/30
                  "
                >
                  {loading
                    ? "Loading..."
                    : error
                      ? "—"
                      : `Page ${
                          totalPages > 0
                            ? page
                            : 0
                        } of ${totalPages}`}
                </div>

                <button
                  type="button"
                  disabled={
                    loading ||
                    Boolean(error) ||
                    !pagination?.hasNextPage
                  }
                  onClick={() =>
                    setPage(
                      (previous) => previous + 1
                    )
                  }
                  aria-label="Next page"
                  className={secondaryButton}
                >
                  <span className="hidden sm:inline">
                    Next
                  </span>

                  <ChevronRight size={16} />
                </button>

                <button
                  type="button"
                  disabled={
                    loading ||
                    Boolean(error) ||
                    !totalPages ||
                    page >= totalPages
                  }
                  onClick={() =>
                    setPage(totalPages)
                  }
                  className={secondaryButton}
                >
                  Last
                </button>
              </div>
            </div>
          </section>

          {/* ====================================== */}
          {/* SECURITY INFORMATION */}
          {/* ====================================== */}

          <section
            className="
              flex items-start gap-3
              rounded-xl border
              border-blue-100
              bg-blue-50 p-4
              text-sm text-blue-800
              transition-all duration-300
              hover:border-rose-200
              hover:shadow-[0_6px_20px_rgba(255,36,84,0.08)]
              dark:border-blue-900/40
              dark:bg-blue-950/25
              dark:text-blue-200
              dark:hover:border-rose-900/30
            "
          >
            <ShieldCheck
              size={20}
              className="mt-0.5 shrink-0"
            />

            <div className="min-w-0">
              <p className="font-semibold">
                Audit Log Security
              </p>

              <p className="mt-1 text-xs leading-6">
                Audit records are generated by the
                backend and retrieved through
                Super Admin protected APIs.
                Severity and IP address are not
                recorded in the current audit log
                response. Security events are
                monitored separately.
              </p>
            </div>
          </section>

          {/* Footer */}

          <footer
            className={`
              pb-2 text-center text-xs
              ${mutedClass}
            `}
          >
            Equilx IELTS · Super Admin Audit Logs
          </footer>
        </main>
      </div>

      {/* ========================================== */}
      {/* EVENT DETAILS MODAL */}
      {/* ========================================== */}

      {selectedLogId && (
        <AuditDetailsModal
          key={selectedLogId}
          logId={selectedLogId}
          onClose={() =>
            setSelectedLogId(null)
          }
        />
      )}
    </div>
  );
}