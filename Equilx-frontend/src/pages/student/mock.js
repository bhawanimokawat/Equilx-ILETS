export const MOCK_MODULE_ORDER = ["LISTENING", "READING", "WRITING", "SPEAKING"];

const MOCK_BAND_KEYS = {
  LISTENING: "listeningBand",
  READING: "readingBand",
  WRITING: "writingBand",
  SPEAKING: "speakingBand",
};

export const getMockModuleBand = (score, skillBands, moduleId) => {
  const savedBand = score?.[MOCK_BAND_KEYS[moduleId]];
  const fallbackBand = skillBands?.[moduleId.toLowerCase()];
  const value = savedBand ?? fallbackBand;

  return value == null || value === "" || !Number.isFinite(Number(value))
    ? null
    : Number(value);
};

export const getMockOverallBand = (score, fallbackBand) => {
  const savedBand = score?.overallBand;
  const value = savedBand ?? fallbackBand;

  return value == null || value === "" || !Number.isFinite(Number(value))
    ? null
    : Number(value);
};
