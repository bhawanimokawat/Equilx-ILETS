import { X, AlertCircle, Loader2 } from "lucide-react";
import { formatCurrency, getPlanPrice } from "./utils.js";

export function PlanModal({ plan, onClose, onConfirm, loading }) {
  if (!plan) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#10265F]/40 dark:bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-100 dark:border-[#3B3441] bg-white dark:bg-[#211E27] p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#10265F] dark:text-[#E8E2EF]">
              Confirm Subscription
            </h2>

            <p className="mt-1 text-sm text-slate-500 dark:text-[#B0A5BD]">
              Review your selected plan before continuing.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-lg p-2 text-slate-500 dark:text-[#B0A5BD] hover:bg-slate-100 dark:hover:bg-[#302B36]"
          >
            <X size={19} />
          </button>
        </div>

        <div className="mt-5 rounded-xl border border-slate-100 dark:border-[#3B3441] bg-slate-50 dark:bg-[#19171E] p-4">
          <p className="text-sm font-semibold text-[#10265F] dark:text-[#E8E2EF]">
            {plan.name} Plan
          </p>

          <p className="mt-2 text-2xl font-extrabold text-[#10265F] dark:text-[#E8E2EF]">
            {formatCurrency(getPlanPrice(plan), plan.version?.currency || "INR")}
          </p>

          <p className="mt-2 text-xs text-slate-500 dark:text-[#B0A5BD]">
            Duration: {plan.version?.durationMonths || 1} month(s)
          </p>
        </div>

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-100 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/25 p-3">
          <AlertCircle size={17} className="mt-0.5 shrink-0 text-amber-600" />

          <p className="text-xs leading-5 text-amber-700 dark:text-amber-300">
            Continuing will create a payment order. Your subscription will
            become active only after successful payment verification.
          </p>
        </div>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="flex-1 rounded-xl border border-slate-200 dark:border-[#3B3441] py-3 text-sm font-semibold text-slate-600 dark:text-[#B0A5BD] hover:bg-slate-50 dark:hover:bg-[#302B36]"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={() => onConfirm(plan)}
            disabled={loading}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#FF2454] py-3 text-sm font-semibold text-white hover:bg-rose-600 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Creating...
              </>
            ) : (
              "Continue to Payment"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// --------------------------------------------------
// MAIN COMPONENT
// --------------------------------------------------

