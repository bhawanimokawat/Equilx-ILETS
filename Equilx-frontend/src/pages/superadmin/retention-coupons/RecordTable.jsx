import { recordStatus } from "./utils.js";
import { StatusBadge } from "./SharedUI.jsx";
import { RecordCells } from "./RecordCells.jsx";
import { RecordActions } from "./RecordActions.jsx";

// ==================================================
// TABLE COLUMN CONFIGURATION
// ==================================================

export const TABLE_COLUMNS = {
  coupons: [
    "Coupon",
    "Discount",
    "Applicable To",
    "Redemptions",
    "Validity",
    "Status",
    "Actions",
  ],

  redemptions: [
    "Redemption ID",
    "Account",
    "Original Amount",
    "Discount",
    "Final Amount",
    "Reserved At",
    "Status",
    "Actions",
  ],

  jobs: [
    "Job Type",
    "Scanned",
    "Deleted",
    "Skipped",
    "Errors",
    "Started At",
    "Status",
    "Actions",
  ],

  holds: [
    "Hold Scope",
    "Target",
    "Reason",
    "Placed At",
    "Expires At",
    "Status",
    "Actions",
  ],

  deletions: [
    "Request",
    "Target",
    "Reason",
    "Requested At",
    "Scheduled For",
    "Status",
    "Actions",
  ],
};

// ==================================================
// DESKTOP TABLE
// ==================================================

export function RecordTable({
  type,
  items,
  actions,
}) {
  return (
    <div className="hidden w-full overflow-x-auto md:block">
      <table className="w-full min-w-[1050px] text-left">
        <thead className="bg-[#F8FAFF] text-[11px] font-semibold uppercase text-slate-500 dark:bg-[#19171E] dark:text-[#B0A5BD]">
          <tr>
            {TABLE_COLUMNS[type].map(
              (column) => (
                <th
                  key={column}
                  className={`
                    whitespace-nowrap px-4 py-4
                    ${
                      column === "Actions"
                        ? "text-right"
                        : ""
                    }
                  `}
                >
                  {column}
                </th>
              )
            )}
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100 dark:divide-[#3B3441]">
          {items.map((row) => (
            <tr
              key={row.id}
              className="
                transition-all duration-300
                hover:bg-rose-50/60
                dark:hover:bg-rose-950/20
              "
            >
              <RecordCells
                type={type}
                row={row}
              />

              <td className="px-4 py-4">
                <StatusBadge
                  status={recordStatus(type, row)}
                />
              </td>

              <td className="px-4 py-4">
                <RecordActions
                  type={type}
                  row={row}
                  {...actions}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
