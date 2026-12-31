
import {
  blankGroup,
  buildModule,
  objectiveTypes,
  mandatoryOptions,
  optionalOptions
} from "./easyImport.js";

export const LETTERS = Array.from({length:26},(_,i)=>String.fromCharCode(65+i));
const BASE_HEADERS = ["Part","Question No","Type","Question","Answer"];

export const HEADERS = [
    ...BASE_HEADERS,...LETTERS,"Group","Instructions"
];

export const LEGACY_HEADERS = [
    ...BASE_HEADERS,...LETTERS.slice(0,8),"Group","Instructions"
];

export function questionHeaders(sheet) {
    return sheet.getRow(1).getCell(14).text.trim()==="Group"
        ? LEGACY_HEADERS : HEADERS;
}

export const partCount = {
  LISTENING: 4,
  READING: 3,
  WRITING: 2,
  SPEAKING: 3
};

export function allowed(section) {
  if (section === "WRITING") {
    return ["REPORT", "LETTER", "ESSAY"];
  }

  if (section === "SPEAKING") {
    return ["SPEAKING_RESPONSE"];
  }

  return objectiveTypes;
}

const scalar = value =>
  String(value ?? "").trim();

const flat = value =>
  scalar(value).replace(/\r?\n/g, " ");

export function compileExcel(
  section,
  rows,
  passages = {}
) {
  const max = partCount[section];

  if (!max) {
    throw Error("Invalid module.");
  }

  const objective = [
    "READING",
    "LISTENING"
  ].includes(section);

  const groups = [];
  const seen = new Set();
  const parts = new Set();
  const data = [];
  let priorBank = null;

  if (!rows.length) {
    throw Error("Questions sheet is empty.");
  }

  if (rows.length > 200) {
    throw Error("Maximum 200 rows per module.");
  }

  for (const row of rows) {
    const fail = message => {
      throw Error(
        "Excel row " + row.row + ": " + message
      );
    };

    const part = Number(row.Part);
    const number = Number(row["Question No"]);

    const type = scalar(row.Type)
      .toUpperCase()
      .replace(/[ -]+/g, "_");

    if (
      !Number.isInteger(part) ||
      part < 1 ||
      part > max
    ) {
      fail("Invalid Part.");
    }

    if (
      !Number.isInteger(number) ||
      number < 1 ||
      number > (objective ? 40 : 200) ||
      seen.has(number)
    ) {
      fail("Invalid or duplicate Question No.");
    }

    if (!allowed(section).includes(type)) {
      fail("Unsupported or missing Type: " + type);
    }

    if (!flat(row.Question)) {
      fail("Question is required.");
    }

    const answer = scalar(row.Answer);

    if (objective && !answer) {
      fail("Answer is required.");
    }

    if (!objective && answer) {
      fail(
        "Writing and Speaking do not use objective answer keys."
      );
    }

    if (/[\r\n]/.test(answer)) {
      fail(
        "Answer must be on one line. Use | for alternatives."
      );
    }

    let options = LETTERS
      .filter(letter => scalar(row[letter]))
      .map(letter => ({
        letter,
        text: flat(row[letter])
      }));

    const group = scalar(row.Group);

    const sharedType =
        type.startsWith("MATCHING") || optionalOptions(type);

    const bankKey = sharedType && group
        ? JSON.stringify([part,type,group])
        : "";

    if (!options.length && bankKey && priorBank?.key===bankKey) {
        options=priorBank.options.map(o=>({...o}));
    }

    priorBank=bankKey && options.length
        ? {key:bankKey,options}
        : null;

    const multiple = type === "MULTIPLE_SELECT";
    const optionBased = mandatoryOptions(type) || (optionalOptions(type) && options.length > 0);
    let width = 1;
    if (optionBased) {
      if (
        options.length < 2 ||
        options.some(
          (option, index) =>
            option.letter !== LETTERS[index]
        )
      ) {
        fail("Use at least options A and B without gaps.");
      }

      const keys = answer.split("|").map(v=>v.trim().toUpperCase());
      if (keys.some(key=>!options.some(option=>option.letter===key))) {
        fail("Answer must use available option letters.");
      }
      if (multiple) {
        if (![2,3].includes(keys.length) || new Set(keys).size!==keys.length || options.length<=keys.length) {
          fail("Use two or three distinct correct options, separated by |, with at least one distractor.");
        }
        width = keys.length;
      } else if (keys.length!==1) {
        fail("Use exactly one correct option letter.");
      }
    } else if (options.length) {
      fail(
        "Option columns are not allowed for this question type."
      );
    }

    if (group.length > 100) {
      fail("Group label is too long.");
    }

    for (let n=number;n<number+width;n++) {
      if (seen.has(n) || (objective && n>40)) fail("Overlapping or invalid answer number " + n);
      seen.add(n);
    }
    parts.add(part);

    data.push({
      part,
      number,
      type,
      question: flat(row.Question),
      answer,
      options,
      group,
      instructions: scalar(row.Instructions),
      row: row.row
    });
  }

  for (let part = 1; part <= max; part++) {
    if (!parts.has(part)) {
      throw Error("Missing part or task " + part);
    }
  }

  if (objective && seen.size !== 40) {
    const missing = Array.from(
      { length: 40 },
      (_, index) => index + 1
    ).filter(number => !seen.has(number));

    throw Error(
      "Missing questions: " + missing.join(", ")
    );
  }

  if (
    section === "WRITING" &&
    (
      seen.size !== 2 ||
      !seen.has(1) ||
      !seen.has(2)
    )
  ) {
    throw Error(
      "Writing requires Task 1 and Task 2."
    );
  }

  data.sort((a, b) => a.number - b.number);

  let current = null;
  let priorPart = 0;

  for (const row of data) {
    if (row.part < priorPart) {
      throw Error(
        "Excel row " +
        row.row +
        ": Parts must follow question-number order."
      );
    }

    priorPart = row.part;

    if (
      !current ||
      current.part !== row.part ||
      current.type !== row.type ||
      current.excelGroup !== row.group ||
      (
        row.instructions &&
        current.instructions &&
        current.instructions !== row.instructions
      )
    ) {
      current = {
        ...blankGroup(section),
        part: row.part,
        type: row.type,
        title: row.group,
        instructions: row.instructions,
        passage:
          section === "READING"
            ? scalar(passages[row.part])
            : "",
        autoReview: true,
        excelGroup: row.group
      };

      groups.push(current);
    } else if (
      row.instructions &&
      !current.instructions
    ) {
      current.instructions = row.instructions;
    }

    current.questions +=
      (current.questions ? "\n" : "") +
      row.number +
      ". " +
      row.question;

    if (row.options.length) {
      current.questions +=
        "\n" +
        row.options
          .map(option =>
            option.letter + ". " + option.text
          )
          .join("\n");
    }

    if (objective) {
      current.answers +=
        (current.answers ? "\n" : "") +
        row.number +
        ". " +
        row.answer;
    }
  }

  // Verify compatibility with the existing CMS
  // bulk import payload before returning groups.

  buildModule(section, groups, []);

  return groups;
}
