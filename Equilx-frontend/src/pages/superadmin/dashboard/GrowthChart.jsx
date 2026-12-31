import { Users, ChartNoAxesCombined } from "lucide-react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { mutedClass } from "./styles.js";
import { toNumber, formatNumber, formatMonth } from "./formatters.js";
import { Skeleton, EmptyState } from "./SharedUI.jsx";
import { SmallMetric } from "./MetricCards.jsx";
import { ChartTooltip } from "./ChartTooltip.jsx";

// ==================================================
// PLATFORM GROWTH CHART
// ==================================================

export function GrowthChart({
  growth,
  summary,
  period,
  loading,
  error,
}) {
  const chartData = Array.isArray(growth)
    ? growth.map((item) => ({
        month: formatMonth(item.month),
        users: toNumber(item.totalUsers),
        institutes: toNumber(item.totalInstitutes),
        newUsers: toNumber(item.newUsers),
        newInstitutes: toNumber(item.newInstitutes),
      }))
    : [];

  return (
    <div className="min-w-0">
      <div className="mb-4 grid grid-cols-2 gap-3">
        <SmallMetric
          title="New Users"
          value={formatNumber(summary?.newUsers)}
          subtitle="Reporting period"
          loading={loading}
        />

        <SmallMetric
          title="New Institutes"
          value={formatNumber(summary?.newInstitutes)}
          subtitle="Reporting period"
          loading={loading}
        />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-4">
        <span
          className={`flex items-center gap-2 text-xs ${mutedClass}`}
        >
          <span className="h-2 w-2 rounded-full bg-blue-500" />
          Users
        </span>

        <span
          className={`flex items-center gap-2 text-xs ${mutedClass}`}
        >
          <span className="h-2 w-2 rounded-full bg-[#FF4778]" />
          Institutes
        </span>
      </div>

      {loading ? (
        <Skeleton className="h-[230px] w-full" />
      ) : error ? (
        <EmptyState
          error
          title="Growth analytics request failed"
          description={error}
          className="min-h-[230px]"
        />
      ) : chartData.length === 0 ? (
        <EmptyState
          icon={ChartNoAxesCombined}
          title="No growth data available"
          description="No historical growth records were returned."
          className="min-h-[230px]"
        />
      ) : (
        <div className="h-[230px] min-w-0 sm:h-[265px]">
          <ResponsiveContainer
            width="100%"
            height="100%"
          >
            <AreaChart
              data={chartData}
              margin={{
                top: 10,
                right: 8,
                left: -18,
                bottom: 0,
              }}
            >
              <defs>
                <linearGradient
                  id="usersGrowthGradient"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="5%"
                    stopColor="#5685F5"
                    stopOpacity={0.25}
                  />
                  <stop
                    offset="95%"
                    stopColor="#5685F5"
                    stopOpacity={0.01}
                  />
                </linearGradient>

                <linearGradient
                  id="institutesGrowthGradient"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="5%"
                    stopColor="#FF4778"
                    stopOpacity={0.22}
                  />
                  <stop
                    offset="95%"
                    stopColor="#FF4778"
                    stopOpacity={0.01}
                  />
                </linearGradient>
              </defs>

              <CartesianGrid
                strokeDasharray="4 4"
                vertical={false}
                stroke="#8795AB25"
              />

              <XAxis
                dataKey="month"
                tick={{
                  fontSize: 10,
                  fill: "#8795AB",
                }}
                axisLine={false}
                tickLine={false}
                minTickGap={15}
              />

              <YAxis
                allowDecimals={false}
                tick={{
                  fontSize: 10,
                  fill: "#8795AB",
                }}
                axisLine={false}
                tickLine={false}
              />

              <Tooltip content={<ChartTooltip />} />

              <Area
                type="monotone"
                name="Users"
                dataKey="users"
                stroke="#5685F5"
                strokeWidth={2.5}
                fill="url(#usersGrowthGradient)"
                activeDot={{ r: 4 }}
              />

              <Area
                type="monotone"
                name="Institutes"
                dataKey="institutes"
                stroke="#FF4778"
                strokeWidth={2.5}
                fill="url(#institutesGrowthGradient)"
                activeDot={{ r: 4 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {!loading && period && (
        <p className={`mt-3 text-[10px] ${mutedClass}`}>
          Cumulative growth ·{" "}
          {formatNumber(period.months)} months · UTC
        </p>
      )}
    </div>
  );
}
