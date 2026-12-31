import { BrainCircuit } from "lucide-react";
import { ResponsiveContainer, XAxis, YAxis, CartesianGrid, Tooltip, BarChart, Bar } from "recharts";
import { headingClass, mutedClass, innerCardClass } from "./styles.js";
import { toNumber, formatNumber, formatCurrency, formatDate, getRangeLabel } from "./formatters.js";
import { Skeleton, EmptyState, Panel } from "./SharedUI.jsx";
import { ChartTooltip } from "./ChartTooltip.jsx";

// ==================================================
// AI USAGE DATA
// ==================================================

export function getDailyAIRequests(trends) {
  if (!Array.isArray(trends)) {
    return null;
  }

  const grouped = new Map();

  for (const item of trends) {
    const requests = toNumber(item.requests);

    if (
      typeof item.date !== "string" ||
      requests === null ||
      !Number.isSafeInteger(requests) ||
      requests < 0
    ) {
      continue;
    }

    grouped.set(
      item.date,
      (grouped.get(item.date) || 0) + requests
    );
  }

  if (trends.length > 0 && grouped.size === 0) {
    return null;
  }

  return [...grouped.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, requests]) => ({
      date,
      label: formatDate(date),
      requests,
    }));
}

// ==================================================
// AI USAGE CHART
// ==================================================

export function AIUsageChart({
  trends,
  loading,
  error,
}) {
  const dailyRequests = getDailyAIRequests(trends);

  if (loading) {
    return (
      <Skeleton className="mt-5 h-32 w-full" />
    );
  }

  if (error) {
    return (
      <EmptyState
        error
        title="Unable to load AI usage trends"
        description={error}
        className="mt-5 min-h-[130px]"
      />
    );
  }

  if (!dailyRequests?.length) {
    return (
      <EmptyState
        icon={BrainCircuit}
        title={
          dailyRequests === null
            ? "AI trends unavailable"
            : "No AI activity"
        }
        description="No recorded usage data to display."
        className="mt-5 min-h-[130px]"
      />
    );
  }

  const peak = Math.max(
    ...dailyRequests.map((item) => item.requests)
  );

  return (
    <div className="mt-5 min-w-0">
      <div
        className={`mb-3 flex items-center justify-between gap-2 text-[10px] ${mutedClass}`}
      >
        <span>Daily recorded requests</span>

        <span>
          Peak: {formatNumber(peak)}
        </span>
      </div>

      <div className="h-[155px] min-w-0">
        <ResponsiveContainer
          width="100%"
          height="100%"
        >
          <BarChart
            data={dailyRequests}
            margin={{
              top: 0,
              right: 0,
              left: -25,
              bottom: 0,
            }}
          >
            <CartesianGrid
              vertical={false}
              strokeDasharray="4 4"
              stroke="#8795AB25"
            />

            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{
                fill: "#8795AB",
                fontSize: 9,
              }}
              minTickGap={20}
            />

            <YAxis
              allowDecimals={false}
              axisLine={false}
              tickLine={false}
              tick={{
                fill: "#8795AB",
                fontSize: 9,
              }}
            />

            <Tooltip content={<ChartTooltip />} />

            <Bar
              name="AI Requests"
              dataKey="requests"
              fill="#9465EF"
              radius={[5, 5, 0, 0]}
              maxBarSize={22}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <p className={`mt-2 text-[10px] ${mutedClass}`}>
        UTC dates with recorded activity only.
      </p>
    </div>
  );
}

// ==================================================
// AI METRIC
// ==================================================

export function AIMetric({
  title,
  values,
  subtitle,
  loading,
}) {
  return (
    <div className={`${innerCardClass} min-w-0`}>
      <p className={`text-[10px] ${mutedClass}`}>
        {title}
      </p>

      {loading ? (
        <Skeleton className="mt-2 h-5 w-full" />
      ) : (
        <div className="mt-2 space-y-1">
          {values?.length ? (
            values.map((value, index) => (
              <p
                key={index}
                className={`break-words text-sm font-extrabold ${headingClass}`}
              >
                {value}
              </p>
            ))
          ) : (
            <p className={headingClass}>—</p>
          )}
        </div>
      )}

      {subtitle && (
        <p
          className={`mt-2 text-[10px] leading-4 ${mutedClass}`}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}

// ==================================================
// AI USAGE PANEL
// ==================================================

export function AIUsagePanel({
  data,
  days,
  loading,
  errors,
}) {
  const summary = data?.aiSummary;

  const currencies = Array.isArray(
    summary?.currencies
  )
    ? summary.currencies
    : [];

  const totalCostValues = currencies.map((item) =>
    item.estimatedCost === null
      ? `${item.currency}: Not recorded`
      : formatCurrency(
          item.estimatedCost,
          item.currency
        )
  );

  const averageCostValues = currencies.map((item) => {
    const cost = toNumber(item.estimatedCost);
    const requests = toNumber(item.requests);

    if (
      cost === null ||
      requests === null ||
      requests <= 0
    ) {
      return `${item.currency}: —`;
    }

    return formatCurrency(
      cost / requests,
      item.currency
    );
  });

  return (
    <Panel
      title="AI Usage & Cost"
      subtitle="Platform-wide recorded AI usage"
      action={
        <span className="rounded-lg bg-purple-50 px-2.5 py-1.5 text-[10px] font-semibold text-purple-600 dark:bg-purple-950/40">
          {getRangeLabel(days)}
        </span>
      }
    >
      <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-3">
        <AIMetric
          title="AI Requests"
          values={[
            formatNumber(summary?.totalRequests),
          ]}
          loading={loading}
          subtitle="Recorded requests"
        />

        <AIMetric
          title="Total Cost"
          values={totalCostValues}
          loading={loading}
          subtitle="Estimated cost"
        />

        <AIMetric
          title="Avg. Cost"
          values={averageCostValues}
          loading={loading}
          subtitle="Per recorded request"
        />
      </div>

      {!loading && errors.aiSummary && (
        <div className="mt-3 rounded-xl bg-rose-50 p-3 text-xs text-rose-600 dark:bg-rose-950/30">
          {errors.aiSummary}
        </div>
      )}

      <AIUsageChart
        trends={data?.aiTrends}
        loading={loading}
        error={errors.aiTrends}
      />

      {!loading && currencies.length > 0 && (
        <p
          className={`mt-3 text-[10px] leading-5 ${mutedClass}`}
        >
          Costs are shown separately by currency.
          Requests without recorded costs may affect
          calculated averages.
        </p>
      )}
    </Panel>
  );
}
