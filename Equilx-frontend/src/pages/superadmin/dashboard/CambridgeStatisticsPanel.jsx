import { headingClass, mutedClass, innerCardClass } from "./styles.js";
import { toNumber, formatNumber, formatLabel } from "./formatters.js";
import { DataStatus, Panel } from "./SharedUI.jsx";
import { SmallMetric } from "./MetricCards.jsx";

// ==================================================
// CAMBRIDGE STATISTICS PANEL
// ==================================================

export function CambridgeStatisticsPanel({
  statistics,
  loading,
  error,
}) {
  const cards = [
    {
      title: "Total Books",
      value: statistics?.totalBooks,
    },
    {
      title: "Active Books",
      value: statistics?.activeBooks,
    },
    {
      title: "Total Tests",
      value: statistics?.totalTests,
    },
    {
      title: "Test Versions",
      value: statistics?.totalVersions,
    },
    {
      title: "Questions",
      value: statistics?.totalQuestions,
    },
    {
      title: "Modules",
      value: statistics?.totalModules,
    },
  ];

  const entries = (value) => {
    if (
      value &&
      typeof value === "object" &&
      !Array.isArray(value)
    ) {
      return Object.entries(value)
        .map(([name, count]) => ({
          name: formatLabel(name),
          count: toNumber(count),
        }))
        .filter((item) => item.count !== null);
    }

    if (Array.isArray(value)) {
      return value
        .map((item) => ({
          name: formatLabel(
            item.status ||
              item.section ||
              item.type ||
              item.name
          ),
          count: toNumber(item.count),
        }))
        .filter((item) => item.count !== null);
    }

    return [];
  };

  const tests = entries(
    statistics?.testsByStatus
  );

  const modules = entries(
    statistics?.modulesBySection
  );

  return (
    <Panel
      title="Cambridge Content Statistics"
      subtitle="Real content library statistics"
      action={
        <DataStatus
          loading={loading}
          error={error}
          available={Boolean(statistics)}
        />
      }
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {cards.map((item) => (
          <SmallMetric
            key={item.title}
            title={item.title}
            value={formatNumber(item.value)}
            loading={loading}
          />
        ))}
      </div>

      {error && (
        <p className="mt-4 text-xs text-rose-500">
          {error}
        </p>
      )}

      {!loading && !error && (
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className={innerCardClass}>
            <h3
              className={`mb-3 text-xs font-bold ${headingClass}`}
            >
              Tests by Status
            </h3>

            {tests.length === 0 ? (
              <p className={`text-xs ${mutedClass}`}>
                No status records available.
              </p>
            ) : (
              tests.map((item) => (
                <div
                  key={item.name}
                  className="mb-2 flex items-center justify-between gap-2"
                >
                  <span
                    className={`text-[11px] ${mutedClass}`}
                  >
                    {item.name}
                  </span>

                  <span
                    className={`text-xs font-bold ${headingClass}`}
                  >
                    {formatNumber(item.count)}
                  </span>
                </div>
              ))
            )}
          </div>

          <div className={innerCardClass}>
            <h3
              className={`mb-3 text-xs font-bold ${headingClass}`}
            >
              Modules by Section
            </h3>

            {modules.length === 0 ? (
              <p className={`text-xs ${mutedClass}`}>
                No section statistics available.
              </p>
            ) : (
              modules.map((item) => (
                <div
                  key={item.name}
                  className="mb-2 flex items-center justify-between gap-2"
                >
                  <span
                    className={`text-[11px] ${mutedClass}`}
                  >
                    {item.name}
                  </span>

                  <span
                    className={`text-xs font-bold ${headingClass}`}
                  >
                    {formatNumber(item.count)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </Panel>
  );
}
