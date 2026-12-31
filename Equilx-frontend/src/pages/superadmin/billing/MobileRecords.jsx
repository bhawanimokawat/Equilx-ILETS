import { surfaceClass, headingClass, mutedClass } from "./styles.js";
import { money, dateLabel, humanize } from "./formatters.js";
import { StatusPill } from "./SharedUI.jsx";
import { RecordActions } from "./RecordActions.jsx";

// ==================================================
// MOBILE RECORD CARDS
// ==================================================

export function MobileRecords({
  type,
  items,
  onDetails,
  onRefund,
  onDownload,
  downloadingId,
}) {
  return (
    <div className="space-y-3 p-3 md:hidden">
      {items.map((item) => (
        <div
          key={item.id}
          className={`${surfaceClass} p-4`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className={`break-all text-xs ${headingClass}`}>
                {item.invoiceNumber ||
                  item.id}
              </p>

              <p className={`mt-1 break-all text-[11px] ${mutedClass}`}>
                {item.customer}
              </p>
            </div>

            <StatusPill
              status={item.status}
            />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4">
            <div>
              <p className={`text-[11px] ${mutedClass}`}>
                Amount
              </p>

              <p className={`mt-1 break-words ${headingClass}`}>
                {money(
                  item.amount,
                  item.currency
                )}
              </p>
            </div>

            <div>
              <p className={`text-[11px] ${mutedClass}`}>
                Date
              </p>

              <p className={`mt-1 text-xs ${headingClass}`}>
                {dateLabel(item.date)}
              </p>
            </div>

            <div>
              <p className={`text-[11px] ${mutedClass}`}>
                Plan
              </p>

              <p className={`mt-1 text-xs ${headingClass}`}>
                {item.plan}
              </p>
            </div>

            <div>
              <p className={`text-[11px] ${mutedClass}`}>
                Owner Type
              </p>

              <p className={`mt-1 text-xs ${headingClass}`}>
                {humanize(item.ownerType)}
              </p>
            </div>
          </div>

          {type === "Refunds" && (
            <p className={`mt-4 break-words text-xs leading-5 ${mutedClass}`}>
              Reason: {item.reason}
            </p>
          )}

          {type === "Invoices" && (
            <p className={`mt-4 text-xs ${mutedClass}`}>
              {humanize(item.documentType)}
            </p>
          )}

          <div className="mt-4 border-t border-slate-100 pt-3 dark:border-[#3B3441]">
            <RecordActions
              type={type}
              item={item}
              onDetails={onDetails}
              onRefund={onRefund}
              onDownload={onDownload}
              downloading={
                downloadingId === item.id
              }
            />
          </div>
        </div>
      ))}
    </div>
  );
}
