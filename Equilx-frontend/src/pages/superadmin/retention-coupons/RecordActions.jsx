import { Receipt, Eye, Pencil, CheckCircle2, Ban } from "lucide-react";
import { secondaryButton, iconButton } from "./styles.js";
import { holdStatus } from "./utils.js";
import { deletionActions } from "./DetailsModal.jsx";

// ==================================================
// ROW ACTIONS
// ==================================================

export function RecordActions({
  type,
  row,
  onDetails,
  onEdit,
  onAction,
  onRedemptions,
}) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      <button
        type="button"
        title="View Details"
        aria-label="View details"
        onClick={() =>
          onDetails(type, row)
        }
        className={iconButton}
      >
        <Eye size={17} />
      </button>

      {type === "coupons" && (
        <>
          <button
            type="button"
            title="Edit Coupon"
            aria-label="Edit coupon"
            onClick={() =>
              onEdit(row)
            }
            className={iconButton}
          >
            <Pencil size={16} />
          </button>

          <button
            type="button"
            title="View Redemptions"
            aria-label="View redemptions"
            onClick={() =>
              onRedemptions(row)
            }
            className={iconButton}
          >
            <Receipt size={16} />
          </button>

          <button
            type="button"
            title={
              row.isActive
                ? "Deactivate Coupon"
                : "Activate Coupon"
            }
            aria-label={
              row.isActive
                ? "Deactivate coupon"
                : "Activate coupon"
            }
            onClick={() =>
              onAction(
                "couponStatus",
                row
              )
            }
            className={iconButton}
          >
            {row.isActive ? (
              <Ban size={16} />
            ) : (
              <CheckCircle2 size={16} />
            )}
          </button>
        </>
      )}

      {type === "holds" &&
        holdStatus(row) === "ACTIVE" && (
          <button
            type="button"
            onClick={() =>
              onAction(
                "releaseHold",
                row
              )
            }
            className={secondaryButton}
          >
            Release
          </button>
        )}

      {type === "deletions" && (
        <>
          {deletionActions(row)
            .filter((action) =>
              [
                "verify",
                "approve",
              ].includes(action.type)
            )
            .map((action) => (
              <button
                key={action.type}
                type="button"
                onClick={() =>
                  onAction(
                    action.type,
                    row
                  )
                }
                className={secondaryButton}
              >
                {action.label}
              </button>
            ))}
        </>
      )}
    </div>
  );
}
