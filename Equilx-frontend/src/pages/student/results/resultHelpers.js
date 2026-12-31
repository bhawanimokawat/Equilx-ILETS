

export const unwrap = (response) => {
  let value = response?.data?.data ?? response?.data ?? response ?? {};

  if (value?.data && !Array.isArray(value.data) && typeof value.data === "object") {
    value = value.data;
  }

  return value;
};

export const getRows = (payload, keys = []) => {
  for (const key of keys) {
    if (Array.isArray(payload?.[key])) return payload[key];
  }
  return [];
};

export const getTime = (date) => {
  const time = new Date(date || 0).getTime();
  return Number.isFinite(time) ? time : 0;
};

export const getDate = (date) => {
  if (!date) return "—";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "—";

  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

export const getShortDate = (date) => {
  const parsed = new Date(date || 0);
  if (Number.isNaN(parsed.getTime()) || parsed.getTime() === 0) return "";

  return parsed.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

export const getBand = (...values) => {
  const value = values.find((item) => item !== undefined && item !== null && item !== "");
  if (value === undefined) return 0;
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

export const getResultObject = (item) =>
  item?.mockScore || item?.practiceResult || item?.result || item?.score || {};

export const getSkillScore = (result, snapshot, skill) => {
  const key = skill.toLowerCase();

  return getBand(
    result?.[`${key}Band`],
    result?.[key]?.band,
    snapshot?.[`${key}Band`],
    snapshot?.[key]?.band
  );
};

export const getRawSectionScore = (result, snapshot, skill) => {
  const key = skill.toLowerCase();
  const section = snapshot?.[key] || result?.[key] || {};

  const rawScore = Number(section?.rawScore);
  const maximumScore = Number(section?.maximumScore);
  const totalQuestions = Number(section?.totalQuestions);

  if (
    section?.rawScore === undefined ||
    section?.rawScore === null ||
    section?.maximumScore === undefined ||
    section?.maximumScore === null ||
    !Number.isFinite(rawScore) ||
    !Number.isFinite(maximumScore)
  ) {
    return null;
  }

  return {
    rawScore,
    maximumScore,
    totalQuestions: Number.isFinite(totalQuestions) ? totalQuestions : maximumScore,
    accuracy: maximumScore > 0 ? Math.round((rawScore / maximumScore) * 100) : 0,
  };
};

export const getOverallScore = (result, snapshot) =>
  getBand(
    result?.overallBand,
    result?.overall?.band,
    snapshot?.overallBand,
    snapshot?.overall?.band
  );

export const normalizeResult = (item) => {
  const result = getResultObject(item);
  const snapshot = result?.scoreSnapshot || {};
  const test = item?.test || item?.testVersion?.test || {};

  return {
    id: item?.attemptId || item?.id,
    usageType: item?.usageType,
    name: test?.title || item?.testTitle || "IELTS Test",
    date: item?.submittedAt || item?.completedAt || item?.startedAt || result?.completedAt,
    band: getOverallScore(result, snapshot),
    listening: getSkillScore(result, snapshot, "Listening"),
    reading: getSkillScore(result, snapshot, "Reading"),
    writing: getSkillScore(result, snapshot, "Writing"),
    speaking: getSkillScore(result, snapshot, "Speaking"),
    listeningRaw: getRawSectionScore(result, snapshot, "Listening"),
    readingRaw: getRawSectionScore(result, snapshot, "Reading"),
    status: item?.status || "COMPLETED",
    raw: item,
  };
};

export const isDone = (status) =>
  ["SUBMITTED", "AUTO_SUBMITTED", "COMPLETED"].includes(String(status || "").toUpperCase());

export const formatStatus = (status) => String(status || "UNKNOWN").replaceAll("_", " ");

export const getStatusStyle = (status) => {
  const value = String(status || "").toUpperCase();

  if (["COMPLETED", "SUBMITTED", "AUTO_SUBMITTED", "APPROVED", "SUCCESS"].includes(value)) {
    return "bg-[#DDF8EE] text-[#008A60] dark:bg-[#183A31] dark:text-[#7FE0BC]";
  }

  if (["FAILED", "REJECTED", "ERROR"].includes(value)) {
    return "bg-[#FFE8EE] text-[#E11D48] dark:bg-[#4A2230] dark:text-[#FF9BAF]";
  }

  if (["PROCESSING", "PENDING", "NEEDS_REVIEW", "IN_PROGRESS"].includes(value)) {
    return "bg-[#FFF4E5] text-[#B7791F] dark:bg-[#443323] dark:text-[#F2C27A]";
  }

  return "bg-[#F4F3F7] text-[#716A7B] dark:bg-[#292530] dark:text-[#C6C0CD]";
};

export const displayAnswer = (value) => {
  if (value === null || value === undefined || value === "") return "Not answered";
  if (Array.isArray(value)) return value.map(displayAnswer).join(", ");
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
};

export const getQuestionSections = (review) => {
  const source = review?.sections || review?.review || review;

  if (Array.isArray(source)) return source;

  if (source && typeof source === "object") {
    return Object.entries(source)
      .filter(([, value]) => value && typeof value === "object")
      .map(([section, value]) => ({
        section,
        ...(Array.isArray(value) ? { questions: value } : value),
      }));
  }

  return [];
};

export const getSectionQuestions = (section) =>
  section?.questions || section?.items || section?.answers || [];

export const getStudentAnswer = (question) =>
  question?.studentAnswer ?? question?.submittedAnswer ?? question?.answer ?? null;

export const getCorrectAnswers = (question) => {
  const answers =
    question?.correctAnswers ??
    question?.acceptedAnswers ??
    question?.answerKey?.acceptedAnswers;

  if (answers === undefined || answers === null) return [];
  return Array.isArray(answers) ? answers : [answers];
};

export const getQuestionStatus = (question) => {
  const answer = getStudentAnswer(question);

  const empty =
    answer === null ||
    answer === undefined ||
    answer === "" ||
    (Array.isArray(answer) && answer.length === 0);

  if (empty) return "unanswered";
  if (Number(question?.awardedMarks)>0 && Number(question?.awardedMarks)<Number(question?.maximumMarks)) return "partial";
  if (question?.isCorrect === true) return "correct";
  if (question?.isCorrect === false) return "incorrect";
  return "pending";
};

export const getStatusSections = (status) =>
  status?.sections || status?.evaluationStatus || status?.statuses || {};

export const getStatusEntries = (status) => {
  const sections = getStatusSections(status);

  return Array.isArray(sections)
    ? sections.map((item) => [
        item?.section || item?.module || item?.name || "Section",
        item?.status || item?.evaluationStatus || "UNKNOWN",
      ])
    : Object.entries(sections).map(([name, value]) => [
        name,
        typeof value === "object" ? value?.status || value?.evaluationStatus : value,
      ]);
};

export const hasPendingEvaluation = (status) => {
  const values = getStatusEntries(status).map(([, value]) => value);

  const overall = String(status?.overallStatus || status?.status || "").toUpperCase();

  return (
    overall === "PENDING" ||
    overall === "PROCESSING" ||
    values.some((value) => ["PENDING", "PROCESSING"].includes(String(value || "").toUpperCase()))
  );
};

export const getErrorMessage = (err, fallback) =>
  err?.response?.data?.message || err?.message || fallback;

export const getCriterionAverage = (criteria) => {
  if (!criteria || typeof criteria !== "object") return null;

  const bands = Object.values(criteria)
    .map((item) => Number(item?.band))
    .filter((value) => Number.isFinite(value) && value >= 0 && value <= 9);

  if (!bands.length) return null;

  return Math.round((bands.reduce((sum, value) => sum + value, 0) / bands.length) * 2) / 2;
};

export const getCriterionLabel = (label) => {
  const normalized = String(label || "").toLowerCase();

  if (normalized.includes("task achievement")) return "Task Achievement";
  if (normalized.includes("task response")) return "Task Response";
  if (normalized.includes("coherence") && normalized.includes("fluency")) return "Fluency & Coherence";
  if (normalized.includes("coherence")) return "Coherence & Cohesion";
  if (normalized.includes("lexical")) return "Lexical Resource";
  if (normalized.includes("grammatical") || normalized.includes("grammar")) return "Grammatical Range & Accuracy";
  if (normalized.includes("fluency")) return "Fluency & Coherence";
  if (normalized.includes("pronunciation")) return "Pronunciation";

  return label;
};

// =====================================================
// SHARED UI (exported, MyProgressPage uses them too)
// =====================================================

