import { BrainCircuit, Activity, Database, Server, Zap, HardDrive, Layers } from "lucide-react";
import { headingClass, mutedClass, rowHoverClass, iconColors } from "./styles.js";
import { formatNumber, formatLabel } from "./formatters.js";
import { Skeleton, EmptyState, StatusLabel, Panel } from "./SharedUI.jsx";
import { SmallMetric } from "./MetricCards.jsx";

// ==================================================
// SYSTEM HEALTH STATUS
// ==================================================

export function getHealthStatus(status) {
  switch (status) {
    case "OPERATIONAL":
      return "success";

    case "UNAVAILABLE":
      return "error";

    case "DEGRADED":
    case "PARTIALLY_VERIFIED":
      return "warning";

    default:
      return "unavailable";
  }
}

// ==================================================
// SYSTEM HEALTH PANEL
// ==================================================

export function SystemHealthPanel({
  health,
  loading,
  error,
}) {
  const icons = {
    api: Server,
    database: Database,
    redis: Layers,
    queueRedis: Zap,
    storage: HardDrive,
    ai: BrainCircuit,
  };

  const services = Array.isArray(health?.services)
    ? health.services
    : [];

  return (
    <Panel
      title="System Health"
      subtitle="Service status overview"
      action={
        <StatusLabel
          status={
            loading
              ? "loading"
              : error
                ? "error"
                : getHealthStatus(
                    health?.overallStatus
                  )
          }
        >
          {loading
            ? "Checking"
            : error
              ? "Check failed"
              : formatLabel(
                  health?.overallStatus
                )}
        </StatusLabel>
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
          title="Health check failed"
          description={error}
        />
      ) : services.length === 0 ? (
        <EmptyState
          icon={Server}
          title="Service status unavailable"
        />
      ) : (
        <div className="space-y-2">
          {services.map((service) => {
            const Icon =
              icons[service.key] || Activity;

            const operational =
              service.status === "OPERATIONAL";

            return (
              <div
                key={service.key}
                className={`${rowHoverClass} flex min-w-0 items-center gap-3 p-2`}
              >
                <div
                  className={`
                    flex h-9 w-9 shrink-0
                    items-center justify-center
                    rounded-xl
                    ${
                      operational
                        ? iconColors.green
                        : iconColors.orange
                    }
                  `}
                >
                  <Icon size={17} />
                </div>

                <div className="min-w-0 flex-1">
                  <p
                    className={`text-xs font-semibold ${headingClass}`}
                  >
                    {service.name}
                  </p>

                  <p
                    className={`mt-1 break-words text-[10px] leading-4 ${mutedClass}`}
                  >
                    {service.message}
                  </p>

                  {service.responseTimeMs !== null &&
                    service.responseTimeMs !==
                      undefined && (
                      <p
                        className={`mt-1 text-[10px] ${mutedClass}`}
                      >
                        Response:{" "}
                        {formatNumber(
                          service.responseTimeMs
                        )}{" "}
                        ms
                      </p>
                    )}
                </div>

                <StatusLabel
                  status={getHealthStatus(
                    service.status
                  )}
                >
                  {formatLabel(service.status)}
                </StatusLabel>
              </div>
            );
          })}
        </div>
      )}

      {!loading && health?.summary && (
        <div className="mt-4 grid grid-cols-2 gap-3">
          <SmallMetric
            title="Operational"
            value={formatNumber(
              health.summary.operational
            )}
          />

          <SmallMetric
            title="Total Services"
            value={formatNumber(
              health.summary.totalServices
            )}
          />
        </div>
      )}

      <p
        className={`mt-4 border-t border-[#E9EEFA] pt-3 text-[10px] leading-5 dark:border-[#3B3441] ${mutedClass}`}
      >
        Current service checks. Historical uptime is
        not monitored by this API.
      </p>
    </Panel>
  );
}
