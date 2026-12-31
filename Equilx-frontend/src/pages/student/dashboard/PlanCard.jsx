import { Crown, ArrowRight } from "lucide-react";
import { Panel } from "./SharedUI.jsx";

export function PlanCard({ navigate }) {
  return (
    <Panel className="overflow-hidden border-[#F5DCE2] dark:border-[#49333D]">
      <div className="bg-gradient-to-br from-[#FFF3F5] to-white p-4 dark:from-[#30232D] dark:to-[#211e27] sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF0E2] text-[#E99A28] dark:bg-[#443329]">
            <Crown size={23} />
          </div>

          <span className="rounded-full bg-white px-3 py-1 text-[10px] font-bold text-[#E99A28] dark:bg-[#443329]">
            Membership
          </span>
        </div>

        <h3 className="mt-4 text-lg font-extrabold">Explore your plan</h3>

        <p className="mt-2 text-xs leading-5 text-[#777184] dark:text-[#C1BBC8]">
          Explore available subscription plans and their included features.
        </p>

        <button
          type="button"
          onClick={() => navigate("/my-plan")}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF456C] px-4 py-3 text-xs font-bold text-white transition hover:bg-[#E92E59]"
        >
          View subscription plans
          <ArrowRight size={15} />
        </button>
      </div>
    </Panel>
  );
}

// ======================================================
// RESOURCES
// ======================================================

