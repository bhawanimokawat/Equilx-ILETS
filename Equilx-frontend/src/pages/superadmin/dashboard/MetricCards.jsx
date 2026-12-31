import { panelClass, headingClass, mutedClass, innerCardClass, iconColors } from "./styles.js";
import { formatNumber } from "./formatters.js";
import { Skeleton, DataStatus } from "./SharedUI.jsx";

// ==================================================
// PLATFORM STAT CARD
// ==================================================

export function StatCard({ item, loading }) {
  const Icon = item.icon;

  const available =
    item.value !== null &&
    item.value !== undefined;

  return (
    <div className={`${panelClass} group`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p
            className={`text-xs font-medium sm:text-sm ${mutedClass}`}
          >
            {item.title}
          </p>

          {loading ? (
            <Skeleton className="mt-3 h-8 w-28 max-w-full" />
          ) : (
            <h3
              className={`mt-2 break-words text-2xl font-extrabold tracking-tight sm:text-[27px] ${headingClass}`}
            >
              {item.format
                ? item.format(item.value)
                : formatNumber(item.value)}
            </h3>
          )}
        </div>

        <div
          className={`
            flex h-11 w-11 shrink-0
            items-center justify-center
            rounded-xl transition-all duration-300
            group-hover:scale-110
            group-hover:-rotate-3
            ${iconColors[item.color]}
          `}
        >
          <Icon size={21} />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <DataStatus
          loading={loading}
          error={item.error}
          available={available}
        />

        <span className={`text-[11px] ${mutedClass}`}>
          {item.subtitle}
        </span>
      </div>

      {item.error && !loading && (
        <p className="mt-3 break-words text-[11px] leading-5 text-rose-600">
          {item.error}
        </p>
      )}
    </div>
  );
}

// ==================================================
// SMALL METRIC
// ==================================================

export function SmallMetric({
  title,
  value,
  subtitle,
  loading,
}) {
  return (
    <div className={`${innerCardClass} min-w-0`}>
      <p className={`text-[11px] ${mutedClass}`}>
        {title}
      </p>

      {loading ? (
        <Skeleton className="mt-2 h-6 w-20 max-w-full" />
      ) : (
        <p
          className={`mt-2 break-words text-lg font-extrabold ${headingClass}`}
        >
          {value ?? "—"}
        </p>
      )}

      {subtitle && (
        <p
          className={`mt-1 text-[10px] leading-4 ${mutedClass}`}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}

// ==================================================
// ADDITIONAL OVERVIEW CARD
// ==================================================

export function OverviewCard({
  title,
  value,
  subtitle,
  icon: Icon,
  color = "blue",
  loading = false,
}) {
  return (
    <div
      className={`${panelClass} group flex min-w-0 items-center gap-3`}
    >
      <div
        className={`
          flex h-11 w-11 shrink-0
          items-center justify-center
          rounded-xl
          transition-transform duration-300
          group-hover:scale-110
          group-hover:-rotate-3
          ${iconColors[color]}
        `}
      >
        <Icon size={20} />
      </div>

      <div className="min-w-0 flex-1">
        <p className={`text-xs ${mutedClass}`}>
          {title}
        </p>

        {loading ? (
          <Skeleton className="mt-2 h-6 w-24 max-w-full" />
        ) : (
          <p
            className={`mt-1 break-words text-lg font-extrabold ${headingClass}`}
          >
            {value ?? "—"}
          </p>
        )}

        {subtitle && (
          <p
            className={`mt-1 text-[10px] leading-4 ${mutedClass}`}
          >
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
