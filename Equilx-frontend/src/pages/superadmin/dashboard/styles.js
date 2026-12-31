

// ==================================================
// SHARED STYLES
// ==================================================

export const panelClass = `
  min-w-0 rounded-2xl
  border border-[#E9EEFA]
  bg-white p-4 shadow-sm sm:p-5
  transition-all duration-300 ease-out
  hover:-translate-y-[3px]
  hover:border-[#FF2454]/25
  hover:shadow-[0_8px_30px_rgba(255,36,84,0.10)]
  dark:border-[#3B3441]
  dark:bg-[#211E27]
  dark:hover:border-[#FF2454]/30
  dark:hover:shadow-[0_8px_30px_rgba(255,36,84,0.14)]
  motion-reduce:transform-none
  motion-reduce:transition-none
`;

export const headingClass = "text-[#10265F] dark:text-white";

export const mutedClass = "text-[#7183A7] dark:text-[#B0A5BD]";

export const innerCardClass = `
  rounded-xl border border-[#E9EEFA]
  bg-[#F8FAFF] p-3
  transition-all duration-300
  hover:border-[#FF2454]/20
  hover:shadow-[0_4px_18px_rgba(255,36,84,0.08)]
  dark:border-[#3B3441]
  dark:bg-[#292530]
  dark:hover:border-[#FF2454]/25
`;

export const rowHoverClass = `
  rounded-xl transition-all duration-300
  hover:bg-rose-50/50
  dark:hover:bg-rose-950/15
`;

export const iconColors = {
  blue: "bg-blue-50 text-blue-600 dark:bg-blue-950/40",

  purple:
    "bg-purple-50 text-purple-600 dark:bg-purple-950/40",

  pink:
    "bg-rose-50 text-[#FF2454] dark:bg-rose-950/30",

  green:
    "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30",

  orange:
    "bg-orange-50 text-orange-600 dark:bg-orange-950/30",
};

export const chartColors = [
  "#FF4778",
  "#5685F5",
  "#9465EF",
  "#23B99A",
  "#F3AE47",
  "#60A5FA",
  "#A78BFA",
];
