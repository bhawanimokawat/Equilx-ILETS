import { ArrowRight, ChevronRight, BookMarked } from "lucide-react";
import { resources } from "./constants.js";
import { Panel, PanelHeader } from "./SharedUI.jsx";

export function StudyResources({ navigate }) {
  return (
    <Panel className="p-4 sm:p-5">
      <PanelHeader
        icon={BookMarked}
        title="Study resources"
        subtitle="Explore learning material"
        action="View all"
        onClick={() => navigate("/study-resources")}
      />

      <div className="space-y-2">
        {resources.map((resource) => {
          const Icon = resource.icon;

          return (
            <button
              key={resource.title}
              type="button"
              onClick={() => navigate("/study-resources")}
              className="flex w-full items-center gap-3 rounded-xl border border-transparent p-2 text-left transition hover:border-[#ECECF1] hover:bg-[#FAF8FA] dark:hover:border-[#393440] dark:hover:bg-[#292530]"
            >
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: resource.bg,
                  color: resource.color,
                }}
              >
                <Icon size={19} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold">
                  {resource.title}
                </p>

                <p className="mt-1 truncate text-[10px] text-[#898394] dark:text-[#AAA5B4]">
                  {resource.subtitle}
                </p>
              </div>

              <ChevronRight
                size={16}
                className="shrink-0 text-[#96909F]"
              />
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => navigate("/study-resources")}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#F5F5F8] py-3 text-xs font-bold text-[#292331] transition hover:bg-[#ECECF1] dark:bg-[#292530] dark:text-white dark:hover:bg-[#393440]"
      >
        Explore all resources
        <ArrowRight size={15} />
      </button>
    </Panel>
  );
}

// ======================================================
// NEXT STEP
// ======================================================

