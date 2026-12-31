import { CheckCircle2, Clock3, ClipboardList, Activity } from "lucide-react";
import { Panel, PanelHeader } from "./SharedUI.jsx";

export function LearningActivity({ attempts, results }) {
  const inProgress = attempts.filter(
    (item) => item?.status === "IN_PROGRESS"
  ).length;

  return (
    <Panel className="p-4 sm:p-5">
      <PanelHeader
        icon={Activity}
        title="Learning activity"
        subtitle="Your recorded learning summary"
      />

      <div className="space-y-3">
        <div className="flex items-center justify-between rounded-xl bg-[#FAF8FA] p-3 dark:bg-[#292530]">
          <div className="flex items-center gap-2">
            <ClipboardList size={17} className="text-[#FF456C]" />
            <span className="text-xs font-semibold">Total attempts</span>
          </div>

          <span className="text-sm font-black">{attempts.length}</span>
        </div>

        <div className="flex items-center justify-between rounded-xl bg-[#FAF8FA] p-3 dark:bg-[#292530]">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={17} className="text-[#00A879]" />
            <span className="text-xs font-semibold">Results available</span>
          </div>

          <span className="text-sm font-black">{results.length}</span>
        </div>

        <div className="flex items-center justify-between rounded-xl bg-[#FAF8FA] p-3 dark:bg-[#292530]">
          <div className="flex items-center gap-2">
            <Clock3 size={17} className="text-[#2784FF]" />
            <span className="text-xs font-semibold">In progress</span>
          </div>

          <span className="text-sm font-black">{inProgress}</span>
        </div>
      </div>

      <p className="mt-4 text-[10px] leading-5 text-[#898394] dark:text-[#AAA5B4]">
        This summary uses records returned by your account APIs. It does not
        represent a daily streak or weekly goal.
      </p>
    </Panel>
  );
}

// ======================================================
// PLAN CARD
// ======================================================

