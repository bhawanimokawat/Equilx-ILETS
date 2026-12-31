import { activities, colorStyles } from "./data.js";
import { Panel } from "./SharedUI.jsx";

export function RecentActivities() {
  return (
    <Panel title="Recent Activities">
      <div className="space-y-4">
        {activities.map((activity) => {
          const Icon = activity.icon;
          const color = colorStyles[activity.color];

          return (
            <div
              key={activity.title}
              className="flex items-start gap-3"
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${color.icon}`}
              >
                <Icon size={18} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#10265F] dark:text-white">
                  {activity.title}
                </p>

                <p className="mt-1 text-[11px] text-slate-500 dark:text-[#B0A5BD]">
                  {activity.detail}
                </p>
              </div>

              <span className="shrink-0 text-[10px] text-slate-400 dark:text-[#91899B]">
                {activity.time}
              </span>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

// Main Dashboard
