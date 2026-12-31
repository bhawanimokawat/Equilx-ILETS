import { BookOpen, Headphones, Mic, PenLine } from "lucide-react";

export const BRAND = "#EB455F";
export const BRAND_HOVER = "#D63A53";

// Where the buttons on the "Test submitted" screen take the student.
// Change these to match your routes.
export const RESTART_PATH_MOCK = "/mock-tests";
export const RESTART_PATH_PRACTICE = "/practice";
export const CANCEL_PATH = "/student/progress";

export const sections = [
    { id: "LISTENING", label: "Listening", icon: Headphones },
    { id: "READING", label: "Reading", icon: BookOpen },
    { id: "WRITING", label: "Writing", icon: PenLine },
    { id: "SPEAKING", label: "Speaking", icon: Mic },
];

export const TEXT_SCALES = [0.85, 1, 1.15, 1.3, 1.5];

export const CHOICE_TYPES = [
    "MULTIPLE_CHOICE",
    "TRUE_FALSE_NOT_GIVEN",
    "YES_NO_NOT_GIVEN",
    "MATCHING_HEADINGS",
];

export const COMPLETION_TYPES = [
    "SENTENCE_COMPLETION",
    "SUMMARY_COMPLETION",
    "NOTE_COMPLETION",
    "FORM_COMPLETION",
    "TABLE_COMPLETION",
    "FLOW_CHART_COMPLETION",
    "GAP_FILL",
    "SHORT_ANSWER",
];

export const WRITING_TYPES = ["ESSAY", "LETTER", "REPORT"];

export const cardClass =
    "rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)]";

export const mutedText = "text-[var(--text-muted)]";

export const buttonBase =
    "inline-flex items-center justify-center gap-2 transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB455F] disabled:cursor-not-allowed disabled:opacity-50";

export const inputClass =
    "h-10 rounded border border-[#9CA3AF] bg-[var(--input-bg)] px-3 outline-none focus:border-[#EB455F] focus:ring-1 focus:ring-[#EB455F] disabled:opacity-60";

export const SUMMARY_TEXT = {
    LISTENING: "Listen and answer questions",
    READING: "Read the text and answer questions",
    WRITING: "Complete the writing task",
    SPEAKING: "Record your spoken response",
};
