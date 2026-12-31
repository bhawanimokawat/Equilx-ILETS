

// ==================================================
// SHARED STYLES
// ==================================================

export const hoverClass = `
  transition-all duration-300 ease-out
  hover:-translate-y-[3px]
  hover:border-[#FF2454]/25
  hover:shadow-[0_8px_30px_rgba(255,36,84,0.10)]
  dark:hover:border-[#FF2454]/30
  dark:hover:shadow-[0_8px_30px_rgba(255,36,84,0.14)]
  motion-reduce:transform-none
  motion-reduce:transition-none
`;

export const surfaceClass = `
  surface min-w-0 rounded-2xl
  border border-[#E9EEFA]
  bg-white shadow-sm
  dark:border-[#3B3441]
  dark:bg-[#211E27]
  ${hoverClass}
`;

export const headingClass =
  "ink font-bold text-[#10265F] dark:text-white";

export const mutedClass =
  "muted text-slate-500 dark:text-[#B0A5BD]";

export const inputClass = `
  w-full min-w-0 rounded-xl
  border border-slate-200 bg-white
  px-3 py-2.5 text-sm text-slate-700
  outline-none transition-all duration-300
  hover:border-[#FF2454]/25
  focus:border-[#FF2454]/50
  focus:ring-2 focus:ring-[#FF2454]/10
  disabled:opacity-50
  dark:border-[#3B3441]
  dark:bg-[#19171E]
  dark:text-white
`;

export const primaryButton = `
  inline-flex items-center justify-center
  gap-2 rounded-xl bg-[#FF2454]
  px-4 py-2.5 text-sm font-semibold
  text-white shadow-sm
  transition-all duration-300
  hover:-translate-y-0.5
  hover:bg-[#E91D49]
  hover:shadow-[0_6px_20px_rgba(255,36,84,0.20)]
  disabled:cursor-not-allowed
  disabled:opacity-50
`;

export const secondaryButton = `
  inline-flex items-center justify-center
  gap-2 rounded-xl border
  border-slate-200 bg-white
  px-3 py-2.5 text-xs font-semibold
  text-slate-600 transition-all duration-300
  hover:border-[#FF2454]/25
  hover:bg-rose-50 hover:text-[#FF2454]
  hover:shadow-[0_4px_15px_rgba(255,36,84,0.10)]
  disabled:cursor-not-allowed
  disabled:opacity-40
  dark:border-[#3B3441]
  dark:bg-[#292530]
  dark:text-[#B0A5BD]
  dark:hover:bg-rose-950/20
`;

export const iconButton = `
  inline-flex items-center justify-center
  rounded-lg border border-transparent p-2
  text-slate-500 transition-all duration-300
  hover:scale-105 hover:border-rose-200
  hover:bg-rose-50 hover:text-[#FF2454]
  hover:shadow-[0_4px_12px_rgba(255,36,84,0.12)]
  disabled:opacity-40
  dark:text-[#B0A5BD]
  dark:hover:bg-rose-950/20
`;

export const tones = {
  blue:
    "bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-300",

  green:
    "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300",

  purple:
    "bg-purple-50 text-purple-600 dark:bg-purple-950/40 dark:text-purple-300",

  orange:
    "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300",

  pink:
    "bg-rose-50 text-[#FF2454] dark:bg-rose-950/40 dark:text-rose-300",

  cyan:
    "bg-cyan-50 text-cyan-600 dark:bg-cyan-950/40 dark:text-cyan-300",
};
