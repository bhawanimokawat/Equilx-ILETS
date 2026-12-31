import { TicketPercent } from "lucide-react";
import { headingClass, mutedClass, innerCardClass } from "./styles.js";
import { formatNumber, formatCurrency, formatLabel } from "./formatters.js";
import { Skeleton, EmptyState, StatusLabel, DataStatus, Panel } from "./SharedUI.jsx";
import { SmallMetric } from "./MetricCards.jsx";

// ==================================================
// COUPON SUMMARY PANEL
// ==================================================

export function CouponSummaryPanel({
  coupons,
  loading,
  error,
}) {
  const metrics = [
    {
      title: "Total Coupons",
      value: coupons?.coupons?.total,
    },
    {
      title: "Active Coupons",
      value: coupons?.coupons?.active,
    },
    {
      title: "Inactive Coupons",
      value: coupons?.coupons?.inactive,
    },
    {
      title: "Applied",
      value: coupons?.redemptions?.applied,
    },
    {
      title: "Reserved",
      value: coupons?.redemptions?.reserved,
    },
    {
      title: "Expired Coupons",
      value: coupons?.coupons?.expired,
    },
  ];

  const recentCoupons = Array.isArray(
    coupons?.recentCoupons
  )
    ? coupons.recentCoupons
    : [];

  return (
    <Panel
      title="Coupons & Discounts"
      subtitle="Promotion and redemption overview"
      action={
        <DataStatus
          loading={loading}
          error={error}
          available={Boolean(coupons)}
        />
      }
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {metrics.map((item) => (
          <SmallMetric
            key={item.title}
            title={item.title}
            value={formatNumber(item.value)}
            loading={loading}
          />
        ))}
      </div>

      <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50/50 p-4 dark:border-emerald-900/30 dark:bg-emerald-950/15">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-600 dark:bg-[#211E27]">
            <TicketPercent size={20} />
          </div>

          <div className="min-w-0">
            <p className={`text-xs ${mutedClass}`}>
              Total Applied Discounts
            </p>

            {loading ? (
              <Skeleton className="mt-2 h-6 w-24" />
            ) : (
              <p className="mt-1 text-xl font-extrabold text-emerald-600">
                {formatCurrency(
                  coupons?.revenue?.totalDiscount,
                  coupons?.revenue?.currency
                )}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-5">
        <h3 className={`mb-3 text-xs font-bold ${headingClass}`}>
          Recent Coupons
        </h3>

        {loading ? (
          <Skeleton className="h-24 w-full" />
        ) : error ? (
          <EmptyState
            error
            title="Coupon statistics request failed"
            description={error}
          />
        ) : recentCoupons.length === 0 ? (
          <EmptyState
            icon={TicketPercent}
            title="No coupons available"
          />
        ) : (
          <div className="space-y-2">
            {recentCoupons.map((coupon) => (
              <div
                key={coupon.id}
                className={`${innerCardClass} flex items-center justify-between gap-3`}
              >
                <div className="min-w-0">
                  <p className="break-all text-sm font-bold text-[#FF2454]">
                    {coupon.code}
                  </p>

                  <p
                    className={`mt-1 break-words text-[11px] ${mutedClass}`}
                  >
                    {coupon.name}
                  </p>

                  <p
                    className={`mt-1 text-xs font-bold ${headingClass}`}
                  >
                    {coupon.discountType ===
                    "PERCENTAGE"
                      ? `${formatNumber(
                          coupon.discountValue
                        )}% OFF`
                      : `${formatCurrency(
                          coupon.discountValue,
                          coupon.currency
                        )} OFF`}
                  </p>
                </div>

                <StatusLabel
                  status={
                    coupon.status === "ACTIVE"
                      ? "success"
                      : coupon.status === "UPCOMING"
                        ? "warning"
                        : "unavailable"
                  }
                >
                  {formatLabel(coupon.status)}
                </StatusLabel>
              </div>
            ))}
          </div>
        )}
      </div>
    </Panel>
  );
}
