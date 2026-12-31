import QuestionDiagram from "../../components/common/QuestionDiagram.jsx";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useNavigate } from "react-router-dom";

import {
  ArrowRight,
  Headphones,
  BookOpen,
  PenLine,
  Mic,
  Target,
  CheckCircle2,
  AlertCircle,
  BarChart3,
  Activity,
  X,
  Check,
  Minus,
  FileText,
  Loader2,
  MessageSquareText,
  ClipboardCheck,
  Lightbulb,
  Sparkles,
  ChevronDown,
  Crosshair,
} from "lucide-react";

import progressService from "../../services/student/resultService";

// =====================================================
// CONSTANTS (exported, MyProgressPage uses them too)
// =====================================================

export const DEFAULT_TARGET = 7.5;
export const BRAND = "#FF456C";

export const SKILLS = [
  { name: "Listening", icon: Headphones, color: "#FF456C", bg: "bg-[#FFF0F3] dark:bg-[#38202B]" },
  { name: "Reading", icon: BookOpen, color: "#873BFA", bg: "bg-[#F4ECFF] dark:bg-[#2E2342]" },
  { name: "Writing", icon: PenLine, color: "#2784FF", bg: "bg-[#EAF3FF] dark:bg-[#1F2D44]" },
  { name: "Speaking", icon: Mic, color: "#00A879", bg: "bg-[#E5F9F1] dark:bg-[#183A31]" },
];

const SKILL_NAMES = SKILLS.map((s) => s.name);

export const TEXT_MAIN = "text-[#252333] dark:text-white";
export const TEXT_MUTED = "text-[#898394] dark:text-[#AAA5B4]";
export const TEXT_SOFT = "text-[#716A7B] dark:text-[#C6C0CD]";
export const BORDER = "border-[#E8EAF0] dark:border-[#393440]";
export const SURFACE = "bg-[#F8F7FA] dark:bg-[#292530]";

// Black and white palette used inside the result modal.
const INK = "text-black dark:text-white";
const MUTE = "text-neutral-500 dark:text-neutral-400";
const SOFT = "text-neutral-700 dark:text-neutral-300";
const LINE = "border-neutral-200 dark:border-neutral-800";
const PANEL = "bg-neutral-50 dark:bg-neutral-900";
const SOLID = "bg-black text-white dark:bg-white dark:text-black";
const NAVY = INK;
const ENG_TEXT = "text-neutral-800 dark:text-neutral-200";

// The one and only highlight colour.
const HL = "bg-yellow-200 text-black dark:bg-yellow-300 dark:text-black";

// =====================================================
// HELPERS
// =====================================================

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

const getOverallScore = (result, snapshot) =>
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

const formatStatus = (status) => String(status || "UNKNOWN").replaceAll("_", " ");

