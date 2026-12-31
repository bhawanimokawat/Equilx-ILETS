

export function getQuestionText(content = {}) {
    if (typeof content === "string") return content;

    return (
        content.question ||
        content.questionText ||
        content.prompt ||
        content.text ||
        content.statement ||
        content.title ||
        "Answer the following question."
    );
}

export function getQuestionInstruction(content = {}) {
    if (typeof content === "string") return "";

    return (
        content.instruction ||
        content.instructions ||
        content.wordLimit ||
        content.answerInstruction ||
        ""
    );
}

export function getQuestionOptions(content = {}) {
    if (typeof content === "string") return [];

    const options = content.options || content.choices || content.answers;

    if (!Array.isArray(options)) return [];

    return options.map((option, index) => {
        if (typeof option === "string") {
            return { label: option, value: option };
        }

        return {
            label:
                option.text ||
                option.label ||
                option.value ||
                `Option ${index + 1}`,
            value:
                option.value ??
                option.id ??
                option.text ??
                option.label ??
                String(index),
        };
    });
}

export function normalizeQuestions(response) {
    let data = response;

    for (let i = 0; i < 6; i++) {
        if (Array.isArray(data)) break;

        if (Array.isArray(data?.questions)) {
            data = data.questions;
            break;
        }

        if (Array.isArray(data?.items)) {
            data = data.items;
            break;
        }

        if (data?.data !== undefined) {
            data = data.data;
            continue;
        }

        break;
    }

    if (!Array.isArray(data)) {
        console.error("Unexpected questions response:", response);
        return [];
    }

    return data.map((question) => ({
        ...question,
        content:
            question.content && typeof question.content === "object"
                ? question.content
                : { question: question.content || "" },
    }));
}

export function unwrapResponse(response) {
    let data = response;

    for (let i = 0; i < 5; i++) {
        if (!data || typeof data !== "object") break;

        if (data.attempt) {
            data = data.attempt;
            continue;
        }

        if (data.data !== undefined) {
            data = data.data;
            continue;
        }

        break;
    }

    return data;
}

// Converts a saved answer from the server into the value the inputs use.
// (This function was missing in the previous file but was being called.)
export function getInitialAnswer(answer) {
    if (answer === undefined || answer === null) return "";

    if (
        typeof answer === "object" &&
        !Array.isArray(answer) &&
        "value" in answer &&
        Object.keys(answer).length === 1
    ) {
        return answer.value ?? "";
    }

    return answer;
}

export function getSectionFromQuestion(question) {
    return question?.testPart?.testModule?.section || "LISTENING";
}

export function getPartKey(question) {
    const partId =
        question?.testPart?.id ?? question?.testPartId ?? "main";

    return `${getSectionFromQuestion(question)}::${partId}`;
}

export function getQuestionPartNumber(question) {
    const part = question?.testPart;

    const number = Number(
        part?.partNumber ??
        part?.partIndex ??
        part?.position ??
        part?.order
    );

    return Number.isInteger(number) && number >= 1 && number <= 3
        ? number
        : null;
}

export function getQuestionNumber(question, index = 0) {
    const number = Number(question?.questionNumber);

    return Number.isInteger(number) && number > 0
        ? number
        : index + 1;
}

export function questionWidth(question) {
    const n = Number(question?.marks);
    return question?.questionType === "MULTIPLE_SELECT" && question?.content?.formatVersion === 1 && [2,3].includes(n) ? n : 1;
}
export function displayQuestionNumber(question,index) {
    const start=getQuestionNumber(question,index), width=questionWidth(question);
    return width>1 ? `${start}–${start+width-1}` : start;
}
export function answeredSlots(question,answer) {
    return questionWidth(question)>1 ? (Array.isArray(answer)?Math.min(questionWidth(question),new Set(answer).size):0) : Number(isAnswered(answer));
}

export function getWritingTaskNumber(questionType) {
    if (["REPORT", "LETTER"].includes(questionType)) return 1;
    if (questionType === "ESSAY") return 2;
    return null;
}

export function isAnswered(answer) {
    if (Array.isArray(answer)) return answer.length > 0;

    if (answer && typeof answer === "object") {
        return Object.values(answer).some(
            (value) =>
                value !== "" &&
                value !== null &&
                value !== undefined
        );
    }

    return answer !== undefined && answer !== null && answer !== "";
}

export function formatTime(seconds) {
    const safeSeconds = Math.max(0, Math.floor(seconds || 0));

    const hours = Math.floor(safeSeconds / 3600);
    const minutes = Math.floor((safeSeconds % 3600) / 60);
    const remaining = safeSeconds % 60;

    return [hours, minutes, remaining]
        .map((value) => String(value).padStart(2, "0"))
        .join(":");
}

export function getErrorMessage(error, fallback) {
    return error?.response?.data?.message || error?.message || fallback;
}

export function countWords(value) {
    if (typeof value !== "string") return 0;
    const trimmed = value.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
}

export const BLANK_PATTERN = /_{2,}|\[\s*\]|\[blank\]/i;

// Splits "... spend so much ____ collecting fuel" around the gap.
export function splitAtBlank(text) {
    if (typeof text !== "string") return null;

    const match = text.match(BLANK_PATTERN);
    if (!match) return null;

    return [
        text.slice(0, match.index),
        text.slice(match.index + match[0].length),
    ];
}
