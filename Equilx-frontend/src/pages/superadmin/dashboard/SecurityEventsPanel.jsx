import { ShieldCheck, Shield } from "lucide-react";
import { headingClass, mutedClass, rowHoverClass } from "./styles.js";
import { formatNumber, formatDateTime, formatLabel } from "./formatters.js";
import { Skeleton, EmptyState, StatusLabel, DataStatus, Panel } from "./SharedUI.jsx";
import { SmallMetric } from "./MetricCards.jsx";

// ==================================================
// SECURITY EVENTS PANEL
// ==================================================

export function SecurityEventsPanel({
  security,
  loading,
  error,
}) {
  const summary = security?.summary;

  const items = Array.isArray(security?.items)
    ? security.items
    : [];

  const getSeverityStatus = (severity) => {
    if (severity === "CRITICAL") return "error";
    if (severity === "HIGH") return "error";
    if (severity === "MEDIUM") return "warning";

    return "unavailable";
  };

  return (
    <Panel
      title="Security Events"
      subtitle="Platform security and authentication activity"
      action={
        <DataStatus
          loading={loading}
          error={error}
          available={Boolean(security)}
        />
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <SmallMetric
          title="Total Events"
          value={formatNumber(summary?.totalEvents)}
          loading={loading}
        />

        <SmallMetric
          title="Critical"
          value={formatNumber(
            summary?.criticalEvents
          )}
          loading={loading}
        />

        <SmallMetric
          title="High Severity"
          value={formatNumber(
            summary?.highSeverityEvents
          )}
          loading={loading}
        />

        <SmallMetric
          title="Failed Events"
          value={formatNumber(summary?.failedEvents)}
          loading={loading}
        />
      </div>

      <div className="mt-5">
        <h3 className={`mb-3 text-xs font-bold ${headingClass}`}>
          Recent Security Events
        </h3>

        {loading ? (
          <Skeleton className="h-24 w-full" />
        ) : error ? (
          <EmptyState
            error
            title="Security request failed"
            description={error}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="No security events found"
          />
        ) : (
          <div className="max-h-[280px] space-y-2 overflow-y-auto pr-1">
            {items.map((item) => (
              <div
                key={item.id}
                className={`${rowHoverClass} flex min-w-0 items-start gap-3 p-2`}
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-[#FF2454] dark:bg-rose-950/30">
                  <Shield size={16} />
                </div>

                <div className="min-w-0 flex-1">
                  <p
                    className={`break-words text-xs font-semibold ${headingClass}`}
                  >
                    {formatLabel(item.type)}
                  </p>

                  <p
                    className={`mt-1 break-all text-[10px] ${mutedClass}`}
                  >
                    {item.user?.email ||
                      item.userId ||
                      "User unavailable"}
                  </p>

                  <p
                    className={`mt-1 text-[10px] ${mutedClass}`}
                  >
                    {formatDateTime(item.createdAt)}
                  </p>
                </div>

                <StatusLabel
                  status={getSeverityStatus(
                    item.severity
                  )}
                >
                  {formatLabel(item.severity)}
                </StatusLabel>
              </div>
            ))}
          </div>
        )}
      </div>
    </Panel>
  );
}
