import { Zap } from "lucide-react";
import { headingClass, mutedClass, rowHoverClass } from "./styles.js";
import { formatNumber, formatDateTime, formatLabel } from "./formatters.js";
import { Skeleton, EmptyState, StatusLabel, DataStatus, Panel } from "./SharedUI.jsx";
import { SmallMetric } from "./MetricCards.jsx";

// ==================================================
// BACKGROUND JOBS PANEL
// ==================================================

export function BackgroundJobsPanel({
  jobs,
  loading,
  error,
}) {
  const summary = jobs?.summary;

  const items = Array.isArray(jobs?.items)
    ? jobs.items
    : [];

  const jobStats = [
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
    {
      title: "Total Jobs",
      value: summary?.totalJobs,
    },
  ];

  const getJobStatus = (status) => {
    if (status === "COMPLETED") return "success";
    if (status === "FAILED") return "error";

    if (
      status === "QUEUED" ||
      status === "PROCESSING"
    ) {
      return "warning";
    }

    return "unavailable";
  };

  return (
    <Panel
      title="Background Jobs"
      subtitle="Recorded background job status"
      action={
        <DataStatus
          loading={loading}
          error={error}
          available={Boolean(jobs)}
        />
      }
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {jobStats.map((item) => (
          <SmallMetric
            key={item.title}
            title={item.title}
            value={formatNumber(item.value)}
            loading={loading}
          />
        ))}
      </div>

      <div className="mt-5">
        <h3 className={`mb-3 text-xs font-bold ${headingClass}`}>
          Recent Jobs
        </h3>

        {loading ? (
          <Skeleton className="h-28 w-full" />
        ) : error ? (
          <EmptyState
            error
            title="Unable to load jobs"
            description={error}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Zap}
            title="No background jobs found"
          />
        ) : (
          <div className="max-h-[280px] space-y-2 overflow-y-auto pr-1">
            {items.map((item) => (
              <div
                key={item.id}
                className={`${rowHoverClass} flex items-start justify-between gap-3 p-2.5`}
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-purple-50 text-purple-600 dark:bg-purple-950/30">
                    <Zap size={15} />
                  </div>

                  <div className="min-w-0">
                    <p
                      className={`break-words text-xs font-bold ${headingClass}`}
                    >
                      {item.name ||
                        formatLabel(item.jobType)}
                    </p>

                    <p
                      className={`mt-1 text-[10px] ${mutedClass}`}
                    >
                      Attempts:{" "}
                      {formatNumber(item.attempts)} /{" "}
                      {formatNumber(item.maxAttempts)}
                    </p>

                    <p
                      className={`mt-1 text-[10px] ${mutedClass}`}
                    >
                      {formatDateTime(item.createdAt)}
                    </p>

                    {item.errorCode && (
                      <p className="mt-1 break-all text-[10px] text-rose-500">
                        {item.errorCode}
                      </p>
                    )}
                  </div>
                </div>

                <StatusLabel
                  status={getJobStatus(item.status)}
                >
                  {formatLabel(item.status)}
                </StatusLabel>
              </div>
            ))}
          </div>
        )}
      </div>
    </Panel>
  );
}
