import { Clock3, ClipboardList, CircleCheck } from "lucide-react";
import { Panel } from "./SharedUI.jsx";

export function OverviewCards({ attempts, results }) {
  const inProgress = attempts.filter(
    (item) => item?.status === "IN_PROGRESS"
  ).length;

  const stats = [
    {
      title: "Total attempts",
      value: attempts.length,
      description: "All recorded attempts",
      icon: ClipboardList,
      color: "#FF456C",
      bg: "#FFF0F3",
    },
    {
      title: "Completed tests",
      value: results.length,
      description: "Available result records",
      icon: CircleCheck,
      color: "#00A879",
      bg: "#E5F9F1",
    },
    {
      title: "In progress",
      value: inProgress,
      description: "Currently active attempts",
      icon: Clock3,
      color: "#2784FF",
      bg: "#EAF3FF",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {stats.map((item) => {
        const Icon = item.icon;

        return (
          <Panel
            key={item.title}
            className="group p-4 transition duration-200 hover:-translate-y-1 hover:shadow-lg sm:p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#898394] dark:text-[#AAA5B4]">
                  {item.title}
                </p>

                <p className="mt-2 text-3xl font-black text-[#292331] dark:text-white">
                  {item.value}
                </p>

                <p className="mt-1 text-[10px] text-[#898394] dark:text-[#AAA5B4]">
                  {item.description}
                </p>
              </div>

              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: item.bg, color: item.color }}
              >
                <Icon size={22} />
              </div>
            </div>
          </Panel>
        );
      })}
    </div>
  );
}

// ======================================================
// PERFORMANCE
// ======================================================

