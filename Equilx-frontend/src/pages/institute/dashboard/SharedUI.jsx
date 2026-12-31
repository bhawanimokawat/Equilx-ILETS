import { ArrowUpRight } from "lucide-react";
import { colorStyles } from "./data.js";

export function StatCard({ item }) {
  const Icon = item.icon;
  const colors = colorStyles[item.color];

  return (
    <div className="min-w-0 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-colors duration-300 dark:border-[#3B3441] dark:bg-[#211E27]">
      <div className="flex items-center gap-3">
        <div
          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${colors.icon}`}
        >
          <Icon size={27} strokeWidth={2.5} />
        </div>

        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#10265F] dark:text-white">
            {item.title}
          </p>

          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className="text-3xl font-extrabold tracking-tight text-[#10265F] dark:text-white">
              {item.value}
            </span>

            <span className="flex items-center gap-0.5 text-xs font-bold text-emerald-500">
              <ArrowUpRight size={15} />
              {item.change}
            </span>
          </div>

          <p className="text-[11px] text-slate-400 dark:text-[#91899B]">
            {item.subtitle}
          </p>
        </div>
      </div>

      <svg
        viewBox="0 0 250 45"
        preserveAspectRatio="none"
        className="mt-3 h-10 w-full"
        aria-label={`${item.title} trend`}
      >
        <defs>
          <linearGradient
            id={`gradient-${item.color}`}
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop offset="0%" stopColor={colors.fill} stopOpacity="0.22" />
            <stop offset="100%" stopColor={colors.fill} stopOpacity="0" />
          </linearGradient>
        </defs>

        <polygon
          points={`0,45 ${item.points} 250,45`}
          fill={`url(#gradient-${item.color})`}
        />

        <polyline
          points={item.points}
          fill="none"
          stroke={colors.line}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

// Common Panel
export function Panel({ title, children, className = "", action }) {
  return (
    <section
      className={`min-w-0 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-colors duration-300 dark:border-[#3B3441] dark:bg-[#211E27] ${className}`}
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-base font-bold text-[#10265F] dark:text-white">
          {title}
        </h2>

        {action}
      </div>

      {children}
    </section>
  );
}

// Performance Chart
