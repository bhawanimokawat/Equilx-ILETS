import { Database } from "lucide-react";
import { headingClass, mutedClass, rowHoverClass } from "./styles.js";
import { formatNumber, formatDateTime, formatLabel } from "./formatters.js";
import { Skeleton, EmptyState, StatusLabel, DataStatus, Panel } from "./SharedUI.jsx";
import { SmallMetric } from "./MetricCards.jsx";

// ==================================================
// RETENTION SUMMARY PANEL
// ==================================================

export function RetentionSummaryPanel({
  retention,
  loading,
  error,
}) {
  const metrics = [
    {
      title: "Retention Jobs",
      value: retention?.jobs?.total,
    },
    {
      title: "Completed Jobs",
      value: retention?.jobs?.completed,
    },
    {
      title: "Failed Jobs",
      value: retention?.jobs?.failed,
    },
    {
      title: "Active Holds",
      value: retention?.holds?.active,
    },
    {
      title: "Pending Deletions",
      value: retention?.deletionRequests?.pending,
    },
    {
      title: "Records Deleted",
      value: retention?.records?.deleted,
    },
  ];

  const recentJobs = Array.isArray(
    retention?.recentJobs
  )
    ? retention.recentJobs
    : [];

  return (
    <Panel
      title="Data Retention"
      subtitle="Retention jobs and data protection"
      action={
        <DataStatus
          loading={loading}
          error={error}
          available={Boolean(retention)}
        />
      }
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {metrics.map((item) => (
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
          Latest Retention Runs
        </h3>

        {loading ? (
          <Skeleton className="h-24 w-full" />
        ) : error ? (
          <EmptyState
            error
            title="Retention data request failed"
            description={error}
          />
        ) : recentJobs.length === 0 ? (
          <EmptyState
            icon={Database}
            title="No retention jobs found"
          />
        ) : (
          <div className="space-y-2">
            {recentJobs.map((job) => (
              <div
                key={job.id}
                className={`${rowHoverClass} flex items-start justify-between gap-3 p-2.5`}
              >
                <div className="min-w-0">
                  <p
                    className={`text-xs font-bold ${headingClass}`}
                  >
                    {formatLabel(job.jobType)}
                  </p>

                  <p
                    className={`mt-1 text-[10px] ${mutedClass}`}
                  >
                    Scanned:{" "}
                    {formatNumber(
                      job.recordsScanned
                    )}{" "}
                    · Deleted:{" "}
                    {formatNumber(
                      job.recordsDeleted
                    )}
                  </p>

                  {job.summary?.mode && (
                    <p className="mt-1 text-[10px] font-semibold text-amber-600">
                      {formatLabel(job.summary.mode)}
                    </p>
                  )}

                  <p
                    className={`mt-1 text-[10px] ${mutedClass}`}
                  >
                    {formatDateTime(job.startedAt)}
                  </p>
                </div>

                <StatusLabel
                  status={
                    job.status === "COMPLETED"
                      ? "success"
                      : job.status === "FAILED"
                        ? "error"
                        : "warning"
                  }
                >
                  {formatLabel(job.status)}
                </StatusLabel>
              </div>
            ))}
          </div>
        )}
      </div>
    </Panel>
  );
}
