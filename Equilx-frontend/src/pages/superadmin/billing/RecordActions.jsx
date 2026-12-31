import { Download, Eye, Loader2, RotateCcw } from "lucide-react";
import { iconButton } from "./styles.js";
import { canRequestRefund } from "./refundEligibility.js";

// ==================================================
// RECORD ACTIONS
// ==================================================

export function RecordActions({
  type,
  item,
  onDetails,
  onRefund,
  onDownload,
  downloading,
}) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <button
        type="button"
        title="View details"
        aria-label="View details"
        onClick={() =>
          onDetails(type, item.id)
        }
        className={iconButton}
      >
        <Eye size={18} />
      </button>

      {type === "Payments" &&
        canRequestRefund(item.raw) && (
          <button
            type="button"
            title="Request refund"
            aria-label="Request refund"
            onClick={() => onRefund(item)}
            className={iconButton}
          >
            <RotateCcw size={17} />
          </button>
        )}

      {type === "Invoices" && (
        <button
          type="button"
          disabled={downloading}
          onClick={() =>
            onDownload(item.raw)
          }
          title="Download invoice PDF"
          aria-label="Download invoice PDF"
          className={iconButton}
        >
          {downloading ? (
            <Loader2
              size={17}
              className="animate-spin"
            />
          ) : (
            <Download size={17} />
          )}
        </button>
      )}
    </div>
  );
}
