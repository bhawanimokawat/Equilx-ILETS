import { useEffect, useState } from "react";

import {
  Activity,
  Server,
  Database,
  BrainCircuit,
  HardDrive,
  AlertTriangle,
  Clock3,
  RefreshCw,
  Cpu,
  Zap,
  Wifi,
  Layers,
  LoaderCircle,
  CheckCircle2,
  Inbox,
  ShieldAlert,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  MemoryStick,
  Filter,
} from "lucide-react";

import Sidebar from "./Sidebar.jsx";
import Navbar from "./Navbar.jsx";

import systemHealthService from "../../services/super-admin/systemHealthService";

// ==============================================
// SHARED STYLES
// ==============================================

const hoverClass = `
  transition-all duration-300 ease-out
  hover:-translate-y-[3px]
  hover:border-[#FF2454]/25
  hover:shadow-[0_8px_30px_rgba(255,36,84,0.10)]
  dark:hover:border-[#FF2454]/30
  dark:hover:shadow-[0_8px_30px_rgba(255,36,84,0.14)]
  motion-reduce:transform-none
  motion-reduce:transition-none
`;

const panelClass = `
  min-w-0 rounded-2xl
  border border-slate-200
  bg-white shadow-sm
  dark:border-[#3B3441]
  dark:bg-[#211E27]
  ${hoverClass}
`;

const innerCardClass = `
  min-w-0 rounded-xl
  border border-slate-200
  bg-white p-4
  dark:border-[#3B3441]
  dark:bg-[#292530]
  ${hoverClass}
`;

const headingClass =
  "text-[#10265F] dark:text-white";

const mutedClass =
  "text-slate-500 dark:text-[#B0A5BD]";

const primaryButton = `
  inline-flex items-center justify-center gap-2
  rounded-xl bg-[#10265F]
  px-4 py-2.5 text-sm font-semibold
  text-white shadow-sm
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
  text-xs font-semibold text-slate-600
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

const inputClass = `
  min-w-0 w-full rounded-xl
  border border-slate-200
  bg-white px-3 py-2.5
  text-sm text-slate-700
  outline-none transition-all duration-300
  hover:border-rose-200
  focus:border-[#FF2454]/50
  focus:ring-2 focus:ring-[#FF2454]/10
  dark:border-[#3B3441]
  dark:bg-[#292530]
  dark:text-white
`;

const tones = {
  blue:
    "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",

  green:
    "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",

  orange:
    "bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300",

  purple:
    "bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300",

  red:
    "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
};

// ==============================================
// SERVICE CONFIGURATION
// ==============================================

const serviceItems = [
  {
    key: "api",
    name: "Backend API",
    description: "REST API and request handling",
    icon: Server,
    color: "blue",
  },

  {
    key: "database",
    name: "PostgreSQL Database",
    description: "Primary application database",
    icon: Database,
    color: "green",
  },

  {
    key: "ai",
    name: "AI Provider",
    description: "IELTS feedback and AI processing",
    icon: BrainCircuit,
    color: "orange",
  },

  {
    key: "storage",
    name: "File Storage",
    description: "Learning materials and uploads",
    icon: HardDrive,
    color: "purple",
  },

  {
    key: "redis",
    name: "Redis",
    description: "Application Redis connectivity",
    icon: Layers,
    color: "red",
  },

  {
    key: "queueRedis",
    name: "Queue Redis",
    description: "Background job queue connectivity",
    icon: Zap,
    color: "blue",
  },
];

const jobStatuses = [
  "QUEUED",
  "PROCESSING",
  "COMPLETED",
  "FAILED",
  "CANCELLED",
];

const jobTypes = [
  "WRITING_EVALUATION",
  "SPEAKING_EVALUATION",
  "TRANSCRIPTION",
  "FEEDBACK_GENERATION",
];

// ==============================================
// FORMATTERS
// ==============================================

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
  if (!value) return "Unavailable";

  return String(value)
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );
}

function formatResponseTime(value) {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0
  ) {
    return "—";
  }

  if (value >= 1000) {
    return `${(value / 1000).toFixed(2)} sec`;
  }

  return `${Math.round(value)} ms`;
}

function formatCheckedTime(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "medium",
  });
}

function formatUptime(value) {
  if (!value) return "—";

  const days = value.days ?? 0;
  const hours = value.hours ?? 0;
  const minutes = value.minutes ?? 0;

  return `${days}d ${hours}h ${minutes}m`;
}

function formatBytes(value) {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0
  ) {
    return "—";
  }

  if (value === 0) return "0 B";

  const units = [
    "B",
    "KB",
    "MB",
    "GB",
    "TB",
  ];

  const index = Math.min(
    Math.floor(Math.log(value) / Math.log(1024)),
    units.length - 1
  );

  return `${(
    value / Math.pow(1024, index)
  ).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

function formatPercent(value) {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value)
  ) {
    return "—";
  }

  return `${value.toFixed(1)}%`;
}

function canRequestRecovery(job) {
  return (
    job?.status === "FAILED" &&
    job?.jobType === "WRITING_EVALUATION"
  );
}

// ==============================================
// LOADING SKELETON
// ==============================================

function Skeleton({ className = "" }) {
  return (
    <div
      aria-hidden="true"
      className={`
        animate-pulse rounded-lg
        bg-slate-100 dark:bg-[#393441]
        ${className}
      `}
    />
  );
}

// ==============================================
// STATUS BADGE
// ==============================================

function StatusBadge({ status }) {
  const styles = {
    OPERATIONAL: tones.green,
    COMPLETED: tones.green,
    DETECTED: tones.green,

    PROCESSING: tones.blue,
    CHECKING: tones.blue,

    DEGRADED: tones.orange,
    PARTIALLY_VERIFIED: tones.orange,
    NOT_VERIFIED: tones.orange,
    NOT_INITIALIZED: tones.orange,
    NO_WORKERS_DETECTED: tones.orange,

    FAILED: tones.red,
    REQUEST_FAILED: tones.red,
    UNAVAILABLE: tones.red,
  };

  const normalized = status || "UNKNOWN";

  return (
    <span
      className={`
        inline-flex shrink-0 items-center gap-1.5
        rounded-full px-2.5 py-1
        text-[10px] font-semibold sm:text-xs
        ${
          styles[normalized] ||
          "bg-slate-100 text-slate-600 dark:bg-[#393441] dark:text-[#D0C7D8]"
        }
      `}
    >
      {normalized === "CHECKING" ? (
        <LoaderCircle
          size={12}
          className="animate-spin"
        />
      ) : (
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
      )}

      {formatLabel(normalized)}
    </span>
  );
}

// ==============================================
// ERROR STATE
// ==============================================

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
        rounded-xl border border-rose-100
        bg-rose-50/50 p-6 text-center
        dark:border-rose-900/30
        dark:bg-rose-950/15
      "
    >
      <AlertCircle
        size={25}
        className="text-[#FF2454]"
      />

      <p className={`text-sm font-bold ${headingClass}`}>
        Unable to load data
      </p>

      <p className="max-w-lg break-words text-xs leading-5 text-rose-600 dark:text-rose-400">
        {message}
      </p>

      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className={secondaryButton}
        >
          <RefreshCw size={14} />
          Try Again
        </button>
      )}
    </div>
  );
}

