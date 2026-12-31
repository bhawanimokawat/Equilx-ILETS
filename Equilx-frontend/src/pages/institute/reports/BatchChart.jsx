

export function BatchChart({ data }) {
  return (
    <div className="space-y-5">
      {data.map((batch, index) => (
        <div key={batch.name}>
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[#10265F] dark:text-slate-200">
              {batch.name}
            </span>

            <span className="text-xs font-bold text-[#10265F] dark:text-slate-100">
              {batch.completion}%
            </span>
          </div>

          <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-[#3B3441]">
            <div
              className={`h-full rounded-full ${
                [
                  "bg-[#FF4778]",
                  "bg-purple-500",
                  "bg-blue-500",
                  "bg-emerald-500",
                ][index % 4]
              }`}
              style={{ width: `${batch.completion}%` }}
            />
          </div>

          <p className="mt-1.5 text-[10px] text-slate-400 dark:text-[#91899B]">
            {batch.students} students · Band {batch.band.toFixed(1)}
          </p>
        </div>
      ))}
    </div>
  );
}

