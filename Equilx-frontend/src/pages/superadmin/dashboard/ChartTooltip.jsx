import { headingClass } from "./styles.js";
import { formatNumber } from "./formatters.js";

// ==================================================
// CHART TOOLTIP
// ==================================================

export function ChartTooltip({
  active,
  payload,
  label,
}) {
  if (!active || !payload?.length) {
    return null;
  }

  return (
    <div className="rounded-xl border border-[#E9EEFA] bg-white p-3 shadow-lg dark:border-[#3B3441] dark:bg-[#292530]">
      {label && (
        <p className={`mb-2 text-xs font-bold ${headingClass}`}>
          {label}
        </p>
      )}

      {payload.map((item, index) => (
        <div
          key={`${item.dataKey}-${index}`}
          className="mt-1 flex items-center justify-between gap-5 text-xs"
        >
          <span
            className="font-medium"
            style={{ color: item.color }}
          >
            {item.name}
          </span>

          <span className={headingClass}>
            {formatNumber(item.value)}
          </span>
        </div>
      ))}
    </div>
  );
}