const getStatusStyle = (status, mono = false) => {
  const value = String(status || "").toUpperCase();

  if (mono) {
    if (["COMPLETED", "SUBMITTED", "AUTO_SUBMITTED", "APPROVED", "SUCCESS"].includes(value)) {
      return SOLID;
    }

    if (["FAILED", "REJECTED", "ERROR"].includes(value)) {
      return "border border-black text-black dark:border-white dark:text-white";
    }

    if (["PROCESSING", "PENDING", "NEEDS_REVIEW", "IN_PROGRESS"].includes(value)) {
      return "bg-neutral-200 text-black dark:bg-neutral-800 dark:text-white";
    }

    return "bg-neutral-100 text-neutral-600 dark:bg-neutral-900 dark:text-neutral-400";
  }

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

// ---------- text cleaning ----------
// The API sometimes returns text wrapped in JSON ({ "summary": "..." }) or with
// escaped line breaks ("\\n"). These helpers turn that into plain readable text.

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

function cleanText(value) {
  if (value === null || value === undefined) return "";
  if (typeof value !== "string") return flattenValue(value);

  let text = stripFence(value);

  // Valid JSON text: keep only the readable values.
  if (/^[[{]/.test(text)) {
    try {
      return flattenValue(JSON.parse(text));
    } catch {
      // Not valid JSON, fall through to the manual clean-up.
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

const displayAnswer = (value) => {
  if (value === null || value === undefined || value === "") return "Not answered";
  if (Array.isArray(value)) return value.map(displayAnswer).join(", ");

  if (typeof value === "object") {
    return Object.entries(value)
      .map(([key, item]) => `${key}: ${displayAnswer(item)}`)
      .join(", ");
  }

  return cleanText(String(value));
};

const getQuestionSections = (review) => {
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

const getSectionQuestions = (section) =>
  section?.questions || section?.items || section?.answers || [];

const getStudentAnswer = (question) =>
  question?.studentAnswer ?? question?.submittedAnswer ?? question?.answer ?? null;

const getCorrectAnswers = (question) => {
  const answers =
    question?.correctAnswers ??
    question?.acceptedAnswers ??
    question?.answerKey?.acceptedAnswers;

  if (answers === undefined || answers === null) return [];
  return Array.isArray(answers) ? answers : [answers];
};

const getQuestionStatus = (question) => {
  const answer = getStudentAnswer(question);

  const empty =
    answer === null ||
    answer === undefined ||
    answer === "" ||
    (Array.isArray(answer) && answer.length === 0);

  if (empty) return "unanswered";
  if (question?.isCorrect === true) return "correct";
  if (question?.isCorrect === false) return "incorrect";
  return "pending";
};

const getStatusSections = (status) =>
  status?.sections || status?.evaluationStatus || status?.statuses || {};

const getStatusEntries = (status) => {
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

const hasPendingEvaluation = (status) => {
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

const getCriterionAverage = (criteria) => {
  if (!criteria || typeof criteria !== "object") return null;

  const bands = Object.values(criteria)
    .filter(item => item?.band != null && item.band !== '')
    .map((item) => Number(item.band))
    .filter((value) => Number.isFinite(value) && value >= 0 && value <= 9);

  if (!bands.length) return null;

  return Math.round((bands.reduce((sum, value) => sum + value, 0) / bands.length) * 2) / 2;
};

const getCriterionLabel = (label) => {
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

// Animated number (used for the big criterion scores)
function useCountUp(target, duration = 700) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    const end = Number(target);
    if (!Number.isFinite(end)) {
      setValue(0);
      return undefined;
    }

    let raf;
    const start = performance.now();

    const tick = (now) => {
      const p = Math.min((now - start) / duration, 1);
      setValue(end * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  return value;
}

// =====================================================
// SHARED UI (exported, MyProgressPage uses them too)
// The optional `mono` prop gives the black and white look used in the modal.
// =====================================================

export function Panel({ children, className = "" }) {
  return (
    <section
      className={`min-w-0 rounded-2xl border bg-white p-4 shadow-[0_2px_12px_rgba(20,20,40,0.04)] dark:bg-[#211e27] sm:p-5 ${BORDER} ${className}`}
    >
      {children}
    </section>
  );
}

export function SectionTitle({ title, subtitle, action, mono = false }) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className={`text-base font-extrabold ${mono ? INK : TEXT_MAIN}`}>{title}</h2>
        {subtitle && (
          <p className={`mt-1 text-xs leading-5 ${mono ? MUTE : TEXT_MUTED}`}>{subtitle}</p>
        )}
      </div>
      {action}
    </div>
  );
}

export function BandRing({ score = 0, size = 150, stroke = 11, label = "Current", mono = false }) {
  const radius = (100 - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(Math.max(score / 9, 0), 1);

  return (
    <div
      className={`relative shrink-0 ${mono ? INK : ""}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label}: IELTS band ${score} out of 9`}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={mono ? undefined : "#EEEDF2"}
          strokeWidth={stroke}
          className={mono ? "stroke-neutral-200 dark:stroke-neutral-800" : "dark:stroke-[#393440]"}
        />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={mono ? "currentColor" : BRAND}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${circumference * progress} ${circumference}`}
          className="transition-all duration-500"
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-3xl font-black tracking-tight ${mono ? INK : TEXT_MAIN}`}>
          {score > 0 ? Number(score).toFixed(1) : "—"}
        </span>
        <span className={`mt-0.5 text-[10px] ${mono ? MUTE : TEXT_MUTED}`}>{label}</span>
      </div>
    </div>
  );
}

export function BandBadge({ score }) {
  let style = "bg-[#FFF4E5] text-[#D97706] dark:bg-[#443323] dark:text-[#F2C27A]";

  if (score <= 0) {
    style = "bg-[#F4F3F7] text-[#898394] dark:bg-[#292530] dark:text-[#AAA5B4]";
  } else if (score >= 6.5) {
    style = "bg-[#DDF8EE] text-[#008A60] dark:bg-[#183A31] dark:text-[#7FE0BC]";
  } else if (score >= 6) {
    style = "bg-[#E5F0FF] text-[#2466C2] dark:bg-[#1F2D44] dark:text-[#8DB8FF]";
  } else if (score < 5.5) {
    style = "bg-[#FFE8EE] text-[#E11D48] dark:bg-[#4A2230] dark:text-[#FF9BAF]";
  }

  return (
    <span className={`inline-flex min-w-10 justify-center rounded-lg px-2 py-1 text-[11px] font-extrabold ${style}`}>
      {score > 0 ? Number(score).toFixed(1) : "—"}
    </span>
  );
}

export function StatusBadge({ status, mono = false }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-extrabold ${getStatusStyle(status, mono)}`}
    >
      {formatStatus(status)}
    </span>
  );
}

export function LoadingState({ text = "Loading...", mono = false }) {
  return (
    <div className="flex min-h-[160px] flex-col items-center justify-center gap-3">
      <Loader2 className={`animate-spin ${mono ? INK : "text-[#FF456C]"}`} size={28} />
      <p className={`text-xs font-semibold ${mono ? MUTE : TEXT_MUTED}`}>{text}</p>
    </div>
  );
}

export function EmptyState({ title, description, action, mono = false }) {
  return (
    <div className="flex min-h-[160px] flex-col items-center justify-center px-4 py-8 text-center">
      <span
        className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
          mono
            ? "bg-neutral-100 text-black dark:bg-neutral-900 dark:text-white"
            : "bg-[#FFF0F3] text-[#FF456C] dark:bg-[#38202B]"
        }`}
      >
        <FileText size={22} />
      </span>

      <h3 className={`mt-3 text-sm font-extrabold ${mono ? INK : TEXT_MAIN}`}>{title}</h3>

      <p className={`mt-1 max-w-sm text-xs leading-5 ${mono ? MUTE : TEXT_MUTED}`}>{description}</p>

      {action}
    </div>
  );
}

export function ErrorBox({ message, mono = false }) {
  return (
    <div
      className={`rounded-xl p-4 text-xs ${
        mono
          ? "border border-black text-black dark:border-white dark:text-white"
          : "bg-[#FFF0F3] text-[#C12B4C] dark:bg-[#38202B] dark:text-[#FF9BAF]"
      }`}
    >
      {message}
    </div>
  );
}

export function MetricCard({ label, value, icon: Icon, color, bg }) {
  return (
    <Panel className="flex items-center gap-3 !p-4">
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${bg}`}
        style={{ color }}
      >
        <Icon size={20} />
      </span>
      <div className="min-w-0">
        <p className="text-xl font-black leading-none">{value}</p>
        <p className={`mt-1 truncate text-[11px] ${TEXT_MUTED}`}>{label}</p>
      </div>
    </Panel>
  );
}

// Black and white versions used only inside the modal.
const MSectionTitle = (props) => <SectionTitle mono {...props} />;
const MLoading = (props) => <LoadingState mono {...props} />;
const MEmpty = (props) => <EmptyState mono {...props} />;
const MError = (props) => <ErrorBox mono {...props} />;
const MStatus = (props) => <StatusBadge mono {...props} />;

// =====================================================
// ANSWER REVIEW (Listening + Reading) with passage highlighting
// =====================================================

// Status is shown with shape and weight, not colour.
const ANSWER_STYLE = {
  correct: {
    label: "Correct",
    icon: Check,
    bar: "border-l-black dark:border-l-white",
    pill: "bg-black text-white dark:bg-white dark:text-black",
    chip: "border-black bg-black text-white dark:border-white dark:bg-white dark:text-black",
    badge: "bg-black text-white dark:bg-white dark:text-black",
  },
  incorrect: {
    label: "Incorrect",
    icon: X,
    bar: "border-l-neutral-400 dark:border-l-neutral-500",
    pill: "border border-black text-black dark:border-white dark:text-white",
    chip: "border-black bg-white text-black dark:border-white dark:bg-black dark:text-white",
    badge: "bg-black text-white dark:bg-white dark:text-black",
  },
  unanswered: {
    label: "Not answered",
    icon: Minus,
    bar: "border-l-neutral-300 dark:border-l-neutral-700",
    pill: "border border-dashed border-neutral-400 text-neutral-600 dark:text-neutral-400",
    chip: "border-dashed border-neutral-400 bg-white text-neutral-500 dark:bg-black dark:text-neutral-400",
    badge: "bg-neutral-500 text-white",
  },
  pending: {
    label: "Awaiting marking",
    icon: null,
    bar: "border-l-neutral-300 dark:border-l-neutral-700",
    pill: "bg-neutral-100 text-neutral-600 dark:bg-neutral-900 dark:text-neutral-400",
    chip: "border-neutral-300 bg-neutral-100 text-neutral-600 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-400",
    badge: "bg-neutral-500 text-white",
  },
};

// answers that can never be found word-for-word in a passage
const NON_PASSAGE_ANSWERS = new Set(["true", "false", "not given", "yes", "no", "t", "f", "ng", "y", "n"]);

const escapeRx = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const toText = (v) => (typeof v === "string" || typeof v === "number" ? String(v).trim() : "");

// Finds where each answer lives inside the passage. Prefers an explicit evidence field
// from the API, otherwise looks for the correct answer text itself.
function findAnswerSpans(passage, items) {
  if (!passage) return [];

  const spans = [];
  const overlaps = (s, e) => spans.some((x) => s < x.end && e > x.start);

  const locate = (needle) => {
    if (!needle || needle.length < 3) return null;
    if (NON_PASSAGE_ANSWERS.has(needle.toLowerCase())) return null;

    let regex;
    try {
      regex = new RegExp(`(?<![A-Za-z0-9])${escapeRx(needle).replace(/\s+/g, "\\s+")}(?![A-Za-z0-9])`, "gi");
    } catch {
      return null;
    }

    let m;
    while ((m = regex.exec(passage))) {
      const start = m.index;
      const end = start + m[0].length;
      if (!overlaps(start, end)) return { start, end };
      if (m.index === regex.lastIndex) regex.lastIndex += 1;
    }
    return null;
  };

  items.forEach(({ question, key, number }) => {
    const status = getQuestionStatus(question);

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
        spans.push({ ...hit, key, number, status, kind: "answer" });
        return;
      }
    }

    // wrong answers typed by the student that appear in the passage
    if (status === "incorrect") {
      const mine = toText(Array.isArray(getStudentAnswer(question)) ? getStudentAnswer(question)[0] : getStudentAnswer(question));
      const hit = locate(mine);
      if (hit) spans.push({ ...hit, key, number, status, kind: "wrong" });
    }
  });

  return spans.sort((a, b) => a.start - b.start);
}

function PassagePanel({ passage, title, items, activeKey, onPick }) {
  const boxRef = useRef(null);
  const spans = useMemo(() => findAnswerSpans(passage, items), [passage, items]);
  const located = spans.filter((s) => s.kind === "answer").length;

  // scroll the passage to the active answer
  useEffect(() => {
    if (!activeKey || !boxRef.current) return;
    const el = boxRef.current.querySelector(`[data-mark="${activeKey}"]`);
    if (!el) return;
    const box = boxRef.current;
    box.scrollTo({ top: Math.max(el.offsetTop - box.clientHeight / 3, 0), behavior: "smooth" });
  }, [activeKey]);

  const parts = [];
  let cursor = 0;

  spans.forEach((span, i) => {
    if (span.start < cursor) return;
    if (span.start > cursor) parts.push(<span key={`t${i}`}>{passage.slice(cursor, span.start)}</span>);

    const active = activeKey === span.key;
    const isAnswer = span.kind === "answer";

    parts.push(
      <mark
        key={`m${i}`}
        data-mark={span.key}
        onClick={() => onPick(span.key)}
        title={isAnswer ? `Answer to question ${span.number}` : `Your answer to question ${span.number}`}
        className={`cursor-pointer rounded px-1 py-0.5 font-bold transition ${HL} ${
          isAnswer ? "" : "underline decoration-wavy"
        } ${active ? "ring-2 ring-black ring-offset-1 dark:ring-white dark:ring-offset-black" : ""}`}
      >
        {passage.slice(span.start, span.end)}
        <sup className={`ml-1 rounded px-1 text-[9px] font-black ${SOLID}`}>
          {isAnswer ? `Q${span.number}` : `Your Q${span.number}`}
        </sup>
      </mark>
    );

    cursor = span.end;
  });

  if (cursor < passage.length) parts.push(<span key="end">{passage.slice(cursor)}</span>);

  return (
    <div className={`overflow-hidden rounded-xl border ${LINE}`}>
      <div className={`flex items-center justify-between gap-2 border-b px-4 py-2.5 ${LINE} ${PANEL}`}>
        <p className={`flex items-center gap-2 text-xs font-extrabold ${INK}`}>
          <BookOpen size={14} />
          {title || "Passage"}
        </p>
        <span className={`text-[10px] font-bold ${MUTE}`}>
          {located} answer{located === 1 ? "" : "s"} highlighted
        </span>
      </div>

      <div ref={boxRef} className="relative max-h-[65vh] overflow-y-auto p-4">
        <p className={`whitespace-pre-wrap text-[13px] leading-7 ${ENG_TEXT}`}>{parts}</p>
      </div>
    </div>
  );
}

function QuestionCard({ question, number, qKey, active, onActivate, hasPassage }) {
  const status = getQuestionStatus(question);
  const style = ANSWER_STYLE[status];
  const StatusIcon = style.icon;
  const correctAnswers = getCorrectAnswers(question);

  return (
    <div
      id={`review-${qKey}`}
      onClick={onActivate}
      className={`cursor-pointer rounded-xl border border-l-4 p-4 transition ${LINE} ${style.bar} ${
        active ? "bg-neutral-50 shadow-md ring-2 ring-black dark:bg-neutral-900 dark:ring-white" : "hover:shadow-sm"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={`text-xs font-extrabold ${INK}`}>Question {number}</p>
        <div className="flex items-center gap-2">
          {hasPassage && (
            <span className={`inline-flex items-center gap-1 text-[10px] font-bold ${active ? INK : MUTE}`}>
              <Crosshair size={11} />
              Find in passage
            </span>
          )}
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${style.pill}`}>
            {StatusIcon && <StatusIcon size={11} />}
            {style.label}
          </span>
        </div>
      </div>

      {question?.questionGroup?.title && (
        <p className={`mt-2 text-[11px] font-bold ${SOFT}`}>{cleanText(question.questionGroup.title)}</p>
      )}

      <p className={`mt-2 whitespace-pre-line text-xs leading-6 ${SOFT}`}>
        {cleanText(
          question?.content?.question ||
            question?.content?.text ||
            question?.content?.prompt ||
            (typeof question?.content === "string" ? question.content : "Question content")
        )}
      </p>

      <QuestionDiagram content={question?.content} />
      <QuestionDiagram content={question?.questionGroup?.instructions} />
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className={`rounded-lg p-3 ${PANEL}`}>
          <p className={`text-[10px] font-extrabold uppercase ${MUTE}`}>Your answer</p>
          <p className={`mt-1 whitespace-pre-line break-words text-xs font-semibold ${INK}`}>
            {displayAnswer(getStudentAnswer(question))}
          </p>
        </div>

        <div className={`rounded-lg border p-3 ${LINE}`}>
          <p className={`text-[10px] font-extrabold uppercase ${MUTE}`}>Correct answer</p>
          <p className={`mt-1 whitespace-pre-line break-words text-xs font-semibold ${INK}`}>
            {correctAnswers.length ? displayAnswer(correctAnswers) : "Not available"}
          </p>
        </div>
      </div>

      {question?.explanation && (
        <details className={`mt-3 rounded-lg border p-3 ${LINE}`} onClick={(e) => e.stopPropagation()}>
          <summary className={`flex cursor-pointer items-center gap-2 text-[11px] font-extrabold ${INK}`}>
            <MessageSquareText size={14} />
            Explanation
          </summary>
          <p className={`mt-2 whitespace-pre-wrap text-xs leading-5 ${SOFT}`}>
            {displayAnswer(question.explanation)}
          </p>
        </details>
      )}

      <p className={`mt-3 text-[11px] ${MUTE}`}>
        Marks: {question?.awardedMarks ?? "—"} / {question?.maximumMarks ?? question?.marks ?? "—"}
      </p>
    </div>
  );
}

function AnswerReview({ review, loading, error }) {
  const [filter, setFilter] = useState("all");
  const [activeKey, setActiveKey] = useState(null);

  const sections = useMemo(() => getQuestionSections(review), [review]);

  // flatten + group questions by passage so the passage sits beside its questions
  const model = useMemo(
    () =>
      sections.map((section, sIndex) => {
        const all = getSectionQuestions(section).map((question, qIndex) => {
          const number = question?.questionNumber || qIndex + 1;
          return { question, number, key: `${sIndex}-${number}-${qIndex}` };
        });

        const groups = [];
        const byPassage = new Map();

        all.forEach((item) => {
          const passage = item.question?.questionGroup?.passage
            ? displayAnswer(item.question.questionGroup.passage)
            : "";
          const title = item.question?.questionGroup?.passageTitle || item.question?.questionGroup?.title || "";

          if (!byPassage.has(passage)) {
            const group = { passage, title: passage ? cleanText(title) : "", items: [] };
            byPassage.set(passage, group);
            groups.push(group);
          }
          byPassage.get(passage).items.push(item);
        });

        return { section, sIndex, all, groups };
      }),
    [sections]
  );

  const counts = useMemo(() => {
    const result = { all: 0, correct: 0, incorrect: 0, unanswered: 0, pending: 0 };

    sections.forEach((section) => {
      getSectionQuestions(section).forEach((question) => {
        result.all += 1;
        result[getQuestionStatus(question)] += 1;
      });
    });

    return result;
  }, [sections]);

  const jumpTo = useCallback((key) => {
    setActiveKey(key);
    setFilter("all");
    setTimeout(() => {
      document.getElementById(`review-${key}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  }, []);

  if (loading) return <MLoading text="Loading answer review..." />;
  if (error) return <MError message={error} />;

  if (!sections.length || counts.all === 0) {
    return (
      <MEmpty
        title="No answer review available"
        description="Answer review appears here when the attempt has Listening or Reading questions."
      />
    );
  }

  const filters = [
    { id: "all", label: "All" },
    { id: "correct", label: "Correct" },
    { id: "incorrect", label: "Incorrect" },
    { id: "unanswered", label: "Not answered" },
  ];

  const accuracy = counts.all ? Math.round((counts.correct / counts.all) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* score strip */}
      <div className={`rounded-xl p-4 ${PANEL}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className={`text-sm font-black ${NAVY}`}>
            {counts.correct} / {counts.all} correct
            <span className={`ml-2 text-xs font-semibold ${MUTE}`}>{accuracy}% accuracy</span>
          </p>
          <p className={`text-[11px] ${MUTE}`}>
            Click a question to find its answer in the passage. Click a highlight to jump to its question.
          </p>
        </div>

        <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
          <div className="bg-black transition-all duration-500 dark:bg-white" style={{ width: `${(counts.correct / counts.all) * 100}%` }} />
          <div className="bg-neutral-400 transition-all duration-500" style={{ width: `${(counts.incorrect / counts.all) * 100}%` }} />
        </div>

        <div className={`mt-2 flex flex-wrap items-center gap-4 text-[10px] ${MUTE}`}>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-black dark:bg-white" /> Correct
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-neutral-400" /> Incorrect
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-neutral-200 dark:bg-neutral-800" /> Not answered
          </span>
        </div>
      </div>

      {/* question navigator */}
      <div>
        {model.map(({ section, sIndex, all }) => (
          <div key={sIndex} className="mb-3">
            <p className={`mb-2 text-[11px] font-extrabold ${MUTE}`}>
              {formatStatus(section?.section || section?.name || "Section")}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {all.map(({ question, number, key }) => {
                const style = ANSWER_STYLE[getQuestionStatus(question)];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => jumpTo(key)}
                    title={`Question ${number} · ${style.label}`}
                    className={`flex h-8 min-w-8 items-center justify-center rounded-lg border px-1.5 text-[11px] font-black transition hover:scale-105 ${style.chip} ${
                      activeKey === key ? "ring-2 ring-neutral-400 ring-offset-1 dark:ring-offset-black" : ""
                    }`}
                  >
                    {number}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* filters */}
      <div className="flex flex-wrap gap-2">
        {filters.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={`rounded-full border px-3 py-1.5 text-[11px] font-bold transition ${
              filter === item.id
                ? `border-black ${SOLID} dark:border-white`
                : `bg-white hover:border-black dark:bg-black dark:hover:border-white ${LINE} ${SOFT}`
            }`}
          >
            {item.label} ({counts[item.id]})
          </button>
        ))}
      </div>

      {model.map(({ section, sIndex, groups }) => (
        <div key={section?.section || section?.name || sIndex} className="space-y-6">
          <h3 className={`text-sm font-extrabold ${NAVY}`}>
            {formatStatus(section?.section || section?.name || "Section")}
          </h3>

          {groups.map((group, gIndex) => {
            const visible = group.items.filter(
              ({ question }) => filter === "all" || getQuestionStatus(question) === filter
            );

            if (!visible.length) return null;

            const cards = (
              <div className="space-y-3">
                {visible.map(({ question, number, key }) => (
                  <QuestionCard
                    key={key}
                    question={question}
                    number={number}
                    qKey={key}
                    active={activeKey === key}
                    hasPassage={Boolean(group.passage)}
                    onActivate={() => setActiveKey(key)}
                  />
                ))}
              </div>
            );

            if (!group.passage) return <div key={gIndex}>{cards}</div>;

            return (
              <div key={gIndex} className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="lg:sticky lg:top-0 lg:self-start">
                  <PassagePanel
                    passage={group.passage}
                    title={group.title}
                    items={group.items}
                    activeKey={activeKey}
                    onPick={jumpTo}
                  />
                </div>
                {cards}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

// =====================================================
// AI FEEDBACK HELPERS (writing + speaking)
// =====================================================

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

// Any value (string, JSON string, object, array) -> clean readable text.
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
        // Not a JSON list, treat it as one item.
      }
    }

    const cleaned = cleanText(v);
    return cleaned ? [cleaned] : [];
  }

  return [];
};

const countWords = (text) => String(text || "").trim().split(/\s+/).filter(Boolean).length;

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const BAND_FIELDS = [
  ["Task Achievement", "taskAchievementBand"],
  ["Task Response", "taskResponseBand"],
  ["Coherence and Cohesion", "coherenceBand"],
  ["Fluency and Coherence", "fluencyBand"],
  ["Lexical Resource", "lexicalBand"],
  ["Grammatical Range and Accuracy", "grammarBand"],
  ["Pronunciation", "pronunciationBand"],
];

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

  const names = criteria.map(([n]) => n.toLowerCase()).join(" ");
  const part = data.partNumber ?? submission?.partNumber;
  const isSpeaking = /fluency|pronunciation/.test(names) || part != null;

  const overall = data.overallBand == null || data.overallBand === "" ? null : Number(data.overallBand);
  const band = overall !== null && Number.isFinite(overall) && overall >= 0 && overall <= 9
    ? overall : isSpeaking ? null : getCriterionAverage(Object.fromEntries(criteria));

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
    question: plain(submission?.question || submission?.prompt || data.question || ""),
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
  };
};

// Finds the evaluations for "Writing" or "Speaking" in whatever shape the API returns.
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
const buildFeedbackItems = (feedback, section) =>
  collectItems(feedback, section)
    .map((item) => ({
      ...item,
      data: item.evaluation ? normalizeEvaluation(item.evaluation, item.submission) : null,
    }))
    // A single top-level evaluation belongs to Writing or Speaking, not both.
    .filter((item) => !item.direct || item.data?.isSpeaking === (section === "Speaking"));

const getFeedbackSectionBand = (items, section) => {
  if (section === "Speaking" && items.some(item => item?.data?.band == null)) return null;
  const scored = items
    .filter((item) => item?.data?.band != null && Number.isFinite(Number(item.data.band)) && Number(item.data.band) >= 0)
    .map((item) => ({
      task: Number(item?.data?.task),
      band: Number(item.data.band),
    }));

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

const getOverallBand = (bands) => {
  if (bands.some((band) => !Number.isFinite(Number(band)) || Number(band) <= 0)) {
    return null;
  }

  return Math.round((bands.reduce((sum, band) => sum + Number(band), 0) / bands.length) * 2) / 2;
};

const STOP_WORDS = new Set([
  "about", "after", "again", "also", "because", "before", "between", "could",
  "during", "their", "there", "these", "they", "this", "those", "through",
  "were", "what", "when", "where", "which", "while", "with", "would", "chart",
  "table", "graph", "shows", "think", "really",
]);

const findRepeatedWords = (text) => {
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

const FILLER_REGEX = /(?<![A-Za-z])(um+|uh+|er+|erm|you know|i mean)(?![A-Za-z])/gi;

const getBandLabel = (value) => {
  const band = Number(value);

  if (!Number.isFinite(band) || band <= 0) return "Not scored";
  if (band >= 7) return "Strong";
  if (band >= 6) return "Good";
  if (band >= 5) return "Needs work";
  return "Priority";
};

const getEngLabel = (value) => {
  const band = Number(value);

  if (!Number.isFinite(band) || band <= 0) return "Not scored";
  if (band < 5) return "Needs a lot of work";
  if (band < 7) return band < 6 ? "Developing" : "Good";
  return "Strong";
};

// =====================================================
// HIGHLIGHT HELPERS
// =====================================================

// Wraps every phrase in `marks` ({ text }) found inside `text` with the single highlight colour.
function Highlight({ text, marks = [] }) {
  if (!text) return null;

  const valid = marks.filter((m) => m?.text && String(m.text).trim().length > 2);
  if (!valid.length) return <>{text}</>;

  const set = new Set(valid.map((m) => String(m.text).trim().toLowerCase()));
  const pattern = [...set]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegex)
    .join("|");

  let regex;
  try {
    regex = new RegExp(`(?<![A-Za-z])(${pattern})(?![A-Za-z])`, "gi");
  } catch {
    return <>{text}</>;
  }

  return text.split(regex).map((part, i) =>
    set.has(String(part).toLowerCase()) ? (
      <mark key={i} className={`rounded px-1 py-0.5 font-bold ${HL}`}>
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

// Bolds anything the AI put inside quotes, e.g. 'decline of 15 percentage points'.
function QuotedText({ text }) {
  if (!text) return null;

  const parts = cleanText(text).split(/((?<!\w)'[^']{3,70}'(?!\w)|"[^"]{3,70}")/g);

  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <strong key={i} className={`font-extrabold ${INK}`}>
            {part}
          </strong>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

// Splits criterion feedback into "what the AI saw" and "how to improve".
function CriterionFeedback({ text }) {
  const [open, setOpen] = useState(true);

  if (!text) return null;

  const value = cleanText(text);
  const index = value.search(/\bTo improve\b/i);
  const assessment = index > 0 ? value.slice(0, index).trim() : value.trim();
  const tip = index > 0 ? value.slice(index).replace(/^To improve[,:]?\s*/i, "").trim() : "";

  return (
    <div className="mt-4 space-y-3">
      <p className={`whitespace-pre-line text-[13px] leading-7 ${ENG_TEXT}`}>
        <QuotedText text={assessment} />
      </p>

      {tip && (
        <div className="mx-auto max-w-xl">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className={`mx-auto flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-extrabold transition hover:border-black dark:hover:border-white ${LINE} ${INK}`}
          >
            <Lightbulb size={12} />
            How to improve
            <ChevronDown size={13} className={`transition-transform ${open ? "rotate-180" : ""}`} />
          </button>

          {open && (
            <p className={`mt-2 whitespace-pre-line rounded-xl p-3 text-left text-xs leading-6 ${PANEL} ${ENG_TEXT}`}>
              <QuotedText text={tip} />
            </p>
          )}
        </div>
      )}
    </div>
  );
}

// =====================================================
// AI FEEDBACK UI
// =====================================================

// One criterion: name, big score, centred text, dashed divider.
function CriteriaBlock({ id, name, band, feedback, isFocus, isLast }) {
  const score = Number(band);
  const valid = band != null && band !== '' && Number.isFinite(score);
  const animated = useCountUp(valid ? score : 0);

  return (
    <div
      id={id}
      className={`scroll-mt-4 px-2 py-7 text-center sm:px-6 ${
        isLast ? "" : "border-b-2 border-dashed border-neutral-300 dark:border-neutral-700"
      }`}
    >
      <h4 className={`text-xl font-bold ${NAVY}`}>{getCriterionLabel(name)}</h4>

      <p className={`mt-2 text-5xl font-black tabular-nums tracking-tight ${INK}`}>
        {valid ? animated.toFixed(1) : "—"}
      </p>

      <div className="mx-auto mt-3 h-1.5 w-40 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
        <div
          className="h-full rounded-full bg-black transition-all duration-700 dark:bg-white"
          style={{ width: `${valid ? Math.min((score / 9) * 100, 100) : 0}%` }}
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
        <span className={`rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-extrabold dark:bg-neutral-900 ${INK}`}>
          {getEngLabel(score)}
        </span>
        {isFocus && (
          <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${SOLID}`}>
            Work on this first
          </span>
        )}
      </div>

      <CriterionFeedback text={feedback} />
    </div>
  );
}

// Clickable strip with every criterion score; click to jump to that criterion.
function CriteriaOverview({ criteria, prefix }) {
  return (
    <div className="mb-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {criteria.map(([name, v]) => {
        const score = Number(v?.band);

        return (
          <button
            key={name}
            type="button"
            onClick={() =>
              document.getElementById(`${prefix}-${name}`)?.scrollIntoView({ behavior: "smooth", block: "start" })
            }
            className={`rounded-xl border p-3 text-center transition hover:border-black dark:hover:border-white ${LINE}`}
          >
            <p className={`truncate text-[10px] font-bold ${MUTE}`}>{getCriterionLabel(name)}</p>
            <p className={`mt-1 text-2xl font-black ${INK}`}>
              {v?.band != null && v.band !== "" && Number.isFinite(score) ? score.toFixed(1) : "—"}
            </p>
          </button>
        );
      })}
    </div>
  );
}

function PointList({ title, items, good }) {
  if (!items.length) return null;

  return (
    <div className={`rounded-xl border p-4 ${LINE}`}>
      <h4 className={`flex items-center gap-2 text-sm font-extrabold ${INK}`}>
        {good ? <CheckCircle2 size={16} /> : <Target size={16} />}
        {title}
      </h4>

      <ul className="mt-3 space-y-3">
        {items.map((item, i) => (
          <li key={i} className="flex items-start gap-2.5">
            <span
              className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black ${
                good ? SOLID : "border border-black text-black dark:border-white dark:text-white"
              }`}
            >
              {i + 1}
            </span>
            <p className={`whitespace-pre-line text-xs leading-6 ${SOFT}`}>
              <QuotedText text={item} />
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Legend({ items }) {
  if (!items.length) return null;

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      {items.map((label) => (
        <span key={label} className={`rounded px-2 py-0.5 text-[10px] font-bold ${HL}`}>
          {label}
        </span>
      ))}
    </div>
  );
}

function TextBox({ title, text, good, marks }) {
  return (
    <div
      className={`min-w-0 rounded-xl border p-4 ${LINE} ${
        good ? "bg-white dark:bg-black" : PANEL
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className={`text-[11px] font-extrabold ${INK}`}>{title}</p>
        <p className={`text-[10px] font-semibold ${MUTE}`}>{countWords(text)} words</p>
      </div>
      <p className={`whitespace-pre-wrap break-words text-xs leading-7 ${SOFT}`}>
        <Highlight text={text} marks={marks} />
      </p>
    </div>
  );
}

function ResponseCompare({ original, improved, originalLabel, originalMarks, improvedMarks, legend }) {
  const both = Boolean(original && improved);
  const [mode, setMode] = useState(both ? "compare" : original ? "original" : "improved");

  if (!original && !improved) return null;

  const modes = [
    original && ["original", originalLabel],
    improved && ["improved", "Improved answer"],
    both && ["compare", "Side by side"],
  ].filter(Boolean);

  return (
    <div>
      <MSectionTitle
        title="Your answer vs improved version"
        subtitle="Highlighted parts show what to fix and how the improved answer fixes it."
        action={
          <div className={`flex rounded-xl border p-1 ${LINE}`}>
            {modes.map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                  mode === id ? SOLID : SOFT
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />

      <Legend items={legend} />

      {mode === "original" && <TextBox title={originalLabel} text={original} marks={originalMarks} />}
      {mode === "improved" && <TextBox title="Improved answer" text={improved} good marks={improvedMarks} />}
      {mode === "compare" && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <TextBox title={originalLabel} text={original} marks={originalMarks} />
          <TextBox title="Improved answer" text={improved} good marks={improvedMarks} />
        </div>
      )}
    </div>
  );
}

function Corrections({ items }) {
  if (!items.length) return null;

  return (
    <div>
      <h4 className={`mb-3 flex items-center gap-2 text-sm font-extrabold ${INK}`}>
        <MessageSquareText size={16} />
        Sentence corrections ({items.length})
      </h4>

      <div className="space-y-3">
        {items.map((item, i) => (
          <div key={i} className={`rounded-xl border p-4 ${LINE}`}>
            <p className={`rounded-lg p-3 text-xs leading-6 ${PANEL} ${MUTE}`}>
              <span className={`font-extrabold ${INK}`}>Before: </span>
              <span className="line-through">{item?.original || "—"}</span>
            </p>
            <p className={`mt-2 rounded-lg border p-3 text-xs leading-6 ${LINE} ${INK}`}>
              <span className="font-extrabold">After: </span>
              <span className="font-semibold">{item?.corrected || "—"}</span>
            </p>
            {item?.explanation && (
              <p className={`mt-3 whitespace-pre-line text-xs leading-6 ${MUTE}`}>
                <span className={`font-extrabold ${INK}`}>Why: </span>
                <QuotedText text={item.explanation} />
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function StatChip({ label, value }) {
  return (
    <div className={`rounded-xl border bg-white px-3 py-2 dark:bg-black ${LINE}`}>
      <p className={`text-[10px] font-bold ${MUTE}`}>{label}</p>
      <p className={`text-sm font-black ${INK}`}>{value}</p>
    </div>
  );
}

function AiEvaluation({ data }) {
  const speaking = data.isSpeaking;
  const prefix = useMemo(() => `crit-${Math.random().toString(36).slice(2, 8)}`, []);

  const repeated = useMemo(() => findRepeatedWords(data.original), [data.original]);

  const fillerCount = useMemo(
    () => (speaking ? (String(data.original).match(FILLER_REGEX) || []).length : 0),
    [data.original, speaking]
  );

  const lowest = useMemo(() => {
    const scored = data.criteria
      .filter(([,v]) => v?.band != null && v.band !== '')
      .map(([name, v]) => ({ name, band: Number(v.band) }))
      .filter((c) => Number.isFinite(c.band));

    if (scored.length < 2) return null;

    const min = scored.reduce((a, b) => (b.band < a.band ? b : a));
    return scored.every((c) => c.band === min.band) ? null : min.name;
  }, [data.criteria]);

  // phrases highlighted inside the user's own answer
  const originalMarks = useMemo(() => {
    const marks = [];

    data.corrections.forEach((c) => {
      if (c?.original) marks.push({ text: c.original });
    });

    repeated.forEach(([word]) => marks.push({ text: word }));

    if (speaking) {
      (String(data.original).match(FILLER_REGEX) || []).forEach((f) => marks.push({ text: f }));
    }

    return marks;
  }, [data.corrections, data.original, repeated, speaking]);

  // phrases highlighted inside the improved answer
  const improvedMarks = useMemo(
    () => data.corrections.filter((c) => c?.corrected).map((c) => ({ text: c.corrected })),
    [data.corrections]
  );

  const legend =
    data.corrections.length > 0 || repeated.length > 0 || fillerCount > 0
      ? ["Highlighted: needs attention or was corrected"]
      : [];

  const title = speaking ? `Speaking Part ${data.part ?? 1}` : `Writing Task ${data.task ?? 1}`;

  return (
    <div className="space-y-6">
      {/* Band header */}
      <div className={`rounded-2xl border p-4 sm:p-5 ${LINE} ${PANEL}`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className={`flex items-center gap-2 text-xs font-extrabold ${INK}`}>
              <Sparkles size={15} />
              AI {speaking ? "speaking" : "writing"} assessment
            </p>
            <p className={`mt-2 text-lg font-black ${INK}`}>{title}</p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className={`text-[11px] font-bold ${SOFT}`}>Estimated band</p>
              <p className={`text-[10px] font-bold ${MUTE}`}>{getBandLabel(data.band)}</p>
            </div>
            <span className={`flex h-16 w-16 items-center justify-center rounded-2xl text-3xl font-black ${SOLID}`}>
              {data.band ? Number(data.band).toFixed(1) : "—"}
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <StatChip label={speaking ? "Transcript words" : "Words written"} value={countWords(data.original) || "—"} />
          <StatChip label="Criteria scored" value={data.criteria.length || "—"} />
          <StatChip label="Corrections" value={data.corrections.length} />
          <StatChip
            label={speaking ? "Filler words" : "Repeated words"}
            value={speaking ? fillerCount : repeated.length}
          />
        </div>

        <p className={`mt-4 flex items-start gap-2 text-[10px] leading-5 ${MUTE}`}>
          <AlertCircle size={13} className="mt-0.5 shrink-0" />
          {data.official
            ? "Official IELTS result."
            : "AI estimate based on the criteria below. It is not an official IELTS score."}
        </p>
      </div>

      {data.question && (
        <div className={`rounded-xl p-4 ${PANEL}`}>
          <p className={`text-[11px] font-extrabold ${INK}`}>Question</p>
          <p className={`mt-1 whitespace-pre-wrap text-xs leading-6 ${SOFT}`}>{data.question}</p>
        </div>
      )}

      {speaking && data.audioUrl && (
        <div className={`rounded-xl border p-4 ${LINE}`}>
          <p className={`mb-2 text-[11px] font-extrabold ${INK}`}>Your recording</p>
          <audio controls src={data.audioUrl} className="w-full" />
        </div>
      )}

      {/* Criteria */}
      <div>
        <MSectionTitle
          title="Score breakdown"
          subtitle="Each IELTS criterion with your band, what the AI noticed and how to improve it."
        />

        {data.criteria.length ? (
          <>
            <CriteriaOverview
              criteria={data.criteria.map(([name, v]) => [name, v])}
              prefix={prefix}
            />

            <div className={`mt-3 rounded-2xl border bg-white dark:bg-black ${LINE}`}>
              {data.criteria.map(([name, v], i) => (
                <CriteriaBlock
                  key={name}
                  id={`${prefix}-${name}`}
                  name={name}
                  band={v?.band}
                  feedback={v?.feedback}
                  isFocus={name === lowest}
                  isLast={i === data.criteria.length - 1}
                />
              ))}
            </div>
          </>
        ) : (
          <MEmpty title="No criterion scores" description="Criterion scores were not returned for this evaluation." />
        )}
      </div>

      {data.summary && (
        <div className={`rounded-xl border p-4 ${LINE}`}>
          <p className={`flex items-center gap-2 text-sm font-extrabold ${INK}`}>
            <MessageSquareText size={16} />
            Overall feedback
          </p>
          <p className={`mt-2 whitespace-pre-line text-xs leading-6 ${SOFT}`}>
            <QuotedText text={data.summary} />
          </p>
        </div>
      )}

      {(data.strengths.length > 0 || data.improvements.length > 0) && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <PointList title="What you did well" items={data.strengths} good />
          <PointList title="How to improve" items={data.improvements} />
        </div>
      )}

      {repeated.length > 0 && (
        <div className={`rounded-xl border p-4 ${LINE}`}>
          <h4 className={`flex items-center gap-2 text-sm font-extrabold ${INK}`}>
            <Lightbulb size={16} />
            Words you repeated
          </h4>
          <p className={`mt-1 text-[11px] ${MUTE}`}>Try synonyms to show a wider vocabulary.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {repeated.map(([word, count]) => (
              <span key={word} className={`rounded-lg px-3 py-1.5 text-xs font-bold ${HL}`}>
                {word} ×{count}
              </span>
            ))}
          </div>
        </div>
      )}

      <ResponseCompare
        original={data.original}
        improved={data.improved}
        originalLabel={speaking ? "Your transcript" : "Your answer"}
        originalMarks={originalMarks}
        improvedMarks={improvedMarks}
        legend={legend}
      />

      <Corrections items={data.corrections} />

      {data.imageDescription && (
        <details className={`overflow-hidden rounded-xl border ${LINE}`}>
          <summary className={`flex cursor-pointer items-center gap-2 p-4 text-xs font-extrabold ${INK}`}>
            <FileText size={15} />
            How the AI read the chart or image
          </summary>
          <p className={`whitespace-pre-wrap border-t p-4 text-xs leading-6 ${LINE} ${SOFT}`}>
            {data.imageDescription}
          </p>
        </details>
      )}
    </div>
  );
}

// One section = Writing OR Speaking. Task / part pills switch between submissions.
function FeedbackSection({ feedback, loading, error, section }) {
  const [selected, setSelected] = useState(0);

  const items = useMemo(() => buildFeedbackItems(feedback, section), [feedback, section]);

  if (loading) return <MLoading text="Loading feedback..." />;
  if (error) return <MError message={error} />;

  if (!items.length) {
    return (
      <MEmpty
        title={`No ${section.toLowerCase()} submission`}
        description="Your response and its AI evaluation will appear here."
      />
    );
  }

  const index = Math.min(selected, items.length - 1);
  const current = items[index];

  const labelFor = (item, i) =>
    section === "Writing"
      ? `Task ${item.data?.task ?? item.submission?.taskNumber ?? i + 1}`
      : `Part ${item.data?.part ?? item.submission?.partNumber ?? i + 1}`;

  return (
    <div className="space-y-5">
      {items.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {items.map((item, i) => {
            const band = item.data?.band;

            return (
              <button
                key={item.submission?.id || i}
                type="button"
                onClick={() => setSelected(i)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-[11px] font-extrabold transition ${
                  i === index
                    ? `border-black ${SOLID} dark:border-white`
                    : `bg-white hover:border-black dark:bg-black dark:hover:border-white ${LINE} ${SOFT}`
                }`}
              >
                {labelFor(item, i)}
                {band ? (
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] ${
                      i === index ? "bg-white/25 dark:bg-black/25" : "bg-neutral-100 dark:bg-neutral-900"
                    }`}
                  >
                    {Number(band).toFixed(1)}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      )}

      {current.data ? (
        <AiEvaluation key={current.submission?.id || index} data={current.data} />
      ) : (
        <div className={`rounded-xl border p-4 ${LINE}`}>
          <div className="flex items-center justify-between gap-2">
            <p className={`text-sm font-extrabold ${INK}`}>
              {section === "Writing" ? "Writing" : "Speaking"} {labelFor(current, index)}
            </p>
            <MStatus status="PENDING" />
          </div>
          <p className={`mt-2 text-xs ${MUTE}`}>
            Your submission is saved. Its evaluation is not ready yet.
          </p>
        </div>
      )}
    </div>
  );
}

// =====================================================
// EVALUATION STATUS
// =====================================================

function EvaluationStatus({ status, loading, error, isPolling, visibleSkills }) {
  if (loading) return <MLoading text="Checking status..." />;
  if (error) return <MError message={error} />;

  if (!status) {
    return (
      <MEmpty
        title="Status unavailable"
        description="Status information could not be loaded for this attempt."
      />
    );
  }

  const allEntries = getStatusEntries(status);

  // Practice attempts only show the module that was taken.
  const filtered = allEntries.filter(([section]) =>
    visibleSkills.some((skill) => String(section).toUpperCase().includes(skill.toUpperCase()))
  );
  const entries = filtered.length ? filtered : allEntries;

  return (
    <div className="space-y-4">
      <div className={`flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 ${PANEL}`}>
        <div>
          <p className={`text-[10px] font-extrabold uppercase tracking-wider ${MUTE}`}>
            Overall evaluation
          </p>
          <p className={`mt-1 text-lg font-black ${INK}`}>
            {formatStatus(status?.overallStatus || status?.status || "UNKNOWN")}
          </p>

          {isPolling && (
            <p className={`mt-2 flex items-center gap-2 text-[11px] font-semibold ${SOFT}`}>
              <Loader2 size={13} className="animate-spin" />
              Automatically checking every 5 seconds...
            </p>
          )}

          {!isPolling && String(status?.overallStatus || "").toUpperCase() === "COMPLETED" && (
            <p className={`mt-2 flex items-center gap-2 text-[11px] font-semibold ${SOFT}`}>
              <CheckCircle2 size={13} />
              All applicable evaluations completed.
            </p>
          )}
        </div>

        <MStatus status={status?.overallStatus || status?.status} />
      </div>

      {entries.length ? (
        <div className="space-y-2">
          {entries.map(([section, sectionStatus]) => {
            const upper = String(section).toUpperCase();

            const Icon = upper.includes("LISTENING")
              ? Headphones
              : upper.includes("READING")
                ? BookOpen
                : upper.includes("WRITING")
                  ? PenLine
                  : Mic;

            return (
              <div
                key={section}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${LINE}`}
              >
                <div className="flex items-center gap-3">
                  <Icon size={18} className={INK} />
                  <p className={`text-xs font-extrabold ${INK}`}>{formatStatus(section)}</p>
                </div>
                <MStatus status={sectionStatus} />
              </div>
            );
          })}
        </div>
      ) : (
        <p className={`text-xs leading-5 ${MUTE}`}>No section statuses were returned by the server.</p>
      )}
    </div>
  );
}

// =====================================================
// WHICH MODULES TO SHOW
// =====================================================
//
// MOCK test      -> always all 4 modules.
// PRACTICE test  -> only the module the student actually took.

const NOT_TAKEN = ["NOT_APPLICABLE", "NOT_STARTED", "SKIPPED", "NONE", "N/A"];

const skillFromText = (value) => {
  const upper = String(value || "").toUpperCase();
  return SKILL_NAMES.find((name) => upper.includes(name.toUpperCase())) || null;
};

const getVisibleSkills = (test, isPractice, reviewData, feedbackData, statusData) => {
  if (!isPractice) return SKILL_NAMES;

  // 1. Explicit module field on the attempt / result
  const raw = test?.raw || {};
  const detail = test?.detail || {};

  const candidates = [
    raw.module, raw.section, raw.skill, raw.moduleType, raw.practiceModule, raw.testType,
    raw.test?.module, raw.test?.skill, raw.test?.section, raw.test?.type,
    raw.testVersion?.test?.module, raw.testVersion?.test?.skill,
    detail.module, detail.section, detail.skill, detail.moduleType, detail.practiceModule,
    detail.test?.module, detail.test?.skill, detail.test?.section, detail.test?.type,
  ];

  const explicit = candidates.map(skillFromText).filter(Boolean);
  if (explicit.length) return SKILL_NAMES.filter((name) => explicit.includes(name));

  // 2. Infer from the data we actually have
  const found = new Set();

  SKILL_NAMES.forEach((name) => {
    const key = name.toLowerCase();
    if (Number(test?.[key]) > 0) found.add(name);
  });

  if (test?.listeningRaw) found.add("Listening");
  if (test?.readingRaw) found.add("Reading");

  getQuestionSections(reviewData).forEach((section) => {
    const name = skillFromText(section?.section || section?.name);
    if (name && getSectionQuestions(section).length) found.add(name);
  });

  if (buildFeedbackItems(feedbackData, "Writing").length) found.add("Writing");
  if (buildFeedbackItems(feedbackData, "Speaking").length) found.add("Speaking");

  // 3. Status entries, only when the server marks other modules as not applicable
  const statusEntries = getStatusEntries(statusData);
  const hasSkipped = statusEntries.some(([, value]) => NOT_TAKEN.includes(String(value || "").toUpperCase()));

  if (hasSkipped) {
    statusEntries.forEach(([section, value]) => {
      const name = skillFromText(section);
      if (name && !NOT_TAKEN.includes(String(value || "").toUpperCase())) found.add(name);
    });
  }

  const result = SKILL_NAMES.filter((name) => found.has(name));
  return result.length ? result : SKILL_NAMES;
};

// =====================================================
// RESULT MODAL (used by the Exam page and the Progress page)
// =====================================================
//
// Props:
//   attemptId     - required, the attempt to show
//   initialTest   - optional, row already known (Progress page passes it)
//   target        - target band shown in the overview
//   onClose       - called on X, Close, backdrop click and Esc
//   showGoButton  - show the "Go to mock tests / practice" button (default true)

export default function ResultPageModal({
  attemptId,
  initialTest = null,
  target = DEFAULT_TARGET,
  onClose,
  showGoButton = true,
}) {
  const navigate = useNavigate();

  const [test, setTest] = useState(
    initialTest || { id: attemptId, name: "IELTS Test", band: 0 }
  );
  const [activeTab, setActiveTab] = useState("Overview");

  const [detailLoading, setDetailLoading] = useState(true);
  const [detailError, setDetailError] = useState("");

  const [reviewData, setReviewData] = useState(null);
  const [feedbackData, setFeedbackData] = useState(null);
  const [statusData, setStatusData] = useState(null);

  const [reviewLoading, setReviewLoading] = useState(true);
  const [feedbackLoading, setFeedbackLoading] = useState(true);
  const [statusLoading, setStatusLoading] = useState(true);

  const [reviewError, setReviewError] = useState("");
  const [feedbackError, setFeedbackError] = useState("");
  const [statusError, setStatusError] = useState("");

  const [isPolling, setIsPolling] = useState(false);

  const activeRef = useRef(attemptId);
  const finalRefreshRef = useRef(null);

  // ---------- initial load ----------
  useEffect(() => {
    activeRef.current = attemptId;
    finalRefreshRef.current = null;

    const isCurrent = () => activeRef.current === attemptId;

    progressService
      .getResultByAttemptId(attemptId)
      .then((response) => {
        if (!isCurrent()) return;
        const payload = unwrap(response);
        setTest((current) => ({ ...current, ...normalizeResult(payload), detail: payload }));
      })
      .catch((err) => isCurrent() && setDetailError(getErrorMessage(err, "Unable to load overall result.")))
      .finally(() => isCurrent() && setDetailLoading(false));

    progressService
      .getAttemptReview(attemptId)
      .then((response) => isCurrent() && setReviewData(unwrap(response)))
      .catch((err) => isCurrent() && setReviewError(getErrorMessage(err, "Unable to load answer review.")))
      .finally(() => isCurrent() && setReviewLoading(false));

    progressService
      .getAttemptFeedback(attemptId)
      .then((response) => isCurrent() && setFeedbackData(unwrap(response)))
      .catch((err) => isCurrent() && setFeedbackError(getErrorMessage(err, "Unable to load AI feedback.")))
      .finally(() => isCurrent() && setFeedbackLoading(false));

    progressService
      .getAttemptStatus(attemptId)
      .then((response) => isCurrent() && setStatusData(unwrap(response)))
      .catch((err) => isCurrent() && setStatusError(getErrorMessage(err, "Unable to load evaluation status.")))
      .finally(() => isCurrent() && setStatusLoading(false));

    return () => {
      activeRef.current = null;
    };
  }, [attemptId]);

  // ---------- poll while evaluation is pending ----------
  useEffect(() => {
    if (!statusData || !hasPendingEvaluation(statusData)) {
      setIsPolling(false);
      return undefined;
    }

    setIsPolling(true);

    const timer = setTimeout(async () => {
      try {
        const response = await progressService.getAttemptStatus(attemptId);
        if (activeRef.current !== attemptId) return;
        setStatusData(unwrap(response));
        setStatusError("");
      } catch (err) {
        if (activeRef.current !== attemptId) return;
        setStatusError(getErrorMessage(err, "Unable to refresh evaluation status."));
        // Re-trigger the next polling cycle.
        setStatusData((current) => (current ? { ...current } : current));
      }
    }, 5000);

    return () => clearTimeout(timer);
  }, [attemptId, statusData]);

  // ---------- refresh result + feedback once evaluation finishes ----------
  useEffect(() => {
    if (!statusData || hasPendingEvaluation(statusData)) return;
    if (finalRefreshRef.current === attemptId) return;

    finalRefreshRef.current = attemptId;

    setIsPolling(false);
    setDetailLoading(true);
    setFeedbackLoading(true);
    setDetailError("");
    setFeedbackError("");

    Promise.allSettled([
      progressService.getResultByAttemptId(attemptId),
      progressService.getAttemptFeedback(attemptId),
    ])
      .then(([resultRes, feedbackRes]) => {
        if (activeRef.current !== attemptId) return;

        if (resultRes.status === "fulfilled") {
          const payload = unwrap(resultRes.value);
          setTest((current) => ({ ...current, ...normalizeResult(payload), detail: payload }));
        } else {
          setDetailError(getErrorMessage(resultRes.reason, "Unable to refresh overall result."));
        }

        if (feedbackRes.status === "fulfilled") {
          setFeedbackData(unwrap(feedbackRes.value));
        } else {
          setFeedbackError(getErrorMessage(feedbackRes.reason, "Unable to refresh AI feedback."));
        }
      })
      .finally(() => {
        if (activeRef.current !== attemptId) return;
        setDetailLoading(false);
        setFeedbackLoading(false);
      });
  }, [attemptId, statusData]);

  // ---------- Esc key + lock body scroll ----------
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose?.();
    };

    document.addEventListener("keydown", onKey);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  const isPractice = test.usageType === "PRACTICE";

  const writingFeedbackItems = useMemo(
    () => buildFeedbackItems(feedbackData, "Writing"),
    [feedbackData]
  );
  const speakingFeedbackItems = useMemo(
    () => buildFeedbackItems(feedbackData, "Speaking"),
    [feedbackData]
  );

  const isSectionEvaluationComplete = (section, items) => {
    const status = String(statusData?.sections?.[section.toLowerCase()] || "").toUpperCase();
    if (status === "COMPLETED") return true;
    return items.length > 0 && items.every(
      (item) => String(item?.evaluation?.status || "").toUpperCase() === "COMPLETED"
    );
  };

  const feedbackWritingBand = isSectionEvaluationComplete("Writing", writingFeedbackItems)
    ? getFeedbackSectionBand(writingFeedbackItems, "Writing")
    : null;
  const feedbackSpeakingBand = isSectionEvaluationComplete("Speaking", speakingFeedbackItems)
    ? getFeedbackSectionBand(speakingFeedbackItems, "Speaking")
    : null;
  const resultBands = {
    listening: Number(test.listening) > 0 ? Number(test.listening) : null,
    reading: Number(test.reading) > 0 ? Number(test.reading) : null,
    writing: Number(test.writing) > 0 ? Number(test.writing) : feedbackWritingBand,
    speaking: Number(test.speaking) > 0 ? Number(test.speaking) : feedbackSpeakingBand,
  };
  const calculatedOverallBand = getOverallBand([
    resultBands.listening,
    resultBands.reading,
    resultBands.writing,
    resultBands.speaking,
  ]);
  const hasSavedOverallBand = Number(test.band) > 0;
  const computedOverallBand = !hasSavedOverallBand ? calculatedOverallBand : null;
  const displayedOverallBand = hasSavedOverallBand ? Number(test.band) : computedOverallBand;

  // Mock = all 4 modules. Practice = only the module that was taken.
  const visibleSkills = useMemo(
    () => getVisibleSkills(test, isPractice, reviewData, feedbackData, statusData),
    [test, isPractice, reviewData, feedbackData, statusData]
  );

  const visibleSkillCards = SKILLS.filter((skill) => visibleSkills.includes(skill.name));
  const singleSkill = visibleSkillCards.length === 1 ? visibleSkillCards[0] : null;

  const tabs = [
    { label: "Overview", icon: BarChart3 },
    (visibleSkills.includes("Listening") || visibleSkills.includes("Reading")) && {
      label: "Answer Review",
      icon: ClipboardCheck,
    },
    visibleSkills.includes("Writing") && { label: "Writing Feedback", icon: PenLine },
    visibleSkills.includes("Speaking") && { label: "Speaking Feedback", icon: Mic },
    { label: "Status", icon: Activity },
  ].filter(Boolean);

  const currentTab = tabs.some((t) => t.label === activeTab) ? activeTab : "Overview";

  // ring shows the module band for a single-module practice, otherwise the overall band
  const ringScore = singleSkill
    ? resultBands[singleSkill.name.toLowerCase()] || 0
    : displayedOverallBand || 0;
  const ringLabel = singleSkill ? singleSkill.name : "Overall";

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/60 p-3 backdrop-blur-sm sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="test-modal-title"
        className={`my-auto max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-2xl border bg-white p-4 text-black shadow-2xl dark:bg-black dark:text-white sm:p-6 ${LINE}`}
      >
        {/* HEADER */}
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className={`text-[11px] font-extrabold ${MUTE}`}>
              {isPractice
                ? `Practice result${singleSkill ? ` · ${singleSkill.name}` : ""}`
                : "Mock test result · 4 modules"}
            </p>
            <h2 id="test-modal-title" className="mt-1 break-words text-xl font-black">
              {test.name}
            </h2>
            <p className={`mt-1 text-xs ${MUTE}`}>{getDate(test.date)}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close result details"
            className={`shrink-0 rounded-xl border p-2 transition hover:bg-neutral-100 dark:hover:bg-neutral-900 ${LINE} ${SOFT}`}
          >
            <X size={17} />
          </button>
        </div>

        {detailError && (
          <div className="mt-4">
            <MError message={detailError} />
          </div>
        )}

        {/* TABS */}
        <div className={`mt-5 flex flex-wrap gap-2 border-b pb-4 ${LINE}`}>
          {tabs.map((tab) => {
            const Icon = tab.icon;

            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => setActiveTab(tab.label)}
                className={`inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-[11px] font-extrabold transition ${
                  currentTab === tab.label
                    ? SOLID
                    : `border hover:border-black dark:hover:border-white ${LINE} ${SOFT}`
                }`}
              >
                <Icon size={14} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* OVERVIEW */}
        {currentTab === "Overview" && (
          <div className="mt-5">
            {detailLoading && (
              <p className={`mb-4 flex items-center gap-2 text-xs font-semibold ${MUTE}`}>
                <Loader2 size={15} className="animate-spin" />
                Loading overall result...
              </p>
            )}

            <div className={`flex flex-wrap items-center gap-5 rounded-2xl border p-4 ${LINE} ${PANEL}`}>
              <BandRing mono score={ringScore} size={110} stroke={9} label={ringLabel} />

              <div>
                <p className={`text-xs ${MUTE}`}>
                  {singleSkill
                    ? `${singleSkill.name} band`
                    : computedOverallBand !== null
                      ? "Estimated overall band"
                      : "Overall band"}
                </p>
                <p className="mt-1 text-3xl font-black">
                  {ringScore > 0 ? Number(ringScore).toFixed(1) : "—"}
                </p>
                {!singleSkill && computedOverallBand !== null && (
                  <p className={`mt-1 max-w-sm text-xs ${MUTE}`}>
                    Calculated from all four available section bands and rounded to the nearest 0.5.
                  </p>
                )}
                {!singleSkill && computedOverallBand === null && !hasSavedOverallBand && (
                  <p className={`mt-1 max-w-sm text-xs ${MUTE}`}>
                    Overall band appears after Listening, Reading, Writing and Speaking scores are ready.
                  </p>
                )}
                <p className={`mt-1 text-xs ${SOFT}`}>Target: {target.toFixed(1)}</p>
              </div>
            </div>

            <h3 className="mt-5 text-sm font-extrabold">
              {singleSkill ? "Module result" : "Skill breakdown"}
            </h3>

            <div
              className={`mt-3 grid grid-cols-1 gap-3 ${singleSkill ? "" : "sm:grid-cols-2"}`}
            >
              {visibleSkillCards.map((skill) => {
                const Icon = skill.icon;
                const key = skill.name.toLowerCase();
                const score = resultBands[key] || 0;
                const evaluationStatus = String(statusData?.sections?.[key] || "").toUpperCase();

                const rawScore =
                  key === "listening"
                    ? test.listeningRaw
                    : key === "reading"
                      ? test.readingRaw
                      : null;

                return (
                  <div key={skill.name} className={`flex items-center gap-3 rounded-xl border p-3 ${LINE}`}>
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-100 dark:bg-neutral-900 ${INK}`}
                    >
                      <Icon size={19} />
                    </span>

                    <div>
                      <p className={`text-xs ${MUTE}`}>{skill.name}</p>
                      <p className="mt-0.5 text-lg font-black">
                        {score > 0
                          ? score.toFixed(1)
                          : rawScore
                            ? `${rawScore.rawScore}/${rawScore.maximumScore}`
                            : ["PENDING", "PROCESSING", "IN_PROGRESS"].includes(evaluationStatus)
                              ? "Evaluating…"
                              : "—"}
                      </p>

                      {["Writing", "Speaking"].includes(skill.name) && score > 0 && (
                        <p className={`text-[10px] ${MUTE}`}>AI feedback band</p>
                      )}

                      {rawScore && (
                        <p className={`text-[10px] ${MUTE}`}>
                          {rawScore.rawScore}/{rawScore.maximumScore} correct · {rawScore.accuracy}% accuracy
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ANSWER REVIEW */}
        {currentTab === "Answer Review" && (
          <div className="mt-5">
            <MSectionTitle
              title={
                visibleSkills.includes("Listening") && visibleSkills.includes("Reading")
                  ? "Listening & Reading review"
                  : `${visibleSkills.includes("Listening") ? "Listening" : "Reading"} review`
              }
              subtitle="Compare your answers with the correct ones. Answers are highlighted inside the passage."
            />
            <AnswerReview review={reviewData} loading={reviewLoading} error={reviewError} />
          </div>
        )}

        {/* WRITING FEEDBACK */}
        {currentTab === "Writing Feedback" && (
          <div className="mt-5">
            <MSectionTitle
              title="Writing feedback"
              subtitle={`${feedbackWritingBand ? `Estimated Writing band ${feedbackWritingBand.toFixed(1)} · ` : "Writing band pending · "}Band score for each criterion, strengths, improvements and a corrected version of your answer.`}
            />
            <FeedbackSection
              feedback={feedbackData}
              loading={feedbackLoading}
              error={feedbackError}
              section="Writing"
            />
          </div>
        )}

        {/* SPEAKING FEEDBACK */}
        {currentTab === "Speaking Feedback" && (
          <div className="mt-5">
            <MSectionTitle
              title="Speaking feedback"
              subtitle={`${feedbackSpeakingBand ? `Estimated Speaking band ${feedbackSpeakingBand.toFixed(1)} · ` : statusData?.sections?.speaking === "COMPLETED" ? "Speaking feedback complete; full band not assessed · " : "Speaking band pending · "}Band score for each criterion, your transcript with highlights and how to sound stronger.`}
            />
            <FeedbackSection
              feedback={feedbackData}
              loading={feedbackLoading}
              error={feedbackError}
              section="Speaking"
            />
          </div>
        )}

        {/* STATUS */}
        {currentTab === "Status" && (
          <div className="mt-5">
            <MSectionTitle
              title="Evaluation status"
              subtitle="Scoring and AI evaluation progress for each module."
            />
            <EvaluationStatus
              status={statusData}
              loading={statusLoading}
              error={statusError}
              isPolling={isPolling}
              visibleSkills={visibleSkills}
            />
          </div>
        )}

        {/* FOOTER */}
        <div className={`mt-6 flex flex-wrap justify-end gap-2 border-t pt-4 ${LINE}`}>
          <button
            type="button"
            onClick={onClose}
            className={`rounded-xl border px-4 py-2.5 text-xs font-bold transition hover:border-black dark:hover:border-white ${LINE} ${SOFT}`}
          >
            Close
          </button>

          {showGoButton && (
            <button
              type="button"
              onClick={() => {
                onClose?.();
                navigate(isPractice ? "/practice" : "/mock-tests");
              }}
              className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition hover:opacity-80 ${SOLID}`}
            >
              {isPractice ? "Go to practice" : "Go to mock tests"}
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
