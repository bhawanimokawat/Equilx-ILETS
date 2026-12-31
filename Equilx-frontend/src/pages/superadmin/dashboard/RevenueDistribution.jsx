import { CircleDollarSign } from "lucide-react";
import { ResponsiveContainer, Tooltip, PieChart, Pie, Cell } from "recharts";
import { headingClass, mutedClass, rowHoverClass, chartColors } from "./styles.js";
import { toNumber, formatNumber, formatCurrency, formatPercent } from "./formatters.js";
import { Skeleton, EmptyState } from "./SharedUI.jsx";
import { SmallMetric } from "./MetricCards.jsx";
import { ChartTooltip } from "./ChartTooltip.jsx";

// ==================================================
// REVENUE DISTRIBUTION
// ==================================================

export function RevenueDistribution({
  revenue,
  loading,
  error,
}) {
  const distribution = Array.isArray(
    revenue?.distribution
  )
    ? revenue.distribution
    : [];

  const chartData = distribution
    .map((item, index) => ({
      id: item.planId,
      name: item.planName || item.planCode,
      value: toNumber(item.activeSubscriptions),
      share: toNumber(item.subscriptionShare),
      color: chartColors[index % chartColors.length],
      revenue: item.revenue,
    }))
    .filter((item) => item.value !== null);

  const pieData = chartData.filter(
    (item) => item.value > 0
  );

  const totals = Array.isArray(revenue?.totals)
    ? revenue.totals
    : [];

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-[200px] w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        error
        title="Revenue distribution request failed"
        description={error}
        className="min-h-[230px]"
      />
    );
  }

  if (!revenue) {
    return (
      <EmptyState
        icon={CircleDollarSign}
        title="Revenue analytics unavailable"
        className="min-h-[230px]"
      />
    );
  }

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:justify-around">
        <div className="relative h-[175px] w-[175px] shrink-0">
          {pieData.length > 0 ? (
            <ResponsiveContainer
              width="100%"
              height="100%"
            >
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={79}
                  paddingAngle={3}
                  stroke="none"
                >
                  {pieData.map((item) => (
                    <Cell
                      key={item.id || item.name}
                      fill={item.color}
                    />
                  ))}
                </Pie>

                <Tooltip
                  content={<ChartTooltip />}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="absolute inset-2 rounded-full border-[22px] border-slate-100 dark:border-[#34303D]" />
          )}

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className={`text-[10px] ${mutedClass}`}>
              Active Plans
            </span>

            <span
              className={`mt-1 text-xl font-extrabold ${headingClass}`}
            >
              {formatNumber(
                revenue.totalActiveSubscriptions
              )}
            </span>

            <span className={`text-[10px] ${mutedClass}`}>
              Subscriptions
            </span>
          </div>
        </div>

        <div className="w-full min-w-0 flex-1 space-y-2">
          {chartData.length === 0 ? (
            <p className={`text-xs ${mutedClass}`}>
              No plan distribution records.
            </p>
          ) : (
            chartData.map((item) => (
              <div
                key={item.id || item.name}
                className={`${rowHoverClass} flex min-w-0 items-center justify-between gap-2 p-2`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor: item.color,
                    }}
                  />

                  <span
                    className={`break-words text-xs font-medium ${headingClass}`}
                  >
                    {item.name}
                  </span>
                </div>

                <div className="shrink-0 text-right">
                  <p
                    className={`text-xs font-bold ${headingClass}`}
                  >
                    {formatNumber(item.value)}
                  </p>

                  <p className={`text-[10px] ${mutedClass}`}>
                    {formatPercent(item.share)}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <SmallMetric
          title="Total Plans"
          value={formatNumber(revenue.totalPlans)}
        />

        <SmallMetric
          title="Active Plans"
          value={formatNumber(revenue.activePlans)}
        />
      </div>

      <div className="border-t border-[#E9EEFA] pt-3 dark:border-[#3B3441]">
        <p className={`mb-3 text-xs font-bold ${headingClass}`}>
          Revenue after refunds
        </p>

        {totals.length === 0 ? (
          <p className={`text-xs ${mutedClass}`}>
            No collections recorded for this period.
          </p>
        ) : (
          totals.map((item) => (
            <div
              key={item.currency}
              className="mb-2 space-y-2"
            >
              <div className="flex justify-between gap-3 text-xs">
                <span className={mutedClass}>
                  Gross collections
                </span>

                <span className={`font-bold ${headingClass}`}>
                  {formatCurrency(
                    item.grossCollections,
                    item.currency
                  )}
                </span>
              </div>

              <div className="flex justify-between gap-3 text-xs">
                <span className={mutedClass}>
                  Refunds
                </span>

                <span className="font-semibold text-rose-500">
                  {formatCurrency(
                    item.refundAmount,
                    item.currency
                  )}
                </span>
              </div>

              <div className="flex justify-between gap-3 text-xs">
                <span className={mutedClass}>
                  Net collections
                </span>

                <span className="font-bold text-emerald-600">
                  {formatCurrency(
                    item.netCollections,
                    item.currency
                  )}
                </span>
              </div>
            </div>
          ))
        )}

        <p className={`mt-3 text-[10px] ${mutedClass}`}>
          Current UTC month · Including GST
        </p>
      </div>
    </div>
  );
}
