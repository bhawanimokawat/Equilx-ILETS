
const CHOICE = new Set([
    "MULTIPLE_CHOICE",
    "MULTIPLE_SELECT",
    "MATCHING",
    "MATCHING_HEADINGS",
    "MATCHING_INFORMATION",
    "MATCHING_FEATURES"
]);

const VISUAL = new Set([
    "MAP_LABELING",
    "DIAGRAM_LABELING"
]);

const COMPLETION = new Set([
    "SHORT_ANSWER",
    "SENTENCE_COMPLETION",
    "SUMMARY_COMPLETION",
    "NOTE_COMPLETION",
    "FORM_COMPLETION",
    "TABLE_COMPLETION",
    "FLOW_CHART_COMPLETION",
    "GAP_FILL"
]);

const TERNARY = {
    TRUE_FALSE_NOT_GIVEN: ["TRUE", "FALSE", "NOT GIVEN"],
    YES_NO_NOT_GIVEN: ["YES", "NO", "NOT GIVEN"]
};

const normalize = v =>
    typeof v === "string" || typeof v === "number"
        ? String(v).trim().toUpperCase()
        : "";

const isDiagram = v =>
    typeof v === "string" &&
    v.length <= 75000 &&
    /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v);

function evaluateMultiSelect(submitted, accepted, marks) {
    const correct = accepted.map(normalize);

    if (
        ![2,3].includes(marks) ||
        correct.length !== marks ||
        correct.some(v => !v) ||
        new Set(correct).size !== marks
    ) {
        throw new Error("Invalid multiple-select answer key.");
    }

    const selected = Array.isArray(submitted)
        ? submitted.map(normalize)
        : [];

    const valid =
        selected.length <= marks &&
        selected.every(Boolean) &&
        new Set(selected).size === selected.length;

    const awardedMarks = valid
        ? selected.filter(v => correct.includes(v)).length
        : 0;

    return {
        isCorrect: awardedMarks === marks,
        awardedMarks,
        maximumMarks: marks
    };
}

function validateObjectiveQuestion(question, group) {
    const {
        questionType: type,
        content = {},
        answerKey
    } = question;

    const marks = Number(question.marks);
    const errors = [];

    const modern = content?.formatVersion === 1;
    const multiple = type === "MULTIPLE_SELECT";

    if (!multiple && !modern) {
        if (
            marks !== 1 ||
            answerKey?.markingRules?.type === "MULTI_SELECT"
        ) {
            errors.push(
                "Objective question requires one mark and EXACT_MATCH."
            );
        }

        return errors;
    }

    if (
        !CHOICE.has(type) &&
        !VISUAL.has(type) &&
        !COMPLETION.has(type) &&
        !TERNARY[type]
    ) {
        errors.push("Invalid objective question type.");
    }

    if (
        typeof content?.prompt !== "string" ||
        !content.prompt.trim()
    ) {
        errors.push("Question prompt is required.");
    }

    const options = Array.isArray(content?.options)
        ? content.options
        : [];

    const optionValues = options.map(o => normalize(o?.value));

    const hasOptions =
        CHOICE.has(type) ||
        content?.responseMode === "options";

    if (
        hasOptions &&
        (
            options.length < 2 ||
            options.length > 26 ||
            optionValues.some(v => !v) ||
            new Set(optionValues).size !== options.length ||
            options.some(
                o => typeof o?.label !== "string" || !o.label.trim()
            )
        )
    ) {
        errors.push("Add 2-26 distinct labeled options.");
    }

    const accepted = Array.isArray(answerKey?.acceptedAnswers)
        ? answerKey.acceptedAnswers.map(normalize)
        : [];

    if (!accepted.length || accepted.some(v => !v)) {
        errors.push("Add non-empty accepted answers.");
    }

    const allowed =
        TERNARY[type] ||
        (hasOptions ? optionValues : null);

    if (allowed && accepted.some(a => !allowed.includes(a))) {
        errors.push("Correct answer must be a displayed option.");
    }

    if (allowed && !multiple && accepted.length !== 1) {
        errors.push("Select exactly one correct option.");
    }

    if (content?.diagramImage && !isDiagram(content.diagramImage)) {
        errors.push("Invalid diagram image.");
    }

    if (
        answerKey?.markingRules?.caseSensitive === true &&
        hasOptions &&
        !multiple &&
        (Array.isArray(answerKey.acceptedAnswers)
            ? answerKey.acceptedAnswers
            : []
        ).some(a => !options.some(o => o.value === a))
    ) {
        errors.push("Case-sensitive answer code must match the option.");
    }

    if (multiple) {
        if (
            ![2,3].includes(marks) ||
            content?.selectionCount !== marks ||
            options.length <= marks ||
            answerKey?.markingRules?.type !== "MULTI_SELECT" ||
            answerKey?.markingRules?.marks !== marks ||
            accepted.length !== marks ||
            new Set(accepted).size !== marks
        ) {
            errors.push(
                "Multiple select requires 2 or 3 distinct correct answers and matching marks."
            );
        }
    } else if (
        marks !== 1 ||
        answerKey?.markingRules?.type !== "EXACT_MATCH" ||
        Number(answerKey?.markingRules?.marks ?? 1) !== 1
    ) {
        errors.push("Use one mark with EXACT_MATCH.");
    }

    return errors;
}

