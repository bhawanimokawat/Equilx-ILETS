import { ArrowRight } from "lucide-react";
import { students, trainers } from "./data.js";
import { Panel } from "./SharedUI.jsx";

export function TrainerWorkload() {
  return (
    <Panel
      title="Trainer Workload"
      action={
        <button
          type="button"
          className="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
        >
          View all <ArrowRight size={14} />
        </button>
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[330px] text-left text-xs">
          <thead className="bg-slate-50 text-slate-500 dark:bg-[#19171E] dark:text-[#B0A5BD]">
            <tr>
              {["#", "Trainer", "Students", "Batches", "Completion"].map(
                (heading) => (
                  <th key={heading} className="px-2 py-2 font-medium">
                    {heading}
                  </th>
                )
              )}
            </tr>
          </thead>

          <tbody>
            {trainers.map((trainer, index) => (
              <tr
                key={trainer.name}
                className="border-b border-slate-50 last:border-0 dark:border-[#3B3441]"
              >
                <td className="px-2 py-3 text-slate-400 dark:text-[#91899B]">
                  {index + 1}
                </td>

                <td className="whitespace-nowrap px-2 py-3 font-medium text-[#10265F] dark:text-white">
                  <span className="mr-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-purple-100 text-[9px] font-bold text-purple-600 dark:bg-purple-500/15 dark:text-purple-400">
                    {trainer.initials}
                  </span>

                  {trainer.name}
                </td>

                <td className="px-2 py-3 text-slate-600 dark:text-[#B0A5BD]">
                  {trainer.students}
                </td>

                <td className="px-2 py-3 text-slate-600 dark:text-[#B0A5BD]">
                  {trainer.batches}
                </td>

                <td className="px-2 py-3">
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-16 overflow-hidden rounded-full bg-slate-100 dark:bg-[#3B3441]">
                      <div
                        className="h-full rounded-full bg-emerald-400"
                        style={{ width: `${trainer.completion}%` }}
                      />
                    </div>

                    <span className="text-slate-500 dark:text-[#B0A5BD]">
                      {trainer.completion}%
                    </span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

// Recent Activities
