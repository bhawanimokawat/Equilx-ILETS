import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import resultService from "../../services/student/resultService";

// ------------------------------------------------------------------
// PRACTICE RESULT: data loading + helpers
// Used by the result modal AND by the review mode of the exam page,
// so both always show the same data.
// ------------------------------------------------------------------

export const SKILL_NAMES = ["Listening", "Reading", "Writing", "Speaking"];

// ---------- response helpers ----------

export const unwrap = (response) => {
  let value = response?.data?.data ?? response?.data ?? response ?? {};

  if (value?.data && !Array.isArray(value.data) && typeof value.data === "object") {
    value = value.data;
  }

  return value;
};

export const getErrorMessage = (err, fallback) =>
  err?.response?.data?.message || err?.message || fallback;

// ---------- text cleaning ----------
// The API sometimes returns text wrapped in JSON or with escaped line breaks.

const stripFence = (value) =>
  String(value)
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

const unescapeText = (value) =>
  String(value)
    .replace(/\\r\\n|\\n|\\r/g, "\n")
    .replace(/\\t/g, " ")
    .replace(/\\"/g, '"')
    .replace(/\\\//g, "/");

const flattenValue = (value) => {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return cleanText(value);
  if (typeof value === "number" || typeof value === "boolean") return String(value);

  if (Array.isArray(value)) {
    return value.map(flattenValue).filter(Boolean).join("\n");
  }

  if (typeof value === "object") {
    return Object.values(value).map(flattenValue).filter(Boolean).join("\n");
  }

  return "";
};

export function cleanText(value) {
  if (value === null || value === undefined) return "";
  if (typeof value !== "string") return flattenValue(value);

  let text = stripFence(value);

  if (/^[[{]/.test(text)) {
    try {
      return flattenValue(JSON.parse(text));
    } catch {
      // Not valid JSON, fall through.
    }

    const pairs = [...text.matchAll(/"[^"]+"\s*:\s*"((?:[^"\\]|\\.)*)"/g)];

    if (pairs.length) {
      return pairs.map((match) => unescapeText(match[1]).trim()).join("\n");
    }

    if (/[\]}]$/.test(text)) {
      text = text.replace(/^[[{\s"]+/, "").replace(/[\]}\s",]+$/, "");
    }
  }

  return unescapeText(text).trim();
}

export const displayAnswer = (value) => {
  if (value === null || value === undefined || value === "") return "Not answered";
  if (Array.isArray(value)) return value.map(displayAnswer).join(", ");

  if (typeof value === "object") {
    return Object.entries(value)
      .map(([key, item]) => `${key}: ${displayAnswer(item)}`)
      .join(", ");
  }

  return cleanText(String(value));
};

export const countWords = (text) =>
  String(text || "").trim().split(/\s+/).filter(Boolean).length;

export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ---------- result object ----------

const getBand = (...values) => {
  const value = values.find((item) => item !== undefined && item !== null && item !== "");
  if (value === undefined) return 0;
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

const getResultObject = (item) =>
  item?.mockScore || item?.practiceResult || item?.result || item?.score || {};

const getSkillScore = (result, snapshot, skill) => {
  const key = skill.toLowerCase();

  return getBand(
    result?.[`${key}Band`],
    result?.[key]?.band,
    snapshot?.[`${key}Band`],
    snapshot?.[key]?.band
  );
};

const getRawSectionScore = (result, snapshot, skill) => {
  const key = skill.toLowerCase();
  const section = snapshot?.[key] || result?.[key] || {};

  const rawScore = Number(section?.rawScore);
  const maximumScore = Number(section?.maximumScore);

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

  return { rawScore, maximumScore };
};

export const normalizeResult = (item) => {
  const result = getResultObject(item);
  const snapshot = result?.scoreSnapshot || {};

  return {
    band: getBand(
      result?.overallBand,
      result?.overall?.band,
      snapshot?.overallBand,
      snapshot?.overall?.band
    ),
    listening: getSkillScore(result, snapshot, "Listening"),
    reading: getSkillScore(result, snapshot, "Reading"),
    writing: getSkillScore(result, snapshot, "Writing"),
    speaking: getSkillScore(result, snapshot, "Speaking"),
    listeningRaw: getRawSectionScore(result, snapshot, "Listening"),
    readingRaw: getRawSectionScore(result, snapshot, "Reading"),
    raw: item,
  };
};

// ---------- answer review (Listening / Reading) ----------

const looksLikeQuestion = (item) =>
  Boolean(item) &&
  typeof item === "object" &&
  !Array.isArray(item) &&
  !(item.questions || item.items || item.parts) &&
  ("studentAnswer" in item ||
    "correctAnswers" in item ||
    "questionNumber" in item ||
    "isCorrect" in item);

// Always returns a list of "sections", each holding questions.
export const getQuestionSections = (review) => {
  const source = review?.sections || review?.review || review;

  if (Array.isArray(source)) {
    // A flat list of questions is wrapped into one section.
    return source.some(looksLikeQuestion) ? [{ questions: source }] : source;
  }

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

export const getSectionQuestions = (section) => {
  if (Array.isArray(section?.parts)) {
    const fromParts = section.parts.flatMap((part) => {
      const list = part?.questions || part?.items || part?.answers || [];
      return Array.isArray(list) ? list : [];
    });

    if (fromParts.length) return fromParts;
  }

  const list = section?.questions || section?.items || section?.answers || [];

  return Array.isArray(list) ? list : [];
};

export const getStudentAnswer = (question) => {
  const answer =
    question?.studentAnswer ?? question?.submittedAnswer ?? question?.answer ?? null;

  // { value: "x" } -> "x"
  if (
    answer &&
    typeof answer === "object" &&
    !Array.isArray(answer) &&
    "value" in answer &&
    Object.keys(answer).length === 1
  ) {
    return answer.value ?? null;
  }

  return answer;
};

export const getCorrectAnswers = (question) => {
  const answers =
    question?.correctAnswers ??
    question?.acceptedAnswers ??
    question?.answerKey?.acceptedAnswers ??
    question?.correctAnswer;

  if (answers === undefined || answers === null) return [];
  return Array.isArray(answers) ? answers : [answers];
};

// "correct" | "incorrect" | "unanswered" | "pending"
export const getAnswerStatus = (question) => {
  const answer = getStudentAnswer(question);

  const empty =
    answer === null ||
    answer === undefined ||
    answer === "" ||
    (Array.isArray(answer) && answer.length === 0);

  if (empty) return "unanswered";
  if (question?.isCorrect === true) return "correct";
  if (question?.isCorrect === false) return "incorrect";

  const label = String(question?.status ?? question?.result ?? "").toUpperCase();

  if (label === "CORRECT") return "correct";
  if (label === "INCORRECT" || label === "WRONG") return "incorrect";

  return "pending";
};

export function buildReviewIndex(review) {
  const items = [];
  const byId = {};
  const byNumber = {};

  getQuestionSections(review).forEach((section, sectionIndex) => {
    getSectionQuestions(section).forEach((question, questionIndex) => {
      const number = Number(question?.questionNumber) || questionIndex + 1;
      const id = question?.id ?? question?.questionId;

      items.push({
        question,
        number,
        id,
        key: `${sectionIndex}-${number}-${questionIndex}`,
        status: getAnswerStatus(question),
      });

      if (id !== undefined && id !== null) byId[String(id)] = question;
      if (byNumber[number] === undefined) byNumber[number] = question;
    });
  });

  return {
    items,
    byId,
    byNumber,
    total: items.length,
    correct: items.filter((item) => item.status === "correct").length,
  };
}

// ---------- finding answers inside a passage ----------

const NON_PASSAGE_ANSWERS = new Set([
  "true", "false", "not given", "yes", "no", "t", "f", "ng", "y", "n",
]);

const toText = (v) =>
  typeof v === "string" || typeof v === "number" ? String(v).trim() : "";

// items: [{ question, key, number }]  (question = the REVIEW question)
// Returns [{ start, end, key, number, status }] sorted by position.
export function findAnswerSpans(passage, items) {
  if (!passage || typeof passage !== "string" || !Array.isArray(items)) return [];

  const spans = [];
  const overlaps = (s, e) => spans.some((x) => s < x.end && e > x.start);

  const locate = (needle) => {
    if (!needle || needle.length < 3) return null;
    if (NON_PASSAGE_ANSWERS.has(needle.toLowerCase())) return null;

    let regex;

    try {
      regex = new RegExp(
        `(?<![A-Za-z0-9])${escapeRegex(needle).replace(/\s+/g, "\\s+")}(?![A-Za-z0-9])`,
        "gi"
      );
    } catch {
      return null;
    }

    let match;

    while ((match = regex.exec(passage))) {
      const start = match.index;
      const end = start + match[0].length;

      if (!overlaps(start, end)) return { start, end };
      if (match.index === regex.lastIndex) regex.lastIndex += 1;
    }

    return null;
  };

  items.forEach(({ question, key, number }) => {
    if (!question) return;

    const status = getAnswerStatus(question);

    const evidence = [
      question?.evidence,
      question?.answerLocation,
      question?.answerKey?.evidence,
      question?.answerKey?.locator,
      question?.locator,
    ]
      .map(toText)
      .filter(Boolean);

    const answers = getCorrectAnswers(question).map(toText).filter(Boolean);

    for (const needle of [...evidence, ...answers]) {
      const hit = locate(needle);

      if (hit) {
        spans.push({ ...hit, key, number, status });
        return;
      }
    }
  });

  return spans.sort((a, b) => a.start - b.start);
}

// ---------- AI feedback (Writing / Speaking) ----------

const parseJson = (value) => {
  if (value && typeof value === "object") return value;
  if (typeof value !== "string") return null;

  const text = value
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/, "")
    .trim();

  if (!text.startsWith("{")) return null;

  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

const plain = (v) => cleanText(v);

const toList = (v) => {
  if (Array.isArray(v)) return v.map(plain).filter(Boolean);

  if (typeof v === "string" && v) {
    const text = stripFence(v);

    if (text.startsWith("[")) {
      try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) return parsed.map(plain).filter(Boolean);
      } catch {
        // Treat as one item.
      }
    }

    const cleaned = cleanText(v);
    return cleaned ? [cleaned] : [];
  }

  return [];
};

const BAND_FIELDS = [
  ["Task Achievement", "taskAchievementBand"],
  ["Task Response", "taskResponseBand"],
  ["Coherence and Cohesion", "coherenceBand"],
  ["Fluency and Coherence", "fluencyBand"],
  ["Lexical Resource", "lexicalBand"],
  ["Grammatical Range and Accuracy", "grammarBand"],
  ["Pronunciation", "pronunciationBand"],
];

const getCriterionAverage = (criteria) => {
  if (!criteria || typeof criteria !== "object") return null;

  const bands = Object.values(criteria)
    .filter((item) => item?.band != null && item.band !== "")
    .map((item) => Number(item.band))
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

const normalizeCriteria = (data) => {
  const raw = data.criteria || data.criteriaScores;

  if (Array.isArray(raw)) {
    return raw.map((i) => [
      i?.name || i?.criterion || "Criterion",
      { band: i?.band ?? i?.score, feedback: plain(i?.feedback || i?.comment) },
    ]);
  }

  if (raw && typeof raw === "object") {
    return Object.entries(raw).map(([name, v]) =>
      v && typeof v === "object"
        ? [name, { band: v.band ?? v.score, feedback: plain(v.feedback || v.comment) }]
        : [name, { band: v }]
    );
  }

  // Persisted Speaking feedback has named text fields and separate band fields.
  if (data.pronunciationStatus || data.fluencyBand != null) {
    return [
      ["Fluency and Coherence", "fluencyBand", "fluencyAndCoherence"],
      ["Lexical Resource", "lexicalBand", "lexicalResource"],
      ["Grammatical Range and Accuracy", "grammarBand", "grammaticalRangeAndAccuracy"],
      ["Pronunciation", "pronunciationBand", "pronunciation"],
    ].map(([name, field, text]) => [name, {
      band: data[field] ?? null,
      feedback: plain(data[text] || data[field.replace("Band", "Feedback")]),
    }]);
  }

  return BAND_FIELDS.filter(([, f]) => data[f] != null).map(([name, f]) => [
    name,
    { band: data[f], feedback: plain(data[f.replace("Band", "Feedback")]) },
  ]);
};

const normalizeEvaluation = (evaluation, submission) => {
  const fb = parseJson(evaluation?.feedback);
  const data = { ...(evaluation || {}), ...(fb || {}) };
  const criteria = normalizeCriteria(data);

  const names = criteria.map(([n]) => String(n).toLowerCase()).join(" ");
  const part = data.partNumber ?? submission?.partNumber;
  const isSpeaking = /fluency|pronunciation/.test(names) || part != null;

  const overall = data.overallBand == null || data.overallBand === ""
    ? null : Number(data.overallBand);
  const band = overall !== null && Number.isFinite(overall) && overall >= 0 && overall <= 9
    ? overall
    : isSpeaking ? null : getCriterionAverage(Object.fromEntries(criteria));

  const summary = fb
    ? plain(data.summary || data.overallFeedback)
    : typeof evaluation?.feedback === "string"
      ? plain(evaluation.feedback)
      : plain(data.summary || data.overallFeedback);

  return {
    isSpeaking,
    pronunciationStatus: data.pronunciationStatus,
    criteria,
    band,
    summary,
    task: data.taskNumber ?? submission?.taskNumber,
    part,
    official: data.isOfficialIELTSResult === true,
    audioUrl:
      submission?.audioUrl ||
      submission?.recordingUrl ||
      submission?.audio?.url ||
      data.audioUrl ||
      "",
    original: plain(
      isSpeaking
        ? submission?.transcript || data.transcript || ""
        : submission?.responseText || data.responseText || data.originalResponse || ""
    ),
    improved: plain(data.improvedResponse || data.improvedResponseText || data.improvedAnswer),
    strengths: toList(data.strengths),
    improvements: [...new Set([...toList(data.improvements), ...toList(data.practiceTips)])],
    corrections: Array.isArray(data.sentenceCorrections)
      ? data.sentenceCorrections.map((item) => ({
          ...item,
          original: plain(item?.original),
          corrected: plain(item?.corrected),
          explanation: plain(item?.explanation),
        }))
      : [],
    imageDescription: plain(data.imageDescription || data.visualDescription),
    vocabularyLevel: plain(data.vocabularyLevel || data.cefrLevel || ""),
  };
};

const collectItems = (feedback, section) => {
  if (!feedback || typeof feedback !== "object") return [];

  const key = section.toLowerCase();
  const out = [];

  const pick = (s) =>
    (s?.evaluations || []).find((e) => e?.isFinal) ||
    s?.evaluations?.[0] ||
    s?.evaluation ||
    (s?.criteria || s?.feedback ? s : null);

  const add = (list) => list.forEach((s) => out.push({ submission: s, evaluation: pick(s) }));

  const direct = feedback[key] ?? feedback[`${key}Submissions`] ?? feedback[`${key}Feedback`];

  if (Array.isArray(direct)) add(direct);
  else if (Array.isArray(direct?.submissions)) add(direct.submissions);
  else if (direct && typeof direct === "object") {
    out.push({
      submission: direct.submission || null,
      evaluation: direct.evaluation || direct,
    });
  }

  if (!out.length && Array.isArray(feedback.submissions)) {
    add(
      feedback.submissions.filter((s) => {
        const tag = String(s?.section || s?.module || s?.skill || s?.type || "").toUpperCase();
        if (tag) return tag.includes(section.toUpperCase());
        return section === "Writing"
          ? s?.taskNumber != null || s?.responseText
          : s?.partNumber != null || s?.transcript || s?.audioUrl;
      })
    );
  }

  if (!out.length) {
    const single = feedback.evaluation || feedback.data || feedback;

    if (
      single?.criteria ||
      single?.strengths ||
      single?.improvements ||
      single?.improvedResponse ||
      single?.sentenceCorrections
    ) {
      out.push({ submission: feedback.submission || null, evaluation: single, direct: true });
    }
  }

  return out;
};

export const buildFeedbackItems = (feedback, section) =>
  collectItems(feedback, section)
    .map((item) => ({
      ...item,
      data: item.evaluation ? normalizeEvaluation(item.evaluation, item.submission) : null,
    }))
    .filter((item) => !item.direct || item.data?.isSpeaking === (section === "Speaking"));

export const getFeedbackSectionBand = (items, section) => {
  if (section === "Speaking" && items.some(item => item?.data?.band == null)) return null;
  const scored = items
    .filter((item) => item?.data?.band != null && item.data.band !== "" &&
      Number.isFinite(Number(item.data.band)) && Number(item.data.band) >= 0 && Number(item.data.band) <= 9)
    .map((item) => ({ task: Number(item?.data?.task), band: Number(item.data.band) }));

  if (!scored.length) return null;

  let total = 0;
  let weight = 0;

  scored.forEach(({ task, band }) => {
    const itemWeight = section === "Writing" && task === 2 ? 2 : 1;
    total += band * itemWeight;
    weight += itemWeight;
  });

  return Math.round((total / weight) * 2) / 2;
};

export const getSpeakingTestBand = (items) => {
  const scoredAnswers = items.filter((item) => item?.evaluation?.status === "COMPLETED" && item?.data?.band != null);
  if (!scoredAnswers.length || scoredAnswers.length !== items.length) return null;
  return getFeedbackSectionBand(scoredAnswers, "Speaking");
};

const getOverallBand = (bands) => {
  if (!bands.length || bands.some((band) => !Number.isFinite(Number(band)) || Number(band) <= 0)) {
    return null;
  }

  return Math.round((bands.reduce((sum, band) => sum + Number(band), 0) / bands.length) * 2) / 2;
};

// ---------- text statistics ----------

const STOP_WORDS = new Set([
  "about", "after", "again", "also", "because", "before", "between", "could",
  "during", "their", "there", "these", "they", "this", "those", "through",
  "were", "what", "when", "where", "which", "while", "with", "would", "chart",
  "table", "graph", "shows", "think", "really",
]);

// [[word, count], ...] for words used 3+ times
export const findRepeatedWords = (text) => {
  const counts = {};

  String(text || "")
    .toLowerCase()
    .match(/[a-z']+/g)
    ?.forEach((w) => {
      if (w.length < 5 || STOP_WORDS.has(w)) return;
      counts[w] = (counts[w] || 0) + 1;
    });

  return Object.entries(counts)
    .filter(([, c]) => c >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
};

// ---------- evaluation status ----------

const getStatusEntries = (status) => {
  const sections = status?.sections || status?.evaluationStatus || status?.statuses || {};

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

// ------------------------------------------------------------------
// HOOK
// ------------------------------------------------------------------
//
// usePracticeResult({ attemptId, enabled, skills })
//   enabled - start loading (set to true once the attempt is submitted)
//   skills  - ["Listening"] / ["Writing"] ... the modules this practice test has

export function usePracticeResult({ attemptId, enabled, skills = [] }) {
  const [test, setTest] = useState(null);
  const [review, setReview] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [status, setStatus] = useState(null);

  const [initialDone, setInitialDone] = useState(false);
  const [finalizing, setFinalizing] = useState(false);

  const [resultError, setResultError] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [feedbackError, setFeedbackError] = useState("");
  const [statusError, setStatusError] = useState("");

  const [reloadKey, setReloadKey] = useState(0);

  const activeRef = useRef(null);
  const sawPendingRef = useRef(false);
  const refreshedRef = useRef(false);

  useEffect(() => {
    activeRef.current = attemptId;

    return () => {
      activeRef.current = null;
    };
  }, [attemptId]);

  // ---------- initial load ----------
  useEffect(() => {
    if (!enabled || !attemptId) return;

    sawPendingRef.current = false;
    refreshedRef.current = false;

    setInitialDone(false);
    setFinalizing(false);
    setResultError("");
    setReviewError("");
    setFeedbackError("");
    setStatusError("");

    Promise.allSettled([
      resultService.getResultByAttemptId(attemptId),
      resultService.getAttemptReview(attemptId),
      resultService.getAttemptFeedback(attemptId),
      resultService.getAttemptStatus(attemptId),
    ]).then(([resultRes, reviewRes, feedbackRes, statusRes]) => {
      if (activeRef.current !== attemptId) return;

      if (resultRes.status === "fulfilled") {
        setTest(normalizeResult(unwrap(resultRes.value)));
      } else {
        setResultError(getErrorMessage(resultRes.reason, "Unable to load your result."));
      }

      if (reviewRes.status === "fulfilled") {
        setReview(unwrap(reviewRes.value));
      } else {
        setReviewError(getErrorMessage(reviewRes.reason, "Unable to load the answer review."));
      }

      if (feedbackRes.status === "fulfilled") {
        setFeedback(unwrap(feedbackRes.value));
      } else {
        setFeedbackError(getErrorMessage(feedbackRes.reason, "Unable to load AI feedback."));
      }

      if (statusRes.status === "fulfilled") {
        setStatus(unwrap(statusRes.value));
      } else {
        setStatusError(getErrorMessage(statusRes.reason, "Unable to load evaluation status."));
      }

      setInitialDone(true);
    });
  }, [enabled, attemptId, reloadKey]);

  // ---------- poll while the AI is still evaluating ----------
  const feedbackOutOfSync = ["writing", "speaking"].some((section) => {
    if (String(status?.sections?.[section]).toUpperCase() !== "COMPLETED") return false;
    const submissions = feedback?.[section]?.submissions;
    return !Array.isArray(submissions) || !submissions.length || submissions.some((submission) => {
      const evaluations = submission.evaluations || [];
      const selected = evaluations.find((evaluation) => evaluation.isFinal) || evaluations[0];
      return String(selected?.status).toUpperCase() !== "COMPLETED";
    });
  });
  const pending = Boolean(status) && (hasPendingEvaluation(status) || feedbackOutOfSync);

  useEffect(() => {
    if (!enabled || !attemptId || !pending) return undefined;

    sawPendingRef.current = true;

    const timer = setTimeout(async () => {
      const [statusResponse, feedbackResponse] = await Promise.allSettled([
        resultService.getAttemptStatus(attemptId),
        resultService.getAttemptFeedback(attemptId),
      ]);
      if (activeRef.current !== attemptId) return;
      if (feedbackResponse.status === "fulfilled") {
        setFeedback(unwrap(feedbackResponse.value));
        setFeedbackError("");
      } else {
        setFeedbackError(getErrorMessage(feedbackResponse.reason, "Unable to refresh AI feedback."));
      }
      if (statusResponse.status === "fulfilled") {
        setStatusError("");
        setStatus(unwrap(statusResponse.value));
      } else {
        setStatusError(getErrorMessage(statusResponse.reason, "Unable to refresh evaluation status."));
        setStatus((current) => (current ? { ...current } : current));
      }
    }, 5000);

    return () => clearTimeout(timer);
  }, [enabled, attemptId, status, pending]);

  // ---------- reload result + feedback once the AI has finished ----------
  useEffect(() => {
    if (!enabled || !attemptId || !status || pending) return;
    if (!sawPendingRef.current || refreshedRef.current) return;

    refreshedRef.current = true;
    setFinalizing(true);

    Promise.allSettled([
      resultService.getResultByAttemptId(attemptId),
      resultService.getAttemptFeedback(attemptId),
      resultService.getAttemptReview(attemptId),
    ]).then(([resultRes, feedbackRes, reviewRes]) => {
      if (activeRef.current !== attemptId) return;

      if (resultRes.status === "fulfilled") setTest(normalizeResult(unwrap(resultRes.value)));
      if (feedbackRes.status === "fulfilled") setFeedback(unwrap(feedbackRes.value));
      if (reviewRes.status === "fulfilled") setReview(unwrap(reviewRes.value));

      setFinalizing(false);
    });
  }, [enabled, attemptId, status, pending]);

  const reload = useCallback(() => setReloadKey((value) => value + 1), []);

  // ---------- derived values ----------
  const taken = skills.length ? skills : SKILL_NAMES;

  const reviewIndex = useMemo(() => buildReviewIndex(review), [review]);
  const writingItems = useMemo(() => buildFeedbackItems(feedback, "Writing"), [feedback]);
  const speakingItems = useMemo(() => buildFeedbackItems(feedback, "Speaking"), [feedback]);
  const speakingOverallBand = getSpeakingTestBand(speakingItems);

  const isSectionDone = (section, items) => {
    const sectionStatus = String(status?.sections?.[section.toLowerCase()] || "").toUpperCase();

    if (sectionStatus === "COMPLETED") return true;

    return (
      items.length > 0 &&
      items.every((item) => String(item?.evaluation?.status || "").toUpperCase() === "COMPLETED")
    );
  };

  const positive = (value) => (Number(value) > 0 ? Number(value) : null);

  const bands = {
    listening: positive(test?.listening),
    reading: positive(test?.reading),
    writing:
      positive(test?.writing) ??
      (isSectionDone("Writing", writingItems)
        ? getFeedbackSectionBand(writingItems, "Writing")
        : null),
    speaking:
      positive(test?.speaking) ??
      (isSectionDone("Speaking", speakingItems)
        ? getFeedbackSectionBand(speakingItems, "Speaking")
        : null),
  };

  let mainBand = null;

  if (taken.length === 1) {
    mainBand = bands[taken[0].toLowerCase()];
  } else if (Number(test?.band) > 0) {
    mainBand = Number(test.band);
  } else {
    mainBand = getOverallBand(taken.map((skill) => bands[skill.toLowerCase()]));
  }

  const aiSkills = taken.filter((skill) => skill === "Writing" || skill === "Speaking");
  const aiMissing = aiSkills.some((skill) => bands[skill.toLowerCase()] == null);
  const statusPending = pending;

  const loading = Boolean(enabled) && !initialDone;

  // True while the AI is still working on Writing / Speaking.
  const aiWaiting =
    Boolean(enabled) &&
    aiMissing &&
    (!initialDone || statusPending || finalizing);

  return {
    enabled,
    loading,
    error: resultError,
    test,
    bands,
    mainBand,
    rawScores: { listening: test?.listeningRaw || null, reading: test?.readingRaw || null },
    aiSkills,
    aiWaiting,
    aiMissing,
    review,
    reviewIndex,
    reviewLoading: loading,
    reviewError,
    feedback,
    feedbackLoading: loading,
    feedbackError,
    writingItems,
    speakingItems,
    speakingOverallBand,
    status,
    statusError,
    reload,
  };
}