function requiresReportImage(question) {
    return question.questionType==="REPORT" &&
        question.content?.subtype!=="Other report";
}

function missingDiagramErrors(section, part, questions) {

    const groups = new Map((part.groups || []).map(g=>[g.id,g]));
    const missing = new Map();

    for (const q of questions) {

        if (!VISUAL.has(q.questionType)) continue;

        const group=groups.get(q.questionGroupId);

        if (isDiagram(q.content?.diagramImage) ||
            isDiagram(group?.instructions?.diagramImage)) continue;

        const key=group?.id || q.id;

        if (!missing.has(key))
            missing.set(key,{group,numbers:[]});

        missing.get(key).numbers.push(q.questionNumber);
    }

    return Array.from(missing.values(), ({group,numbers})=>({
        code:"MISSING_REQUIRED_DIAGRAM",
        message:section+" Part "+part.position+
            (group ? " / "+(group.title || "Group "+group.position):"")+
            " / "+numbers.sort((a,b)=>a-b).map(n=>"Q"+n).join(", ")+
            ": Attach a map or diagram image to this group or question."
    }));
}

function validateGroupVisual(group) {
    const visual = group?.instructions?.visual;
    const errors = [];

    if (
        group?.instructions?.diagramImage &&
        !isDiagram(group.instructions.diagramImage)
    ) {
        errors.push("Invalid shared diagram image.");
    }

    if (!visual) return errors;

    const rows = visual.rows;

    if (
        !["table", "flow"].includes(visual.kind) ||
        !Array.isArray(rows) ||
        rows.length < 1 ||
        rows.length > 50 ||
        rows.some(
            r =>
                !Array.isArray(r) ||
                r.length < 1 ||
                r.length > 12 ||
                r.some(c => typeof c !== "string" || c.length > 2000)
        ) ||
        (
            visual.kind === "table" &&
            rows.some(r => r.length !== rows[0].length)
        ) ||
        (
            visual.kind === "flow" &&
            rows.some(r => r.length !== 1)
        )
    ) {
        return ["Invalid visual table or flowchart layout."];
    }

    const refs = rows.flat().flatMap(
        c => [...c.matchAll(/\[\[(\d+)\]\]/g)]
            .map(m => Number(m[1]))
    );

    if (!refs.length || new Set(refs).size !== refs.length) {
        errors.push("Use each numbered blank exactly once.");
    }

    const questions = group.questions || [];

    for (const number of refs) {
        const q = questions.find(
            q => q.questionNumber === number
        );

        if (
            !q ||
            !COMPLETION.has(q.questionType) ||
            Number(q.marks) !== 1
        ) {
            errors.push(
                "Blank " + number +
                " must reference a one-mark completion question."
            );
        }
    }

    return errors;
}

function validMultiSelectSubmission(answer, question) {
    const limit = Number(question.marks);

    const options = Array.isArray(question.content?.options)
        ? question.content.options
        : [];

    return (
        [2,3].includes(limit) &&
        Array.isArray(answer) &&
        answer.length <= limit &&
        answer.every(
            v =>
                typeof v === "string" &&
                options.some(o => o.value === v)
        ) &&
        new Set(answer).size === answer.length
    );
}

module.exports = {
    evaluateMultiSelect,
    validateObjectiveQuestion,
    validateGroupVisual,
    missingDiagramErrors,
    requiresReportImage,
    validMultiSelectSubmission,
    isDiagram
};
