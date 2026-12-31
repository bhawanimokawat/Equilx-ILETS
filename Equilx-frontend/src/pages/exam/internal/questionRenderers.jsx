import { Check, Flag } from "lucide-react";
import QuestionDiagram from "../../../components/common/QuestionDiagram.jsx";
import { BRAND, CHOICE_TYPES, COMPLETION_TYPES, WRITING_TYPES, mutedText, inputClass } from "./constants.js";
import { getQuestionText, getQuestionInstruction, getQuestionOptions, questionWidth, displayQuestionNumber, countWords, splitAtBlank } from "./questionHelpers.js";
import { ContentText, NumberBox } from "./SharedUI.jsx";

export function createQuestionRenderers({ answers, submitted, selectAnswer, flagged, toggleFlag, setCurrentQuestion }) {
    const renderInput = (question, inline = false) => {
        const content = question.content || {};
        const questionType = question.questionType || "";
        const options = getQuestionOptions(content);
        const currentAnswer = answers[question.id] ?? "";

        if (CHOICE_TYPES.includes(questionType) && !(content.formatVersion === 1 && questionType === "MATCHING_HEADINGS")) {
            const choices =
                options.length > 0
                    ? options
                    : questionType === "TRUE_FALSE_NOT_GIVEN"
                        ? ["TRUE", "FALSE", "NOT GIVEN"].map((value) => ({
                            label: value,
                            value,
                        }))
                        : questionType === "YES_NO_NOT_GIVEN"
                            ? ["YES", "NO", "NOT GIVEN"].map((value) => ({
                                label: value,
                                value,
                            }))
                            : [];

            return (
                <div role="radiogroup" className="space-y-1">
                    {choices.length === 0 && (
                        <p className={`text-sm ${mutedText}`}>
                            No answer options were provided for this question.
                        </p>
                    )}

                    {choices.map((option, index) => {
                        const selected = currentAnswer === option.value;

                        return (
                            <button
                                key={`${option.value}-${index}`}
                                type="button"
                                role="radio"
                                aria-checked={selected}
                                disabled={submitted}
                                onClick={() =>
                                    selectAnswer(question.id, option.value)
                                }
                                className="flex w-full items-center gap-3 rounded-lg py-2 text-left transition hover:bg-[var(--surface-bg)] disabled:cursor-not-allowed"
                            >
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface-bg)] text-[0.9em] font-bold">
                                    {content.formatVersion === 1 ? option.value : String.fromCharCode(65 + index)}
                                </span>

                                <span
                                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2"
                                    style={{
                                        borderColor: selected ? BRAND : "#6B7280",
                                    }}
                                >
                                    {selected && (
                                        <span
                                            className="h-3 w-3 rounded-full"
                                            style={{ backgroundColor: BRAND }}
                                        />
                                    )}
                                </span>

                                <span>{option.label}</span>
                            </button>
                        );
                    })}
                </div>
            );
        }

        if (questionType === "MULTIPLE_SELECT") {
            const selectedValues = Array.isArray(currentAnswer)
                ? currentAnswer
                : [];
            const limit = questionWidth(question)>1 ? questionWidth(question) : options.length;

            return (
                <div className="space-y-1">
                    {questionWidth(question)>1 && <p className="text-sm font-semibold">Choose {limit} options ({selectedValues.length}/{limit} selected)</p>}
                    {options.map((option, index) => {
                        const selected = selectedValues.includes(option.value);

                        return (
                            <button
                                key={`${option.value}-${index}`}
                                type="button"
                                role="checkbox"
                                aria-checked={selected}
                                disabled={submitted || (!selected && selectedValues.length >= limit)}
                                onClick={() => {
                                    const next = selected
                                        ? selectedValues.filter(
                                            (item) => item !== option.value
                                        )
                                        : [...selectedValues, option.value];

                                    selectAnswer(question.id, next);
                                }}
                                className="flex w-full items-center gap-3 rounded-lg py-2 text-left transition hover:bg-[var(--surface-bg)] disabled:cursor-not-allowed"
                            >
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface-bg)] text-[0.9em] font-bold">
                                    {content.formatVersion === 1 ? option.value : String.fromCharCode(65 + index)}
                                </span>

                                <span
                                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded border-2"
                                    style={{
                                        borderColor: selected ? BRAND : "#6B7280",
                                        backgroundColor: selected
                                            ? BRAND
                                            : "transparent",
                                    }}
                                >
                                    {selected && (
                                        <Check size={15} className="text-white" />
                                    )}
                                </span>

                                <span>{option.label}</span>
                            </button>
                        );
                    })}
                </div>
            );
        }

        if ([...WRITING_TYPES, "SPEAKING_RESPONSE"].includes(questionType)) {
            if (questionType === "SPEAKING_RESPONSE") {
                return (
                    <p className={`text-sm ${mutedText}`}>
                        Speaking responses are submitted using the audio
                        recorder above.
                    </p>
                );
            }

            const text = typeof currentAnswer === "string" ? currentAnswer : "";

            return (
                <div>
                    <textarea
                        disabled={submitted}
                        value={text}
                        onChange={(event) =>
                            selectAnswer(question.id, event.target.value)
                        }
                        rows={16}
                        placeholder="Write your response here..."
                        className="w-full resize-y rounded border border-[#9CA3AF] bg-[var(--input-bg)] p-4 leading-7 outline-none focus:border-[#EB455F] focus:ring-1 focus:ring-[#EB455F]"
                    />

                    <p className={`mt-2 text-sm font-semibold ${mutedText}`}>
                        Word count: {countWords(text)}
                    </p>
                </div>
            );
        }

        if (content.formatVersion === 1 && options.length && (
          questionType.startsWith("MATCHING") || ["MAP_LABELING","DIAGRAM_LABELING"].includes(questionType) || content.responseMode === "options"
        )) {
            return <select aria-label={`Answer for question ${question.questionNumber}`} disabled={submitted} value={typeof currentAnswer==="string"?currentAnswer:""} onChange={e=>selectAnswer(question.id,e.target.value)} className={`${inputClass} max-w-full ${inline?"w-44":"w-full max-w-md"}`}>
                <option value="">Select answer</option>
                {options.map(o=><option key={o.value} value={o.value}>{o.value} — {o.label}</option>)}
            </select>;
        }

        if (
            questionType.startsWith("MATCHING") ||
            ["MAP_LABELING", "DIAGRAM_LABELING"].includes(questionType)
        ) {
            const labels =
                content.items || content.statements || content.questions || [];

            if (Array.isArray(labels) && labels.length > 0) {
                const value =
                    currentAnswer &&
                        typeof currentAnswer === "object" &&
                        !Array.isArray(currentAnswer)
                        ? currentAnswer
                        : {};

                return (
                    <div className="space-y-3">
                        {labels.map((item, index) => {
                            const label =
                                typeof item === "string"
                                    ? item
                                    : item.text ||
                                    item.label ||
                                    `Item ${index + 1}`;

                            const key =
                                typeof item === "object"
                                    ? String(item.id ?? item.number ?? index)
                                    : String(index);

                            return (
                                <div
                                    key={key}
                                    className="flex flex-wrap items-center gap-3"
                                >
                                    <p className="min-w-[180px] flex-1">{label}</p>

                                    <select
                                        disabled={submitted}
                                        value={value[key] || ""}
                                        onChange={(event) =>
                                            selectAnswer(question.id, {
                                                ...value,
                                                [key]: event.target.value,
                                            })
                                        }
                                        className={`${inputClass} w-56`}
                                    >
                                        <option value="">Select answer</option>

                                        {options.map((option, optionIndex) => (
                                            <option
                                                key={optionIndex}
                                                value={option.value}
                                            >
                                                {option.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            );
                        })}
                    </div>
                );
            }
        }

        return (
            <input
                disabled={submitted}
                type="text"
                value={typeof currentAnswer === "string" ? currentAnswer : ""}
                onChange={(event) =>
                    selectAnswer(question.id, event.target.value)
                }
                aria-label={`Answer for question ${question.questionNumber || ""}`}
                autoComplete="off"
                className={`${inputClass} ${inline ? "w-44 sm:w-56" : "w-full max-w-md"
                    }`}
            />
        );
    };

    const renderQuestion = (question, index) => {
        const number = displayQuestionNumber(question, index);
        const content = question.content || {};
        const questionType = question.questionType || "";
        const questionText = getQuestionText(content);
        const instruction = getQuestionInstruction(content);
        const isFlagged = flagged.includes(question.id);

        const flagButton = (
            <button
                type="button"
                onClick={() => toggleFlag(question.id)}
                aria-label={
                    isFlagged
                        ? `Remove flag from question ${number}`
                        : `Flag question ${number} for review`
                }
                title={isFlagged ? "Flagged" : "Flag for review"}
                className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded text-[var(--text-muted)] transition hover:bg-[var(--surface-bg)]"
                style={isFlagged ? { color: "#E8A12C" } : undefined}
            >
                <Flag size={16} fill={isFlagged ? "currentColor" : "none"} />
            </button>
        );

        // Gap-fill style: number box + input sit inside the sentence.
        if (COMPLETION_TYPES.includes(questionType)) {
            const raw =
                content.text ||
                content.sentence ||
                content.summary ||
                content.statement ||
                questionText;

            const parts = splitAtBlank(raw);

            return (
                <div
                    key={question.id}
                    id={`q-${question.id}`}
                    onClick={() => setCurrentQuestion(index)}
                    className="scroll-mt-24"
                >
                    <QuestionDiagram content={content}/>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                        {parts ? (
                            <>
                                {parts[0] && (
                                    <span>
                                        <ContentText value={parts[0]} />
                                    </span>
                                )}

                                <NumberBox value={number} />
                                {renderInput(question, true)}

                                {parts[1] && (
                                    <span>
                                        <ContentText value={parts[1]} />
                                    </span>
                                )}
                            </>
                        ) : (
                            <>
                                <NumberBox value={number} />

                                <span>
                                    <ContentText value={raw} />
                                </span>

                                {renderInput(question, true)}
                            </>
                        )}

                        {flagButton}
                    </div>

                    {instruction && (
                        <p className={`mt-2 text-[0.85em] ${mutedText}`}>
                            <ContentText value={instruction} />
                        </p>
                    )}
                </div>
            );
        }

        return (
            <div
                key={question.id}
                id={`q-${question.id}`}
                onClick={() => setCurrentQuestion(index)}
                className="scroll-mt-24"
            >
                <div className="flex items-start gap-3">
                    <NumberBox value={number} />

                    <p className="flex-1 whitespace-pre-wrap pt-1 leading-7">
                        <ContentText value={questionText} />
                    </p>

                    {flagButton}
                </div>

                {instruction && (
                    <p className={`mt-2 text-[0.85em] ${mutedText}`}>
                        <ContentText value={instruction} />
                    </p>
                )}

                <QuestionDiagram content={content} />

                <div className="mt-4 sm:pl-12">{renderInput(question)}</div>
            </div>
        );
    };
    return { renderInput, renderQuestion };
}
