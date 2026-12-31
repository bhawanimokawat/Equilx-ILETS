import { surfaceClass, headingClass, mutedClass } from "./styles.js";
import { humanize, count, money, dateLabel, recordStatus, discountLabel } from "./utils.js";
import { StatusBadge } from "./SharedUI.jsx";
import { RecordActions } from "./RecordActions.jsx";

// ==================================================
// MOBILE CARD FIELDS
// ==================================================

export function getMobileFields(type, row) {
  if (type === "coupons") {
    return [
      ["Discount", discountLabel(row)],
      [
        "Redemptions",
        count(row.redemptionCount),
      ],
      [
        "Customer",
        row.applicableOwnerType
          ? humanize(row.applicableOwnerType)
          : "All Customers",
      ],
      [
        "Expiry",
        row.expiresAt
          ? dateLabel(row.expiresAt)
          : "No expiry",
      ],
    ];
  }

  if (type === "redemptions") {
    return [
      [
        "Original",
        money(row.originalAmount, row.currency),
      ],
      [
        "Discount",
        money(row.discountAmount, row.currency),
      ],
      [
        "Final Amount",
        money(row.finalAmount, row.currency),
      ],
      ["Reserved", dateLabel(row.reservedAt)],
    ];
  }

  if (type === "jobs") {
    return [
      ["Scanned", count(row.recordsScanned)],
      ["Deleted", count(row.recordsDeleted)],
      ["Skipped", count(row.recordsSkipped)],
      ["Errors", count(row.errorCount)],
      ["Started", dateLabel(row.startedAt)],
    ];
  }

  if (type === "holds") {
    return [
      ["Scope", humanize(row.scope)],
      [
        "Target",
        row.targetId ||
          row.dataCategory ||
          "—",
      ],
      ["Reason", row.reasonCode],
      ["Expires", dateLabel(row.expiresAt)],
    ];
  }

  return [
    ["Target Type", humanize(row.targetType)],
    ["Target ID", row.targetId],
    ["Reason", row.reasonCode],
    ["Requested", dateLabel(row.requestedAt)],
    ["Scheduled", dateLabel(row.scheduledFor)],
  ];
}

// ==================================================
// MOBILE RECORD CARDS
// ==================================================

export function MobileRecords({
  type,
  items,
  actions,
}) {
  return (
    <div className="space-y-3 p-3 md:hidden">
      {items.map((row) => (
        <article
          key={row.id}
          className={`${surfaceClass} p-4`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h3 className={`break-all text-sm ${headingClass}`}>
                {row.code ||
                  (
                    row.jobType
                      ? humanize(row.jobType)
                      : row.scope
                        ? humanize(row.scope)
                        : row.targetType
                          ? `${humanize(row.targetType)} Deletion`
                          : row.id.slice(0, 12)
                  )}
              </h3>

              <p className={`mt-1 break-all text-[10px] ${mutedClass}`}>
                {row.name || row.id}
              </p>
            </div>

            <StatusBadge
              status={recordStatus(type, row)}
            />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4">
            {getMobileFields(type, row).map(
              ([label, value]) => (
                <div
                  key={label}
                  className="min-w-0"
                >
                  <p className={`text-[10px] ${mutedClass}`}>
                    {label}
                  </p>

                  <p className={`mt-1 break-words text-xs ${headingClass}`}>
                    {value ?? "—"}
                  </p>
                </div>
              )
            )}
          </div>

          <div className="mt-4 border-t border-slate-100 pt-3 dark:border-[#3B3441]">
            <RecordActions
              type={type}
              row={row}
              {...actions}
            />
          </div>
        </article>
      ))}
    </div>
  );
}
