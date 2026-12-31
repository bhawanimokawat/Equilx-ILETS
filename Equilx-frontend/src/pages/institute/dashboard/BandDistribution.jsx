import { Panel } from "./SharedUI.jsx";

export function BandDistribution() {
  const bands = [
    { name: "Band 8.0+", count: 12, percent: "5%", color: "#A044FF" },
    { name: "Band 7.0 - 8.0", count: 54, percent: "22%", color: "#2995FF" },
    { name: "Band 6.0 - 7.0", count: 92, percent: "37%", color: "#27D5AC" },
    { name: "Band 5.0 - 6.0", count: 60, percent: "24%", color: "#FF7199" },
    { name: "Below 5.0", count: 30, percent: "12%", color: "#FFA34D" },
  ];

  return (
    <Panel title="Students by Band Score">
      <div className="flex flex-col items-center gap-5 sm:flex-row">
        <div
          className="relative h-36 w-36 shrink-0 rounded-full"
          style={{
            background:
              "conic-gradient(#A044FF 0% 5%, #2995FF 5% 27%, #27D5AC 27% 64%, #FF7199 64% 88%, #FFA34D 88% 100%)",
          }}
        >
          <div className="absolute inset-5 flex flex-col items-center justify-center rounded-full bg-white dark:bg-[#211E27]">
            <span className="text-2xl font-extrabold text-[#10265F] dark:text-white">
              248
            </span>

            <span className="text-xs text-slate-500 dark:text-[#B0A5BD]">
              Students
            </span>
          </div>
        </div>

        <div className="w-full space-y-3">
          {bands.map((band) => (
            <div
              key={band.name}
              className="flex items-center gap-2 text-[11px]"
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ background: band.color }}
              />

              <span className="min-w-0 flex-1 text-slate-500 dark:text-[#B0A5BD]">
                {band.name}
              </span>

              <span className="font-bold text-[#10265F] dark:text-white">
                {band.count}
              </span>

              <span className="w-9 text-right text-slate-400 dark:text-[#91899B]">
                ({band.percent})
              </span>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}

// Recent Students
