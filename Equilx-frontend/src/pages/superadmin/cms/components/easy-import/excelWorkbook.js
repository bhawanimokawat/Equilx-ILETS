
import {
  HEADERS,
  LETTERS,
  questionHeaders,
  allowed,
  partCount,
  compileExcel
} from "./excelContent.js";

import { sections, buildModule } from "./easyImport.js";

async function getExcelJS() {
  const module = await import(
    "exceljs/dist/exceljs.min.js"
  );

  const ExcelJS = module.default || module;

  if (!ExcelJS.Workbook) {
    throw Error("Excel reader failed to initialize.");
  }

  return ExcelJS;
}

function styleHeader(sheet) {
  const header = sheet.getRow(1);

  header.height = 28;

  header.eachCell(cell => {
    cell.font = {
      bold: true,
      color: { argb: "FFFFFFFF" }
    };

    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF10265F" }
    };

    cell.alignment = {
      vertical: "middle",
      horizontal: "center"
    };
  });

  sheet.views = [
    { state: "frozen", ySplit: 1 }
  ];
}

export async function downloadTemplate(section) {
  const ExcelJS = await getExcelJS();

  const workbook = new ExcelJS.Workbook();

  workbook.creator = "Equilx IELTS";

  const guide = workbook.addWorksheet("Guide");

  guide.addRows([
    ["Section", section],
    ["Step 1", "Fill the Questions worksheet."],
    ["Step 2", "Select the actual question Type from the PDF. Never assume image locations from question numbers."],
    ["Step 3", "One row per question record; multiple-select uses two or three answer numbers."],
    ["Step 4", "Use A-Z for choice, matching or word banks. Use the same Group label to reuse the previous row bank."],
    ["Step 5", "For MULTIPLE_SELECT use A|C or A|C|D. Delete the reserved next row(s)."],
    ["Step 6", "Other option questions use one letter. Text answers use | for alternatives."],
    ["Step 7", "Group and Instructions are optional."],
    ["Step 8", "Reading passages belong in the Passages sheet."],
    ["Step 9", "Writing and Speaking Answer cells must be blank."],
    ["Step 10", "Save the workbook as .xlsx and upload."],
    ["Important", "Example: Q11 MULTIPLE_SELECT with A|C covers Q11-12. Next row starts Q13."],
    ["Important", "MAP_LABELING, DIAGRAM_LABELING and visual REPORT tasks require images. Attach them to the actual question or group."],
    ["Reading", "Set Part numbers according to the actual passage."]
  ]);

  guide.getColumn(1).width = 25;
  guide.getColumn(2).width = 100;

  styleHeader(guide);


  addSectionSheets(workbook, section);

  return downloadWorkbook(workbook, section);
}

function addSectionSheets(
  workbook,
  section,
  prefix = ""
) {

  const questions = workbook.addWorksheet(
    prefix + "Questions"
  );


  questions.addRow(HEADERS);

  const widths = [10,14,32,70,25,...LETTERS.map(()=>25),25,65];

  widths.forEach((width, index) => {
    questions.getColumn(index + 1).width = width;
  });

  const objective = [
    "LISTENING",
    "READING"
  ].includes(section);

  const total = objective
    ? 40
    : partCount[section];

  for (let index = 1; index <= total; index++) {
    let part = "";
    let type = "";

    if (section === "LISTENING") {
      part = Math.ceil(index / 10);
    }

    if (section === "WRITING") {
      part = index;
      type = index === 1 ? "REPORT" : "ESSAY";
    }

    if (section === "SPEAKING") {
      part = index;
      type = "SPEAKING_RESPONSE";
    }

    questions.addRow([
      part,
      index,
      type,
      "",
      ""
    ]);
  }

  const types = allowed(section);
  const listName = prefix
    ? "Types_" + section
    : "QuestionTypes";

  const rangeName = prefix
    ? "AllowedQuestionTypes_" + section
    : "AllowedQuestionTypes";

  const listSheet = workbook.addWorksheet(listName);
  types.forEach(type=>listSheet.addRow([type]));
  listSheet.state = "veryHidden";
  workbook.definedNames.add(
    "'" + listName + "'!$A$1:$A$" + types.length,
    rangeName
  );

  for (let row = 2; row <= 201; row++) {
    questions.getCell("C" + row).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: [rangeName],
      showErrorMessage: true
    };

    questions.getCell("A" + row).dataValidation = {
      type: "whole",
      operator: "between",
      allowBlank: true,
      formulae: [1, partCount[section]],
      showErrorMessage: true
    };

    // Keep answers as text, including leading zeroes.
    questions.getCell("E" + row).numFmt = "@";
  }

  questions.getColumn(4).alignment = {
    wrapText: true,
    vertical: "top"
  };

  styleHeader(questions);

  if (section === "READING") {
    const passages = workbook.addWorksheet(
      prefix + "Passages"
    );

    passages.addRows([
      ["Part", "Passage"],
      [1, ""],
      [2, ""],
      [3, ""]
    ]);

    passages.getColumn(1).width = 12;
    passages.getColumn(2).width = 100;

    passages.getColumn(2).alignment = {
      wrapText: true,
      vertical: "top"
    };

    styleHeader(passages);
  }


}

