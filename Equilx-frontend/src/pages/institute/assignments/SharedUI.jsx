

export function StatCard({ title, value, change, icon: Icon, color }) {
  const colors = {
    rose: [
      "bg-rose-50 text-rose-500 dark:bg-rose-500/10 dark:text-rose-400",
      "#FF3864",
    ],
    purple: [
      "bg-purple-50 text-purple-600 dark:bg-purple-500/10 dark:text-purple-400",
      "#A044FF",
    ],
    blue: [
      "bg-blue-50 text-blue-500 dark:bg-blue-500/10 dark:text-blue-400",
      "#2995FF",
    ],
  };

  const [iconStyle, lineColor] = colors[color];

  return (
    <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-colors dark:border-[#3B3441] dark:bg-[#211E27]">
      <div className="flex items-center gap-3">
        <div
          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${iconStyle}`}
        >
          <Icon size={26} />
        </div>

        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#10265F] dark:text-slate-100">
            {title}
          </p>

          <div className="mt-1 flex items-center gap-2">
            <span className="text-3xl font-extrabold text-[#10265F] dark:text-slate-100">
              {value}
            </span>

            <span className="text-xs font-bold text-emerald-500">
              {change}
            </span>
          </div>

          <p className="text-[11px] text-slate-400 dark:text-[#91899B]">
            Current records
          </p>
        </div>
      </div>

      <svg
        viewBox="0 0 250 38"
        preserveAspectRatio="none"
        className="mt-3 h-9 w-full"
      >
        <path
          d="M0 32 C18 26 26 32 45 23 S76 6 96 15 S126 28 145 18 S177 24 196 12 S227 13 250 3 L250 38 L0 38 Z"
          fill={lineColor}
          fillOpacity=".12"
        />

        <path
          d="M0 32 C18 26 26 32 45 23 S76 6 96 15 S126 28 145 18 S177 24 196 12 S227 13 250 3"
          fill="none"
          stroke={lineColor}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </section>
  );
}

// ---------------------------------------------------------
// REUSABLE PANEL
// ---------------------------------------------------------

export function Panel({ title, children, action }) {
  return (
    <section className="min-w-0 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-colors dark:border-[#3B3441] dark:bg-[#211E27]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold text-[#10265F] dark:text-slate-100">
          {title}
        </h2>

        {action}
      </div>

      {children}
    </section>
  );
}

// ---------------------------------------------------------
// CREATE ASSIGNMENT MODAL
// ---------------------------------------------------------

