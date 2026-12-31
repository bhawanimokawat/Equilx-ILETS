import { Flag } from "lucide-react";
import { mutedText } from "./constants.js";
import { displayQuestionNumber } from "./questionHelpers.js";

export function ContentText({ value }) {
    if (typeof value === "string" || typeof value === "number") {
        return <>{value}</>;
    }

    if (Array.isArray(value)) {
        return (
            <div className="space-y-2">
                {value.map((item, index) => (
                    <ContentText key={index} value={item} />
                ))}
            </div>
        );
    }

    if (value && typeof value === "object") {
        const text = value.text || value.content || value.label;

        if (text) return <>{text}</>;

        return (
            <div className="space-y-2">
                {Object.entries(value).map(([key, item]) => (
                    <div key={key}>
                        <span className="font-semibold">{key}: </span>
                        <ContentText value={item} />
                    </div>
                ))}
            </div>
        );
    }

    return null;
}

export function PassageContent({ passage }) {
    // Plain-text passages keep their paragraph breaks.
    if (typeof passage === "string") {
        const paragraphs = passage
            .split(/\n+/)
            .map((paragraph) => paragraph.trim())
            .filter(Boolean);

        return (
            <div className="space-y-5 whitespace-pre-wrap leading-[2.1]">
                {paragraphs.map((paragraph, index) => (
                    <p key={index}>{paragraph}</p>
                ))}
            </div>
        );
    }

    return (
        <div className="space-y-5 whitespace-pre-wrap leading-[2.1]">
            <ContentText value={passage} />
        </div>
    );
}

export function NumberBox({ value }) {
    return (
        <span className="inline-flex h-9 min-w-[2.25rem] shrink-0 items-center justify-center rounded border border-[var(--text-primary)] px-2 text-[0.95em] font-bold leading-none">
            {value}
        </span>
    );
}

export function QuestionPalette({ items, current, getStatus, onSelect }) {
    const styles = {
        current: "border-[#EB455F] bg-[#EB455F] text-white",
        answered: "border-[#16A37A] bg-[#16A37A] text-white",
        flagged: "border-[#E8A12C] bg-[#FFF6E7] text-[#A66A0A]",
        unanswered:
            "border-[var(--border-color)] bg-[var(--surface-bg)] text-[var(--text-secondary)]",
    };

    return (
        <div className="grid grid-cols-8 gap-1.5">
            {items.map(({ question, index }) => {
                const status = getStatus(index);

                return (
                    <button
                        key={question.id}
                        type="button"
                        onClick={() => onSelect(index)}
                        aria-label={`Go to question ${index + 1}`}
                        aria-current={index === current ? "step" : undefined}
                        className={`relative flex h-9 items-center justify-center rounded border text-xs font-extrabold ${styles[status]}`}
                    >
                        {displayQuestionNumber(question, index)}

                        {status === "flagged" && (
                            <Flag size={9} className="absolute right-0.5 top-0.5" />
                        )}
                    </button>
                );
            })}
        </div>
    );
}

export function Legend({ color, label }) {
    return (
        <div className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-sm ${color}`} />

            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                {label}
            </span>
        </div>
    );
}

export function SummaryBox({ label, value, color }) {
    return (
        <div className="rounded-xl bg-[var(--surface-bg)] p-3 text-center">
            <p className={`text-xl font-black ${color}`}>{value}</p>

            <p className={`mt-1 text-[10px] font-semibold ${mutedText}`}>
                {label}
            </p>
        </div>
    );
}
