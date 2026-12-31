import { ChevronDown } from "lucide-react";
import { avatarColors } from "./constants.js";
import { getInitials, getMembershipStatusLabel } from "./utils.js";

export function StatCard({
  title,
  value,
  icon: Icon,
  color,
  subtitle,
}) {
  const styles = {
    rose: {
      icon: "bg-rose-50 text-rose-500 dark:bg-rose-500/15 dark:text-rose-400",
      line: "#FF3864",
    },
    green: {
      icon: "bg-emerald-50 text-emerald-500 dark:bg-emerald-500/15 dark:text-emerald-400",
      line: "#08C99A",
    },
    purple: {
      icon: "bg-purple-50 text-purple-600 dark:bg-purple-500/15 dark:text-purple-400",
      line: "#A044FF",
    },
    orange: {
      icon: "bg-orange-50 text-orange-500 dark:bg-orange-500/15 dark:text-orange-400",
      line: "#FF962E",
    },
  };

  const style = styles[color];

  return (
    <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-colors duration-300 dark:border-[#3B3441] dark:bg-[#211E27]">
      <div className="flex items-center gap-3">
        <div
          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${style.icon}`}
        >
          <Icon size={27} strokeWidth={2.4} />
        </div>

        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#10265F] dark:text-white">
            {title}
          </p>

          <div className="mt-1">
            <span className="text-3xl font-extrabold tracking-tight text-[#10265F] dark:text-white">
              {value}
            </span>
          </div>

          <p className="text-[11px] text-slate-400 dark:text-[#91899B]">
            {subtitle}
          </p>
        </div>
      </div>

      <svg
        viewBox="0 0 250 40"
        preserveAspectRatio="none"
        className="mt-3 h-9 w-full"
      >
        <defs>
          <linearGradient
            id={`fill-${color}`}
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop offset="0%" stopColor={style.line} stopOpacity=".2" />
            <stop offset="100%" stopColor={style.line} stopOpacity="0" />
          </linearGradient>
        </defs>

        <path
          d="M0 33 C18 27 22 32 40 26 S68 10 86 17 S116 28 135 19 S164 23 185 12 S222 15 250 3 L250 40 L0 40 Z"
          fill={`url(#fill-${color})`}
        />

        <path
          d="M0 33 C18 27 22 32 40 26 S68 10 86 17 S116 28 135 19 S164 23 185 12 S222 15 250 3"
          fill="none"
          stroke={style.line}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </section>
  );
}

export function FilterSelect({ value, onChange, options, label }) {
  return (
    <div className="relative min-w-0">
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full appearance-none rounded-xl border border-slate-200 bg-white px-3 pr-9 text-xs font-medium text-[#10265F] outline-none transition focus:border-pink-300 dark:border-[#3B3441] dark:bg-[#19171E] dark:text-white dark:focus:border-[#FF2454]"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option === "All Status"
              ? option
              : option === "All Batches"
                ? option
                : option === "All Trainers"
                  ? option
                  : option.includes("_")
                    ? getMembershipStatusLabel(option)
                    : option}
          </option>
        ))}
      </select>

      <ChevronDown
        size={15}
        className="pointer-events-none absolute right-3 top-3 text-slate-500 dark:text-[#91899B]"
      />
    </div>
  );
}

export function StudentAvatar({ name, index }) {
  return (
    <span
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${avatarColors[index % avatarColors.length]
        }`}
    >
      {getInitials(name)}
    </span>
  );
}

// Add Student / Invitation Modal