// ==============================================
// EMPTY STATE
// ==============================================

function EmptyState({
  title = "No data available",
  description,
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-4 py-10 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-[#34303D]">
        <Inbox size={26} />
      </div>

      <p className={`text-sm font-bold ${headingClass}`}>
        {title}
      </p>

      {description && (
        <p className={`max-w-md text-xs leading-5 ${mutedClass}`}>
          {description}
        </p>
      )}
    </div>
  );
}

// ==============================================
// METRIC CARD
// ==============================================

function MetricCard({
  title,
  value,
  detail,
  icon: Icon,
  tone,
  loading = false,
}) {
  return (
    <div className={`${panelClass} group p-5`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className={`text-sm ${mutedClass}`}>
            {title}
          </p>

          {loading ? (
            <Skeleton className="mt-3 h-8 w-24 max-w-full" />
          ) : (
            <h3
              className={`
                mt-2 break-words text-2xl
                font-bold tabular-nums
                ${headingClass}
              `}
            >
              {value ?? "—"}
            </h3>
          )}
        </div>

        <div
          className={`
            shrink-0 rounded-xl p-3
            transition-all duration-300
            group-hover:scale-110
            group-hover:-rotate-3
            ${tones[tone] || tones.blue}
          `}
        >
          <Icon size={21} />
        </div>
      </div>

      <p className={`mt-3 text-xs leading-5 ${mutedClass}`}>
        {detail}
      </p>
    </div>
  );
}

// ==============================================
// SERVICE MONITORING CARD
// ==============================================

function ServiceCard({
  config,
  service,
  resources,
  loading,
  error,
}) {
  const Icon = config.icon;

  const status = loading
    ? "CHECKING"
    : error
      ? "REQUEST_FAILED"
      : service?.status || "UNKNOWN";

  const locations = Array.isArray(
    service?.locations
  )
    ? service.locations
    : [];

  return (
    <div className={`${innerCardClass} group`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div
            className={`
              shrink-0 rounded-xl p-3
              transition-all duration-300
              group-hover:scale-110
              group-hover:-rotate-3
              ${tones[config.color] || tones.blue}
            `}
          >
            <Icon size={21} />
          </div>

          <div className="min-w-0">
            <h3 className={`text-sm font-semibold sm:text-base ${headingClass}`}>
              {service?.name || config.name}
            </h3>

            <p className={`mt-1 text-xs leading-5 ${mutedClass}`}>
              {config.description}
            </p>
          </div>
        </div>

        <StatusBadge status={status} />
      </div>

      <div className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 dark:border-[#3B3441]">
        <div className="min-w-0">
          <p className={`text-xs ${mutedClass}`}>
            Uptime
          </p>

          <p className={`mt-1 break-words font-bold ${headingClass}`}>
            {config.key === "api"
              ? formatUptime(
                  resources?.uptime?.backend
                )
              : "—"}
          </p>

          <p className={`mt-1 text-[10px] ${mutedClass}`}>
            {config.key === "api"
              ? "Backend process uptime"
              : "Historical uptime not monitored"}
          </p>
        </div>

        <div className="min-w-0">
          <p className={`text-xs ${mutedClass}`}>
            Response time
          </p>

          <p className={`mt-1 break-words font-bold ${headingClass}`}>
            {loading
              ? "Checking..."
              : formatResponseTime(
                  service?.responseTimeMs
                )}
          </p>

          <p className={`mt-1 text-[10px] ${mutedClass}`}>
            {service?.checkType
              ? formatLabel(service.checkType)
              : "Current service check"}
          </p>
        </div>
      </div>

      {config.key === "ai" && service && (
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-[#211E27]">
            <p className={`text-[10px] ${mutedClass}`}>
              Provider
            </p>

            <p className={`mt-1 text-xs font-bold ${headingClass}`}>
              {formatLabel(service.provider)}
            </p>
          </div>

          <div className="rounded-lg bg-slate-50 p-3 dark:bg-[#211E27]">
            <p className={`text-[10px] ${mutedClass}`}>
              Configured
            </p>

            <p className={`mt-1 text-xs font-bold ${headingClass}`}>
              {typeof service.configured === "boolean"
                ? service.configured
                  ? "Yes"
                  : "No"
                : "—"}
            </p>
          </div>
        </div>
      )}

      {config.key === "storage" && service && (
        <div className="mt-4 space-y-3">
          <p className={`text-xs font-semibold ${headingClass}`}>
            Storage Locations:{" "}
            {formatNumber(
              service.operationalLocations
            )}{" "}
            /{" "}
            {formatNumber(
              service.totalLocations
            )}
          </p>

          {locations.map((location, index) => (
            <div
              key={location.key || index}
              className="
                flex flex-wrap items-center
                justify-between gap-2 rounded-lg
                bg-slate-50 p-3
                transition-colors duration-300
                hover:bg-rose-50/60
                dark:bg-[#211E27]
                dark:hover:bg-rose-950/20
              "
            >
              <span className={`text-xs font-medium ${headingClass}`}>
                {location.name ||
                  formatLabel(location.key)}
              </span>

              <StatusBadge
                status={location.status}
              />
            </div>
          ))}
        </div>
      )}

      <div
        className={`
          mt-4 break-words rounded-lg
          bg-slate-50 px-3 py-2
          text-xs leading-5
          dark:bg-[#211E27]
          ${mutedClass}
        `}
      >
        {loading
          ? "Checking service availability..."
          : error
            ? error
            : service?.message ||
              "Current service monitoring result."}
      </div>
    </div>
  );
}

// ==============================================
// RESOURCE PROGRESS BAR
// ==============================================

function ResourceBar({
  name,
  value,
  detail,
  color,
  icon: Icon,
}) {
  const available =
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100;

  return (
    <div className={`${innerCardClass} group`}>
      <div className="mb-3 flex items-center gap-3">
        <div
          className="
            flex h-10 w-10 shrink-0
            items-center justify-center
            rounded-xl bg-rose-50
            text-[#FF2454]
            transition-transform duration-300
            group-hover:scale-110
            dark:bg-rose-950/25
          "
        >
          <Icon size={18} />
        </div>

        <div className="min-w-0 flex-1">
          <p className={`text-sm font-semibold ${headingClass}`}>
            {name}
          </p>

          <p className={`mt-1 text-[11px] ${mutedClass}`}>
            {detail}
          </p>
        </div>

        <span className={`shrink-0 text-lg font-bold ${headingClass}`}>
          {available
            ? formatPercent(value)
            : "—"}
        </span>
      </div>

      <div
        className="
          h-2.5 overflow-hidden rounded-full
          bg-slate-100 dark:bg-[#393441]
        "
      >
        {available && (
          <div
            role="progressbar"
            aria-label={name}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={value}
            className={`
              h-full rounded-full
              transition-all duration-500
              ${color}
            `}
            style={{
              width: `${value}%`,
            }}
          />
        )}
      </div>

      {!available && (
        <p className={`mt-2 text-[10px] ${mutedClass}`}>
          This metric is not available.
        </p>
      )}
    </div>
  );
}

// ==============================================
// SMALL RESOURCE METRIC
// ==============================================

function SmallMetric({
  title,
  value,
  detail,
}) {
  return (
    <div className={innerCardClass}>
      <p className={`text-xs ${mutedClass}`}>
        {title}
      </p>

      <p className={`mt-2 break-words text-lg font-bold ${headingClass}`}>
        {value ?? "—"}
      </p>

      {detail && (
        <p className={`mt-1 text-[10px] leading-4 ${mutedClass}`}>
          {detail}
        </p>
      )}
    </div>
  );
}

// ==============================================
// RESOURCE UTILIZATION
// ==============================================

function ResourceUtilization({
  resources,
  loading,
  error,
  onRefresh,
}) {
  const resourceItems = [
    {
      name: "CPU Usage",

      value: resources?.cpu?.hostUsagePercent,

      detail: `${formatNumber(
        resources?.cpu?.logicalCores
      )} logical cores`,

      icon: Cpu,

      color: "bg-blue-600",
    },

    {
      name: "Memory Usage",

      value:
        resources?.memory?.host?.usagePercent,

      detail: `${formatBytes(
        resources?.memory?.host?.usedBytes
      )} / ${formatBytes(
        resources?.memory?.host?.totalBytes
      )}`,

      icon: MemoryStick,

      color: "bg-violet-600",
    },

    {
      name: "Database Connections",

      value:
        resources?.databaseConnections
          ?.usagePercent,

      detail: "Connection utilization not monitored",

      icon: Database,

      color: "bg-emerald-600",
    },

    {
      name: "Storage Usage",

      value:
        resources?.storageCapacity
          ?.usagePercent,

      detail: "Storage capacity not monitored",

      icon: HardDrive,

      color: "bg-orange-500",
    },

    {
      name: "Backend Heap Usage",

      value:
        resources?.memory?.backendProcess
          ?.heapUsagePercent,

      detail: `${formatBytes(
        resources?.memory?.backendProcess
          ?.heapUsedBytes
      )} / ${formatBytes(
        resources?.memory?.backendProcess
          ?.heapTotalBytes
      )}`,

      icon: Server,

      color: "bg-[#FF4778]",
    },

    {
      name: "Backend CPU Share",

      value:
        resources?.cpu?.backendHostSharePercent,

      detail: "Backend share of host CPU capacity",

      icon: Activity,

      color: "bg-cyan-500",
    },
  ];

  return (
    <section className={`${panelClass} p-5 sm:p-6`}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="shrink-0 rounded-xl bg-blue-50 p-3 text-[#2454A6] dark:bg-blue-950/40 dark:text-blue-300">
            <Cpu size={21} />
          </div>

          <div className="min-w-0">
            <h2 className={`font-bold ${headingClass}`}>
              Resource Utilization
            </h2>

            <p className={`mt-1 text-sm ${mutedClass}`}>
              Current backend host resource usage.
            </p>
          </div>
        </div>

        <StatusBadge
          status={
            loading
              ? "CHECKING"
              : error
                ? "REQUEST_FAILED"
                : resources
                  ? "PARTIALLY_VERIFIED"
                  : "UNKNOWN"
          }
        />
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {Array.from(
            { length: 6 },
            (_, index) => (
              <Skeleton
                key={index}
                className="h-24 w-full"
              />
            )
          )}
        </div>
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={onRefresh}
        />
      ) : !resources ? (
        <EmptyState
          title="Resource metrics unavailable"
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {resourceItems.map((item) => (
              <ResourceBar
                key={item.name}
                {...item}
              />
            ))}
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <SmallMetric
              title="Host Uptime"
              value={formatUptime(
                resources.uptime?.host
              )}
              detail="Operating system uptime"
            />

            <SmallMetric
              title="Backend Uptime"
              value={formatUptime(
                resources.uptime?.backend
              )}
              detail="Current Node.js process"
            />

            <SmallMetric
              title="Backend Memory"
              value={formatBytes(
                resources.memory?.backendProcess
                  ?.rssBytes
              )}
              detail="Resident memory usage"
            />

            <SmallMetric
              title="CPU Sampling"
              value={formatResponseTime(
                resources.cpu?.samplingDurationMs
              )}
              detail="CPU counter measurement interval"
            />
          </div>

          <p className={`mt-4 text-[11px] leading-5 ${mutedClass}`}>
            Sampled at:{" "}
            {formatCheckedTime(
              resources.generatedAt
            )}
            . Metrics describe the current backend
            host, not the entire infrastructure.
          </p>
        </>
      )}
    </section>
  );
}

// ==============================================
// JOB DETAILS FIELD
// ==============================================

function DetailField({
  title,
  value,
}) {
  return (
    <div
      className="
        flex flex-col justify-between gap-2
        rounded-lg border-b border-slate-100
        px-2 py-3
        transition-colors duration-300
        hover:bg-rose-50/50
        sm:flex-row sm:items-start
        dark:border-[#3B3441]
        dark:hover:bg-rose-950/15
      "
    >
      <span className={`shrink-0 text-xs ${mutedClass}`}>
        {title}
      </span>

      <span className={`min-w-0 break-all text-sm font-semibold sm:max-w-[70%] sm:text-right ${headingClass}`}>
        {value ?? "—"}
      </span>
    </div>
  );
}

// ==============================================
// JOB DETAILS MODAL
// ==============================================

function JobDetailsModal({
  jobId,
  onClose,
  onRecovered,
}) {
  const [snapshot, setSnapshot] =
    useState(null);

  const [version, setVersion] =
    useState(0);

  const [retrying, setRetrying] =
    useState(false);

  const [retryError, setRetryError] =
    useState("");

  const [recovery, setRecovery] =
    useState(null);

  const [confirmRetry, setConfirmRetry] =
    useState(false);

  const loading =
    snapshot?.version !== version;

  const job = loading
    ? null
    : snapshot?.data;

  const error = loading
    ? ""
    : snapshot?.error || "";

  useEffect(() => {
    let active = true;

    const controller =
      new AbortController();

    async function loadDetails() {
      try {
        const data =
          await systemHealthService.getBackgroundJobDetails(
            jobId,
            {
              signal: controller.signal,
            }
          );

        if (active) {
          setSnapshot({
            version,
            data,
            error: "",
          });
        }
      } catch (requestError) {
        if (active) {
          setSnapshot({
            version,
            data: null,
            error:
              requestError?.message ||
              "Unable to load job details.",
          });
        }
      }
    }

    loadDetails();

    return () => {
      active = false;
      controller.abort();
    };
  }, [jobId, version]);

  useEffect(() => {
    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow =
        previousOverflow;
    };
  }, []);

  async function handleRetry() {
    if (
      retrying ||
      !canRequestRecovery(job)
    ) {
      return;
    }

    setRetrying(true);
    setRetryError("");
    setConfirmRetry(false);

    try {
      const result =
        await systemHealthService.retryBackgroundJob(
          job.id
        );

      setRecovery(result);

      onRecovered?.();
    } catch (requestError) {
      setRetryError(
        requestError?.message ||
          "Unable to request job recovery."
      );
    } finally {
      setRetrying(false);
    }
  }

  return (
    <div
      className="
        fixed inset-0 z-[100]
        flex items-center justify-center
        bg-slate-950/50 p-3
        backdrop-blur-[3px]
        sm:p-5
      "
      onClick={() => {
        if (!retrying) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="job-modal-title"
        className="
          flex max-h-[92vh] w-full
          max-w-xl flex-col overflow-hidden
          rounded-2xl border border-slate-200
          bg-white
          shadow-[0_15px_60px_rgba(255,36,84,0.15)]
          dark:border-[#3B3441]
          dark:bg-[#211E27]
        "
        onClick={(event) =>
          event.stopPropagation()
        }
        onKeyDown={(event) => {
          if (
            event.key === "Escape" &&
            !retrying
          ) {
            onClose();
          }
        }}
      >
        {/* MODAL HEADER */}

        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 p-5 dark:border-[#3B3441]">
          <div className="flex min-w-0 items-start gap-3">
            <div className="shrink-0 rounded-xl bg-purple-50 p-3 text-purple-600 dark:bg-purple-950/30">
              <Zap size={21} />
            </div>

            <div className="min-w-0">
              <h2
                id="job-modal-title"
                className={`text-lg font-bold ${headingClass}`}
              >
                Background Job Details
              </h2>

              <p className={`mt-1 break-all text-[11px] ${mutedClass}`}>
                {jobId}
              </p>
            </div>
          </div>

          <button
            type="button"
            autoFocus
            disabled={retrying}
            onClick={onClose}
            aria-label="Close job details"
            className="
              rounded-lg p-2 text-slate-400
              transition-all duration-300
              hover:bg-rose-50 hover:text-[#FF2454]
              disabled:opacity-40
              dark:hover:bg-rose-950/20
            "
          >
            <X size={20} />
          </button>
        </div>

        {/* MODAL BODY */}

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="space-y-3">
              {Array.from(
                { length: 7 },
                (_, index) => (
                  <Skeleton
                    key={index}
                    className="h-10 w-full"
                  />
                )
              )}
            </div>
          ) : error ? (
            <ErrorState
              message={error}
              onRetry={() =>
                setVersion(
                  (previous) => previous + 1
                )
              }
            />
          ) : job ? (
            <>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-4 dark:bg-[#292530]">
                <p className={`text-sm font-bold ${headingClass}`}>
                  {job.name ||
                    formatLabel(job.jobType)}
                </p>

                <StatusBadge
                  status={job.status}
                />
              </div>

              <DetailField
                title="Job ID"
                value={job.id}
              />

              <DetailField
                title="Job Type"
                value={formatLabel(job.jobType)}
              />

              <DetailField
                title="User ID"
                value={job.userId}
              />

              <DetailField
                title="Status"
                value={formatLabel(job.status)}
              />

              <DetailField
                title="Attempts"
                value={`${formatNumber(
                  job.attempts
                )} / ${formatNumber(
                  job.maxAttempts
                )}`}
              />

              <DetailField
                title="Remaining Attempts"
                value={formatNumber(
                  job.remainingAttempts
                )}
              />

              <DetailField
                title="Error Code"
                value={job.errorCode}
              />

              <DetailField
                title="Created At"
                value={formatCheckedTime(
                  job.createdAt
                )}
              />

              <DetailField
                title="Started At"
                value={formatCheckedTime(
                  job.startedAt
                )}
              />

              <DetailField
                title="Completed At"
                value={formatCheckedTime(
                  job.completedAt
                )}
              />

              <DetailField
                title="Duration"
                value={formatResponseTime(
                  job.durationMs
                )}
              />

              <DetailField
                title="Source"
                value={job.source}
              />

              {retryError && (
                <div
                  role="alert"
                  className="mt-4 break-words rounded-xl bg-rose-50 p-4 text-xs leading-5 text-rose-700 dark:bg-rose-950/20 dark:text-rose-400"
                >
                  {retryError}
                </div>
              )}

              {recovery && (
                <div
                  role="status"
                  className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950/20 dark:text-emerald-300"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={18} />

                    <p className="text-sm font-bold">
                      {recovery.reused
                        ? "Existing recovery retrieved"
                        : "Recovery request accepted"}
                    </p>
                  </div>

                  <p className="mt-3 break-all text-xs">
                    Recovery ID:{" "}
                    {recovery.retryJobId}
                  </p>

                  <div className="mt-2 flex items-center gap-2 text-xs">
                    Status:

                    <StatusBadge
                      status={
                        recovery.recovery?.status
                      }
                    />
                  </div>

                  <p className="mt-2 text-xs leading-5">
                    The original job remains preserved.
                    Recovery does not mean evaluation
                    has completed.
                  </p>
                </div>
              )}

              {canRequestRecovery(job) &&
                !recovery && (
                  <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/40 dark:bg-amber-950/20">
                    <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
                      <AlertTriangle size={17} />

                      <p className="text-sm font-bold">
                        Writing Job Recovery
                      </p>
                    </div>

                    <p className={`mt-2 text-xs leading-5 ${mutedClass}`}>
                      Recovery creates or reuses a
                      recovery job. The backend verifies
                      the original failure, queue state
                      and submission eligibility before
                      accepting the request.
                    </p>

                    {confirmRetry ? (
                      <div className="mt-3 space-y-3">
                        <p className={`text-xs font-semibold ${headingClass}`}>
                          Confirm recovery request?
                        </p>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={handleRetry}
                            disabled={retrying}
                            className={primaryButton}
                          >
                            Confirm Recovery
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setConfirmRetry(false)
                            }
                            className={secondaryButton}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={retrying}
                        onClick={() =>
                          setConfirmRetry(true)
                        }
                        className={`${primaryButton} mt-3`}
                      >
                        <RefreshCw
                          size={15}
                          className={
                            retrying
                              ? "animate-spin"
                              : ""
                          }
                        />

                        {retrying
                          ? "Requesting..."
                          : "Request Recovery"}
                      </button>
                    )}
                  </div>
                )}

              {!canRequestRecovery(job) && (
                <p className={`mt-4 text-xs leading-5 ${mutedClass}`}>
                  Manual recovery is only supported
                  for eligible failed Writing
                  Evaluation jobs.
                </p>
              )}
            </>
          ) : null}
        </div>

        {/* MODAL FOOTER */}

        <div className="flex shrink-0 gap-3 border-t border-slate-100 p-4 dark:border-[#3B3441]">
          <button
            type="button"
            disabled={retrying}
            onClick={() =>
              setVersion(
                (previous) => previous + 1
              )
            }
            className={secondaryButton}
          >
            <RefreshCw size={15} />
            Refresh
          </button>

          <button
            type="button"
            disabled={retrying}
            onClick={onClose}
            className={`${primaryButton} flex-1`}
          >
            Close Details
          </button>
        </div>
      </div>
    </div>
  );
}

// ==============================================
// QUEUE MONITORING
// ==============================================

function QueueMonitoring({ queue }) {
  if (!queue) {
    return (
      <EmptyState
        title="Queue monitoring unavailable"
      />
    );
  }

  const counts = queue.counts;

  const items = [
    {
      title: "Waiting",
      value: counts?.wait,
    },
    {
      title: "Active",
      value: counts?.active,
    },
    {
      title: "Completed",
      value: counts?.completed,
    },
    {
      title: "Failed",
      value: counts?.failed,
    },
    {
      title: "Delayed",
      value: counts?.delayed,
    },
    {
      title: "Paused",
      value: counts?.paused,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className={`text-sm font-bold ${headingClass}`}>
            AI Queue Monitoring
          </p>

          <p className={`mt-1 text-xs ${mutedClass}`}>
            Queue: {queue.name || "—"}
          </p>
        </div>

        <StatusBadge
          status={queue.status}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {items.map((item) => (
          <SmallMetric
            key={item.title}
            title={item.title}
            value={formatNumber(item.value)}
          />
        ))}
      </div>

      <div className={`${innerCardClass} flex flex-wrap items-center justify-between gap-3`}>
        <div>
          <p className={`text-xs ${mutedClass}`}>
            Detected AI Workers
          </p>

          <p className={`mt-2 text-xl font-bold ${headingClass}`}>
            {formatNumber(
              queue.workerCount
            )}
          </p>
        </div>

        <StatusBadge
          status={queue.workerStatus}
        />
      </div>

      {queue.code && (
        <p className="break-all text-xs text-amber-600 dark:text-amber-400">
          {queue.code}
        </p>
      )}

      <p className={`text-[11px] leading-5 ${mutedClass}`}>
        Queue counts are current BullMQ counts.
        They are separate from all-time database
        job totals. Marketing queues are not monitored
        by this endpoint.
      </p>
    </div>
  );
}

// ==============================================
// BACKGROUND JOBS SECTION
// ==============================================

function BackgroundJobs({
  refreshKey,
  onViewDetails,
  onSummary,
}) {
  const [status, setStatus] =
    useState("");

  const [jobType, setJobType] =
    useState("");

  const [page, setPage] =
    useState(1);

  const [limit, setLimit] =
    useState(20);

  const [localRefresh, setLocalRefresh] =
    useState(0);

  const [snapshot, setSnapshot] =
    useState(null);

  const requestKey = JSON.stringify({
    status,
    jobType,
    page,
    limit,
    refreshKey,
    localRefresh,
  });

  const loading =
    snapshot?.requestKey !== requestKey;

  const data = loading
    ? null
    : snapshot?.data;

  const error = loading
    ? ""
    : snapshot?.error || "";

  const items = Array.isArray(data?.items)
    ? data.items
    : [];

  const summary = data?.summary;

  const pagination = data?.pagination;

  useEffect(() => {
    let active = true;

    const controller =
      new AbortController();

    async function loadJobs() {
      try {
        const result =
          await systemHealthService.getBackgroundJobs(
            {
              status,
              jobType,
              page,
              limit,
            },
            {
              signal: controller.signal,
            }
          );

        if (!active) return;

        if (
          page > 1 &&
          page >
            result.pagination.totalPages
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

        onSummary({
          summary: result.summary,
          queue: result.queue,
          error: "",
          refreshKey,
        });
      } catch (requestError) {
        if (active) {
          const message =
            requestError?.message ||
            "Unable to load background jobs.";

          setSnapshot({
            requestKey,
            data: null,
            error: message,
          });

          onSummary({
            summary: null,
            queue: null,
            error: message,
            refreshKey,
          });
        }
      }
    }

    loadJobs();

    return () => {
      active = false;
      controller.abort();
    };
  }, [
    status,
    jobType,
    page,
    limit,
    refreshKey,
    requestKey,
    onSummary,
  ]);

  const summaryItems = [
    {
      title: "Total Jobs",
      value: summary?.totalJobs,
    },
    {
      title: "Queued",
      value: summary?.queuedJobs,
    },
    {
      title: "Processing",
      value: summary?.processingJobs,
    },
    {
      title: "Completed",
      value: summary?.completedJobs,
    },
    {
      title: "Failed",
      value: summary?.failedJobs,
    },
    {
      title: "Cancelled",
      value: summary?.cancelledJobs,
    },
  ];

  function refreshJobs() {
    setLocalRefresh(
      (previous) => previous + 1
    );
  }

  function resetFilters() {
    setStatus("");
    setJobType("");
    setPage(1);
  }

  return (
    <section className={`${panelClass} overflow-hidden`}>
      {/* SECTION HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-3 p-5 sm:p-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="shrink-0 rounded-xl bg-purple-50 p-3 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300">
            <Zap size={21} />
          </div>

          <div className="min-w-0">
            <h2 className={`font-bold ${headingClass}`}>
              Background Jobs
            </h2>

            <p className={`mt-1 text-sm ${mutedClass}`}>
              Recorded AI tasks and job recovery.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={refreshJobs}
          disabled={loading}
          className={secondaryButton}
        >
          <RefreshCw
            size={15}
            className={
              loading
                ? "animate-spin"
                : ""
            }
          />

          Refresh Jobs
        </button>
      </div>

      {/* DATABASE JOB SUMMARY */}

      <div className="grid grid-cols-2 gap-3 px-5 pb-5 sm:grid-cols-3 sm:px-6 xl:grid-cols-6">
        {summaryItems.map((item) => (
          <SmallMetric
            key={item.title}
            title={item.title}
            value={
              loading
                ? "Loading..."
                : formatNumber(item.value)
            }
            detail="Database records"
          />
        ))}
      </div>

      {/* LIVE QUEUE MONITORING */}

      <div className="border-t border-slate-100 p-5 sm:p-6 dark:border-[#3B3441]">
        {loading ? (
          <Skeleton className="h-28 w-full" />
        ) : error ? (
          <ErrorState
            message={error}
            onRetry={refreshJobs}
          />
        ) : (
          <QueueMonitoring
            queue={data?.queue}
          />
        )}
      </div>

      {/* FILTERS */}

      <div className="border-y border-slate-100 p-5 sm:p-6 dark:border-[#3B3441]">
        <div className="mb-4 flex items-center gap-2">
          <Filter
            size={16}
            className="text-[#FF2454]"
          />

          <h3 className={`text-sm font-bold ${headingClass}`}>
            Job Filters
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <div>
            <label
              htmlFor="job-status"
              className={`mb-2 block text-xs ${mutedClass}`}
            >
              Status
            </label>

            <select
              id="job-status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              className={inputClass}
            >
              <option value="">
                All Statuses
              </option>

              {jobStatuses.map((item) => (
                <option
                  key={item}
                  value={item}
                >
                  {formatLabel(item)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="job-type"
              className={`mb-2 block text-xs ${mutedClass}`}
            >
              Job Type
            </label>

            <select
              id="job-type"
              value={jobType}
              onChange={(event) => {
                setJobType(event.target.value);
                setPage(1);
              }}
              className={inputClass}
            >
              <option value="">
                All Job Types
              </option>

              {jobTypes.map((item) => (
                <option
                  key={item}
                  value={item}
                >
                  {formatLabel(item)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={resetFilters}
              className={`${secondaryButton} w-full sm:w-auto`}
            >
              <RefreshCw size={14} />
              Reset Filters
            </button>
          </div>
        </div>
      </div>

      {/* JOBS TABLE */}

      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-[#19171E] dark:text-[#B0A5BD]">
            <tr>
              <th className="px-5 py-4">
                Job ID
              </th>

              <th className="px-5 py-4">
                Task
              </th>

              <th className="px-5 py-4">
                Status
              </th>

              <th className="px-5 py-4">
                Attempts
              </th>

              <th className="px-5 py-4">
                Started
              </th>

              <th className="px-5 py-4 text-right">
                Action
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-[#3B3441]">
            {loading &&
              Array.from(
                { length: 5 },
                (_, index) => (
                  <tr key={index}>
                    {Array.from(
                      { length: 6 },
                      (_, cell) => (
                        <td
                          key={cell}
                          className="px-5 py-5"
                        >
                          <Skeleton className="h-5 w-full" />
                        </td>
                      )
                    )}
                  </tr>
                )
              )}

            {!loading && error && (
              <tr>
                <td
                  colSpan={6}
                  className="p-5"
                >
                  <ErrorState
                    message={error}
                    onRetry={refreshJobs}
                  />
                </td>
              </tr>
            )}

            {!loading &&
              !error &&
              items.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <EmptyState
                      title="No background jobs found"
                      description="No database jobs match the selected filters."
                    />
                  </td>
                </tr>
              )}

            {!loading &&
              !error &&
              items.map((job) => (
                <tr
                  key={job.id}
                  className="
                    transition-all duration-300
                    hover:bg-rose-50/60
                    dark:hover:bg-rose-950/20
                  "
                >
                  <td className="px-5 py-4">
                    <p
                      title={job.id}
                      className={`max-w-[135px] truncate font-mono text-xs ${headingClass}`}
                    >
                      {job.id}
                    </p>
                  </td>

                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="shrink-0 rounded-lg bg-purple-50 p-2 text-purple-600 dark:bg-purple-950/30">
                        <Zap size={16} />
                      </div>

                      <div className="min-w-0">
                        <p className={`text-xs font-semibold ${headingClass}`}>
                          {job.name ||
                            formatLabel(
                              job.jobType
                            )}
                        </p>

                        {job.errorCode && (
                          <p className="mt-1 max-w-[180px] break-all text-[10px] text-rose-500">
                            {job.errorCode}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>

                  <td className="px-5 py-4">
                    <StatusBadge
                      status={job.status}
                    />
                  </td>

                  <td className={`whitespace-nowrap px-5 py-4 text-xs ${headingClass}`}>
                    {formatNumber(
                      job.attempts
                    )}{" "}
                    /{" "}
                    {formatNumber(
                      job.maxAttempts
                    )}
                  </td>

                  <td className={`whitespace-nowrap px-5 py-4 text-xs ${mutedClass}`}>
                    {formatCheckedTime(
                      job.startedAt
                    )}
                  </td>

                  <td className="px-5 py-4">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onViewDetails(job.id)
                        }
                        title="View Job Details"
                        aria-label="View job details"
                        className="
                          rounded-lg border
                          border-transparent p-2
                          text-slate-500
                          transition-all duration-300
                          hover:border-rose-200
                          hover:bg-rose-50
                          hover:text-[#FF2454]
                          hover:shadow-[0_4px_15px_rgba(255,36,84,0.12)]
                          dark:text-[#B0A5BD]
                          dark:hover:bg-rose-950/20
                        "
                      >
                        <Eye size={17} />
                      </button>

                      {canRequestRecovery(job) && (
                        <button
                          type="button"
                          onClick={() =>
                            onViewDetails(
                              job.id
                            )
                          }
                          className={secondaryButton}
                        >
                          <RefreshCw size={13} />

                          Retry
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {/* PAGINATION */}

      <div className="flex flex-col justify-between gap-4 border-t border-slate-100 p-5 sm:p-6 xl:flex-row xl:items-center dark:border-[#3B3441]">
        <div className="flex flex-wrap items-center gap-3">
          <span className={`text-xs ${mutedClass}`}>
            {loading
              ? "Loading jobs..."
              : error
                ? "Jobs unavailable"
                : `${formatNumber(
                    pagination?.total
                  )} matching jobs`}
          </span>

          <label
            htmlFor="jobs-limit"
            className={`text-xs ${mutedClass}`}
          >
            Rows:
          </label>

          <select
            id="jobs-limit"
            value={limit}
            onChange={(event) => {
              setLimit(
                Number(event.target.value)
              );

              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none transition-colors hover:border-rose-300 dark:border-[#3B3441] dark:bg-[#292530] dark:text-white"
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={
              loading ||
              Boolean(error) ||
              page <= 1
            }
            onClick={() =>
              setPage((previous) =>
                Math.max(1, previous - 1)
              )
            }
            className={secondaryButton}
          >
            <ChevronLeft size={15} />
            Previous
          </button>

          <span className="rounded-lg bg-rose-50 px-3 py-2.5 text-xs font-semibold text-[#FF2454] dark:bg-rose-950/25">
            {loading
              ? "Loading..."
              : error
                ? "—"
                : `Page ${
                    pagination?.totalPages
                      ? page
                      : 0
                  } of ${
                    pagination?.totalPages ?? 0
                  }`}
          </span>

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
            className={secondaryButton}
          >
            Next
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </section>
  );
}

// ==============================================
// MAIN SYSTEM HEALTH PAGE
// ==============================================

export default function SystemHealth() {
  const [refreshKey, setRefreshKey] =
    useState(0);

  const [snapshot, setSnapshot] =
    useState(null);

  const [jobSummary, setJobSummary] =
    useState(null);

  const [selectedJobId, setSelectedJobId] =
    useState(null);

  const [dismissedKey, setDismissedKey] =
    useState(null);

  // ============================================
  // REQUEST STATE
  // ============================================

  const loading =
    snapshot?.refreshKey !== refreshKey;

  const health = loading
    ? null
    : snapshot?.health;

  const resources = loading
    ? null
    : snapshot?.resources;

  const errors = loading
    ? {}
    : snapshot?.errors || {};

  const jobsLoading =
    jobSummary?.refreshKey !== refreshKey;

  const jobStats = jobsLoading
    ? null
    : jobSummary?.summary;

  const queue = jobsLoading
    ? null
    : jobSummary?.queue;

  // ============================================
  // REAL HEALTH & RESOURCE FETCH
  // ============================================

  useEffect(() => {
    let active = true;

    const controller =
      new AbortController();

    async function loadMonitoring() {
      const results =
        await Promise.allSettled([
          systemHealthService.getSystemHealth({
            signal: controller.signal,
          }),

          systemHealthService.getResourceMetrics({
            signal: controller.signal,
          }),
        ]);

      if (!active) return;

      const [
        healthResult,
        resourcesResult,
      ] = results;

      const requestErrors = {};

      if (
        healthResult.status === "rejected"
      ) {
        requestErrors.health =
          healthResult.reason?.message ||
          "System health request failed.";
      }

      if (
        resourcesResult.status === "rejected"
      ) {
        requestErrors.resources =
          resourcesResult.reason?.message ||
          "Resource monitoring request failed.";
      }

      setSnapshot({
        refreshKey,

        health:
          healthResult.status === "fulfilled"
            ? healthResult.value
            : null,

        resources:
          resourcesResult.status === "fulfilled"
            ? resourcesResult.value
            : null,

        errors: requestErrors,

        fetchedAt:
          new Date().toISOString(),
      });
    }

    loadMonitoring();

    return () => {
      active = false;
      controller.abort();
    };
  }, [refreshKey]);

  // ============================================
  // REFRESH STATUS
  // ============================================

  function refreshStatus() {
    setRefreshKey(
      (previous) => previous + 1
    );
  }

  // ============================================
  // REAL SERVICE MAPPING
  // ============================================

  const services = Array.isArray(
    health?.services
  )
    ? health.services
    : [];

  const serviceMap = new Map(
    services.map((service) => [
      service.key,
      service,
    ])
  );

  const operational =
    health?.summary?.operational;

  const totalServices =
    health?.summary?.totalServices;

  const overallStatus = loading
    ? "CHECKING"
    : errors.health
      ? "REQUEST_FAILED"
      : health?.overallStatus ||
        "UNKNOWN";

  const showNotice =
    !loading &&
    dismissedKey !== refreshKey;

  // ============================================
  // TOP METRIC CARDS
  // ============================================

  const metrics = [
    {
      title: "Services Operational",

      value:
        operational != null &&
        totalServices != null
          ? `${operational} / ${totalServices}`
          : "—",

      detail:
        "Services verified operational",

      icon: Activity,

      tone: "green",

      loading,
    },

    {
      title: "API Uptime",

      value: formatUptime(
        resources?.uptime?.backend
      ),

      detail:
        "Current backend process uptime",

      icon: Wifi,

      tone: "blue",

      loading,
    },

    {
      title: "Failed Jobs",

      value: formatNumber(
        jobStats?.failedJobs
      ),

      detail:
        "All-time failed AI job records",

      icon: AlertTriangle,

      tone: "orange",

      loading: jobsLoading,
    },

    {
      title: "Active Processes",

      value: formatNumber(
        queue?.counts?.active
      ),

      detail:
        "Current active AI queue jobs",

      icon: Layers,

      tone: "purple",

      loading: jobsLoading,
    },
  ];

  // ============================================
  // RENDER PAGE
  // ============================================

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F5F7FF] text-slate-800 dark:bg-[#17151B] dark:text-white">
      {/* SIDEBAR */}

      <Sidebar />

      {/* MAIN LAYOUT */}

      <div className="min-h-screen min-w-0 lg:ml-[260px]">
        <Navbar />

        <main
          aria-busy={loading}
          className="mx-auto max-w-[1600px] min-w-0 space-y-6 p-4 sm:p-6 lg:p-8"
        >
          {/* PAGE HEADER */}

          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <p className={`mb-2 text-sm ${mutedClass}`}>
                Super Admin / System Health
              </p>

              <h1 className={`text-2xl font-bold sm:text-3xl ${headingClass}`}>
                System{" "}
                <span className="text-[#FF2454]">
                  Health
                </span>
              </h1>

              <p className={`mt-2 text-sm leading-6 ${mutedClass}`}>
                Monitor platform availability,
                service performance and background jobs.
              </p>
            </div>

            <button
              type="button"
              onClick={refreshStatus}
              disabled={loading}
              className={primaryButton}
            >
              <RefreshCw
                size={16}
                className={
                  loading
                    ? "animate-spin"
                    : ""
                }
              />

              {loading
                ? "Checking Status..."
                : "Refresh Status"}
            </button>
          </div>

          {/* LAST CHECKED */}

          <div className={`${panelClass} flex flex-wrap items-center justify-between gap-3 px-4 py-3`}>
            <div className={`flex items-center gap-2 text-xs ${mutedClass}`}>
              <Clock3 size={15} />

              <span>
                Last checked:{" "}

                {loading
                  ? "Checking..."
                  : formatCheckedTime(
                      health?.generatedAt ||
                        snapshot?.fetchedAt
                    )}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {health?.cached && (
                <span className={`text-[10px] ${mutedClass}`}>
                  Cached response
                </span>
              )}

              <StatusBadge
                status={overallStatus}
              />
            </div>
          </div>

          {/* HEALTH NOTICE */}

          {showNotice && (
            <div
              role={
                errors.health
                  ? "alert"
                  : "status"
              }
              className={`
                flex items-start justify-between
                gap-3 rounded-xl border px-4 py-3
                text-sm transition-all duration-300
                hover:shadow-[0_6px_20px_rgba(255,36,84,0.08)]
                ${
                  errors.health ||
                  overallStatus === "UNAVAILABLE"
                    ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/40 dark:bg-rose-950/20 dark:text-rose-300"
                    : overallStatus === "OPERATIONAL"
                      ? "border-emerald-100 bg-emerald-50 text-emerald-800 dark:border-emerald-900/40 dark:bg-emerald-950/20 dark:text-emerald-300"
                      : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-300"
                }
              `}
            >
              <div className="flex min-w-0 items-start gap-3">
                {overallStatus ===
                "OPERATIONAL" ? (
                  <CheckCircle2
                    size={19}
                    className="mt-0.5 shrink-0"
                  />
                ) : (
                  <ShieldAlert
                    size={19}
                    className="mt-0.5 shrink-0"
                  />
                )}

                <div className="min-w-0">
                  <p className="font-semibold">
                    System Status:{" "}
                    {formatLabel(overallStatus)}
                  </p>

                  <p className="mt-1 break-words text-xs leading-5">
                    {errors.health ||
                      `${formatNumber(
                        operational
                      )} of ${formatNumber(
                        totalServices
                      )} services verified operational.`}
                  </p>

                  {health && (
                    <p className="mt-1 text-xs">
                      Health check duration:{" "}
                      {formatResponseTime(
                        health.healthCheckDurationMs
                      )}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  setDismissedKey(refreshKey)
                }
                aria-label="Dismiss notice"
                className="shrink-0 rounded-md p-1 transition-colors hover:bg-black/5"
              >
                <X size={17} />
              </button>
            </div>
          )}

          {/* TOP METRIC CARDS */}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {metrics.map((item) => (
              <MetricCard
                key={item.title}
                {...item}
              />
            ))}
          </div>

          {/* SERVICE MONITORING */}

          <section className={`${panelClass} p-5 sm:p-6`}>
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className={`text-lg font-bold ${headingClass}`}>
                  Service Monitoring
                </h2>

                <p className={`mt-1 text-sm ${mutedClass}`}>
                  Status and response metrics for
                  core platform services.
                </p>
              </div>

              <span className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-600 dark:bg-blue-950/40 dark:text-blue-300">
                {loading
                  ? "Checking..."
                  : `${formatNumber(
                      totalServices
                    )} services reported`}
              </span>
            </div>

            {errors.health && (
              <div className="mb-4">
                <ErrorState
                  message={errors.health}
                  onRetry={refreshStatus}
                />
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {serviceItems.map((config) => (
                <ServiceCard
                  key={config.key}
                  config={config}
                  service={serviceMap.get(
                    config.key
                  )}
                  resources={resources}
                  loading={loading}
                  error={errors.health}
                />
              ))}
            </div>

            {/* SERVICE SUMMARY */}

            {health?.summary && (
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                <SmallMetric
                  title="Operational"
                  value={formatNumber(
                    health.summary.operational
                  )}
                />

                <SmallMetric
                  title="Degraded"
                  value={formatNumber(
                    health.summary.degraded
                  )}
                />

                <SmallMetric
                  title="Unavailable"
                  value={formatNumber(
                    health.summary.unavailable
                  )}
                />

                <SmallMetric
                  title="Not Verified"
                  value={formatNumber(
                    health.summary.unverified
                  )}
                />
              </div>
            )}
          </section>

          {/* RESOURCE UTILIZATION */}

          <ResourceUtilization
            resources={resources}
            loading={loading}
            error={errors.resources}
            onRefresh={refreshStatus}
          />

          {/* BACKGROUND JOBS */}

          <BackgroundJobs
            refreshKey={refreshKey}
            onSummary={setJobSummary}
            onViewDetails={setSelectedJobId}
          />

          {/* MONITORING INFORMATION */}

          <div
            className="
              flex items-start gap-3 rounded-xl
              border border-amber-200 bg-amber-50
              p-4 text-sm text-amber-800
              transition-all duration-300
              hover:shadow-[0_6px_20px_rgba(255,36,84,0.08)]
              dark:border-amber-900/40
              dark:bg-amber-950/20
              dark:text-amber-200
            "
          >
            <AlertTriangle
              size={19}
              className="mt-0.5 shrink-0"
            />

            <div className="min-w-0">
              <p className="font-semibold">
                Monitoring Information
              </p>

              <p className="mt-1 text-xs leading-6">
                System checks report current service
                connectivity. Historical uptime
                percentage, database connection
                utilization and storage capacity
                are not monitored by the current
                backend.
              </p>

              <p className="mt-2 text-xs leading-6">
                AI provider configuration does not
                confirm external AI availability.
                Background job monitoring currently
                covers AI jobs and their queue.
                Manual recovery is restricted to
                eligible failed Writing Evaluation
                jobs.
              </p>
            </div>
          </div>

          {/* FOOTER */}

          <footer className={`pb-2 text-center text-xs ${mutedClass}`}>
            Equilx IELTS · Super Admin System Health
          </footer>
        </main>
      </div>

      {/* JOB DETAILS MODAL */}

      {selectedJobId && (
        <JobDetailsModal
          key={selectedJobId}
          jobId={selectedJobId}
          onClose={() =>
            setSelectedJobId(null)
          }
          onRecovered={refreshStatus}
        />
      )}
    </div>
  );
}