export async function downloadFullMockTemplate(testType = "MOCK") {

  const ExcelJS = await getExcelJS();

  const workbook = new ExcelJS.Workbook();

  workbook.creator = "Equilx IELTS";

  const guide = workbook.addWorksheet("Guide");

  guide.addRows([
    ["Section", "FULL_MOCK"],
    ["Questions", "Fill all four Questions sheets. Do not rename sheets or columns."],
    ["Reading", "Fill all three passages in READING Passages."],
    ["Objective", "40 answer numbers each in Listening and Reading."],
    ["Multiple-select", "A|C covers two numbers. Delete the next reserved row."],
    ["Options", "A-Z supported. Shared matching/completion banks can be filled on the first row of a named group."],
    ["Writing / Speaking", "Leave Answer blank. Complete all tasks and parts."],
    ["Media", "Attach audio and band conversions. Required images depend on MAP_LABELING, DIAGRAM_LABELING or REPORT type."]
  ]);

  guide.getColumn(1).width = 25;
  guide.getColumn(2).width = 105;

  styleHeader(guide);

  for (const section of sections) {

    addSectionSheets(
      workbook,
      section,
      section + " "
    );
  }

  return downloadWorkbook(
    workbook,
    testType === "PRACTICE" ? "FULL-PRACTICE" : "FULL-MOCK"
  );
}

