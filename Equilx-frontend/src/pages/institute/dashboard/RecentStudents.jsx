import { ArrowRight } from "lucide-react";
import { students } from "./data.js";
import { Panel } from "./SharedUI.jsx";

export function RecentStudents() {
  return (
    <Panel
      title="Recent Students"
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
        <table className="w-full min-w-[390px] text-left text-xs">
          <thead className="bg-slate-50 text-slate-500 dark:bg-[#19171E] dark:text-[#B0A5BD]">
            <tr>
              {["#", "Name", "Batch", "Last Test", "Band", "Status"].map(
                (heading) => (
                  <th key={heading} className="px-2 py-2 font-medium">
                    {heading}
                  </th>
                )
              )}
            </tr>
          </thead>

          <tbody>
            {students.map((student, index) => (
              <tr
                key={student.name}
                className="border-b border-slate-50 last:border-0 dark:border-[#3B3441]"
              >
                <td className="px-2 py-3 text-slate-400 dark:text-[#91899B]">
                  {index + 1}
                </td>

                <td className="whitespace-nowrap px-2 py-3 font-medium text-[#10265F] dark:text-white">
                  {student.name}
                </td>

                <td className="px-2 py-3 text-slate-500 dark:text-[#B0A5BD]">
                  {student.batch}
                </td>

                <td className="whitespace-nowrap px-2 py-3 text-slate-500 dark:text-[#B0A5BD]">
                  {student.date}
                </td>

                <td className="px-2 py-3">
                  <span className="rounded-md bg-emerald-50 px-2 py-1 font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400">
                    {student.band}
                  </span>
                </td>

                <td className="px-2 py-3">
                  <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                    Active
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

// Trainer Workload
