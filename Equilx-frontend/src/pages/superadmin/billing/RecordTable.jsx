import { headingClass, mutedClass } from "./styles.js";
import { money, dateLabel, humanize } from "./formatters.js";
import { StatusPill } from "./SharedUI.jsx";
import { RecordActions } from "./RecordActions.jsx";

// ==================================================
// DESKTOP RECORD TABLE
// ==================================================

export function RecordTable({
  type,
  items,
  onDetails,
  onRefund,
  onDownload,
  downloadingId,
}) {
  const isPayment =
    type === "Payments";

  const isRefund =
    type === "Refunds";

  const isInvoice =
    type === "Invoices";

  return (
    <div className="hidden w-full overflow-x-auto md:block">
      <table className="w-full min-w-[1000px] text-left text-sm">
        <thead className="bg-[#F8FAFF] text-[11px] uppercase text-slate-500 dark:bg-[#19171E] dark:text-[#B0A5BD]">
          <tr>
            <th className="px-5 py-4">
              {isInvoice
                ? "Invoice Number"
                : isRefund
                  ? "Refund ID"
                  : "Payment ID"}
            </th>

            <th className="px-5 py-4">
              Customer
            </th>

            <th className="px-5 py-4">
              {isRefund
                ? "Payment ID"
                : "Plan"}
            </th>

            <th className="px-5 py-4">
              Amount
            </th>

            <th className="px-5 py-4">
              Date
            </th>

            <th className="px-5 py-4">
              {isPayment
                ? "Provider"
                : isRefund
                  ? "Reason"
                  : "Document Type"}
            </th>

            <th className="px-5 py-4">
              Status
            </th>

            <th className="px-5 py-4 text-right">
              Actions
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100 dark:divide-[#3B3441]">
          {items.map((item) => (
            <tr
              key={item.id}
              className="transition-all duration-300 hover:bg-rose-50/70 dark:hover:bg-rose-950/20"
            >
              <td className="px-5 py-4">
                <p
                  title={
                    item.invoiceNumber ||
                    item.id
                  }
                  className={`max-w-[170px] truncate font-mono text-xs ${headingClass}`}
                >
                  {item.invoiceNumber ||
                    item.id}
                </p>

                {isPayment && (
                  <p className={`mt-1 max-w-[170px] truncate text-[10px] ${mutedClass}`}>
                    {item.reference}
                  </p>
                )}
              </td>

              <td className="px-5 py-4">
                <p className={`max-w-[180px] break-words text-xs ${headingClass}`}>
                  {item.customer}
                </p>

                <p className={`mt-1 max-w-[180px] break-all text-[10px] ${mutedClass}`}>
                  {item.email}
                </p>

                <span className={`mt-1 block text-[10px] ${mutedClass}`}>
                  {humanize(item.ownerType)}
                </span>
              </td>

              <td className={`px-5 py-4 text-xs ${mutedClass}`}>
                {isRefund ? (
                  <span
                    title={item.paymentId}
                    className="block max-w-[120px] truncate"
                  >
                    {item.paymentId}
                  </span>
                ) : (
                  item.plan
                )}
              </td>

              <td className={`whitespace-nowrap px-5 py-4 text-sm ${headingClass}`}>
                {money(
                  item.amount,
                  item.currency
                )}
              </td>

              <td className={`whitespace-nowrap px-5 py-4 text-xs ${mutedClass}`}>
                {dateLabel(item.date)}
              </td>

              <td className={`px-5 py-4 text-xs ${mutedClass}`}>
                {isPayment
                  ? item.provider
                  : isRefund
                    ? (
                      <span className="block max-w-[180px] break-words">
                        {item.reason}
                      </span>
                    )
                    : humanize(
                        item.documentType
                      )}
              </td>

              <td className="px-5 py-4">
                <StatusPill
                  status={item.status}
                />
              </td>

              <td className="px-5 py-4">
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
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
