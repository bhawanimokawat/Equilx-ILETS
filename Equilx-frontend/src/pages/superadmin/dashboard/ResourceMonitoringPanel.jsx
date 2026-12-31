import { Database, Server, Cpu } from "lucide-react";
import { headingClass, mutedClass, innerCardClass } from "./styles.js";
import { toNumber, formatNumber, formatPercent, formatBytes, formatUptime, formatLabel } from "./formatters.js";
import { Skeleton, EmptyState, DataStatus, Panel } from "./SharedUI.jsx";
import { SmallMetric } from "./MetricCards.jsx";

// ==================================================
// RESOURCE PROGRESS
// ==================================================

export function ResourceProgress({
  title,
  value,
  subtitle,
  icon: Icon,
  color = "#5685F5",
}) {
  const numeric = toNumber(value);

  const percentage =
    numeric === null
      ? null
      : Math.max(0, Math.min(100, numeric));

  return (
    <div className={innerCardClass}>
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#FF2454] dark:bg-[#211E27]">
          <Icon size={18} />
        </div>

        <div className="min-w-0 flex-1">
          <p className={`text-xs font-bold ${headingClass}`}>
            {title}
          </p>

          <p className={`mt-1 text-[10px] ${mutedClass}`}>
            {subtitle}
          </p>
        </div>

        <p className={`text-sm font-bold ${headingClass}`}>
          {formatPercent(numeric)}
        </p>
      </div>

      {percentage !== null && (
        <div
          className="mt-4 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-[#3B3441]"
          role="progressbar"
          aria-label={title}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percentage}
        >
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${percentage}%`,
              backgroundColor: color,
            }}
          />
        </div>
      )}
    </div>
  );
}

// ==================================================
// RESOURCE MONITORING PANEL
// ==================================================

export function ResourceMonitoringPanel({
  metrics,
  loading,
  error,
}) {
  return (
    <Panel
      title="Resource Monitoring"
      subtitle="Current backend host metrics"
      action={
        <DataStatus
          loading={loading}
          error={error}
          available={Boolean(metrics)}
        />
      }
    >
      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : error ? (
        <EmptyState
          error
          title="Resource monitoring failed"
          description={error}
        />
      ) : !metrics ? (
        <EmptyState
          icon={Cpu}
          title="Resource metrics unavailable"
        />
      ) : (
        <div className="space-y-3">
          <ResourceProgress
            title="CPU Usage"
            value={metrics.cpu?.hostUsagePercent}
            subtitle={`${formatNumber(
              metrics.cpu?.logicalCores
            )} logical cores`}
            icon={Cpu}
            color="#5685F5"
          />

          <ResourceProgress
            title="Memory Usage"
            value={metrics.memory?.host?.usagePercent}
            subtitle={`${formatBytes(
              metrics.memory?.host?.usedBytes
            )} / ${formatBytes(
              metrics.memory?.host?.totalBytes
            )}`}
            icon={Server}
            color="#9465EF"
          />

          <ResourceProgress
            title="Backend Heap"
            value={
              metrics.memory?.backendProcess
                ?.heapUsagePercent
            }
            subtitle={formatBytes(
              metrics.memory?.backendProcess
                ?.heapUsedBytes
            )}
            icon={Database}
            color="#FF4778"
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SmallMetric
              title="Backend Uptime"
              value={formatUptime(
                metrics.uptime?.backend
              )}
            />

            <SmallMetric
              title="Host Uptime"
              value={formatUptime(
                metrics.uptime?.host
              )}
            />

            <SmallMetric
              title="Database Connections"
              value={formatPercent(
                metrics.databaseConnections
                  ?.usagePercent
              )}
              subtitle={formatLabel(
                metrics.databaseConnections?.status
              )}
            />

            <SmallMetric
              title="Storage Capacity"
              value={formatPercent(
                metrics.storageCapacity?.usagePercent
              )}
              subtitle={formatLabel(
                metrics.storageCapacity?.status
              )}
            />
          </div>
        </div>
      )}
    </Panel>
  );
}
