import { BookOpen, ChevronRight, ClipboardList, CalendarDays, Trophy } from "lucide-react";
import { formatDate } from "./utils.js";
import { Panel, PanelHeader, EmptyState } from "./SharedUI.jsx";

export function RecentActivity({ tests, navigate }) {
  return (
    <Panel className="p-4 sm:p-5">
      <PanelHeader
        icon={CalendarDays}
        title="Recent activity"
        subtitle="Your latest test and practice records"
        action="View all"
        onClick={() => navigate("/progress")}
      />

      {tests.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No activity yet"
          description="Your test attempts and results will appear here once available."
        />
      ) : (
        <div className="space-y-2">
          {tests.map((test) => (
            <div
              key={test.id}
              className="flex flex-col gap-3 rounded-xl border border-[#ECECF1] bg-white p-3 transition hover:bg-[#FAF8FA] dark:border-[#393440] dark:bg-[#211e27] dark:hover:bg-[#292530] sm:flex-row sm:items-center"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF0F3] text-[#FF456C] dark:bg-[#38202B]">
                  {test.type === "Mock test" ? (
                    <Trophy size={19} />
                  ) : (
                    <BookOpen size={19} />
                  )}
                </div>

                <div className="min-w-0">
                  <p className="truncate text-xs font-bold">
                    {test.name}
                  </p>

                  <p className="mt-1 text-[10px] text-[#898394] dark:text-[#AAA5B4]">
                    {test.type} · {formatDate(test.date)}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <span className="rounded-lg bg-[#F5F3F7] px-3 py-2 text-[10px] font-bold text-[#555061] dark:bg-[#302B36] dark:text-[#D1CBD8]">
                  {test.score}
                </span>

                <button
                  type="button"
                  onClick={() => navigate("/progress")}
                  className="flex items-center gap-1 text-xs font-bold text-[#FF456C]"
                >
                  View <ChevronRight size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

// ======================================================
// LEARNING ACTIVITY
// ======================================================

