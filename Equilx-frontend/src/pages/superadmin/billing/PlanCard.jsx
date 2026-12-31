import { Users, Pencil, CheckCircle2, ShieldCheck, Ban } from "lucide-react";
import { surfaceClass, headingClass, mutedClass, buttonClass } from "./styles.js";
import { money, numberLabel } from "./formatters.js";
import { StatusPill } from "./SharedUI.jsx";

// ==================================================
// PLAN CARD
// ==================================================

export function PlanCard({
  plan,
  onEdit,
  onToggle,
  saving,
}) {
  const Icon =
    plan.ownerType === "INSTITUTE"
      ? ShieldCheck
      : Users;

  return (
    <div className={`${surfaceClass} group flex min-w-0 flex-col p-4 sm:p-5`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#10265F] transition-all duration-300 group-hover:scale-110 group-hover:-rotate-3 dark:bg-blue-950/40 dark:text-blue-300">
          <Icon size={21} />
        </div>

        <StatusPill status={plan.status} />
      </div>

      <h3 className={`mt-4 break-words ${headingClass}`}>
        {plan.name}
      </h3>

      <p className={`mt-1 text-xs ${mutedClass}`}>
        {plan.audience} · {plan.code}
      </p>

      <div className="mt-4 flex flex-wrap items-baseline gap-1">
        <span className={`text-2xl ${headingClass}`}>
          {money(plan.price, plan.currency)}
        </span>

        <span className={`text-xs ${mutedClass}`}>
          /{" "}
          {plan.isLifetime
            ? "Lifetime"
            : plan.durationMonths
              ? `${plan.durationMonths} month(s)`
              : "—"}
        </span>
      </div>

      <p className={`mt-2 text-[11px] ${mutedClass}`}>
        GST Rate:{" "}
        {plan.gstRate != null
          ? `${plan.gstRate}%`
          : "—"}
      </p>

      <p className={`mt-1 text-[11px] ${mutedClass}`}>
        Version:{" "}
        {plan.versionNumber ?? "—"}
      </p>

      <p className={`mt-3 min-h-10 flex-1 break-words text-xs leading-5 ${mutedClass}`}>
        {plan.description ||
          "No description provided."}
      </p>

      <div className="mt-4 border-t border-slate-100 pt-4 dark:border-[#3B3441]">
        <p className={`text-lg ${headingClass}`}>
          {numberLabel(plan.subscribers)}
        </p>

        <p className={`text-xs ${mutedClass}`}>
          Subscribers
        </p>
      </div>

      <div className="mt-4 flex gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={() => onEdit(plan)}
          className={`${buttonClass} flex-1`}
        >
          <Pencil size={15} />

          Edit
        </button>

        <button
          type="button"
          disabled={saving}
          onClick={() => onToggle(plan)}
          title={
            plan.status === "Active"
              ? "Deactivate plan"
              : "Activate plan"
          }
          aria-label={
            plan.status === "Active"
              ? "Deactivate plan"
              : "Activate plan"
          }
          className={buttonClass}
        >
          {plan.status === "Active" ? (
            <Ban size={16} />
          ) : (
            <CheckCircle2 size={16} />
          )}
        </button>
      </div>
    </div>
  );
}
