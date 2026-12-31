import { Headphones, BookOpen, PenLine, Mic } from "lucide-react";

export const DEFAULT_TARGET = 7.5;
export const BRAND = "#FF456C";

export const SKILLS = [
  { name: "Listening", icon: Headphones, color: "#FF456C", bg: "bg-[#FFF0F3] dark:bg-[#38202B]" },
  { name: "Reading", icon: BookOpen, color: "#873BFA", bg: "bg-[#F4ECFF] dark:bg-[#2E2342]" },
  { name: "Writing", icon: PenLine, color: "#2784FF", bg: "bg-[#EAF3FF] dark:bg-[#1F2D44]" },
  { name: "Speaking", icon: Mic, color: "#00A879", bg: "bg-[#E5F9F1] dark:bg-[#183A31]" },
];

export const SKILL_NAMES = SKILLS.map((s) => s.name);

export const TEXT_MAIN = "text-[#252333] dark:text-white";
export const TEXT_MUTED = "text-[#898394] dark:text-[#AAA5B4]";
export const TEXT_SOFT = "text-[#716A7B] dark:text-[#C6C0CD]";
export const BORDER = "border-[#E8EAF0] dark:border-[#393440]";
export const SURFACE = "bg-[#F8F7FA] dark:bg-[#292530]";

// highlight styles used inside feedback text
export const MARK_BAD = "bg-[#FFE0E8] text-[#B4213F] dark:bg-[#4A2230] dark:text-[#FF9BAF]";
export const MARK_GOOD = "bg-[#D5F6E8] text-[#006B4A] dark:bg-[#183A31] dark:text-[#9DE8C9]";
export const MARK_WARN = "bg-[#FFEFD0] text-[#9A6410] dark:bg-[#443323] dark:text-[#F2C27A]";
export const MARK_INFO = "bg-[#EFE3FF] text-[#6B21D6] dark:bg-[#2E2342] dark:text-[#C9A7FF]";

// =====================================================
// HELPERS
// =====================================================

