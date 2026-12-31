import { useState } from "react";
import { AlertCircle, X, Loader2 } from "lucide-react";
import subscriptionService from "../../../services/student/subscriptionService";
import { getPayload, formatCurrency, getPlanPrice, getPlanDuration } from "./utils.js";

export function PlanModal({
            plan,
            onClose,
            onConfirm,
            loading,
            paymentError
        }){

            const [code,setCode]=useState("");
            const [quote,setQuote]=useState(null);
            const [checking,setChecking]=useState(false);
            const [couponError,setCouponError]=useState("");

            const applyCoupon=async()=>{

                if(checking||loading||!code.trim())return;

                setChecking(true);
                setQuote(null);
                setCouponError("");

                try{

                    const result=getPayload(
                        await subscriptionService.quoteCoupon(
                            plan.version.id,
                            code.trim()
                        )
                    );

                    if(
                        !result?.couponCode ||
                        !Number.isFinite(Number(result.finalAmount)) ||
                        Number(result.finalAmount)<=0
                    ){
                        throw Error("Invalid pricing response.");
                    }

                    setCode(result.couponCode);
                    setQuote(result);

                }catch(e){

                    setCouponError(
                        e?.response?.data?.error?.message ||
                        e?.response?.data?.message ||
                        e.message ||
                        "Coupon validation failed."
                    );

                }finally{
                    setChecking(false);
                }
            };

            if(!plan)return null;

            const canUseCoupon =
                plan.code!=="FREE" &&
                getPlanPrice(plan)>0;

            const busy=loading||checking;

            const needsApply =
                canUseCoupon &&
                !!code.trim() &&
                !quote;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#10265F]/40 p-4 backdrop-blur-sm dark:bg-black/70">
      <div className="max-h-[90dvh] overflow-y-auto w-full max-w-md rounded-2xl border border-slate-100 bg-white p-6 shadow-2xl dark:border-[#3B3441] dark:bg-[#211E27]">
        <div className="flex items-start justify-between gap-3">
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
            disabled={busy}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50 dark:text-[#B0A5BD] dark:hover:bg-[#302B36]"
          >
            <X size={19} />
          </button>
        </div>

        <div className="mt-5 rounded-xl border border-slate-100 bg-slate-50 p-4 dark:border-[#3B3441] dark:bg-[#19171E]">
          <p className="text-sm font-semibold text-[#10265F] dark:text-[#E8E2EF]">
            {plan.name} Plan
          </p>

          <p className="mt-2 text-2xl font-extrabold text-[#10265F] dark:text-[#E8E2EF]">
            {formatCurrency(
              getPlanPrice(plan),
              plan.version?.currency || "INR"
            )}
          </p>

          <p className="mt-2 text-xs text-slate-500 dark:text-[#B0A5BD]">
            Duration: {getPlanDuration(plan)} month(s)
          </p>
        </div>

        {canUseCoupon&&(

            <div className="mt-4 space-y-2">

                <label
                    htmlFor="student-coupon-code"
                    className="text-sm font-semibold"
                >
                    Coupon Code
                </label>

                <div className="flex gap-2">

                    <input
                        id="student-coupon-code"
                        value={code}
                        maxLength={50}
                        disabled={busy||!!quote}
                        placeholder="Enter coupon code"
                        onChange={e=>{

                            setCode(e.target.value.toUpperCase());
                            setQuote(null);
                            setCouponError("");

                        }}
                        className="min-w-0 flex-1 rounded-xl border bg-transparent px-3 py-2 text-sm"
                    />

                    {quote?(

                        <button
                            type="button"
                            disabled={busy}
                            onClick={()=>{

                                setCode("");
                                setQuote(null);
                                setCouponError("");

                            }}
                            className="rounded-xl border px-3 py-2 text-sm font-semibold"
                        >
                            Remove
                        </button>

                    ):(

                        <button
                            type="button"
                            disabled={busy||!code.trim()}
                            onClick={applyCoupon}
                            className="rounded-xl bg-[#FF2454] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                        >
                            {checking?"Checking...":"Apply"}
                        </button>

                    )}

                </div>

                {couponError&&(

                    <p role="alert" className="text-sm text-red-600">
                        {couponError}
                    </p>

                )}

                {quote&&(

                    <div className="space-y-2 rounded-xl bg-emerald-50 p-3 text-sm dark:bg-emerald-950/30">

                        <p className="font-semibold text-emerald-600">
                            {quote.couponCode} applied
                        </p>

                        <div className="flex justify-between">
                            <span>Original price</span>
                            <span>{formatCurrency(
                                quote.originalAmount,
                                quote.currency
                            )}</span>
                        </div>

                        <div className="flex justify-between">
                            <span>Discount</span>
                            <span>-{formatCurrency(
                                quote.discountAmount,
                                quote.currency
                            )}</span>
                        </div>

                        <div className="flex justify-between border-t pt-2 font-bold">
                            <span>Estimated payable</span>
                            <span>{formatCurrency(
                                quote.finalAmount,
                                quote.currency
                            )}</span>
                        </div>

                        <p className="text-xs opacity-70">
                            Discount is revalidated at checkout.
                            No coupon is reserved until an order is created.
                        </p>

                    </div>

                )}

            </div>

        )}

        {paymentError&&(
            <p role="alert" className="mt-3 text-sm text-red-600">
                {paymentError}
            </p>
        )}

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-100 bg-amber-50 p-3 dark:border-amber-900/50 dark:bg-amber-950/25">
          <AlertCircle
            size={17}
            className="mt-0.5 shrink-0 text-amber-600"
          />

          <p className="text-xs leading-5 text-amber-700 dark:text-amber-300">
            Your subscription will become active only after successful payment
            verification and backend activation.
          </p>
        </div>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="flex-1 rounded-xl border border-slate-200 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-[#3B3441] dark:text-[#B0A5BD] dark:hover:bg-[#302B36]"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={() => onConfirm(plan,quote?.couponCode)}
            disabled={busy||needsApply}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#FF2454] py-3 text-sm font-semibold text-white hover:bg-rose-600 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Processing...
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

