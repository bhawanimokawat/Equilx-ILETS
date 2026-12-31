import { Check, CalendarDays } from "lucide-react";
import { formatCurrency, getPlanPrice, getPlanDuration, getPlanIcon } from "./utils.js";

export function StatCard({ title, value, note, icon: Icon, color }) {
  const colors = {
    blue: "bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400",
    pink: "bg-rose-50 text-rose-500 dark:bg-rose-950/40 dark:text-rose-400",
    purple:
      "bg-purple-50 text-purple-600 dark:bg-purple-950/40 dark:text-purple-400",
    green:
      "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400",
  };

  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm dark:border-[#3B3441] dark:bg-[#211E27]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-slate-500 dark:text-[#B0A5BD]">
            {title}
          </p>

          <h2 className="mt-2 break-words text-2xl font-extrabold text-[#10265F] dark:text-[#E8E2EF]">
            {value}
          </h2>

          <p className="mt-2 text-xs text-slate-400 dark:text-[#91899B]">
            {note}
          </p>
        </div>

        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
            colors[color] || colors.blue
          }`}
        >
          <Icon size={22} />
        </div>
      </div>
    </div>
  );
}

// --------------------------------------------------
// PLAN CARD
// --------------------------------------------------

export function PlanCard({
  plan,
  currentPlanCode,
  onSelect,
  loading,
}) {
  const Icon = getPlanIcon(plan.code);

  const isCurrent =
    currentPlanCode &&
    String(currentPlanCode).toLowerCase() ===
      String(plan.code).toLowerCase();

  const isPro = String(plan.code).toLowerCase().includes("pro");

  const price = getPlanPrice(plan);
  const duration = getPlanDuration(plan);

  return (
    <div
      className={`relative flex h-full flex-col rounded-2xl border bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-md dark:bg-[#211E27] ${
        isPro
          ? "border-[#FF4778] ring-1 ring-[#FF4778]/20"
          : "border-slate-100 dark:border-[#3B3441]"
      }`}
    >
      {isPro && (
        <span className="absolute right-4 top-4 rounded-full bg-rose-50 px-3 py-1 text-[10px] font-bold tracking-wide text-[#FF2454] dark:bg-rose-950/40 dark:text-rose-300">
          POPULAR
        </span>
      )}

      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-[#FF2454] dark:bg-rose-950/40">
        <Icon size={24} />
      </div>

      <h3 className="mt-4 text-xl font-extrabold text-[#10265F] dark:text-[#E8E2EF]">
        {plan.name}
      </h3>

      <p className="mt-2 min-h-10 text-xs leading-5 text-slate-500 dark:text-[#B0A5BD]">
        {plan.description || "Choose a plan that fits your IELTS preparation."}
      </p>

      <div className="mt-5 flex flex-wrap items-end gap-1">
        <span className="text-3xl font-extrabold text-[#10265F] dark:text-[#E8E2EF]">
          {formatCurrency(price, plan.version?.currency || "INR")}
        </span>

        <span className="pb-1 text-xs text-slate-400 dark:text-[#91899B]">
          / {duration} month{duration > 1 ? "s" : ""}
        </span>
      </div>

      <div className="mt-4 flex items-center gap-2 rounded-xl bg-slate-50 p-3 dark:bg-[#19171E]">
        <CalendarDays size={17} className="shrink-0 text-[#FF4778]" />

        <span className="text-sm font-semibold text-[#10265F] dark:text-[#E8E2EF]">
          {duration} month subscription
        </span>
      </div>

      <div className="my-5 h-px bg-slate-100 dark:bg-[#3B3441]" />

      <p className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-[#91899B]">
        Plan benefits
      </p>

      <ul className="flex-1 space-y-3">
        <li className="flex items-start gap-2 text-xs text-slate-600 dark:text-[#B0A5BD]">
          <Check
            size={15}
            className="mt-0.5 shrink-0 text-emerald-500"
          />
          IELTS practice access
        </li>

        <li className="flex items-start gap-2 text-xs text-slate-600 dark:text-[#B0A5BD]">
          <Check
            size={15}
            className="mt-0.5 shrink-0 text-emerald-500"
          />
          {duration} month plan validity
        </li>

        <li className="flex items-start gap-2 text-xs text-slate-600 dark:text-[#B0A5BD]">
          <Check
            size={15}
            className="mt-0.5 shrink-0 text-emerald-500"
          />
          Secure subscription management
        </li>

        {isPro && (
          <li className="flex items-start gap-2 text-xs text-slate-600 dark:text-[#B0A5BD]">
            <Check
              size={15}
              className="mt-0.5 shrink-0 text-emerald-500"
            />
            Premium learning features
          </li>
        )}
      </ul>

      <button
        type="button"
        disabled={isCurrent || loading}
        onClick={() => onSelect(plan)}
        className={`mt-6 w-full rounded-xl py-3 text-sm font-semibold transition ${
          isCurrent
            ? "cursor-default border border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-400"
            : "bg-[#FF2454] text-white hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-50"
        }`}
      >
        {isCurrent
          ? "Current Plan"
          : loading
            ? "Please wait..."
            : "Choose Plan"}
      </button>
    </div>
  );
}

// --------------------------------------------------
// PLAN CONFIRMATION MODAL
// --------------------------------------------------

