import {typesFor, choiceTypes, completionTypes, visualTypes} from "../test-builder/questionFormats.js";

export const sections = [
  "LISTENING",
  "READING",
  "WRITING",
  "SPEAKING"
];

export const objectiveTypes = typesFor("READING");
export const mandatoryOptions = type => choiceTypes.includes(type);
export const optionalOptions = type => completionTypes.includes(type) || visualTypes.includes(type);


export function blankGroup(section) {
  return {
    id: crypto.randomUUID(),
    part: 1,
    title: "",
    instructions: "",
    passage: "",

    type:
      section === "WRITING"
        ? "REPORT"
        : section === "SPEAKING"
          ? "SPEAKING_RESPONSE"
          : "SHORT_ANSWER",

    questions: "",
    answers: ""
  };
}

function numbered(text, label) {
  const rows = [];

  for (const line of text.replace(/\r/g, "").split("\n")) {

    if (!line.trim()) continue;

    const match = line.match(
      /^\s*(\d{1,3})[.)\-:]\s*(.+)$/
    );

    if (match) {

      rows.push({
        number: Number(match[1]),
        text: match[2].trim()
      });

    } else if (rows.length) {

      rows.at(-1).text += "\n" + line.trim();

    } else {

      throw Error(
        label + ": Begin with a numbered line such as 1. Text."
      );
    }
  }

  if (!rows.length) {
    throw Error(label + ": No numbered entries found.");
  }

  if (
    new Set(rows.map(row => row.number)).size !== rows.length ||
    rows.some(row => row.number < 1)
  ) {
    throw Error(label + ": Duplicate or invalid question number.");
  }

  return rows;
}

function choices(text) {
  const lines = text.split("\n");
  const options = [];
  const prompt = [];

  for (const line of lines) {

    const match = line.match(
      /^\s*([A-Z])[.):]\s*(.+)$/i
    );

    if (match) {

      options.push({
        value: match[1].toUpperCase(),
        label: match[2]
      });

    } else if (options.length) {

      options.at(-1).label += " " + line;

    } else {

      prompt.push(line);
    }
  }

  if (
    options.length < 2 ||
    new Set(options.map(option => option.value)).size !==
      options.length
  ) {
    throw Error(
      "Multiple choice requires unique option lines (A. ..., B. ...)."
    );
  }

  if (!prompt.join("\n").trim()) {
    throw Error("Question prompt is required.");
  }

  return {
    prompt: prompt.join("\n"),
    options
  };
}

