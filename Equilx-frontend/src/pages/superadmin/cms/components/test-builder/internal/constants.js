import { Headphones, BookText, PenLine, Mic } from "lucide-react";

export const MODULE_ICONS = {
    LISTENING: Headphones,
    READING: BookText,
    WRITING: PenLine,
    SPEAKING: Mic,
};

export const MODULE_COLORS = {
    LISTENING: "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400",
    READING: "bg-purple-50 text-purple-600 dark:bg-purple-500/10 dark:text-purple-400",
    WRITING: "bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400",
    SPEAKING: "bg-pink-50 text-pink-600 dark:bg-pink-500/10 dark:text-pink-400",
};

export const EMPTY_MODULE = {
    section: "LISTENING",
    position: 1,
    durationMinutes: 30,
    instructions: "",
};

export const inputClass =
    "w-full rounded-xl border border-[#DCE4F5] bg-white px-4 py-3 text-sm text-[#10265F] outline-none transition focus:border-[#FF2454] focus:ring-2 focus:ring-rose-100 dark:border-[#514052] dark:bg-[#19171E] dark:text-white dark:focus:ring-rose-500/10";

