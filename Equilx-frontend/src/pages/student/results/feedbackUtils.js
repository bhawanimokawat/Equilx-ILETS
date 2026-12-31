import { getCriterionAverage } from "./resultHelpers.js";

export const parseJson = (value) => {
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

export const plain = (v) =>
  typeof v === "string"
    ? v
    : v && typeof v === "object"
      ? Object.values(v).filter((x) => typeof x === "string").join(" — ")
      : String(v ?? "");

export const toList = (v) =>
  Array.isArray(v) ? v.map(plain).filter(Boolean) : typeof v === "string" && v ? [v] : [];

export const countWords = (text) => String(text || "").trim().split(/\s+/).filter(Boolean).length;

export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const BAND_FIELDS = [
  ["Task Achievement", "taskAchievementBand"],
  ["Task Response", "taskResponseBand"],
  ["Coherence and Cohesion", "coherenceBand"],
  ["Fluency and Coherence", "fluencyBand"],
  ["Lexical Resource", "lexicalBand"],
  ["Grammatical Range and Accuracy", "grammarBand"],
  ["Pronunciation", "pronunciationBand"],
];

export const normalizeCriteria = (data) => {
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

  return BAND_FIELDS.filter(([, f]) => data[f] != null).map(([name, f]) => [
    name,
    { band: data[f], feedback: plain(data[f.replace("Band", "Feedback")]) },
  ]);
};

export const normalizeEvaluation = (evaluation, submission) => {
  const fb = parseJson(evaluation?.feedback);
  const data = { ...(evaluation || {}), ...(fb || {}) };
  const criteria = normalizeCriteria(data);

  const names = criteria.map(([n]) => n.toLowerCase()).join(" ");
  const part = data.partNumber ?? submission?.partNumber;
  const isSpeaking = /fluency|pronunciation/.test(names) || part != null;

  const overall = Number(data.overallBand);
  const band =
    Number.isFinite(overall) && overall > 0
      ? overall
      : getCriterionAverage(Object.fromEntries(criteria));

  const summary = fb
    ? plain(data.summary || data.overallFeedback)
    : typeof evaluation?.feedback === "string"
      ? evaluation.feedback
      : plain(data.summary || data.overallFeedback);

  return {
    isSpeaking,
    criteria,
    band,
    summary,
    task: data.taskNumber ?? submission?.taskNumber,
    part,
    official: data.isOfficialIELTSResult === true,
    question: submission?.question || submission?.prompt || data.question || "",
    audioUrl:
      submission?.audioUrl ||
      submission?.recordingUrl ||
      submission?.audio?.url ||
      data.audioUrl ||
      "",
    original: isSpeaking
      ? submission?.transcript || data.transcript || ""
      : submission?.responseText || data.responseText || data.originalResponse || "",
    improved: plain(data.improvedResponse || data.improvedResponseText || data.improvedAnswer),
    strengths: toList(data.strengths),
    improvements: toList(data.improvements),
    corrections: Array.isArray(data.sentenceCorrections) ? data.sentenceCorrections : [],
    imageDescription: plain(data.imageDescription || data.visualDescription),
  };
};

// Finds the evaluations for "Writing" or "Speaking" in whatever shape the API returns.
export const collectItems = (feedback, section) => {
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

  // A single evaluation object at the top level.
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

// Writing / Speaking items with their normalised evaluation, filtered to the right section.
export const buildFeedbackItems = (feedback, section) =>
  collectItems(feedback, section)
    .map((item) => ({
      ...item,
      data: item.evaluation ? normalizeEvaluation(item.evaluation, item.submission) : null,
    }))
    // A single top-level evaluation belongs to Writing or Speaking, not both.
    .filter((item) => !item.direct || item.data?.isSpeaking === (section === "Speaking"));

export const STOP_WORDS = new Set([
  "about", "after", "again", "also", "because", "before", "between", "could",
  "during", "their", "there", "these", "they", "this", "those", "through",
  "were", "what", "when", "where", "which", "while", "with", "would", "chart",
  "table", "graph", "shows", "think", "really",
]);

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

export const FILLER_REGEX = /(?<![A-Za-z])(um+|uh+|er+|erm|you know|i mean)(?![A-Za-z])/gi;

export const getBandTone = (value) => {
  const band = Number(value);

  if (!Number.isFinite(band) || band <= 0) {
    return { label: "Not scored", text: "text-[#716A7B] dark:text-[#C6C0CD]", chip: "bg-[#F4F3F7] dark:bg-[#292530]", bar: "#898394" };
  }
  if (band >= 7) {
    return { label: "Strong", text: "text-[#008A60] dark:text-[#7FE0BC]", chip: "bg-[#DDF8EE] dark:bg-[#183A31]", bar: "#00A879" };
  }
  if (band >= 6) {
    return { label: "Good", text: "text-[#2466C2] dark:text-[#8DB8FF]", chip: "bg-[#E5F0FF] dark:bg-[#1F2D44]", bar: "#2784FF" };
  }
  if (band >= 5) {
    return { label: "Needs work", text: "text-[#B7791F] dark:text-[#F2C27A]", chip: "bg-[#FFF4E5] dark:bg-[#443323]", bar: "#E9A23B" };
  }
  return { label: "Priority", text: "text-[#E11D48] dark:text-[#FF9BAF]", chip: "bg-[#FFE8EE] dark:bg-[#4A2230]", bar: "#FF456C" };
};

// =====================================================
// HIGHLIGHT HELPERS
// =====================================================

// Wraps every phrase in `marks` ({ text, className }) found inside `text`.
