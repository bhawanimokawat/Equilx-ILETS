import { BarChart3 } from "lucide-react";
import { skills } from "./constants.js";
import { getBand, formatDate, getResult, getUsageType, getTestDate } from "./utils.js";
import { Panel, PanelHeader } from "./SharedUI.jsx";

export function PerformancePanel({ results, navigate }) {
  const latestMock = results.find(
    (item) =>
      getUsageType(item) === "FULL_MOCK" &&
      getResult(item)?.overallBand != null
  );

  const result = latestMock ? getResult(latestMock) : {};

  const overallBand = getBand(result?.overallBand);

  const availableSkills = skills.map((skill) => ({
    ...skill,
    score: getBand(result?.[skill.key]),
  }));

  return (
    <Panel className="p-4 sm:p-5">
      <PanelHeader
        icon={BarChart3}
        title="Your performance"
        subtitle="Understand your IELTS skill scores"
        action="Full report"
        onClick={() => navigate("/progress")}
      />

      <div className="grid gap-5 md:grid-cols-[175px_minmax(0,1fr)]">
        <div className="flex flex-col items-center justify-center rounded-xl bg-[#FAF8FA] p-4 dark:bg-[#292530]">
          <p className="text-xs font-semibold text-[#898394] dark:text-[#AAA5B4]">
            Latest overall band
          </p>

          <div className="relative mt-3 flex h-32 w-32 items-center justify-center">
            <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
              <circle
                cx="60"
                cy="60"
                r="49"
                fill="none"
                stroke="#E9E9EF"
                strokeWidth="10"
                className="dark:stroke-[#403B46]"
              />

              {overallBand !== null && (
                <circle
                  cx="60"
                  cy="60"
                  r="49"
                  fill="none"
                  stroke="#FF456C"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={`${(overallBand / 9) * 308} 308`}
                />
              )}
            </svg>

            <div className="absolute text-center">
              <p className="text-3xl font-black">
                {overallBand ?? "--"}
              </p>
              <p className="text-[10px] text-[#898394] dark:text-[#AAA5B4]">
                Out of 9
              </p>
            </div>
          </div>

          <p className="mt-2 text-center text-[10px] text-[#898394] dark:text-[#AAA5B4]">
            {latestMock
              ? `Updated ${formatDate(getTestDate(latestMock))}`
              : "No completed mock score"}
          </p>
        </div>

        <div className="min-w-0">
          <div className="mb-4">
            <h3 className="text-sm font-extrabold">
              Skill-wise performance
            </h3>
            <p className="mt-1 text-[11px] text-[#898394] dark:text-[#AAA5B4]">
              Scores from your latest available mock result
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {availableSkills.map((skill) => {
              const Icon = skill.icon;

              return (
                <button
                  key={skill.name}
                  type="button"
                  onClick={() => navigate(skill.path)}
                  className="rounded-xl border border-[#ECECF1] bg-white p-3 text-left transition hover:border-[#FFB8C8] hover:bg-[#FFFAFB] dark:border-[#393440] dark:bg-[#211e27] dark:hover:bg-[#30232D]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="flex h-9 w-9 items-center justify-center rounded-lg"
                        style={{
                          color: skill.color,
                          backgroundColor: skill.bg,
                        }}
                      >
                        <Icon size={19} />
                      </span>

                      <span className="text-xs font-bold">
                        {skill.name}
                      </span>
                    </div>

                    <span className="text-lg font-black">
                      {skill.score ?? "--"}
                    </span>
                  </div>

                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#EEEAF0] dark:bg-[#403B46]">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width:
                          skill.score === null
                            ? "0%"
                            : `${(skill.score / 9) * 100}%`,
                        backgroundColor: skill.color,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Panel>
  );
}

// ======================================================
// PRACTICE CARDS
// ======================================================

