export const writingTypes = ["REPORT", "LETTER", "ESSAY"];
export const matchingTypes = ["MATCHING", "MATCHING_HEADINGS", "MATCHING_INFORMATION", "MATCHING_FEATURES"];
export const choiceTypes = ["MULTIPLE_CHOICE", "MULTIPLE_SELECT", ...matchingTypes];
export const visualTypes = ["MAP_LABELING", "DIAGRAM_LABELING"];
export const completionTypes = ["SHORT_ANSWER", "SENTENCE_COMPLETION", "SUMMARY_COMPLETION", "NOTE_COMPLETION", "FORM_COMPLETION", "TABLE_COMPLETION", "FLOW_CHART_COMPLETION", "GAP_FILL"];
export const ternary = { TRUE_FALSE_NOT_GIVEN: ["TRUE", "FALSE", "NOT GIVEN"], YES_NO_NOT_GIVEN: ["YES", "NO", "NOT GIVEN"] };

export const subtypes = {
  REPORT: ["Bar chart", "Line graph", "Pie chart", "Table", "Process diagram", "Map", "Multiple graphs", "Other report"],
  LETTER: ["Formal", "Semi-formal", "Informal"],
  ESSAY: ["Opinion", "Discussion", "Advantages and disadvantages", "Positive or negative development", "Problems, causes and solutions", "Two-part question", "Other essay"],
  SPEAKING_RESPONSE: ["Interview", "Cue card", "Discussion"],
  MATCHING: ["Matching items", "Matching sentence endings"],
  MAP_LABELING: ["Map", "Plan"],
  DIAGRAM_LABELING: ["Diagram", "Visual labeling"],
};

export function typesFor(section) {
  if (section === "WRITING") return writingTypes;
  if (section === "SPEAKING") return ["SPEAKING_RESPONSE"];
  return [...choiceTypes, ...Object.keys(ternary), ...completionTypes, ...visualTypes];
}

export function makeDraft(type, content = {}, marks = 1) {
  return {
    prompt: [content.prompt, content.question, content.questionText, content.task, content.text, content.statement, content.sentence, content.summary].find(v => typeof v === "string" && v.trim()) || "",
    instructions: [content.instruction, content.instructions, content.wordLimit].find(v => typeof v === "string") || "",
    subtype: content.subtype || subtypes[type]?.[0] || "",
    selectionCount: [2,3].includes(Number(marks)) ? Number(marks) : 2,
    responseMode: choiceTypes.includes(type) || content.responseMode === "options" || Array.isArray(content.options) && content.options.length > 0 ? "options" : "text",
    options: Array.isArray(content.options) && content.options.length ? content.options.map((o,i) => typeof o === "string" ? {value:o,label:o} : {value:String(o.value ?? o.id ?? o.text ?? o.label ?? i), label:String(o.label ?? o.text ?? o.value ?? "")}) : [{value:"A",label:""},{value:"B",label:""}],
    diagramImage: content.diagramImage || "",
  };
}

export function buildQuestionContent(type, draft, base = {}) {
  if (!draft.prompt.trim()) throw new Error("Question text is required.");

  const hasOptions = choiceTypes.includes(type) || (!writingTypes.includes(type) && type !== "SPEAKING_RESPONSE" && !ternary[type] && draft.responseMode === "options");

  const options = hasOptions ? draft.options.map(o => ({value:o.value.trim(), label:o.label.trim()})) : [];

  if (hasOptions && (options.length < 2 || options.length > 26 || options.some(o => !o.value || !o.label) || new Set(options.map(o => o.value.toUpperCase())).size !== options.length)) {
    throw new Error("Enter 2-26 complete options with distinct answer codes.");
  }

  const selectionCount = Number(draft.selectionCount);

  if (type === "MULTIPLE_SELECT" && (![2,3].includes(selectionCount) || options.length <= selectionCount)) {
    throw new Error("Provide more options than the number of correct selections.");
  }

  const content = {
    ...base,
    formatVersion: 1,
    prompt: draft.prompt.trim(),
    instruction: draft.instructions.trim(),
    responseMode: hasOptions ? "options" : "text"
  };

  for (const key of ["question", "questionText", "task", "text", "statement", "sentence", "summary"]) {
    if (typeof base[key] === "string") content[key] = content.prompt;
  }

  for (const key of ["instructions", "wordLimit", "answerInstruction"]) {
    if (typeof base[key] === "string") content[key] = content.instruction;
  }

  for (const key of ["options", "choices", "answers", "items", "statements", "questions", "selectionCount", "subtype", "diagramImage"]) {
    delete content[key];
  }

  if (hasOptions) content.options = options;
  if (draft.subtype) content.subtype = draft.subtype;
  if (type === "MULTIPLE_SELECT") content.selectionCount = selectionCount;
  if (draft.diagramImage) content.diagramImage = draft.diagramImage;

  if (writingTypes.includes(type)) {
    content.minWords = type === "ESSAY" ? 250 : 150;
    content.taskNumber = type === "ESSAY" ? 2 : 1;
  }

  return content;
}

export function questionWidth(type, draft) {
  return type === "MULTIPLE_SELECT" ? Number(draft.selectionCount) : 1;
}
