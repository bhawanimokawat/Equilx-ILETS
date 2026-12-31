import { Inbox, CheckCircle2 } from "lucide-react";
import { headingClass, mutedClass, innerCardClass } from "./styles.js";
import { formatNumber, formatLabel } from "./formatters.js";
import { Skeleton, EmptyState, DataStatus, Panel } from "./SharedUI.jsx";

// ==================================================
// PENDING REVIEWS PANEL
// ==================================================

export function PendingReviewsPanel({
  reviews,
  loading,
  error,
}) {
  const reviewTypes = Array.isArray(
    reviews?.reviewTypes
  )
    ? reviews.reviewTypes
    : [];

  return (
    <Panel
      title="Pending Reviews"
      subtitle="Content and evaluation review workload"
      action={
        <DataStatus
          loading={loading}
          error={error}
          available={Boolean(reviews)}
        />
      }
    >
      <div className="mb-4 flex items-center gap-3 rounded-xl bg-rose-50/60 p-4 dark:bg-rose-950/20">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#FF2454] dark:bg-[#211E27]">
          <Inbox size={22} />
        </div>

        <div>
          <p className={`text-xs ${mutedClass}`}>
            Total Pending Reviews
          </p>

          {loading ? (
            <Skeleton className="mt-2 h-7 w-20" />
          ) : (
            <p
              className={`mt-1 text-2xl font-extrabold ${headingClass}`}
            >
              {formatNumber(
                reviews?.totalPendingReviews
              )}
            </p>
          )}
        </div>
      </div>

      {error ? (
        <EmptyState
          error
          title="Review statistics unavailable"
          description={error}
        />
      ) : loading ? (
        <Skeleton className="h-28 w-full" />
      ) : reviewTypes.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No review categories available"
        />
      ) : (
        <div className="space-y-3">
          {reviewTypes.map((item) => (
            <div
              key={item.type}
              className={`${innerCardClass} flex items-center justify-between gap-3`}
            >
              <div className="min-w-0">
                <p
                  className={`text-xs font-bold ${headingClass}`}
                >
                  {item.label ||
                    formatLabel(item.type)}
                </p>

                <p
                  className={`mt-1 text-[10px] ${mutedClass}`}
                >
                  {formatLabel(item.status)}
                </p>
              </div>

              <span className="rounded-lg bg-white px-3 py-2 text-sm font-bold text-[#FF2454] dark:bg-[#211E27]">
                {formatNumber(item.count)}
              </span>
            </div>
          ))}
        </div>
      )}

      {!loading &&
        reviews?.totalPendingReviews === 0 && (
          <div className="mt-4 flex items-center gap-2 text-xs font-medium text-emerald-600">
            <CheckCircle2 size={15} />
            No pending reviews
          </div>
        )}
    </Panel>
  );
}
