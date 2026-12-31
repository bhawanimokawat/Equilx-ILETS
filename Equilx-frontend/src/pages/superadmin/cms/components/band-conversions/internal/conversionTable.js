

export function createEmptyTable(section) {
  return JSON.stringify(
    {
      type: "IELTS_RAW_TO_BAND",
      section,
      totalQuestions: 40,
      rawScoreToBand: [],
    },
    null,
    2
  );
}

export const EMPTY_FORM = {
  testVersionId: "",
  section: "LISTENING",
  version: "1",
  conversionTable: createEmptyTable("LISTENING"),
};

export function validateConversionTable(table, section) {
  if (
    !table ||
    typeof table !== "object" ||
    Array.isArray(table)
  ) {
    throw new Error("Conversion table must be a JSON object.");
  }

  if (table.type !== "IELTS_RAW_TO_BAND") {
    throw new Error(
      'Conversion type must be "IELTS_RAW_TO_BAND".'
    );
  }

  if (!["LISTENING", "READING"].includes(section)) {
    throw new Error("Invalid IELTS section.");
  }

  if (table.section !== section) {
    throw new Error(
      "Conversion table section must match the selected section."
    );
  }

  if (
    !Number.isSafeInteger(table.totalQuestions) ||
    table.totalQuestions < 1
  ) {
    throw new Error(
      "Total questions must be a positive integer."
    );
  }

  if (
    !Array.isArray(table.rawScoreToBand) ||
    table.rawScoreToBand.length === 0
  ) {
    throw new Error(
      "Add at least one raw score to band conversion range."
    );
  }

  const rows = table.rawScoreToBand.map((row, index) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) {
      throw new Error(`Range ${index + 1} must be an object.`);
    }

    if (
      !Number.isInteger(row.min) ||
      !Number.isInteger(row.max) ||
      row.min < 0 ||
      row.max < row.min
    ) {
      throw new Error(
        `Range ${index + 1} has invalid minimum or maximum scores.`
      );
    }

    if (row.max > table.totalQuestions) {
      throw new Error(
        `Range ${index + 1} exceeds total questions.`
      );
    }

    if (
      typeof row.band !== "number" ||
      !Number.isFinite(row.band) ||
      row.band < 0 ||
      row.band > 9
    ) {
      throw new Error(
        `Range ${index + 1}: Band score must be between 0 and 9.`
      );
    }

    return {
      min: row.min,
      max: row.max,
      band: row.band,
    };
  });

  rows.sort((a, b) => a.min - b.min);

  let expectedScore = 0;

  for (const row of rows) {
    if (row.min < expectedScore) {
      throw new Error(
        `Overlapping score range: ${row.min}-${row.max}.`
      );
    }

    if (row.min > expectedScore) {
      throw new Error(
        `Missing conversion for raw score ${expectedScore}.`
      );
    }

    expectedScore = row.max + 1;
  }

  if (expectedScore !== table.totalQuestions + 1) {
    throw new Error(
      `Conversion ranges must cover all scores from 0 to ${table.totalQuestions}.`
    );
  }

  return {
    type: "IELTS_RAW_TO_BAND",
    section,
    totalQuestions: table.totalQuestions,
    rawScoreToBand: rows,
  };
}