async function downloadWorkbook(workbook, section) {

  const buffer = await workbook.xlsx.writeBuffer();


  const blob = new Blob(
    [buffer],
    {
      type:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;

  link.download =
    "Equilx-" + section + "-Template.xlsx";

  document.body.appendChild(link);

  link.click();
  link.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

function readCell(cell) {
  const value = cell.value;

  if (value === null || value === undefined) {
    return "";
  }

  if (
    typeof value === "string" ||
    typeof value === "number"
  ) {
    return String(value);
  }

  if (Array.isArray(value.richText)) {
    return value.richText
      .map(item => item.text || "")
      .join("");
  }

  throw Error(
    "Unsupported cell value in " +
    cell.address +
    ". Use plain text or numbers."
  );
}

async function loadWorkbook(file) {
  if (!/\.xlsx$/i.test(file.name)) {
    throw Error("Upload an .xlsx file.");
  }

  if (file.size > 5 * 1024 * 1024) {
    throw Error("Excel file must be under 5 MB.");
  }

  const ExcelJS = await getExcelJS();

  const workbook = new ExcelJS.Workbook();

  await workbook.xlsx.load(
    await file.arrayBuffer()
  );


  return workbook;
}

function checkGuide(workbook, section) {

  const guide = workbook.getWorksheet("Guide");


  if (
    !guide ||
    readCell(guide.getCell("B1")).trim() !== section
  ) {
    throw Error(
      "Workbook section does not match " + section
    );
  }


}

export async function openEditableWorkbook(file, section) {

  const workbook=await loadWorkbook(file);

  checkGuide(workbook,section);

  const names=section==="FULL_MOCK"
    ? sections.flatMap(s=>
        s==="READING"
          ?[s+" Questions",s+" Passages"]
          :[s+" Questions"]
      )
    : section==="READING"
      ?["Questions","Passages"]
      :["Questions"];

  for(const name of names){

    const sheet=workbook.getWorksheet(name);

    if(!sheet){
      throw Error("Missing worksheet: "+name);
    }

    const passage=name.endsWith("Passages");

    if(sheet.rowCount>(passage?10:500)){
      throw Error("Too many rows: "+name);
    }

    const headers=passage
      ?["Part","Passage"]
      :questionHeaders(sheet);

    headers.forEach((h,i)=>{

      if(readCell(sheet.getRow(1).getCell(i+1)).trim()!==h){
        throw Error("Invalid template header: "+name+" / "+h);
      }

    });
  }

  return workbook;
}

export async function readExcel(file, section, editedWorkbook=null) {

  const workbook = editedWorkbook || await loadWorkbook(file);

  checkGuide(workbook, section);

  return readSection(workbook, section);
}

export async function readFullMockExcel(file, editedWorkbook=null) {

  const workbook = editedWorkbook || await loadWorkbook(file);

  checkGuide(workbook, "FULL_MOCK");

  const modules = [];

  for (const section of sections) {

    try {

      const result = readSection(
        workbook,
        section,
        section + " "
      );

      modules.push(
        buildModule(section, result.groups, [])
      );

    } catch (error) {

      throw Error(
        section + ": " + error.message
      );
    }
  }

  return modules;
}

function readSection(workbook, section, prefix = "") {

  const sheet = workbook.getWorksheet(
    prefix + "Questions"
  );


  if (!sheet) {
    throw Error("Questions worksheet is missing.");
  }

  if (sheet.rowCount > 500) {
    throw Error("Too many Excel rows.");
  }

  const headers=questionHeaders(sheet);
  headers.forEach((header, index) => {
    const actual = readCell(
      sheet.getRow(1).getCell(index + 1)
    ).trim();

    if (actual !== header) {
      throw Error(
        "Invalid column " +
        (index + 1) +
        ". Expected: " +
        header
      );
    }
  });

  const rows = [];

  for (
    let index = 2;
    index <= sheet.rowCount;
    index++
  ) {
    const row = sheet.getRow(index);

    const data = { row: index };

    headers.forEach((header, column) => {
      data[header] = readCell(
        row.getCell(column + 1)
      ).trim();
    });

    if (!headers.some(header => data[header])) {
      continue;
    }

    rows.push(data);
  }

  const passages = {};

  if (section === "READING") {
    const passageSheet =
      workbook.getWorksheet(prefix + "Passages");

    if (!passageSheet) {
      throw Error("Passages worksheet is missing.");
    }

    if (passageSheet.rowCount > 10) {
      throw Error("Too many passage rows.");
    }

    for (
      let index = 2;
      index <= passageSheet.rowCount;
      index++
    ) {
      const row = passageSheet.getRow(index);

      const rawPart = readCell(
        row.getCell(1)
      ).trim();

      const passage = readCell(
        row.getCell(2)
      ).trim();

      if (!rawPart && !passage) {
        continue;
      }

      const part = Number(rawPart);

      if (
        !Number.isInteger(part) ||
        part < 1 ||
        part > 3 ||
        passages[part]
      ) {
        throw Error("Invalid or duplicate reading passage part.");
      }

      passages[part] = passage;
    }

    for (let part = 1; part <= 3; part++) {
      if (!passages[part]) {
        throw Error(
          "Reading passage " + part + " is missing."
        );
      }
    }
  }

  const groups = compileExcel(
    section,
    rows,
    passages
  );

  return {
    groups,
    rowCount: rows.length
  };
}
