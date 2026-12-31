import { Activity, Clock, ArrowUpRight } from "lucide-react";
import { headingClass, mutedClass, rowHoverClass } from "./styles.js";
import { formatDateTime, formatLabel } from "./formatters.js";
import { Skeleton, EmptyState, Panel } from "./SharedUI.jsx";

// ==================================================
// RECENT ADMINISTRATIVE ACTIVITIES
// ==================================================

export function ActivityPanel({
  activities,
  loading,
  error,
}) {
  const items = Array.isArray(activities)
    ? activities
    : [];

  return (
    <Panel
      title="Recent Administrative Activities"
      subtitle="Latest platform events"
      action={
        <a
          href="/superadmin/audit-logs"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF2454] transition-colors hover:text-rose-700"
        >
          View all
          <ArrowUpRight size={13} />
        </a>
      }
    >
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton
              key={index}
              className="h-12 w-full"
            />
          ))}
        </div>
      ) : error ? (
        <EmptyState
          error
          title="Activity request failed"
          description={error}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No recent activities"
          description="No administrative activities were returned."
          className="min-h-[190px]"
        />
      ) : (
        <div className="max-h-[390px] space-y-2 overflow-y-auto pr-1">
          {items.map((item) => (
            <div
              key={item.id}
              className={`${rowHoverClass} flex items-start gap-3 p-2.5`}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-[#FF2454] dark:bg-rose-950/30">
                <Activity size={17} />
              </div>

              <div className="min-w-0 flex-1">
                <p
                  className={`break-words text-xs font-semibold ${headingClass}`}
                >
                  {item.title ||
                    formatLabel(item.action)}
                </p>

                <p
                  className={`mt-1 break-all text-[10px] leading-4 ${mutedClass}`}
                >
                  {item.actor?.email ||
                    "Actor unavailable"}
                </p>

                {item.institute?.name && (
                  <p
                    className={`mt-1 text-[10px] ${mutedClass}`}
                  >
                    {item.institute.name}
                  </p>
                )}

                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {item.resourceType && (
                    <span className="rounded-md bg-slate-100 px-2 py-1 text-[9px] font-medium text-slate-500 dark:bg-[#34303D] dark:text-[#B0A5BD]">
                      {item.resourceType}
                    </span>
                  )}

                  <span
                    className={`flex items-center gap-1 text-[10px] ${mutedClass}`}
                  >
                    <Clock size={10} />

                    {formatDateTime(item.createdAt)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}
