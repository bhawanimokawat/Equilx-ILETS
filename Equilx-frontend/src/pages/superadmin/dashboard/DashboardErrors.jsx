import { Users, RefreshCw, AlertCircle } from "lucide-react";

// ==================================================
// DASHBOARD ERROR PANEL
// ==================================================

export const errorLabels = {
  totalUsers: "Total Users",
  totalInstitutes: "Total Institutes",
  totalBooks: "Cambridge Books",
  summary: "Subscription & Revenue",
  growth: "Growth Analytics",
  revenue: "Revenue Distribution",
  activities: "Recent Activities",
  security: "Security Events",
  reviews: "Pending Reviews",
  systemHealth: "System Health",
  resourceMetrics: "Resource Monitoring",
  backgroundJobs: "Background Jobs",
  cambridgeStatistics: "Cambridge Statistics",
  aiSummary: "AI Usage Summary",
  aiTrends: "AI Usage Trends",
  aiBreakdown: "AI Usage Breakdown",
  apiHealth: "API Health",
  retentionSummary: "Retention Summary",
  couponSummary: "Coupon Summary",
  dashboard: "Dashboard",
};

export function DashboardErrors({
  errors,
  onRetry,
}) {
  const entries = Object.entries(errors || {});

  if (entries.length === 0) {
    return null;
  }

  return (
    <section
      role="alert"
      className="rounded-2xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-900/50 dark:bg-rose-950/20"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <AlertCircle
            size={20}
            className="mt-0.5 shrink-0 text-rose-600"
          />

          <div className="min-w-0">
            <h3 className="text-sm font-bold text-rose-700 dark:text-rose-400">
              Some dashboard data could not be loaded
            </h3>

            <p className="mt-1 text-xs leading-5 text-rose-600 dark:text-rose-400">
              Successful results remain available.
              Refresh to retry failed requests.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRetry}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-rose-600 shadow-sm transition hover:bg-rose-100 dark:bg-[#211E27] dark:hover:bg-[#34303D]"
        >
          <RefreshCw size={13} />
          Retry
        </button>
      </div>

      <div className="mt-3 space-y-2">
        {entries.map(([key, message]) => (
          <div
            key={key}
            className="break-words text-xs leading-5 text-rose-700 dark:text-rose-400"
          >
            <span className="font-semibold">
              {errorLabels[key] || key}:
            </span>{" "}
            {String(message)}
          </div>
        ))}
      </div>
    </section>
  );
}