export function buildModule(
  section,
  groups,
  existing = []
) {

  for (const group of groups) {
    if (group.autoReview) {
      const blankQuestion = String(group.questions || "")
        .split(/\r?\n/)
        .some(line =>
          /^\s*\d+[.)\-:]\s*$/.test(line)
        );

      if (blankQuestion) {
        throw Error(
          "Fill every missing question slot before importing: " +
          group.title
        );
      }
    }
  }
  

  const fullModule = groups.some(group => group.autoReview);
  if (fullModule) {

    const unsupported = groups.find(group => !group.type);

    if (unsupported) {
      throw Error(
        "Review question type: " + unsupported.title
      );
    }

    const expectedParts = {
      LISTENING: 4,
      READING: 3,
      WRITING: 2,
      SPEAKING: 3
    }[section];

    const parts = new Set(
      groups.map(group => Number(group.part))
    );

    for (let part = 1; part <= expectedParts; part++) {
      if (!parts.has(part)) {
        throw Error("Missing part or task " + part);
      }
    }


  }

  

  if (!sections.includes(section)) {
    throw Error("Invalid section.");
  }

  if (existing.some(module => module.section === section)) {
    throw Error(
      section + " already exists. Edit it in Test Builder."
    );
  }

  if (!groups.length) {
    throw Error("Add at least one question group.");
  }

  const objective = sections.indexOf(section) < 2;

  const permitted = objective
    ? objectiveTypes
    : section === "WRITING"
      ? ["REPORT", "ESSAY", "LETTER"]
      : ["SPEAKING_RESPONSE"];

  const maxParts = {
    LISTENING: 4,
    READING: 3,
    WRITING: 2,
    SPEAKING: 3
  }[section];

  const numbers = new Set();
  const parts = new Map();

  for (const groupInput of groups) {

    const part = Number(groupInput.part);

    if (
      !Number.isInteger(part) ||
      part < 1 ||
      part > maxParts
    ) {
      throw Error("Invalid part number.");
    }

    if (!permitted.includes(groupInput.type)) {
      throw Error("Invalid question type for " + section);
    }

    if (groupInput.title.trim().length > 200) {
      throw Error("Group title is too long.");
    }

    const questions = numbered(
      groupInput.questions,
      "Questions"
    );

    if (section === "WRITING" && questions.length !== 1) {
      throw Error("Use one numbered prompt per Writing task.");
    }

    if (
      section === "WRITING" &&
      (
        (part === 2 && groupInput.type !== "ESSAY") ||
        (part === 1 && groupInput.type === "ESSAY")
      )
    ) {
      throw Error(
        "Writing Task 2 must be ESSAY. Use REPORT or LETTER for Task 1."
      );
    }

    if (!parts.has(part)) {

      const title = section === "WRITING"
        ? "Writing Task "
        : section === "READING"
          ? "Reading Passage "
          : section === "LISTENING"
            ? "Listening Part "
            : "Speaking Part ";

      parts.set(part, {
        title: title + part,
        position: part,
        groups: []
      });
    }

    const currentPart = parts.get(part);

    if (
      section === "WRITING" &&
      currentPart.groups.length
    ) {
      throw Error("Only one group per Writing task.");
    }

    if (!objective && groupInput.answers.trim()) {
      throw Error(
        "Writing and Speaking do not use objective answer keys."
      );
    }

    const keys = objective

      ? new Map(
          numbered(groupInput.answers, "Answers")
            .map(row => [row.number, row.text])
        )

      : new Map();

    if (objective && keys.size !== questions.length) {
      throw Error("Question and answer counts differ.");
    }

    const group = {
      position: currentPart.groups.length + 1,
      questions: []
    };

    if (groupInput.title.trim()) {
      group.title = groupInput.title.trim();
    }

    if (groupInput.instructions.trim()) {
      group.instructions = {
        text: groupInput.instructions.trim()
      };
    }

    const passage =
      groupInput.passage.trim() ||
      currentPart.groups.find(item => item.passage)
        ?.passage?.text ||
      "";

    if (section === "READING" && !passage) {
      throw Error(
        "Enter the reading passage in the first group of this part."
      );
    }

    if (passage) {
      group.passage = {
        text: passage
      };
    }

    for (const row of questions) {

      let content = {prompt: row.text};
      const type = groupInput.type;
      const multiple = type === "MULTIPLE_SELECT";
      const hasOptionLines = /^\s*[A-Z][.):]\s*.+$/im.test(row.text);
      if (mandatoryOptions(type) || (optionalOptions(type) && hasOptionLines)) {
        content = choices(row.text);
        if (content.options.some((option,index)=>option.value!==String.fromCharCode(65+index))) {
          throw Error("Use consecutive options A-Z for Q" + row.number);
        }
      }
      if (objective) {
        content.formatVersion = 1;
        content.responseMode = content.options ? "options" : "text";
      }

      if (
        groupInput.type === "TRUE_FALSE_NOT_GIVEN" ||
        groupInput.type === "YES_NO_NOT_GIVEN"
      ) {

        const values =
          groupInput.type === "TRUE_FALSE_NOT_GIVEN"

            ? ["TRUE", "FALSE", "NOT GIVEN"]

            : ["YES", "NO", "NOT GIVEN"];

        content.options = values.map(value => ({
          value,
          label: value
        }));
      }

      if (groupInput.instructions.trim()) {
        content.prompt =
          groupInput.instructions.trim() +
          "\n\n" +
          content.prompt;
      }

      if (passage) {
        content.passage = passage;
      }

      if (section === "WRITING") {

        Object.assign(content, {
          taskNumber: part,
          minWords: part === 1 ? 150 : 250
        });
      }

      if (section === "SPEAKING") {

        Object.assign(content, {
          partNumber: part,
          responseTimeSeconds: part === 2 ? 120 : 60
        });
      }

      const question = {
        questionNumber: row.number,
        position: row.number,
        questionType: groupInput.type,
        content,
        marks: 1
      };

      if (objective) {

        if (!keys.has(row.number)) {
          throw Error("Missing answer for Q" + row.number);
        }

        let answers = keys
          .get(row.number)
          .split("|")
          .map(answer => answer.trim())
          .filter(Boolean);

        if (
          !answers.length ||
          answers.some(answer => answer.includes("\n"))
        ) {
          throw Error("Invalid answer for Q" + row.number);
        }

        if (content.options) {

          answers = answers.map(answer =>
            answer.toUpperCase().replace(/_/g, " ")
          );

          if (!answers.every(answer => content.options.some(option => option.value === answer))) {
            throw Error("Choose valid options for Q" + row.number);
          }
          if (multiple) {
            if (![2,3].includes(answers.length) ||
                new Set(answers).size !== answers.length ||
                content.options.length <= answers.length) {
              throw Error("Q" + row.number + ": choose two or three distinct correct options with at least one distractor.");
            }
            question.marks = answers.length;
            content.selectionCount = answers.length;
          } else if (answers.length !== 1) {
            throw Error("Select one valid option for Q" + row.number);
          }
        }

        question.answerKey = {
          acceptedAnswers: answers,

          markingRules: {
            type: multiple ? "MULTI_SELECT" : "EXACT_MATCH",
            marks: question.marks,
            caseSensitive: false,
            trimWhitespace: true
          }
        };
      }

      for (let n=row.number; n<row.number+question.marks; n++) {
        if (numbers.has(n)) throw Error("Overlapping question number " + n);
        if (objective && n>40) throw Error("Question number exceeds 40: " + n);
        numbers.add(n);
      }
      group.questions.push(question);
    }

    if (
      group.questions.length > 200 ||
      currentPart.groups.length >= 50
    ) {
      throw Error("Group size limit exceeded.");
    }

    currentPart.groups.push(group);
  }

  if (fullModule && objective && numbers.size !== 40) {
    const missing = Array.from({length:40},(_,i)=>i+1).filter(n=>!numbers.has(n));
    throw Error("Incomplete 40-answer module. Missing: " + missing.join(", "));
  }
  const position = sections.indexOf(section) + 1;

  if (existing.some(module => module.position === position)) {
    throw Error(
      "Standard module position occupied. Use Advanced Bulk Import."
    );
  }

  return {
    section,
    position,

    durationSeconds: {
      LISTENING: 1800,
      READING: 3600,
      WRITING: 3600,
      SPEAKING: 840
    }[section],

    parts: [...parts.values()].sort(
      (a, b) => a.position - b.position
    )
  };
}