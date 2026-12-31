import LabeledQuestionTable, { getLabeledTable } from "../../components/common/LabeledQuestionTable.jsx";
import QuestionDiagram, { getDiagramSrc } from "../../components/common/QuestionDiagram.jsx";
import QuestionVisualLayout, { visualNumbers } from "../../components/common/QuestionVisualLayout.jsx";
import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
    AlertCircle,
    ArrowLeft,
    ArrowLeftRight,
    ArrowRight,
    BookOpen,
    Check,
    Clock3,
    FileText,
    Headphones,
    Loader2,
    LogOut,
    Maximize2,
    Menu,
    Mic,
    PenLine,
    Send,
    Square,
    Target,
    Upload,
    Volume2,
    X,
} from "lucide-react";

import attemptService from "../../services/student/attemptService";

// Adjust these paths to wherever you saved the files.
// ReviewFeedback.jsx must sit in the same folder as praticseResult.js.
import PracticeResultModal from "../praticse/PracticeResultModal";
import { ReviewPassage, FeedbackPanel } from "../praticse/ReviewFeedback";
import { getSpeakingAudioDraft, saveSpeakingAudioDraft } from "../../utils/speakingAudioDrafts";
import {
    SKILL_NAMES,
    displayAnswer,
    getAnswerStatus,
    getCorrectAnswers,
    getSpeakingTestBand,
    usePracticeResult,
} from "../praticse/praticseResult";

// ------------------------------------------------------------------
// CONFIG  (PRACTICE TEST ONLY)
// ------------------------------------------------------------------

const BRAND = "#EB455F";
const BRAND_HOVER = "#D63A53";

const GOOD = "#15803D";
const BAD = "#B91C1C";

// Where "Retake Test" takes the student.
const RESTART_PATH = "/practice";

const SECTION_META = {
    LISTENING: { label: "Listening", icon: Headphones },
    READING: { label: "Reading", icon: BookOpen },
    WRITING: { label: "Writing", icon: PenLine },
    SPEAKING: { label: "Speaking", icon: Mic },
};

const sections = Object.entries(SECTION_META).map(([id, meta]) => ({
    id,
    ...meta,
}));

const TEXT_SCALES = [0.85, 1, 1.15, 1.3, 1.5];

const CHOICE_TYPES = [
    "MULTIPLE_CHOICE",
    "TRUE_FALSE_NOT_GIVEN",
    "YES_NO_NOT_GIVEN",
    "MATCHING_HEADINGS",
];

const COMPLETION_TYPES = [
    "SENTENCE_COMPLETION",
    "SUMMARY_COMPLETION",
    "NOTE_COMPLETION",
    "FORM_COMPLETION",
    "TABLE_COMPLETION",
    "FLOW_CHART_COMPLETION",
    "GAP_FILL",
    "SHORT_ANSWER",
];

const WRITING_TYPES = ["ESSAY", "LETTER", "REPORT"];

const MAX_AUDIO_BYTES = 25 * 1024 * 1024;

const cardClass =
    "rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)]";

const mutedText = "text-[var(--text-muted)]";

const buttonBase =
    "inline-flex items-center justify-center gap-2 transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB455F] disabled:cursor-not-allowed disabled:opacity-50";

const inputClass =
    "h-10 rounded border border-[#9CA3AF] bg-[var(--input-bg)] px-3 outline-none focus:border-[#EB455F] focus:ring-1 focus:ring-[#EB455F] disabled:opacity-60";

// ------------------------------------------------------------------
// HELPERS
// ------------------------------------------------------------------

function getQuestionText(content = {}) {
    if (typeof content === "string") return content;

    return (
        content.question ||
        content.questionText ||
        content.prompt ||
        content.text ||
        content.statement ||
        content.title ||
        "Answer the following question."
    );
}

function getQuestionInstruction(content = {}) {
    if (typeof content === "string") return "";

    return (
        content.instruction ||
        content.instructions ||
        content.wordLimit ||
        content.answerInstruction ||
        ""
    );
}

function getQuestionOptions(content = {}) {
    if (typeof content === "string") return [];

    const options = content.options || content.choices || content.answers;

    if (!Array.isArray(options)) return [];

    return options.map((option, index) => {
        if (typeof option === "string") {
            return { label: option, value: option };
        }

        return {
            label:
                option.text ||
                option.label ||
                option.value ||
                `Option ${index + 1}`,
            value:
                option.value ??
                option.id ??
                option.text ??
                option.label ??
                String(index),
        };
    });
}

function getChoiceSelectionMetadata(question) {
    const content = question?.content || {};
    const explicitCount = [
        content.requiredSelections,
        content.selectionCount,
        content.numberOfAnswers,
        content.answerCount,
    ].map(Number).find((value) => Number.isInteger(value) && value > 1);
    const prompt = [getQuestionText(content), getQuestionInstruction(content)]
        .filter((value) => typeof value === "string")
        .join(" ");
    const match = prompt.match(/\b(?:choose|select)\s+(one|two|three|four|five|1|2|3|4|5)\b/i);
    const counts = { one: 1, two: 2, three: 3, four: 4, five: 5 };
    const instructionCount = match
        ? Number(counts[match[1].toLowerCase()] || match[1])
        : null;
    const requiredCount = explicitCount || (instructionCount > 1 ? instructionCount : null);

    return {
        isMultiSelect: question?.questionType === "MULTIPLE_SELECT" || requiredCount !== null,
        requiredCount,
    };
}

function normalizeQuestions(response) {
    let data = response;

    for (let i = 0; i < 6; i++) {
        if (Array.isArray(data)) break;

        if (Array.isArray(data?.questions)) {
            data = data.questions;
            break;
        }

        if (Array.isArray(data?.items)) {
            data = data.items;
            break;
        }

        if (data?.data !== undefined) {
            data = data.data;
            continue;
        }

        break;
    }

    if (!Array.isArray(data)) {
        console.error("Unexpected questions response:", response);
        return [];
    }

    return data.map((question) => ({
        ...question,
        content:
            question.content && typeof question.content === "object"
                ? question.content
                : { question: question.content || "" },
    }));
}

function unwrapResponse(response) {
    let data = response;

    for (let i = 0; i < 5; i++) {
        if (!data || typeof data !== "object") break;

        if (data.attempt) {
            data = data.attempt;
            continue;
        }

        if (data.data !== undefined) {
            data = data.data;
            continue;
        }

        break;
    }

    return data;
}

function getInitialAnswer(answer) {
    if (answer === undefined || answer === null) return "";

    if (
        typeof answer === "object" &&
        !Array.isArray(answer) &&
        "value" in answer &&
        Object.keys(answer).length === 1
    ) {
        return answer.value ?? "";
    }

    return answer;
}

function getSectionFromQuestion(question) {
    return question?.testPart?.testModule?.section || "LISTENING";
}

function getPartKey(question) {
    const partId =
        question?.testPart?.id ?? question?.testPartId ?? "main";

    return `${getSectionFromQuestion(question)}::${partId}`;
}

function getQuestionPartNumber(question) {
    const part = question?.testPart;

    const number = Number(
        part?.partNumber ??
        part?.partIndex ??
        part?.position ??
        part?.order
    );

    return Number.isInteger(number) && number >= 1 && number <= 3
        ? number
        : null;
}

function getQuestionNumber(question, index = 0) {
    const number = Number(question?.questionNumber);

    return Number.isInteger(number) && number > 0
        ? number
        : index + 1;
}

function getWritingTaskNumber(question) {
    if (question?.writingTaskNumber === 1 || question?.writingTaskNumber === 2) {
        return question.writingTaskNumber;
    }
    const questionType = typeof question === "string" ? question : question?.questionType;
    if (["REPORT", "LETTER"].includes(questionType)) return 1;
    if (questionType === "ESSAY") return 2;
    return null;
}

function isAnswered(answer) {
    if (Array.isArray(answer)) return answer.length > 0;

    if (answer && typeof answer === "object") {
        return Object.values(answer).some(
            (value) =>
                value !== "" &&
                value !== null &&
                value !== undefined
        );
    }

    return answer !== undefined && answer !== null && answer !== "";
}

function formatTime(seconds) {
    const safeSeconds = Math.max(0, Math.floor(seconds || 0));

    const hours = Math.floor(safeSeconds / 3600);
    const minutes = Math.floor((safeSeconds % 3600) / 60);
    const remaining = safeSeconds % 60;

    return [hours, minutes, remaining]
        .map((value) => String(value).padStart(2, "0"))
        .join(":");
}

function getErrorMessage(error, fallback) {
    return error?.response?.data?.message || error?.message || fallback;
}

function countWords(value) {
    if (typeof value !== "string") return 0;
    const trimmed = value.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
}

const BLANK_PATTERN = /_{2,}|\[\s*\]|\[blank\]/i;

// Splits "... spend so much ____ collecting fuel" around the gap.
function splitAtBlank(text) {
    if (typeof text !== "string") return null;

    const match = text.match(BLANK_PATTERN);
    if (!match) return null;

    return [
        text.slice(0, match.index),
        text.slice(match.index + match[0].length),
    ];
}

// Resolve CMS blank IDs in passage text without changing the answer payload.
function renderPassageBlanks(text, fields, renderBlank, requireAll = true) {
    if (typeof text !== "string" || !Array.isArray(fields)) return null;
    const byId = new Map(fields.map((field, index) => [
        String(field.id ?? field.key ?? field.name ?? `field_${index + 1}`),
        { field, index },
    ]));
    const pattern = /\{\{\s*([^{}]+?)\s*\}\}/g;
    const matches = [...text.matchAll(pattern)];
    if (!matches.length || matches.some((match) => !byId.has(match[1]))) return null;
    if (requireAll && new Set(matches.map((match) => match[1])).size !== byId.size) return null;
    const nodes = [];
    let offset = 0;
    for (const match of matches) {
        nodes.push(text.slice(offset, match.index));
        const { field, index } = byId.get(match[1]);
        nodes.push(<React.Fragment key={`${match[1]}-${match.index}`}>{renderBlank(match[1], field, index)}</React.Fragment>);
        offset = match.index + match[0].length;
    }
    nodes.push(text.slice(offset));
    return nodes;
}

const compactBlankClass = "inline-flex max-w-full items-center gap-1 align-middle";
const compactInputClass = "h-7 w-24 rounded-sm border border-[#9ca3af] bg-white px-1.5 text-sm text-[#17212f] outline-none focus:border-[#3979d5] focus:ring-1 focus:ring-[#3979d5] disabled:bg-[#f5f5f5] sm:w-32";

function WritingQuestionImage({ attemptId, questionId, image }) {
    const [source, setSource] = useState("");
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        const controller = new AbortController();
        let objectUrl;
        setSource("");
        setFailed(false);
        if (typeof attemptService.getQuestionImage !== "function") { setFailed(true); return; }
        attemptService.getQuestionImage(attemptId, questionId, image.id, { signal: controller.signal })
            .then((blob) => {
                if (controller.signal.aborted) return;
                objectUrl = URL.createObjectURL(blob);
                setSource(objectUrl);
            })
            .catch(() => { if (!controller.signal.aborted) setFailed(true); });
        return () => {
            controller.abort();
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [attemptId, questionId, image.id]);
    if (failed) return <p role="status" className="text-sm text-[#64748b]">Unable to load {image.fileName || "task image"}.</p>;
    if (!source) return <p role="status" className="text-sm text-[#64748b]">Loading task image…</p>;
    return <img src={source} alt={image.fileName || "Writing task chart"} onError={() => setFailed(true)}
        className="mx-auto h-auto max-w-full object-contain" />;
}

// Finds the marking info (from the review API) for one exam question.
function lookupReviewQuestion(reviewIndex, question, number) {
    if (!reviewIndex) return null;

    return (
        reviewIndex.byId[String(question.id)] ||
        reviewIndex.byNumber[number] ||
        null
    );
}

const normalizeAnswer = (value) =>
    String(value ?? "")
        .trim()
        .toLowerCase()
        .replace(/[_\s]+/g, " ");

// Is this answer option one of the correct answers?
function isCorrectOption(option, index, correctList) {
    const letter = String.fromCharCode(65 + index).toLowerCase();
    const targets = [option.value, option.label].map(normalizeAnswer);

    return correctList.some((item) => {
        const value = normalizeAnswer(item);
        return value === letter || targets.includes(value);
    });
}

// "correct" | "wrong" | null for one option row in review mode.
function getOptionState(review, option, index, selected) {
    if (!review) return null;

    if (isCorrectOption(option, index, review.correct)) return "correct";

    if (selected && review.status !== "pending") return "wrong";

    return null;
}

const OPTION_STATE_CLASS = {
    correct: "bg-[#DDF5E8] text-black",
    wrong: "bg-[#FDD8D8] text-black",
};

// Border colour for text inputs / selects in review mode.
function getReviewBorder(review) {
    if (!review || review.status === "pending") return undefined;

    return {
        borderColor: review.status === "correct" ? GOOD : BAD,
        borderWidth: 2,
    };
}

const SUMMARY_TEXT = {
    LISTENING: "Listen and answer questions",
    READING: "Read the text and answer questions",
    WRITING: "Complete the writing task",
    SPEAKING: "Answer questions",
};

// Turns whatever the speaking API returns into one feedback shape.
//   { accuracy: 0-100, polished: string, words: [{ word, score, feedback }] }
// Returns null when no feedback is available yet.
function normalizeSpeakingFeedback(result) {
    const source =
        result?.feedback ||
        result?.transcription?.feedback ||
        result?.pronunciation ||
        result?.assessment ||
        null;

    if (!source || typeof source !== "object") return null;

    const rawWords = source.words || source.wordFeedback || [];

    const words = Array.isArray(rawWords)
        ? rawWords.map((item) => ({
            word: item.word || item.text || "",
            score: Math.round(
                Number(item.score ?? item.accuracy ?? item.confidence ?? 0)
            ),
            feedback: item.feedback || item.tip || "",
        }))
        : [];

    const accuracy = Number(
        source.accuracy ?? source.score ?? source.overall ?? NaN
    );

    return {
        accuracy: Number.isFinite(accuracy) ? Math.round(accuracy) : null,
        polished:
            source.polishedTranscript ||
            source.polished ||
            source.transcript ||
            "",
        words,
    };
}

function scoreColor(score) {
    if (score >= 80) return "#15803D";
    if (score >= 55) return "#B7791F";
    return "#8B0000";
}

function speakText(text, gender) {
    if (!text || typeof window === "undefined" || !window.speechSynthesis) {
        return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-GB";

    if (gender) {
        const voices = window.speechSynthesis.getVoices();

        const femalePattern = /female|woman|zira|samantha|susan|hazel|karen/i;
        const malePattern = /\bmale\b|david|daniel|george|mark|alex|james/i;

        const voice = voices.find((item) =>
            gender === "female"
                ? femalePattern.test(item.name)
                : malePattern.test(item.name) &&
                !femalePattern.test(item.name)
        );

        if (voice) utterance.voice = voice;
        utterance.pitch = gender === "female" ? 1.2 : 0.8;
    }

    window.speechSynthesis.speak(utterance);
}

// Keeps only the items that match; falls back to all items when none match.
function filterOrAll(items, predicate) {
    const matches = items.filter(predicate);
    return matches.length > 0 ? matches : items;
}

// ------------------------------------------------------------------
// PAGE
// ------------------------------------------------------------------

// EQUILX_ADMIN_PREVIEW_V2
export default function ExamPage({ preview = null, previewSection = null, onClosePreview } = {}) {
    const { attemptId } = useParams();
    const navigate = useNavigate();

    const [attempt, setAttempt] = useState(null);
    const [questions, setQuestions] = useState([]);
    const [answers, setAnswers] = useState({});

    const [activePartKey, setActivePartKey] = useState("");
    const [currentQuestion, setCurrentQuestion] = useState(0);
    const [scrollTarget, setScrollTarget] = useState("");

    // "Practice this section only": show just one question group.
    const [focusBlockKey, setFocusBlockKey] = useState("");

    // Drag-and-drop: the option picked for click-to-place (touch/fallback).
    // When set, the next drop target clicked receives this option.
    const [pickedDragValue, setPickedDragValue] = useState(null);

    const [showSubmitModal, setShowSubmitModal] = useState(false);
    const [showMenu, setShowMenu] = useState(false);

    // Result modal, then the review mode (answers + AI feedback on this page)
    const [showResult, setShowResult] = useState(false);
    const [reviewMode, setReviewMode] = useState(false);
    const [timeTaken, setTimeTaken] = useState(0);

    // Which "Explain more" note is open, per question
    const [openNotes, setOpenNotes] = useState({});

    // Layout controls
    const [textStep, setTextStep] = useState(1);
    const [split, setSplit] = useState(50);
    const [dragging, setDragging] = useState(false);

    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    const [savingQuestion, setSavingQuestion] = useState("");
    const [saveError, setSaveError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [submitted, setSubmitted] = useState(false);

    const [timeRemaining, setTimeRemaining] = useState(null);
    const [elapsedSeconds, setElapsedSeconds] = useState(0);

    // Speaking: result per question ({ submitted, feedback, status })
    const [speakingMap, setSpeakingMap] = useState({});

    // Speaking: the recording currently being worked on
    const [recordingActive, setRecordingActive] = useState(false);
    const [recordingBusy, setRecordingBusy] = useState(false);
    const [recordingError, setRecordingError] = useState("");
    const [recordingSeconds, setRecordingSeconds] = useState(0);
    const [recordingBlob, setRecordingBlob] = useState(null);
    const [audioFiles, setAudioFiles] = useState([]);
    const [recordingDuration, setRecordingDuration] = useState(0);
    const [recordingAudioUrl, setRecordingAudioUrl] = useState("");

    // Listening audio
    const [listeningAudioUrl, setListeningAudioUrl] = useState("");
    const [audioLoading, setAudioLoading] = useState(false);
    const [audioError, setAudioError] = useState("");

    const mediaRecorderRef = useRef(null);
    const mediaStreamRef = useRef(null);
    const recordingChunksRef = useRef([]);
    const recordingStartedAtRef = useRef(null);
    const recordingDurationRef = useRef(0);
    const speakingSubmissionRef = useRef({});
    const fileInputRef = useRef(null);

    // Serialized answer requests, separately for every question.
    const saveQueuesRef = useRef(new Map());
    const latestAnswersRef = useRef({});
    const pendingAnswersRef = useRef(new Map());

    const submittedRef = useRef(false);
    const submittingRef = useRef(false);
    const autoSubmitStartedRef = useRef(false);
    const mountedRef = useRef(true);
    const elapsedRef = useRef(0);

    const splitContainerRef = useRef(null);
    const leftScrollRef = useRef(null);
    const rightScrollRef = useRef(null);
    const writingSubmittedTasksRef = useRef(new Set());

    const audioRef = useRef(null);

    const totalQuestions = questions.length;
    const fontScale = TEXT_SCALES[textStep];

    // ----------------------------------------------------------------
    // Derived structure: parts -> question groups
    // ----------------------------------------------------------------

    const allParts = useMemo(() => {
        const map = new Map();

        questions.forEach((question, index) => {
            const key = getPartKey(question);

            if (!map.has(key)) {
                map.set(key, {
                    key,
                    section: getSectionFromQuestion(question),
                    part: question.testPart || null,
                    items: [],
                });
            }

            map.get(key).items.push({ question, index });
        });

        const counters = {};

        return Array.from(map.values()).map((part) => {
            counters[part.section] = (counters[part.section] || 0) + 1;

            const passage = part.items
                .map((item) => item.question.questionGroup?.passage)
                .find(Boolean);

            return { ...part, number: counters[part.section], passage };
        });
    }, [questions]);

    const activePart =
        allParts.find((part) => part.key === activePartKey) ||
        allParts[0] ||
        null;

    const activeSection = activePart?.section || "LISTENING";
    const activePartIndex = activePart
        ? allParts.findIndex((part) => part.key === activePart.key)
        : 0;

    const sectionParts = allParts.filter(
        (part) => part.section === activeSection
    );

    const sectionsPresent = sections.filter((section) =>
        allParts.some((part) => part.section === section.id)
    );

    // The modules this practice test contains, e.g. ["Reading"].
    const takenSkills = useMemo(
        () =>
            SKILL_NAMES.filter((name) =>
                allParts.some(
                    (part) => SECTION_META[part.section]?.label === name
                )
            ),
        [allParts]
    );

    // Result, answer review and AI feedback (starts loading after submit).
    const practiceResult = usePracticeResult({
        attemptId,
        enabled: submitted && !preview,
        skills: takenSkills,
    });

    // Marking info for one exam question (only in review mode).
    const getReview = (question) => {
        if (!reviewMode) return null;

        const number = getQuestionNumber(
            question,
            questions.indexOf(question)
        );

        const reviewQuestion = lookupReviewQuestion(
            practiceResult.reviewIndex,
            question,
            number
        );

        if (!reviewQuestion) return null;

        return {
            status: getAnswerStatus(reviewQuestion),
            correct: getCorrectAnswers(reviewQuestion),
            explanation:
                reviewQuestion.explanation ??
                reviewQuestion.answerKey?.explanation,
            trap:
                reviewQuestion.trap ??
                reviewQuestion.trapExplanation ??
                reviewQuestion.commonTrap ??
                reviewQuestion.trapNote,
        };
    };

    // Items the passage highlighter needs: the REVIEW question for every
    // exam question of the active part, keyed by the exam question id.
    const reviewItems = useMemo(() => {
        if (!reviewMode || !activePart || !practiceResult.reviewIndex) {
            return [];
        }

        return activePart.items
            .map(({ question, index }) => {
                const number = getQuestionNumber(question, index);

                const reviewQuestion = lookupReviewQuestion(
                    practiceResult.reviewIndex,
                    question,
                    number
                );

                return reviewQuestion
                    ? { question: reviewQuestion, key: question.id, number }
                    : null;
            })
            .filter(Boolean);
    }, [reviewMode, activePart, practiceResult.reviewIndex]);

    const blocks = useMemo(() => {
        if (!activePart) return [];

        const result = [];

        activePart.items.forEach((item) => {
            const group = item.question.questionGroup || null;
            const groupKey =
                group?.id ?? item.question.questionGroupId ?? "default";

            const last = result[result.length - 1];

            if (last && last.key === groupKey) {
                last.items.push(item);
            } else {
                result.push({ key: groupKey, group, items: [item] });
            }
        });

        return result;
    }, [activePart]);

    const visibleBlocks = focusBlockKey
        ? blocks.filter((block) => String(block.key) === focusBlockKey)
        : blocks;

    const hasPassage = activeSection === "READING" && Boolean(activePart?.passage);

    const currentPart = activePart?.part || null;

    const isListening = activeSection === "LISTENING";
    const isSpeaking = activeSection === "SPEAKING";
    const isWriting = activeSection === "WRITING";
    const isObjective = isListening || activeSection === "READING";

    const firstItem = activePart?.items?.[0];
    const lastItem = activePart?.items?.[activePart.items.length - 1];

    const rangeFrom = firstItem
        ? getQuestionNumber(firstItem.question, firstItem.index)
        : "";
    const rangeTo = lastItem
        ? getQuestionNumber(lastItem.question, lastItem.index)
        : "";

    // Speaking works one question at a time.
    const speakingIndexes = useMemo(
        () =>
            questions
                .map((question, index) => ({ question, index }))
                .filter(
                    (item) =>
                        getSectionFromQuestion(item.question) === "SPEAKING"
                )
                .map((item) => item.index),
        [questions]
    );

    const speakingPosition = speakingIndexes.indexOf(currentQuestion);
    const speakingQuestion = isSpeaking ? questions[currentQuestion] : null;
    const speakingQuestionId = speakingQuestion?.id || "";

    const isQuestionDone = useCallback(
        (question) => {
            if (!question) return false;

            if (getSectionFromQuestion(question) === "SPEAKING") {
                return Boolean(speakingMap[question.id]?.submitted);
            }

            return isAnswered(answers[question.id]);
        },
        [answers, speakingMap]
    );

    const answeredCount = useMemo(
        () => questions.filter((question) => isQuestionDone(question)).length,
        [questions, isQuestionDone]
    );

    const title =
        attempt?.testVersion?.test?.title || "IELTS Practice Test";

    const stopMediaStream = useCallback(() => {
        if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach((track) => {
                track.stop();
            });

            mediaStreamRef.current = null;
        }
    }, []);

    // ----------------------------------------------------------------
    // Load exam
    // ----------------------------------------------------------------

    const loadExam = useCallback(async () => {
        if (preview) {
            const loaded = normalizeQuestions(preview.questions).filter(q => !previewSection || getSectionFromQuestion(q) === previewSection);
            setAttempt({ testVersion: {test:{title:preview.title}, modules:preview.modules || []} });
            setQuestions(loaded);
            setAnswers({});
            latestAnswersRef.current = {};
            pendingAnswersRef.current.clear();
            setLoadError("");
            setTimeRemaining(null);
            if (loaded.length) {
                setCurrentQuestion(0);
                setActivePartKey(getPartKey(loaded[0]));
            }
            setLoading(false);
            return;
        }
        if (!attemptId) {
            setLoadError("Attempt ID is missing.");
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setLoadError("");

            const [attemptResponse, questionResponse, answerResponse] =
                await Promise.all([
                    attemptService.getAttempt(attemptId),
                    attemptService.getQuestions(attemptId),
                    attemptService.getAnswers(attemptId).catch(() => null),
                ]);

            const attemptData = unwrapResponse(attemptResponse);

            if (!attemptData?.id) {
                throw new Error("Attempt details could not be loaded.");
            }

            const loadedQuestions = normalizeQuestions(questionResponse);

            // Restore existing Speaking submissions.
            const hasSpeakingQuestions = loadedQuestions.some(
                (question) => getSectionFromQuestion(question) === "SPEAKING"
            );

            if (hasSpeakingQuestions) {
                try {
                    const speakingResponse =
                        await attemptService.getSpeakingSubmissions(attemptId);

                    const speakingData = unwrapResponse(speakingResponse);

                    const speakingSubmissions = Array.isArray(speakingData)
                        ? speakingData
                        : speakingData?.items || [];

                    speakingSubmissionRef.current = {};

                    const restoredSpeaking = {};

                    speakingSubmissions.forEach((submission) => {
                        if (!submission?.id) return;

                        const key = submission.questionId
                            ? submission.questionId
                            : `part:${submission.partNumber}`;

                        speakingSubmissionRef.current[key] = submission.id;

                        const hasRecording = Boolean(
                            submission.recordings?.some(
                                (recording) => recording?.id
                            )
                        );

                        if (submission.questionId && hasRecording) {
                            restoredSpeaking[submission.questionId] = {
                                submitted: true,
                                feedback: normalizeSpeakingFeedback(submission),
                            };
                        }
                    });

                    setSpeakingMap(restoredSpeaking);
                } catch (speakingError) {
                    // A failed speaking lookup must not block the whole exam.
                    console.error("Speaking restore error:", speakingError);
                }
            }

            const answerData = answerResponse
                ? unwrapResponse(answerResponse)
                : null;

            const answerItems =
                answerData?.answers || attemptData.answers || [];

            const restoredAnswers = {};

            if (Array.isArray(answerItems)) {
                answerItems.forEach((item) => {
                    if (item?.questionId) {
                        restoredAnswers[item.questionId] = getInitialAnswer(
                            item.answer
                        );
                    }
                });
            }

            latestAnswersRef.current = restoredAnswers;

            setAttempt(attemptData);
            setQuestions(loadedQuestions);
            setAnswers(restoredAnswers);

            const isAlreadySubmitted = [
                "SUBMITTED",
                "AUTO_SUBMITTED",
            ].includes(attemptData.status);

            submittedRef.current = isAlreadySubmitted;
            setSubmitted(isAlreadySubmitted);

            if (loadedQuestions.length > 0) {
                setCurrentQuestion(0);
                setActivePartKey(getPartKey(loadedQuestions[0]));
            }

            autoSubmitStartedRef.current = false;

            if (attemptData.deadlineAt) {
                const remaining = Math.floor(
                    (new Date(attemptData.deadlineAt).getTime() - Date.now()) /
                    1000
                );

                setTimeRemaining(Math.max(remaining, 0));
            } else {
                setTimeRemaining(null);
            }

            // Time spent so far (or in total, for an attempt that is already submitted).
            const startedAtMs = new Date(
                attemptData.startedAt || attemptData.createdAt || Date.now()
            ).getTime();

            const endedAtMs =
                isAlreadySubmitted && attemptData.submittedAt
                    ? new Date(attemptData.submittedAt).getTime()
                    : Date.now();

            const elapsed =
                Number.isFinite(startedAtMs) && Number.isFinite(endedAtMs)
                    ? Math.max(0, Math.floor((endedAtMs - startedAtMs) / 1000))
                    : 0;

            elapsedRef.current = elapsed;
            setElapsedSeconds(elapsed);

            // Opening an already submitted attempt goes straight to the review.
            if (isAlreadySubmitted) {
                setTimeTaken(elapsed);
                setReviewMode(true);
            }
        } catch (error) {
            console.error("Exam loading error:", error);

            setLoadError(getErrorMessage(error, "Unable to load exam."));
        } finally {
            setLoading(false);
        }
    }, [attemptId, preview, previewSection]);

    useEffect(() => {
        mountedRef.current = true;

        loadExam();

        return () => {
            mountedRef.current = false;

            if (mediaRecorderRef.current?.state === "recording") {
                mediaRecorderRef.current.ondataavailable = null;
                mediaRecorderRef.current.onstop = null;

                try {
                    mediaRecorderRef.current.stop();
                } catch {
                    // Recorder may already be stopped.
                }
            }

            stopMediaStream();

            if (typeof window !== "undefined" && window.speechSynthesis) {
                window.speechSynthesis.cancel();
            }
        };
    }, [loadExam, stopMediaStream]);

    // Timer: countdown when the attempt has a deadline, otherwise count up.
    const hasDeadline = timeRemaining !== null;

    useEffect(() => {
        if (preview || submitted || loading) return undefined;

        const interval = window.setInterval(() => {
            elapsedRef.current += 1;
            setElapsedSeconds((value) => value + 1);

            if (hasDeadline) {
                setTimeRemaining((value) =>
                    value === null ? value : Math.max(0, value - 1)
                );
            }
        }, 1000);

        return () => window.clearInterval(interval);
    }, [hasDeadline, submitted, loading, preview]);

    // Listening audio loader
    useEffect(() => {
        const partId = currentPart?.id;

        if (!isListening || (!attemptId && !preview) || !partId) {
            setListeningAudioUrl("");
            setAudioError("");
            setAudioLoading(false);
            return;
        }

        let cancelled = false;
        let objectUrl = "";

        const controller = new AbortController();

        const loadAudio = async () => {
            setAudioLoading(true);
            setAudioError("");
            setListeningAudioUrl("");

            try {
                const audioBlob = preview
                    ? await preview.loadAudio(partId)
                    : (await attemptService.getListeningAudio(attemptId, partId, { signal: controller.signal })).data;
                if (cancelled) return;
                objectUrl = URL.createObjectURL(audioBlob);
                setListeningAudioUrl(objectUrl);
            } catch (error) {
                if (!cancelled && error.name !== "CanceledError") {
                    setAudioError(
                        "Unable to load listening audio. Please try again."
                    );
                }
            } finally {
                if (!cancelled) {
                    setAudioLoading(false);
                }
            }
        };

        loadAudio();

        return () => {
            cancelled = true;
            controller.abort();

            if (objectUrl) {
                URL.revokeObjectURL(objectUrl);
            }
        };
    }, [isListening, attemptId, currentPart?.id, preview]);

    // ----------------------------------------------------------------
    // Saving answers
    // ----------------------------------------------------------------

    const saveAnswer = useCallback(
        async (questionId, value) => {
            if (preview) { pendingAnswersRef.current.delete(questionId); return; }
            if (!attemptId || !questionId || submittedRef.current) {
                return;
            }

            const previousRequest =
                saveQueuesRef.current.get(questionId) || Promise.resolve();

            const request = previousRequest
                .catch(() => undefined)
                .then(async () => {
                    if (submittedRef.current) return;

                    await attemptService.saveAnswer(
                        attemptId,
                        questionId,
                        value
                    );

                    pendingAnswersRef.current.delete(questionId);
                });

            saveQueuesRef.current.set(questionId, request);

            if (mountedRef.current) {
                setSavingQuestion(questionId);
                setSaveError("");
            }

            try {
                await request;
            } catch (error) {
                pendingAnswersRef.current.set(questionId, value);

                if (mountedRef.current) {
                    setSaveError(
                        getErrorMessage(
                            error,
                            "Answer could not be saved. Please retry."
                        )
                    );
                }

                throw error;
            } finally {
                if (saveQueuesRef.current.get(questionId) === request) {
                    saveQueuesRef.current.delete(questionId);
                }

                if (mountedRef.current) {
                    setSavingQuestion((previous) =>
                        previous === questionId ? "" : previous
                    );
                }
            }
        },
        [attemptId, preview]
    );

    const selectAnswer = useCallback(
        (questionId, value) => {
            if (submittedRef.current) return;

            latestAnswersRef.current = {
                ...latestAnswersRef.current,
                [questionId]: value,
            };

            pendingAnswersRef.current.set(questionId, value);

            setAnswers((previous) => ({
                ...previous,
                [questionId]: value,
            }));

            saveAnswer(questionId, value).catch(() => undefined);
        },
        [saveAnswer]
    );

    const flushPendingAnswers = useCallback(async () => {
        const pending = Array.from(pendingAnswersRef.current.entries());

        if (pending.length === 0) return;

        const results = await Promise.allSettled(
            pending.map(([questionId, value]) => saveAnswer(questionId, value))
        );

        const failed = results.filter((result) => result.status === "rejected");

        if (failed.length > 0 || pendingAnswersRef.current.size > 0) {
            throw new Error(
                "Some answers could not be saved. Please retry before submitting."
            );
        }
    }, [saveAnswer]);

    // ----------------------------------------------------------------
    // Navigation
    // ----------------------------------------------------------------

    const goToQuestion = useCallback(
        (index) => {
            const question = questions[index];
            if (!question) return;

            setCurrentQuestion(index);
            setActivePartKey(getPartKey(question));
            setScrollTarget(question.id);
            setPickedDragValue(null);
        },
        [questions]
    );

    const goToPart = useCallback(
        (key) => {
            const part = allParts.find((item) => item.key === key);
            if (!part) return;

            setActivePartKey(key);
            setCurrentQuestion(part.items[0].index);
            setShowMenu(false);
            setPickedDragValue(null);
        },
        [allParts]
    );

    const changeSection = useCallback(
        (section) => {
            const part = allParts.find((item) => item.section === section);
            if (part) goToPart(part.key);
        },
        [allParts, goToPart]
    );

    const previousPart = () => {
        if (activePartIndex > 0) goToPart(allParts[activePartIndex - 1].key);
    };

    const nextPart = () => {
        if (activePartIndex < allParts.length - 1) {
            goToPart(allParts[activePartIndex + 1].key);
        }
    };

    const previousSpeakingQuestion = () => {
        if (speakingPosition > 0) {
            goToQuestion(speakingIndexes[speakingPosition - 1]);
        }
    };

    const nextSpeakingQuestion = () => {
        if (
            speakingPosition >= 0 &&
            speakingPosition < speakingIndexes.length - 1
        ) {
            goToQuestion(speakingIndexes[speakingPosition + 1]);
        }
    };

    // Clicking a highlighted answer in the passage jumps to its question.
    const pickMark = (questionId) => {
        const index = questions.findIndex(
            (question) => String(question.id) === String(questionId)
        );

        if (index >= 0) goToQuestion(index);
    };

    const toggleNote = (questionId) =>
        setOpenNotes((previous) => ({
            ...previous,
            [questionId]: !previous[questionId],
        }));

    // Reset scroll positions and focus mode when the part changes.
    useEffect(() => {
        if (leftScrollRef.current) leftScrollRef.current.scrollTop = 0;
        if (rightScrollRef.current) rightScrollRef.current.scrollTop = 0;

        setFocusBlockKey("");
    }, [activePartKey]);

    // Scroll to a question picked from the part bar.
    useEffect(() => {
        if (!scrollTarget) return;

        const element = document.getElementById(`q-${scrollTarget}`);

        if (element) {
            element.scrollIntoView({ behavior: "smooth", block: "center" });
        }

        // In review mode also bring the highlighted answer into view in the passage.
        const mark = leftScrollRef.current?.querySelector(
            `[data-mark="${scrollTarget}"]`
        );

        if (mark) {
            mark.scrollIntoView({ behavior: "smooth", block: "center" });
        }

        setScrollTarget("");
    }, [scrollTarget, activePartKey]);

    // "current" | "answered" | "unanswered" | "correct" | "wrong"
    const getQuestionStatus = (index) => {
        const question = questions[index];

        if (!question) return "unanswered";

        if (reviewMode) {
            const review = getReview(question);

            if (review) {
                if (review.status === "correct") return "correct";
                if (review.status === "pending") return "unanswered";
                return "wrong";
            }

            // Writing / Speaking (no marking data): show done / not done.
            return isQuestionDone(question) ? "answered" : "unanswered";
        }

        if (index === currentQuestion) return "current";

        return isQuestionDone(question) ? "answered" : "unanswered";
    };

    // ----------------------------------------------------------------
    // Resizable divider
    // ----------------------------------------------------------------

    useEffect(() => {
        if (!dragging) return undefined;

        const onMove = (event) => {
            const rect = splitContainerRef.current?.getBoundingClientRect();
            if (!rect || rect.width === 0) return;

            const percent = ((event.clientX - rect.left) / rect.width) * 100;
            setSplit(Math.min(75, Math.max(25, percent)));
        };

        const onUp = () => setDragging(false);

        const previousSelect = document.body.style.userSelect;
        document.body.style.userSelect = "none";

        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);

        return () => {
            document.body.style.userSelect = previousSelect;
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
        };
    }, [dragging]);

    // ----------------------------------------------------------------
    // Submit
    // ----------------------------------------------------------------

    const handleSubmit = useCallback(
        async () => {
            if (preview) { onClosePreview?.(); return; }
            if (!attemptId || submittingRef.current || submittedRef.current) {
                return;
            }

            try {
                submittingRef.current = true;
                setSubmitting(true);
                setSaveError("");

                // 1. Save all pending answers first.
                await flushPendingAnswers();

                // 2. Collect Writing questions by IELTS task number.
                const writingQuestions = questions.filter(
                    (question) =>
                        getSectionFromQuestion(question) === "WRITING" &&
                        getWritingTaskNumber(question)
                );

                const writingTasks = new Map();

                writingQuestions.forEach((question) => {
                    const taskNumber = getWritingTaskNumber(question);

                    if (!writingTasks.has(taskNumber)) {
                        writingTasks.set(taskNumber, []);
                    }

                    writingTasks.get(taskNumber).push(question);
                });

                // 3. Submit each non-empty Writing task.
                for (const [taskNumber, taskQuestions] of writingTasks) {
                    if (writingSubmittedTasksRef.current.has(taskNumber)) {
                        continue;
                    }

                    if (taskQuestions.length > 1) {
                        throw new Error(
                            `Multiple questions found for Writing Task ${taskNumber}. Please contact support.`
                        );
                    }

                    const question = taskQuestions[0];
                    const responseText = String(
                        latestAnswersRef.current[question.id] ?? ""
                    ).trim();

                    // Empty tasks are not submitted.
                    if (!responseText) continue;

                    const writingResponse = await attemptService.submitWriting(
                        attemptId,
                        { taskNumber, responseText }
                    );

                    if (!writingResponse?.success) {
                        throw new Error(
                            writingResponse?.message ||
                            `Unable to submit Writing Task ${taskNumber}.`
                        );
                    }

                    writingSubmittedTasksRef.current.add(taskNumber);
                }

                // 4. Submit the final attempt.
                const response = await attemptService.submitAttempt(attemptId);

                if (!response?.success) {
                    throw new Error(response?.message || "Submission failed.");
                }

                submittedRef.current = true;
                setSubmitted(true);
                setShowSubmitModal(false);

                stopMediaStream();

                // Show the result modal straight away (no page change).
                setTimeTaken(elapsedRef.current);
                setReviewMode(false);
                setShowResult(true);
            } catch (error) {
                setSaveError(getErrorMessage(error, "Unable to submit exam."));
            } finally {
                submittingRef.current = false;
                setSubmitting(false);
            }
        },
        [attemptId, questions, flushPendingAnswers, stopMediaStream, preview, onClosePreview]
    );

    // Auto-submit when the countdown reaches zero.
    useEffect(() => {
        if (
            !preview && timeRemaining === 0 &&
            !submittedRef.current &&
            !autoSubmitStartedRef.current
        ) {
            autoSubmitStartedRef.current = true;
            handleSubmit();
        }
    }, [timeRemaining, handleSubmit, preview]);

    // Closing the result modal opens the review (answers + AI feedback) on this page.
    const closeResult = useCallback(() => {
        setShowResult(false);
        setReviewMode(true);
    }, []);

    // ----------------------------------------------------------------
    // Speaking: record / upload / submit, one question at a time
    // ----------------------------------------------------------------

    const resetRecording = useCallback(() => {
        if (mediaRecorderRef.current?.state === "recording") {
            mediaRecorderRef.current.ondataavailable = null;
            mediaRecorderRef.current.onstop = null;

            try {
                mediaRecorderRef.current.stop();
            } catch {
                // Recorder may already be stopped.
            }
        }

        stopMediaStream();

        setRecordingActive(false);
        setRecordingBusy(false);
        setRecordingBlob(null);
        setAudioFiles([]);
        setRecordingDuration(0);
        setRecordingSeconds(0);
        setRecordingError("");
    }, [stopMediaStream]);

    // A recording belongs to one question: drop it when the question changes.
    useEffect(() => {
        resetRecording();

        if (preview || !attemptId || !speakingQuestionId) return undefined;
        let active = true;
        getSpeakingAudioDraft(attemptId, speakingQuestionId)
            .then((files) => {
                if (!active || !files.length) return;
                setAudioFiles(files);
                setRecordingBlob(files[0]);
                setRecordingError("");
            })
            .catch((error) => {
                console.warn("Speaking audio draft could not be restored:", error.message);
            });

        if (typeof window !== "undefined" && window.speechSynthesis) {
            window.speechSynthesis.cancel();
        }
        return () => { active = false; };
    }, [attemptId, speakingQuestionId, resetRecording, preview]);

    useEffect(() => {
        if (!recordingBlob) {
            setRecordingAudioUrl("");
            return undefined;
        }

        const audioUrl = URL.createObjectURL(recordingBlob);

        setRecordingAudioUrl(audioUrl);

        return () => {
            URL.revokeObjectURL(audioUrl);
        };
    }, [recordingBlob]);

    useEffect(() => {
        if (!recordingActive) return undefined;

        const interval = window.setInterval(() => {
            if (recordingStartedAtRef.current) {
                setRecordingSeconds(
                    Math.floor(
                        (Date.now() - recordingStartedAtRef.current) / 1000
                    )
                );
            }
        }, 500);

        return () => window.clearInterval(interval);
    }, [recordingActive]);

    const startSpeakingRecording = useCallback(async () => {
        if (preview) { setRecordingError("Recording is disabled in admin preview. No audio is saved."); return; }
        if (submittedRef.current || recordingActive || recordingBusy) return;

        if (!navigator.mediaDevices?.getUserMedia) {
            setRecordingError(
                "Your browser does not support microphone recording."
            );
            return;
        }

        if (typeof MediaRecorder === "undefined") {
            setRecordingError(
                "Audio recording is not supported in this browser."
            );
            return;
        }

        try {
            setRecordingError("");
            setRecordingBlob(null);
            setAudioFiles([]);

            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                },
            });

            mediaStreamRef.current = stream;

            const supportedMimeTypes = [
                "audio/webm;codecs=opus",
                "audio/webm",
                "audio/mp4",
            ];

            const mimeType = supportedMimeTypes.find((type) =>
                MediaRecorder.isTypeSupported(type)
            );

            const recorder = mimeType
                ? new MediaRecorder(stream, { mimeType })
                : new MediaRecorder(stream);

            mediaRecorderRef.current = recorder;
            recordingChunksRef.current = [];
            recordingStartedAtRef.current = Date.now();
            recordingDurationRef.current = 0;

            recorder.ondataavailable = (event) => {
                if (event.data?.size > 0) {
                    recordingChunksRef.current.push(event.data);
                }
            };

            recorder.onerror = () => {
                setRecordingError("An error occurred while recording audio.");
                setRecordingActive(false);
                stopMediaStream();
            };

            recorder.onstop = () => {
                const durationSeconds =
                    recordingDurationRef.current ||
                    (Date.now() - recordingStartedAtRef.current) / 1000;

                const blob = new Blob(recordingChunksRef.current, {
                    type: recorder.mimeType || "audio/webm",
                });
                const extension = recorder.mimeType?.includes("mp4") ? "m4a" : "webm";
                const file = new File([blob], `speaking-recording-${Date.now()}.${extension}`, {
                    type: recorder.mimeType || "audio/webm",
                });

                recordingChunksRef.current = [];

                stopMediaStream();

                setRecordingActive(false);
                setRecordingDuration(durationSeconds);
                setAudioFiles([file]);
                setRecordingBlob(file);
                saveSpeakingAudioDraft(attemptId, speakingQuestionId, [file]).catch((error) => {
                    setRecordingError(getErrorMessage(error, "Could not save this recording on your device."));
                });
            };

            recorder.start(1000);

            setRecordingActive(true);
            setRecordingSeconds(0);
        } catch (error) {
            stopMediaStream();
            setRecordingActive(false);

            setRecordingError(
                getErrorMessage(error, "Unable to start microphone recording.")
            );
        }
    }, [attemptId, recordingActive, recordingBusy, speakingQuestionId, stopMediaStream, preview]);

    const stopSpeakingRecording = useCallback(() => {
        const recorder = mediaRecorderRef.current;

        if (recorder?.state === "recording") {
            recordingDurationRef.current = Math.max(
                1,
                Math.floor((Date.now() - recordingStartedAtRef.current) / 1000)
            );

            recorder.stop();
        }
    }, []);

    const handleAudioFile = useCallback((event) => {
        if (preview) { event.target.value = ""; setRecordingError("Audio upload is disabled in admin preview."); return; }
        const files = Array.from(event.target.files || []);
        event.target.value = "";
        if (!files.length) return;
        if (files.some((file) => !file.type.startsWith("audio/") || !file.size)) {
            setRecordingError("Please choose an audio file.");
            return;
        }
        if (files.some((file) => file.size > MAX_AUDIO_BYTES)) {
            setRecordingError(
                "Audio file exceeds the maximum allowed size of 25 MB."
            );
            return;
        }

        if (audioFiles.length + files.length > 1) {
            setRecordingError("Use one audio recording per Speaking question. Remove the existing file before adding another.");
            return;
        }
        const next = [...audioFiles, ...files];
        setAudioFiles(next);
        setRecordingError("");
        const file = next[0];
        setRecordingBlob(file);
        saveSpeakingAudioDraft(attemptId, speakingQuestionId, next).catch((error) => {
            setRecordingError(getErrorMessage(error, "Could not save this audio draft on your device."));
        });
        setRecordingDuration(0);
        setRecordingSeconds(0);

        // Read the real duration from the file.
        const probe = new Audio();
        const probeUrl = URL.createObjectURL(file);

        probe.preload = "metadata";
        probe.src = probeUrl;

        probe.onloadedmetadata = () => {
            if (Number.isFinite(probe.duration)) {
                setRecordingDuration(probe.duration);
                setRecordingSeconds(Math.floor(probe.duration));
            }

            URL.revokeObjectURL(probeUrl);
        };

        probe.onerror = () => URL.revokeObjectURL(probeUrl);
    }, [attemptId, audioFiles, speakingQuestionId, preview]);

    const submitSpeakingAnswer = useCallback(async () => {
        if (preview) { setRecordingError("Speaking submission is disabled in admin preview."); return; }
        const question = speakingQuestion;

        if (!question || !recordingBlob || recordingBusy) return;

        if (audioFiles.length > 1) {
            setRecordingError("Keep one audio file for this question before submitting.");
            return;
        }

        if (recordingBlob.size === 0) {
            setRecordingError("The recording is empty.");
            return;
        }

        const partNumber = getQuestionPartNumber(question);

        if (!partNumber) {
            setRecordingError(
                "Speaking part number is missing from the question data."
            );
            return;
        }

        try {
            setRecordingBusy(true);
            setRecordingError("");

            // 1. Find or create the submission for this question.
            let submissionId = speakingSubmissionRef.current[question.id];

            if (!submissionId) {
                const submissionResponse =
                    await attemptService.createSpeakingSubmission(attemptId, {
                        partNumber,
                        questionId: question.id,
                        consentStatus: "GRANTED",
                    });

                const submissionData = unwrapResponse(submissionResponse);

                submissionId =
                    submissionData?.id || submissionData?.submission?.id;

                if (!submissionId) {
                    throw new Error(
                        "Speaking submission could not be created."
                    );
                }

                speakingSubmissionRef.current[question.id] = submissionId;
            }

            // 2. Upload the audio.
            const mimeType = recordingBlob.type || "audio/webm";

            const extension = mimeType.includes("mp4")
                ? "m4a"
                : mimeType.includes("ogg")
                    ? "ogg"
                    : mimeType.includes("mpeg")
                        ? "mp3"
                        : mimeType.includes("wav")
                            ? "wav"
                            : "webm";

            const recordingFile = new File(
                [recordingBlob],
                `speaking-recording-${Date.now()}.${extension}`,
                { type: mimeType }
            );

            if (audioFiles.length) {
                for (const file of audioFiles) {
                    await attemptService.uploadSpeakingRecording(submissionId, file);
                }
            } else {
                await attemptService.uploadSpeakingRecording(
                    submissionId, recordingFile,
                    Math.max(1, Math.ceil(recordingDuration || recordingSeconds))
                );
            }

            // 3. Ask the backend to assess it.
            const response = await attemptService.completeSpeakingSubmission(
                submissionId
            );

            const result = unwrapResponse(response);

            if (!mountedRef.current) return;

            setSpeakingMap((previous) => ({
                ...previous,
                [question.id]: {
                    submitted: true,
                    status: result?.transcription?.status || "QUEUED",
                    feedback: normalizeSpeakingFeedback(result),
                },
            }));

            setRecordingBlob(null);
            setAudioFiles([]);
        } catch (error) {
            setRecordingError(
                getErrorMessage(error, "Unable to submit your answer.")
            );
        } finally {
            if (mountedRef.current) setRecordingBusy(false);
        }
    }, [
        attemptId,
        recordingBlob,
        audioFiles,
        recordingBusy,
        recordingDuration,
        recordingSeconds,
        speakingQuestion,
        preview,
    ]);

    // ----------------------------------------------------------------
    // Question rendering
    // ----------------------------------------------------------------

    const renderInputRaw = (question, inline = false) => {
        const content = question.content || {};
        const questionType = question.questionType || "";
        const options = getQuestionOptions(content);
        const currentAnswer = answers[question.id] ?? "";
        const review = getReview(question);

        if (content.formatVersion === 1 && options.length > 0 &&
            (questionType.startsWith("MATCHING") ||
             (COMPLETION_TYPES.includes(questionType) && content.responseMode === "options") ||
             ["MAP_LABELING","DIAGRAM_LABELING"].includes(questionType))) {
            return (
                <select
                    aria-label={"Answer for question "+question.questionNumber}
                    disabled={submitted}
                    value={typeof currentAnswer==="string"?currentAnswer:""}
                    onChange={event=>selectAnswer(question.id,event.target.value)}
                    className={inputClass+" max-w-full "+(inline?"w-48":"w-full max-w-md")}
                >
                    <option value="">Select answer</option>
                    {options.map(o=><option key={o.value} value={o.value}>
                        {o.value} ? {o.label}
                    </option>)}
                </select>
            );
        }

        if (CHOICE_TYPES.includes(questionType)) {
            const { isMultiSelect, requiredCount } = getChoiceSelectionMetadata(question);
            const choices =
                options.length > 0
                    ? options
                    : questionType === "TRUE_FALSE_NOT_GIVEN"
                        ? ["TRUE", "FALSE", "NOT GIVEN"].map((value) => ({
                            label: value,
                            value,
                        }))
                        : questionType === "YES_NO_NOT_GIVEN"
                            ? ["YES", "NO", "NOT GIVEN"].map((value) => ({
                                label: value,
                                value,
                            }))
                            : [];

            if (isMultiSelect) {
                const selectedValues = Array.isArray(currentAnswer)
                    ? currentAnswer
                    : currentAnswer === "" || currentAnswer == null ? [] : [currentAnswer];

                return (
                    <div role="group" aria-label="Choose multiple answers" className="space-y-1">
                        {requiredCount && <p className={`mb-2 text-sm ${mutedText}`}>Select exactly {requiredCount} answers.</p>}
                        {choices.map((option, index) => {
                            const selected = selectedValues.includes(option.value);
                            const state = getOptionState(review, option, index, selected);
                            return (
                                <button
                                    key={`${option.value}-${index}`}
                                    type="button"
                                    role="checkbox"
                                    aria-checked={selected}
                                    disabled={submitted}
                                    onClick={() => {
                                        if (!selected && requiredCount && selectedValues.length >= requiredCount) return;
                                        const next = selected
                                            ? selectedValues.filter((item) => item !== option.value)
                                            : [...selectedValues, option.value];
                                        selectAnswer(question.id, next);
                                    }}
                                    className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition disabled:cursor-default ${state ? OPTION_STATE_CLASS[state] : "hover:bg-[var(--surface-bg)]"}`}
                                >
                                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface-bg)] text-[0.9em] font-bold text-[var(--text-primary)]">{String.fromCharCode(65 + index)}</span>
                                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded border-2" style={{ borderColor: selected ? BRAND : "#6B7280", backgroundColor: selected ? BRAND : "transparent" }}>
                                        {selected && <Check size={15} className="text-white" />}
                                    </span>
                                    <span>{option.label}</span>
                                    {state === "correct" && <Check size={18} className="ml-auto shrink-0 text-[#15803D]" />}
                                    {state === "wrong" && <X size={18} className="ml-auto shrink-0 text-[#B91C1C]" />}
                                </button>
                            );
                        })}
                    </div>
                );
            }

            return (
                <div role="radiogroup" className="space-y-1">
                    {choices.length === 0 && (
                        <p className={`text-sm ${mutedText}`}>
                            No answer options were provided for this question.
                        </p>
                    )}

                    {choices.map((option, index) => {
                        const selected = currentAnswer === option.value;
                        const state = getOptionState(
                            review,
                            option,
                            index,
                            selected
                        );

                        return (
                            <button
                                key={`${option.value}-${index}`}
                                type="button"
                                role="radio"
                                aria-checked={selected}
                                disabled={submitted}
                                onClick={() =>
                                    selectAnswer(question.id, option.value)
                                }
                                className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition disabled:cursor-default ${state
                                    ? OPTION_STATE_CLASS[state]
                                    : "hover:bg-[var(--surface-bg)]"
                                    }`}
                            >
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface-bg)] text-[0.9em] font-bold text-[var(--text-primary)]">
                                    {String.fromCharCode(65 + index)}
                                </span>

                                <span
                                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2"
                                    style={{
                                        borderColor: selected ? BRAND : "#6B7280",
                                    }}
                                >
                                    {selected && (
                                        <span
                                            className="h-3 w-3 rounded-full"
                                            style={{ backgroundColor: BRAND }}
                                        />
                                    )}
                                </span>

                                <span>{option.label}</span>

                                {state === "correct" && (
                                    <Check
                                        size={18}
                                        className="ml-auto shrink-0 text-[#15803D]"
                                    />
                                )}

                                {state === "wrong" && (
                                    <X
                                        size={18}
                                        className="ml-auto shrink-0 text-[#B91C1C]"
                                    />
                                )}
                            </button>
                        );
                    })}
                </div>
            );
        }

        if (questionType === "MULTIPLE_SELECT") {
            const { requiredCount } = getChoiceSelectionMetadata(question);
            const selectedValues = Array.isArray(currentAnswer)
                ? currentAnswer
                : [];

            return (
                <div className="space-y-1">
                    {options.map((option, index) => {
                        const selected = selectedValues.includes(option.value);
                        const state = getOptionState(
                            review,
                            option,
                            index,
                            selected
                        );

                        return (
                            <button
                                key={`${option.value}-${index}`}
                                type="button"
                                role="checkbox"
                                aria-checked={selected}
                                disabled={submitted}
                                onClick={() => {
                                    if (!selected && requiredCount && selectedValues.length >= requiredCount) return;
                                    const next = selected
                                        ? selectedValues.filter(
                                            (item) => item !== option.value
                                        )
                                        : [...selectedValues, option.value];

                                    selectAnswer(question.id, next);
                                }}
                                className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition disabled:cursor-default ${state
                                    ? OPTION_STATE_CLASS[state]
                                    : "hover:bg-[var(--surface-bg)]"
                                    }`}
                            >
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface-bg)] text-[0.9em] font-bold text-[var(--text-primary)]">
                                    {String.fromCharCode(65 + index)}
                                </span>

                                <span
                                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded border-2"
                                    style={{
                                        borderColor: selected ? BRAND : "#6B7280",
                                        backgroundColor: selected
                                            ? BRAND
                                            : "transparent",
                                    }}
                                >
                                    {selected && (
                                        <Check size={15} className="text-white" />
                                    )}
                                </span>

                                <span>{option.label}</span>

                                {state === "correct" && (
                                    <Check
                                        size={18}
                                        className="ml-auto shrink-0 text-[#15803D]"
                                    />
                                )}

                                {state === "wrong" && (
                                    <X
                                        size={18}
                                        className="ml-auto shrink-0 text-[#B91C1C]"
                                    />
                                )}
                            </button>
                        );
                    })}
                </div>
            );
        }

        if (questionType === "DRAG_AND_DROP") {
            const format = content.format || "FILL_BLANKS";
            const value =
                currentAnswer &&
                typeof currentAnswer === "object" &&
                !Array.isArray(currentAnswer)
                    ? currentAnswer
                    : {};

            const dragOptions = (content.options || []).map((option, index) => ({
                label:
                    typeof option === "string"
                        ? option
                        : option.text || option.label || option.value || `Option ${index + 1}`,
                value:
                    typeof option === "string"
                        ? option
                        : String(option.value ?? option.id ?? option.text ?? option.label ?? index),
            }));

            const saveDropValue = (key, nextValue) => {
                selectAnswer(question.id, {
                    ...value,
                    [String(key)]: nextValue,
                });
                // Clear any armed option once a target is set via click.
                if (nextValue) setPickedDragValue(null);
            };

            const placePicked = (targetKey) => {
                if (submitted || !pickedDragValue) return;
                saveDropValue(targetKey, pickedDragValue);
            };

            const renderDropTarget = (key, label) => {
                const targetKey = String(key);
                const selectedValue = value[targetKey] || "";

                return (
                    <div
                        key={targetKey}
                        onDragOver={(event) => {
                            if (!submitted) event.preventDefault();
                        }}
                        onDrop={(event) => {
                            event.preventDefault();
                            if (submitted) return;
                            const droppedValue = event.dataTransfer.getData("text/plain");
                            if (droppedValue) saveDropValue(targetKey, droppedValue);
                        }}
                        onClick={() => {
                            if (submitted) return;
                            // Click-to-place: an armed option lands here.
                            if (pickedDragValue) {
                                placePicked(targetKey);
                            }
                        }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(event) => {
                            if (submitted) return;
                            if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                if (pickedDragValue) placePicked(targetKey);
                            }
                        }}
                        className={`min-w-0 cursor-pointer rounded-xl border-2 border-dashed p-3 transition ${
                            pickedDragValue && !selectedValue
                                ? "border-[#EB455F] bg-[#FFF0F3]"
                                : "border-[var(--border-color)] bg-[var(--surface-bg)]"
                        } ${selectedValue ? "border-solid" : ""}`}
                    >
                        <p className="mb-2 text-sm font-semibold">{label}</p>
                        <div className="flex flex-wrap items-center gap-2">
                            <span className={`min-w-24 flex-1 rounded-lg border px-3 py-2 text-sm ${
                                selectedValue
                                    ? "border-[#EB455F] bg-white font-semibold"
                                    : "border-[var(--border-color)] bg-[var(--card-bg)]"
                            }`}>
                                {dragOptions.find((option) => option.value === selectedValue)?.label ||
                                    (pickedDragValue
                                        ? "Click to place your selection"
                                        : "Click or drop an option here")}
                            </span>
                            <select
                                disabled={submitted}
                                aria-label={`Answer for ${label}`}
                                value={selectedValue}
                                onClick={(event) => event.stopPropagation()}
                                onChange={(event) => saveDropValue(targetKey, event.target.value)}
                                className={`${inputClass} w-full sm:w-48`}
                                style={getReviewBorder(review)}
                            >
                                <option value="">Choose option</option>
                                {dragOptions.map((option) => (
                                    <option key={option.value} value={option.value}>
                                        {option.label}
                                    </option>
                                ))}
                            </select>
                            {selectedValue && !submitted && (
                                <button
                                    type="button"
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        saveDropValue(targetKey, "");
                                    }}
                                    className="rounded-lg px-2 py-2 text-xs font-semibold text-[#B42342] hover:bg-[#FFF0F3]"
                                >
                                    Clear
                                </button>
                            )}
                        </div>
                    </div>
                );
            };

            const optionBank = (
                <div className="rounded border border-[#d1d5db] bg-white p-3 text-[#17212f]">
                    <p className="mb-2 text-xs italic">
                        {pickedDragValue
                            ? "Now click an answer box to place your selection"
                            : "Drag an option into a box, or click an option then a box"}
                    </p>
                    <div className="flex flex-wrap gap-2">
                        {dragOptions.map((option) => {
                            const isPicked = pickedDragValue === option.value;
                            const isUsed = Object.values(value).includes(option.value);
                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    disabled={submitted}
                                    draggable={!submitted}
                                    onDragStart={(event) =>
                                        event.dataTransfer.setData("text/plain", option.value)
                                    }
                                    onClick={() => {
                                        if (submitted) return;
                                        setPickedDragValue(isPicked ? null : option.value);
                                    }}
                                    className={`select-none rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                                        isPicked
                                            ? "border-[#EB455F] bg-[#EB455F] text-white"
                                            : isUsed
                                              ? "border-[var(--border-color)] bg-[var(--surface-bg)] opacity-50"
                                              : "border-[var(--border-color)] bg-[var(--surface-bg)] hover:border-[#EB455F] cursor-grab active:cursor-grabbing"
                                    }`}
                                >
                                    {option.label}
                                </button>
                            );
                        })}
                    </div>
                    {dragOptions.length === 0 && (
                        <p className="text-sm text-[#B42342]">No drag options were provided for this question.</p>
                    )}
                </div>
            );

            if (format === "FILL_BLANKS") {
                const blanks = content.blanks || [];
                const inlinePassage = renderPassageBlanks(content.passage, blanks, (key, field, index) => {
                    const selected = value[key];
                    return (
                        <span className={compactBlankClass}>
                            <NumberBox value={field.questionNumber ?? field.number ?? Number(question.questionNumber || 1) + index} compact />
                            <button
                                type="button"
                                disabled={submitted}
                                aria-label={`Answer for ${key}`}
                                onDragOver={(event) => { if (!submitted) event.preventDefault(); }}
                                onDrop={(event) => {
                                    event.preventDefault();
                                    const dropped = event.dataTransfer.getData("text/plain");
                                    if (!submitted && dragOptions.some((option) => option.value === dropped)) saveDropValue(key, dropped);
                                }}
                                onClick={() => placePicked(key)}
                                className="min-h-7 min-w-20 rounded-sm border border-dashed border-[#9ca3af] bg-white px-2 text-xs text-[#334155]"
                                style={getReviewBorder(review)}
                            >
                                {dragOptions.find((option) => option.value === selected)?.label || "Drop answer here"}
                            </button>
                            {selected && !submitted && <button type="button" aria-label={`Clear ${key}`} onClick={() => saveDropValue(key, "")} className="text-xs text-[#64748b]">×</button>}
                        </span>
                    );
                });
                if (inlinePassage) return (
                    <div className="space-y-3 text-[#17212f]">
                        <div className="whitespace-pre-wrap border border-[#d1d5db] bg-white p-3 leading-9">{inlinePassage}</div>
                        {optionBank}
                    </div>
                );
                return (
                    <div className="space-y-4">
                        {content.passage && (
                            <div className="rounded-xl bg-[var(--surface-bg)] p-4 leading-8">
                                <ContentText value={content.passage} />
                            </div>
                        )}
                        {optionBank}
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            {blanks.map((blank, index) =>
                                renderDropTarget(
                                    blank.id ?? blank.key ?? `blank_${index + 1}`,
                                    blank.label || `Blank ${index + 1}`
                                )
                            )}
                        </div>
                    </div>
                );
            }

            if (format === "IMAGE_LABELING") {
                const targets = content.targets || [];
                return (
                    <div className="space-y-4">
                        {(content.imageUrl || getDiagramSrc(content)) ? (
                            <img
                                src={content.imageUrl || getDiagramSrc(content)}
                                alt={content.imageAlt || "Question diagram"}
                                className="mx-auto max-h-[420px] w-full rounded-xl border border-[var(--border-color)] object-contain"
                            />
                        ) : (
                            <p className={`rounded-lg bg-[var(--surface-bg)] p-3 text-sm ${mutedText}`}>
                                {content.imageAssetKey
                                    ? `Diagram asset: ${content.imageAssetKey}`
                                    : "No diagram image was provided for this question."}
                            </p>
                        )}
                        {optionBank}
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            {targets.map((target, index) =>
                                renderDropTarget(
                                    target.id ?? target.key ?? `target_${index + 1}`,
                                    target.label || `Label ${index + 1}`
                                )
                            )}
                        </div>
                    </div>
                );
            }

            if (format === "MATCHING") {
                const items = content.items || [];
                return (
                    <div className="space-y-4">
                        {optionBank}
                        <div className="space-y-3">
                            {items.map((item, index) =>
                                renderDropTarget(
                                    item.id ?? item.key ?? `item_${index + 1}`,
                                    item.text || item.label || `Item ${index + 1}`
                                )
                            )}
                        </div>
                    </div>
                );
            }

            return (
                <p className="text-sm text-[#B42342]">
                    Unsupported drag-and-drop format: {format}
                </p>
            );
        }

        if (questionType === "SPEAKING_RESPONSE") {
            return (
                <p className={`text-sm ${mutedText}`}>
                    Speaking responses are submitted from the Speaking section.
                </p>
            );
        }

        if (WRITING_TYPES.includes(questionType)) {
            const text = typeof currentAnswer === "string" ? currentAnswer : "";

            return (
                <div>
                    <textarea
                        disabled={submitted}
                        value={text}
                        onChange={(event) =>
                            selectAnswer(question.id, event.target.value)
                        }
                        rows={16}
                        aria-label={`Writing Task ${getWritingTaskNumber(question) || ""} answer`}
                        placeholder={`Enter your part ${getWritingTaskNumber(question) || ""} answer...`}
                        className="min-h-[360px] w-full resize-y rounded-lg border border-[#9CA3AF] bg-white p-4 leading-7 text-[#17212f] outline-none focus:border-[#3979d5] focus:ring-1 focus:ring-[#3979d5]"
                    />

                    <p className={`mt-2 text-sm font-semibold ${mutedText}`}>
                        Word count: {countWords(text)}
                    </p>
                </div>
            );
        }

        if (
            questionType.startsWith("MATCHING") ||
            ["MAP_LABELING", "DIAGRAM_LABELING"].includes(questionType)
        ) {
            const labels =
                content.items || content.statements || content.questions || [];

            if (Array.isArray(labels) && labels.length > 0) {
                const value =
                    currentAnswer &&
                        typeof currentAnswer === "object" &&
                        !Array.isArray(currentAnswer)
                        ? currentAnswer
                        : {};

                return (
                    <div className="space-y-3">
                        {labels.map((item, index) => {
                            const label =
                                typeof item === "string"
                                    ? item
                                    : item.text ||
                                    item.label ||
                                    `Item ${index + 1}`;

                            const key =
                                typeof item === "object"
                                    ? String(item.id ?? item.number ?? index)
                                    : String(index);

                            return (
                                <div
                                    key={key}
                                    className="flex flex-wrap items-center gap-3"
                                >
                                    <p className="min-w-[180px] flex-1">{label}</p>

                                    <select
                                        disabled={submitted}
                                        value={value[key] || ""}
                                        onChange={(event) =>
                                            selectAnswer(question.id, {
                                                ...value,
                                                [key]: event.target.value,
                                            })
                                        }
                                        style={getReviewBorder(review)}
                                        className={`${inputClass} w-56`}
                                    >
                                        <option value="">Select answer</option>

                                        {options.map((option, optionIndex) => (
                                            <option
                                                key={optionIndex}
                                                value={option.value}
                                            >
                                                {option.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            );
                        })}
                    </div>
                );
            }
        }

        return (
            <input
                disabled={submitted}
                type="text"
                value={typeof currentAnswer === "string" ? currentAnswer : ""}
                onChange={(event) =>
                    selectAnswer(question.id, event.target.value)
                }
                aria-label={`Answer for question ${question.questionNumber || ""}`}
                autoComplete="off"
                style={getReviewBorder(review)}
                className={`${inline ? compactInputClass : inputClass} ${inline ? "" : "w-full max-w-md"
                    }`}
            />
        );
    };

    // Gap-fill item: "text [number box] [input] text" on a single line.
    // Also renders structured completion content (form/table/flow-chart/notes)
    // as labeled fields, optionally with an option bank.
    const renderInput = (question, inline = false) => {
        const input = renderInputRaw(question, inline);
        if (isWriting || isSpeaking || !getDiagramSrc(question.content)) return input;
        return <><QuestionDiagram content={question.content} />{input}</>;
    };

    const renderCompletionItem = (question, index) => {
        const number = getQuestionNumber(question, index);
        const content = question.content || {};
        const currentAnswer = answers[question.id];

        const structuredFields =
            content.blanks ||
            content.fields ||
            content.items ||
            content.targets ||
            [];

        const hasStructuredFields =
            Array.isArray(structuredFields) && structuredFields.length > 0;

        // Option bank for structured completion (e.g. matching/selection).
        const completionOptions = (content.options || [])
            .map((option, optionIndex) => {
                if (typeof option === "string")
                    return { label: option, value: option };
                return {
                    label:
                        option.text ||
                        option.label ||
                        option.value ||
                        `Option ${optionIndex + 1}`,
                    value:
                        option.value ??
                        option.id ??
                        option.text ??
                        option.label ??
                        String(optionIndex),
                };
            });

        const renderFieldInput = (key, label, placeholder) => {
            const value =
                currentAnswer && typeof currentAnswer === "object"
                    ? currentAnswer[String(key)] ?? ""
                    : "";

            const selectable =
                completionOptions.length > 0 &&
                !content.allowText;

            const common = {
                disabled: submitted,
                "aria-label": label || `Answer for question ${question.questionNumber || ""}`,
                autoComplete: "off",
                style: getReviewBorder(getReview(question)),
            };

            return selectable ? (
                <select
                    value={String(value ?? "")}
                    onChange={(event) =>
                        selectAnswer(question.id, {
                            ...(currentAnswer &&
                            typeof currentAnswer === "object" &&
                            !Array.isArray(currentAnswer)
                                ? currentAnswer
                                : {}),
                            [String(key)]: event.target.value,
                        })
                    }
                    className={compactInputClass}
                    {...common}
                >
                    <option value="">Choose...</option>
                    {completionOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                            {option.label}
                        </option>
                    ))}
                </select>
            ) : (
                <input
                    type="text"
                    value={typeof value === "string" ? value : ""}
                    onChange={(event) =>
                        selectAnswer(question.id, {
                            ...(currentAnswer &&
                            typeof currentAnswer === "object" &&
                            !Array.isArray(currentAnswer)
                                ? currentAnswer
                                : {}),
                            [String(key)]: event.target.value,
                        })
                    }
                    placeholder={placeholder}
                    className={compactInputClass}
                    {...common}
                />
            );
        };

        const setField = (key, nextValue) => selectAnswer(question.id, {
            ...(currentAnswer && typeof currentAnswer === "object" && !Array.isArray(currentAnswer) ? currentAnswer : {}),
            [key]: nextValue,
        });
        const renderInlineField = (key, field, index) => (
            <span className={compactBlankClass}>
                <NumberBox value={field.questionNumber ?? field.number ?? Number(number) + index} compact />
                <span
                    className="inline-flex"
                    onDragOver={(event) => { if (!submitted && completionOptions.length) event.preventDefault(); }}
                    onMouseDown={(event) => { if (pickedDragValue && completionOptions.length) event.preventDefault(); }}
                    onDrop={(event) => {
                        event.preventDefault();
                        const dropped = event.dataTransfer.getData("text/plain");
                        if (!submitted && completionOptions.some((option) => String(option.value) === dropped)) {
                            setField(key, dropped);
                            setPickedDragValue(null);
                        }
                    }}
                    onClick={() => {
                        if (!submitted && pickedDragValue && completionOptions.some((option) => String(option.value) === pickedDragValue)) {
                            setField(key, pickedDragValue);
                            setPickedDragValue(null);
                        }
                    }}
                >
                    {renderFieldInput(key, field.label || key, "Answer")}
                </span>
            </span>
        );
        const inlinePassage = renderPassageBlanks(content.passage, structuredFields, renderInlineField);
        if (inlinePassage) {
            return (
                <div id={`q-${question.id}`} className="space-y-3 text-[#17212f]">
                    <div className="whitespace-pre-wrap leading-9">{inlinePassage}</div>
                    {completionOptions.length > 0 && (
                        <div className="flex flex-wrap gap-2 rounded border border-[#d1d5db] bg-white p-3">
                            {completionOptions.map((option) => (
                                <button
                                    key={option.value}
                                    type="button"
                                    disabled={submitted}
                                    draggable={!submitted}
                                    onDragStart={(event) => event.dataTransfer.setData("text/plain", String(option.value))}
                                    onClick={() => setPickedDragValue(String(pickedDragValue) === String(option.value) ? null : String(option.value))}
                                    className={`rounded-sm border px-2 py-1 text-sm ${String(pickedDragValue) === String(option.value) ? "border-[#3979d5] bg-[#eff6ff]" : "border-[#d1d5db] bg-white"}`}
                                >{option.label}</button>
                            ))}
                        </div>
                    )}
                    <ReviewNote review={getReview(question)} open={Boolean(openNotes[question.id])} onToggle={() => toggleNote(question.id)} />
                </div>
            );
        }

        // Render tables when the content supplies rows and blank positions.
        const rows = content.rows || content.table?.rows;
        const headers = content.headers || content.table?.headers;
        if (question.questionType === "TABLE_COMPLETION" && Array.isArray(rows) && rows.length) {
            const cells = rows.map((row) => Array.isArray(row) ? row : row?.cells);
            const cellText = (cell) => typeof cell === "string" ? cell : String(cell?.text ?? "");
            if (cells.every(Array.isArray) && renderPassageBlanks(cells.flat().map(cellText).join(" "), structuredFields, renderInlineField)) {
                return (
                    <div id={`q-${question.id}`} className="overflow-x-auto bg-white text-[#17212f]">
                        <table className="w-full border-collapse text-left">
                            {Array.isArray(headers) && <thead><tr>{headers.map((header, index) => <th key={index} className="border border-[#d1d5db] p-3 text-center font-bold">{header}</th>)}</tr></thead>}
                            <tbody>{cells.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => (
                                <td key={cellIndex} className="border border-[#d1d5db] p-3 align-middle whitespace-pre-wrap">
                                    {renderPassageBlanks(cellText(cell), structuredFields, renderInlineField, false) || cellText(cell)}
                                </td>
                            ))}</tr>)}</tbody>
                        </table>
                        <ReviewNote review={getReview(question)} open={Boolean(openNotes[question.id])} onToggle={() => toggleNote(question.id)} />
                    </div>
                );
            }
        }

        // Structured fields (form / table / flow-chart / notes).
        if (hasStructuredFields && ["FORM_COMPLETION", "TABLE_COMPLETION"].includes(question.questionType) &&
            !splitAtBlank(content.text || content.sentence || content.summary || content.statement)) {
            return (
                <div id={`q-${question.id}`} className="overflow-x-auto text-[#17212f]">
                    <p className="mb-3 font-semibold">{getQuestionText(content)}</p>
                    <table className="w-full border-collapse bg-white text-left">
                        {question.questionType === "TABLE_COMPLETION" && <thead><tr>
                            <th className="border border-[#d1d5db] p-3">Field</th>
                            <th className="border border-[#d1d5db] p-3">Answer</th>
                        </tr></thead>}
                        <tbody>{structuredFields.map((field, index) => {
                            const key = String(field.id ?? field.key ?? field.name ?? `field_${index + 1}`);
                            return <tr key={key}>
                                <th scope="row" className="w-1/2 border border-[#d1d5db] p-3 font-normal">{field.label || field.text || key}</th>
                                <td className="border border-[#d1d5db] p-3">
                                    <span className={compactBlankClass}>
                                        <NumberBox value={field.questionNumber ?? field.number ?? Number(number) + index} compact />
                                        {renderFieldInput(key, field.label || key, "Answer")}
                                    </span>
                                </td>
                            </tr>;
                        })}</tbody>
                    </table>
                    <ReviewNote review={getReview(question)} open={Boolean(openNotes[question.id])} onToggle={() => toggleNote(question.id)} />
                </div>
            );
        }
        if (hasStructuredFields && !splitAtBlank(content.text || content.sentence || content.summary || content.statement)) {
            return (
                <>
                    <div
                        id={`q-${question.id}`}
                        className="scroll-mt-24 space-y-4"
                    >
                        <div className="flex items-start gap-3">
                            <NumberBox value={number} compact={isListening} />
                            <div className="flex-1">
                                <ContentText
                                    value={
                                        content.title ||
                                        content.instructions ||
                                        getQuestionText(content)
                                    }
                                />
                            </div>
                        </div>

                        {completionOptions.length > 0 && (
                            <div className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-bg)] p-3">
                                <p className="mb-3 text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                                    Answer options
                                </p>
                                <div className="flex flex-wrap gap-2">
                                    {completionOptions.map((option) => (
                                        <span
                                            key={option.value}
                                            className="rounded-lg border border-[var(--border-color)] bg-[var(--card-bg)] px-3 py-1.5 text-sm"
                                        >
                                            {option.label}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className={isListening ? "space-y-3" : "grid grid-cols-1 gap-3 sm:grid-cols-2"}>
                            {structuredFields.map((field, fieldIndex) => {
                                const key =
                                    field.id ??
                                    field.key ??
                                    field.name ??
                                    `field_${fieldIndex + 1}`;
                                const label =
                                    field.label ||
                                    field.text ||
                                    field.name ||
                                    `Blank ${fieldIndex + 1}`;
                                const placeholder =
                                    field.placeholder ||
                                    (field.suggestions
                                        ? "Select..."
                                        : "Type answer");
                                return (
                                    <label
                                        key={String(key)}
                                        className={isListening
                                            ? "flex flex-wrap items-center gap-3 border-b border-[var(--border-color)] py-3"
                                            : "flex flex-col gap-1 rounded-lg border border-[var(--border-color)] bg-[var(--card-bg)] p-3"}
                                    >
                                        <span className="text-xs font-semibold text-[var(--text-muted)]">
                                            {label}
                                        </span>
                                        {renderFieldInput(key, label, placeholder)}
                                    </label>
                                );
                            })}
                        </div>

                        <ReviewNote
                            review={getReview(question)}
                            open={Boolean(openNotes[question.id])}
                            onToggle={() => toggleNote(question.id)}
                        />
                    </div>
                </>
            );
        }

        // Inline text gap-fill: "text [number box] [input] text".
        const raw =
            content.text ||
            content.sentence ||
            content.summary ||
            content.statement ||
            getQuestionText(content);

        const parts = splitAtBlank(raw);

        return (
            <>
                <div
                    id={`q-${question.id}`}
                    onClick={() => setCurrentQuestion(index)}
                    className="flex scroll-mt-24 flex-wrap items-center gap-x-2 gap-y-2"
                >
                    {parts ? (
                        <>
                            {parts[0] && (
                                <span>
                                    <ContentText value={parts[0]} />
                                </span>
                            )}

                            <NumberBox value={number} compact={isListening} />
                            {renderInput(question, true)}

                            {parts[1] && (
                                <span>
                                    <ContentText value={parts[1]} />
                                </span>
                            )}
                        </>
                    ) : (
                        <>
                            <span>
                                <ContentText value={raw} />
                            </span>

                            <NumberBox value={number} compact={isListening} />
                            {renderInput(question, true)}
                        </>
                    )}
                </div>

                <ReviewNote
                    review={getReview(question)}
                    open={Boolean(openNotes[question.id])}
                    onToggle={() => toggleNote(question.id)}
                />
            </>
        );
    };

    const renderQuestion = (question, index) => {
        const number = getQuestionNumber(question, index);
        const content = question.content || {};
        const questionText = getQuestionText(content);
        const instruction = getQuestionInstruction(content);

        return (
            <div
                key={question.id}
                id={`q-${question.id}`}
                onClick={() => setCurrentQuestion(index)}
                className="scroll-mt-24"
            >
                <div className="flex items-start gap-3">
                    <NumberBox value={number} compact={isListening} />

                    <p className="flex-1 pt-1 leading-7">
                        <ContentText value={questionText} />
                    </p>
                </div>

                {instruction && (
                    <p className={`mt-2 text-[0.85em] ${mutedText}`}>
                        <ContentText value={instruction} />
                    </p>
                )}

                <div className="mt-4 sm:pl-12">{renderInput(question)}</div>

                <div className="sm:pl-12">
                    <ReviewNote
                        review={getReview(question)}
                        open={Boolean(openNotes[question.id])}
                        onToggle={() => toggleNote(question.id)}
                    />
                </div>
            </div>
        );
    };

    const renderBlock = (block, blockIndex) => {
        const groupInstructions = block.group?.instructions;
        const visual = groupInstructions?.visual;
        const labeledTable = !isWriting && !isSpeaking ? getLabeledTable(block.items, getQuestionText) : null;
        const refs = visualNumbers(visual);
        const hasVisual = !isWriting && !isSpeaking && refs.length > 0 &&
            new Set(refs).size === refs.length && refs.length === block.items.length &&
            refs.every(n => block.items.some(item => getQuestionNumber(item.question, item.index) === n && COMPLETION_TYPES.includes(item.question.questionType)));
        const from = getQuestionNumber(
            block.items[0].question,
            block.items[0].index
        );

        const last = block.items[block.items.length - 1];
        const to = getQuestionNumber(last.question, last.index);

        const isCompletionBlock = COMPLETION_TYPES.includes(
            block.items[0].question.questionType
        );
        const listeningMatchOptions = isListening
            ? block.items
                .filter(({ question }) =>
                    String(question.questionType || "").startsWith("MATCHING") &&
                    !question.content?.items?.length &&
                    !question.content?.statements?.length
                )
                .map(({ question }) => getQuestionOptions(question.content || {}))
                .find((options) => options.length > 0)
            : null;
        const isListeningMatchBlock = Boolean(listeningMatchOptions) &&
            block.items.every(({ question }) =>
                String(question.questionType || "").startsWith("MATCHING") &&
                !question.content?.items?.length &&
                !question.content?.statements?.length &&
                getQuestionOptions(question.content || {}).every((option, index) =>
                    String(option.value) === String(listeningMatchOptions[index]?.value) &&
                    option.label === listeningMatchOptions[index]?.label
                )
            );

        // Word limit etc. is shown once above a gap-fill block.
        const blockInstruction = isCompletionBlock
            ? getQuestionInstruction(block.items[0].question.content)
            : "";

        const focused = focusBlockKey === String(block.key);

        return (
            <section key={`${block.key}-${blockIndex}`} className="mb-10">
                <div className="flex flex-wrap items-center gap-3">
                    <h2 className="text-[1.6em] font-medium leading-tight text-[#1D3557] dark:text-[var(--text-primary)]">
                        {from === to
                            ? `Question ${from}`
                            : `Questions ${from}-${to}`}
                    </h2>

                    {blocks.length > 1 && (
                        <button
                            type="button"
                            onClick={() =>
                                setFocusBlockKey(
                                    focused ? "" : String(block.key)
                                )
                            }
                            className={`${buttonBase} h-6 gap-1 rounded border border-[#9CC4F2] bg-[#EAF3FE] px-2 text-[11px] font-semibold text-[#1D6FD8]`}
                        >
                            <Target size={12} />
                            {focused
                                ? "Show all sections"
                                : "Practice this section only"}
                        </button>
                    )}
                </div>

                <div className={isListening
                    ? "mt-4 bg-white px-1 py-2 text-[#17212f] sm:px-2"
                    : "mt-4 rounded border border-[#d1d5db] bg-white p-4 text-[#17212f] sm:p-5"}>
                    {block.group?.instructions && (
                        <div className="leading-8">
                            <ContentText value={groupInstructions?.visual || groupInstructions?.diagramImage ? groupInstructions.text : groupInstructions} />
                        </div>
                    )}

                    {blockInstruction && (
                        <div className="mt-5 leading-8">
                            <ContentText value={blockInstruction} />
                        </div>
                    )}

                    {block.group?.title && (
                        <p className="mt-5 text-[1.1em] font-bold">
                            <ContentText value={block.group.title} />
                        </p>
                    )}

                    <QuestionDiagram content={groupInstructions} />
                    {hasVisual ? (
                        <QuestionVisualLayout visual={visual} renderBlank={n => {
                            const item = block.items.find(i => getQuestionNumber(i.question, i.index) === n);
                            const q = item.question;
                            return <span id={`q-${q.id}`} className="inline-flex flex-wrap items-center gap-2 scroll-mt-24" onClick={() => setCurrentQuestion(item.index)}>
                                <NumberBox value={n} />{renderInput(q, true)}
                                <ReviewNote review={getReview(q)} open={Boolean(openNotes[q.id])} onToggle={() => toggleNote(q.id)} />
                            </span>;
                        }} />
                    ) : labeledTable ? (
                        <LabeledQuestionTable rows={labeledTable} renderAnswer={({ question: q, index }) => (
                            <span id={`q-${q.id}`} className="inline-flex flex-wrap items-center gap-1 scroll-mt-24" onClick={() => setCurrentQuestion(index)}>
                                <NumberBox value={getQuestionNumber(q, index)} />{renderInput(q, true)}
                                <ReviewNote review={getReview(q)} open={Boolean(openNotes[q.id])} onToggle={() => toggleNote(q.id)} />
                            </span>
                        )} />                    ) : isWriting ? (
                        <div className="mt-5 space-y-6">
                            {block.items.map(({ question, index }) => {
                                const content = question.content || {};
                                const prompt =
                                    content.prompt ||
                                    content.taskPrompt ||
                                    getQuestionText(content);
                                const instruction =
                                    content.additionalInstructions ||
                                    getQuestionInstruction(content);

                                return (
                                    <div
                                        key={question.id}
                                        id={`q-${question.id}`}
                                        onClick={() => setCurrentQuestion(index)}
                                        className="grid grid-cols-1 bg-white text-[#17212f] lg:grid-cols-2"
                                    >
                                        <section className="min-w-0 border-b border-[#d1d5db] p-4 sm:p-5 lg:border-b-0 lg:border-r">
                                            <div className="mb-4 flex items-center gap-3">
                                                <NumberBox
                                                    value={getQuestionNumber(question, index)}
                                                />
                                                <h3 className="font-bold">
                                                    Writing Task {getWritingTaskNumber(question) || ""}
                                                </h3>
                                            </div>
                                            {(content.prompt || content.taskPrompt || content.question || content.questionText || content.text || !question.media?.length) && (
                                                <div className="whitespace-pre-wrap text-sm leading-8 sm:text-base">
                                                    <ContentText value={prompt} />
                                                </div>
                                            )}
                                            <QuestionDiagram content={content} />
                                            {!preview && Array.isArray(question.media) && question.media.length > 0 && (
                                                <div className="mt-5 space-y-4">
                                                    {question.media.map((image) => (
                                                        <WritingQuestionImage key={image.id} attemptId={attemptId} questionId={question.id} image={image} />
                                                    ))}
                                                </div>
                                            )}
                                            {!question.media?.length && content.imageUrl && (
                                                <img src={content.imageUrl} alt={content.imageAlt || "Writing task chart"} className="mx-auto mt-5 h-auto max-w-full object-contain" />
                                            )}
                                            {instruction && (
                                                <div className="mt-5 rounded-lg border border-[var(--border-color)] bg-[var(--card-bg)] p-3 text-sm leading-7">
                                                    <ContentText value={instruction} />
                                                </div>
                                            )}
                                        </section>

                                        <section className="min-w-0 p-4 sm:p-5">
                                            <div className="mb-3 flex items-center justify-between gap-2">
                                                <h3 className="font-bold">Your response</h3>
                                                <span className={`text-xs ${mutedText}`}>
                                                    {submitted ? "Submitted" : "Auto-saved"}
                                                </span>
                                            </div>
                                            {renderInput(question)}
                                            <ReviewNote
                                                review={getReview(question)}
                                                open={Boolean(openNotes[question.id])}
                                                onToggle={() => toggleNote(question.id)}
                                            />
                                        </section>
                                    </div>
                                );
                            })}
                        </div>
                    ) : isListeningMatchBlock ? (
                        <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.8fr)]">
                            <div className="space-y-4">
                                {block.items.map(({ question, index }) => {
                                    const selected = answers[question.id] ?? "";
                                    const option = listeningMatchOptions.find(
                                        (item) => String(item.value) === String(selected)
                                    );
                                    const number = getQuestionNumber(question, index);
                                    return (
                                        <div key={question.id} id={`q-${question.id}`}
                                            className="flex scroll-mt-24 flex-wrap items-center gap-3 py-2">
                                            <span className="min-w-0"><ContentText value={getQuestionText(question.content)} /></span>
                                            <button
                                                type="button"
                                                disabled={submitted}
                                                onDragOver={(event) => { if (!submitted) event.preventDefault(); }}
                                                onDrop={(event) => {
                                                    event.preventDefault();
                                                    if (submitted) return;
                                                    const value = event.dataTransfer.getData("text/plain");
                                                    const match = listeningMatchOptions.find((item) => String(item.value) === value);
                                                    if (match) selectAnswer(question.id, match.value);
                                                }}
                                                onClick={() => {
                                                    setCurrentQuestion(index);
                                                    if (pickedDragValue && !submitted) {
                                                        const match = listeningMatchOptions.find((item) => String(item.value) === pickedDragValue);
                                                        if (match) selectAnswer(question.id, match.value);
                                                        setPickedDragValue(null);
                                                    }
                                                }}
                                                className={`inline-flex items-center gap-2 rounded border px-2 py-1 text-sm ${option ? "border-[#4784E8]" : "border-dashed border-[#9CA3AF]"}`}
                                            >
                                                <NumberBox value={number} />
                                                {option ? option.label : "Drop or select an answer"}
                                            </button>
                                            {option && !submitted && (
                                                <button type="button" className="text-xs underline"
                                                    onClick={() => selectAnswer(question.id, "")}>Clear</button>
                                            )}
                                            <ReviewNote review={getReview(question)} open={Boolean(openNotes[question.id])}
                                                onToggle={() => toggleNote(question.id)} />
                                        </div>
                                    );
                                })}
                            </div>
                            <aside className="rounded border border-[var(--border-color)] bg-[var(--surface-bg)] p-3 lg:sticky lg:top-2">
                                <p className={`mb-3 text-sm ${mutedText}`}>Drag an option, or select an option and then its answer box.</p>
                                <div className="space-y-2">
                                    {listeningMatchOptions.map((option, index) => (
                                        <button key={String(option.value)} type="button" disabled={submitted}
                                            draggable={!submitted}
                                            onDragStart={(event) => event.dataTransfer.setData("text/plain", String(option.value))}
                                            onClick={() => setPickedDragValue(String(option.value) === pickedDragValue ? null : String(option.value))}
                                            className={`flex w-full gap-3 rounded border p-2.5 text-left text-sm ${String(option.value) === pickedDragValue ? "border-[#4784E8] bg-[#E8F0FE] text-[#173F83]" : "border-[var(--border-color)] bg-[var(--card-bg)]"}`}
                                        >
                                            <strong>{String.fromCharCode(65 + index)}.</strong><span>{option.label}</span>
                                        </button>
                                    ))}
                                </div>
                            </aside>
                        </div>
                    ) : isCompletionBlock ? (
                        <ul className="mt-4 list-disc space-y-3 pl-8">
                            {block.items.map((item) => (
                                <li key={item.question.id}>
                                    {renderCompletionItem(
                                        item.question,
                                        item.index
                                    )}
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <div className="mt-6 space-y-8">
                            {block.items.map((item) =>
                                renderQuestion(item.question, item.index)
                            )}
                        </div>
                    )}
                </div>
            </section>
        );
    };

    // ----------------------------------------------------------------
    // Speaking view (one question at a time)
    // ----------------------------------------------------------------

    const renderSpeakingQuestion = () => {
        if (!speakingQuestion) return null;

        const number = getQuestionNumber(speakingQuestion, currentQuestion);
        const questionText = getQuestionText(speakingQuestion.content);
        const saved = speakingMap[speakingQuestion.id];

        const atStart = speakingPosition <= 0;
        const atEnd = speakingPosition >= speakingIndexes.length - 1;

        const statusText = recordingActive
            ? "Recording... click the stop button when you are done."
            : recordingBlob
                ? "Recording ready. Check the preview, then submit your answer."
                : saved?.submitted
                    ? "Answer submitted. You can record again to replace it."
                    : "Click the mic icon to start recording...";

        return (
            <div className="relative mx-auto w-full max-w-4xl">
                <div className="flex items-start justify-between gap-2">
                    <button
                        type="button"
                        onClick={previousSpeakingQuestion}
                        disabled={atStart || recordingBusy}
                        className={`${buttonBase} h-10 rounded bg-[#1F1F1F] px-3 text-[0.7em] font-bold text-white disabled:bg-[#A5A1AC] disabled:opacity-100`}
                    >
                        <ArrowLeft size={15} />
                        Previous Question
                    </button>

                    <div className="flex flex-col items-center pt-1 text-center">
                        <div className="flex items-center gap-2">
                            <span>Question {number}:</span>

                            <button
                                type="button"
                                onClick={() => speakText(questionText)}
                                aria-label="Read the question aloud"
                                className="flex h-8 w-9 items-center justify-center rounded border border-[var(--text-primary)] hover:bg-[var(--surface-bg)]"
                            >
                                <Volume2 size={16} />
                            </button>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={nextSpeakingQuestion}
                        disabled={atEnd || recordingBusy}
                        className={`${buttonBase} h-10 rounded bg-[#1F1F1F] px-3 text-[0.7em] font-bold text-white disabled:bg-[#A5A1AC] disabled:opacity-100`}
                    >
                        Next Question
                        <ArrowRight size={15} />
                    </button>
                </div>

                <h2
                    id={`q-${speakingQuestion.id}`}
                    className="mx-auto mt-3 max-w-4xl text-center text-[1.35em] font-extrabold leading-snug"
                >
                    <ContentText value={questionText} />
                </h2>
                <QuestionDiagram content={speakingQuestion.content} />

                {/* Recording tools are only needed before the test is submitted. */}
                {!reviewMode && (
                    <>
                        <fieldset className="mt-4 rounded-2xl border border-[#BDBDBD] bg-[var(--surface-bg)] px-4 pb-6 pt-2 shadow-sm">
                            <legend className="px-2 text-[0.75em]">
                                Question {number} Answer
                            </legend>

                            <p
                                className={`mt-3 text-center text-[1.05em] ${mutedText}`}
                            >
                                {statusText}
                            </p>

                            <div className="mt-8 flex flex-col items-center gap-5">
                                {recordingActive ? (
                                    <button
                                        type="button"
                                        onClick={stopSpeakingRecording}
                                        aria-label="Stop recording"
                                        className="flex h-20 w-20 animate-pulse items-center justify-center rounded-full bg-[#DC2626] text-white shadow-md"
                                    >
                                        <Square size={28} fill="currentColor" />
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={startSpeakingRecording}
                                        disabled={submitted || recordingBusy}
                                        aria-label="Start recording"
                                        className={`${buttonBase} h-20 w-20 rounded-full text-white shadow-md`}
                                        style={{ backgroundColor: "#0E9F6E" }}
                                    >
                                        <Mic size={34} />
                                    </button>
                                )}

                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="audio/*"
                                    onChange={handleAudioFile}
                                    className="hidden"
                                />

                                <button
                                    type="button"
                                    onClick={() => preview ? setRecordingError("Audio upload is disabled in admin preview.") : fileInputRef.current?.click()}
                                    disabled={
                                        submitted ||
                                        recordingActive ||
                                        recordingBusy
                                    }
                                    className={`${buttonBase} h-11 rounded bg-[#0B63B6] px-5 text-[0.8em] font-bold text-white shadow hover:bg-[#095499]`}
                                >
                                    Upload audio file
                                    <Upload size={16} />
                                </button>

                                {audioFiles.length > 0 && (
                                    <ul className="w-full max-w-md space-y-1 text-sm">
                                        {audioFiles.map((file, index) => (
                                            <li key={`${file.name}-${index}`} className="flex items-center justify-between gap-2">
                                                <span className="truncate">{index + 1}. {file.name}</span>
                                                <button type="button" disabled={recordingBusy} onClick={() => {
                                                    const remaining = audioFiles.filter((_, i) => i !== index);
                                                    setAudioFiles(remaining);
                                                    setRecordingBlob(remaining[0] || null);
                                                    saveSpeakingAudioDraft(attemptId, speakingQuestion.id, remaining).catch((error) => {
                                                        setRecordingError(getErrorMessage(error, "Could not update this audio draft."));
                                                    });
                                                }} aria-label={`Remove ${file.name}`} title={`Remove ${file.name}`} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-red-300 text-red-600 hover:bg-red-50">
                                                    <X size={15} />
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}

                                {recordingAudioUrl && (
                                    <audio
                                        controls
                                        preload="metadata"
                                        src={recordingAudioUrl}
                                        className="h-10 w-full max-w-md"
                                    >
                                        Your browser does not support audio
                                        playback.
                                    </audio>
                                )}
                            </div>
                        </fieldset>

                        <p className={`mt-1 text-[0.75em] italic ${mutedText}`}>
                            Speaking Time: {recordingSeconds}s
                        </p>

                        {recordingError && (
                            <div className="mx-auto mt-3 flex max-w-xl items-start gap-2 rounded bg-[#FFF0F3] p-3 text-[0.75em] text-[#B42342]">
                                <AlertCircle
                                    size={16}
                                    className="mt-0.5 shrink-0"
                                />
                                {recordingError}
                            </div>
                        )}

                        <div className="mt-3 flex justify-center">
                            <button
                                type="button"
                                onClick={submitSpeakingAnswer}
                                disabled={
                                    !recordingBlob ||
                                    recordingActive ||
                                    recordingBusy ||
                                    submitted
                                }
                                className={`${buttonBase} h-11 rounded bg-[#128A00] px-5 text-[0.8em] font-bold text-white hover:bg-[#0E7000]`}
                            >
                                {recordingBusy ? "Submitting..." : "Submit Answer"}
                                <Send size={15} />
                            </button>
                        </div>
                    </>
                )}

                {reviewMode && !saved?.submitted && (
                    <p
                        className={`mt-6 text-center text-[0.9em] italic ${mutedText}`}
                    >
                        No answer was recorded for this question.
                    </p>
                )}

                {saved?.submitted && (
                    <SpeakingFeedback
                        feedback={saved.feedback}
                        status={saved.status}
                    />
                )}
            </div>
        );
    };

    // ----------------------------------------------------------------
    // Result modal (opens right after Submit)
    // ----------------------------------------------------------------

    const resultModal = showResult ? (
        <PracticeResultModal
            key={attemptId}
            result={practiceResult}
            skills={takenSkills}
            timeTaken={timeTaken}
            title={title}
            onClose={closeResult}
            onRetake={() => navigate(RESTART_PATH)}
        />
    ) : null;

    // ----------------------------------------------------------------
    // Early states
    // ----------------------------------------------------------------

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[var(--page-bg)]">
                <div className="text-center">
                    <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#EB455F] border-t-transparent" />
                    <p className="mt-4 text-sm font-semibold">
                        Loading your practice test...
                    </p>
                </div>
            </div>
        );
    }

    if (loadError) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[var(--page-bg)] p-4">
                <div className={`${cardClass} w-full max-w-md p-6 text-center`}>
                    <X size={32} className="mx-auto text-[#EB455F]" />

                    <h2 className="mt-3 text-lg font-extrabold">
                        Unable to load test
                    </h2>

                    <p className={`mt-2 text-sm ${mutedText}`}>{loadError}</p>

                    <button
                        type="button"
                        onClick={loadExam}
                        className={`${buttonBase} mt-5 rounded-xl bg-[#EB455F] px-5 py-3 text-sm font-bold text-white`}
                    >
                        Retry
                    </button>
                </div>
            </div>
        );
    }

    if (totalQuestions === 0 || !activePart) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[var(--page-bg)] p-4">
                <div className={`${cardClass} max-w-md p-6 text-center`}>
                    <FileText size={32} className="mx-auto text-[#EB455F]" />

                    <h2 className="mt-3 font-extrabold">No questions found</h2>

                    <p className={`mt-2 text-sm ${mutedText}`}>
                        This attempt does not currently contain any questions.
                    </p>
                </div>
            </div>
        );
    }

    // ----------------------------------------------------------------
    // Render
    // ----------------------------------------------------------------

    const partIntro = isSpeaking
        ? `Answer questions ${rangeFrom}-${rangeTo}`
        : ["LISTENING", "READING"].includes(activeSection)
            ? `${SUMMARY_TEXT[activeSection]} ${rangeFrom}-${rangeTo}`
            : SUMMARY_TEXT[activeSection] || "Answer the questions";

    const timerText = submitted
        ? formatTime(timeTaken || elapsedSeconds)
        : timeRemaining !== null
            ? formatTime(timeRemaining)
            : formatTime(elapsedSeconds);

    // Review: answer marking summary for Listening / Reading.
    const reviewTotal = practiceResult.reviewIndex?.total || 0;
    const reviewCorrect = practiceResult.reviewIndex?.correct || 0;

    // Review: AI feedback for the active Writing task / Speaking question.
    const activeWritingTask = isWriting
        ? getWritingTaskNumber(activePart.items[0]?.question)
        : null;

    const writingFeedbackItems = activeWritingTask
        ? filterOrAll(
            practiceResult.writingItems,
            (item) => Number(item.data?.task) === activeWritingTask
        )
        : practiceResult.writingItems;

    const speakingPartNumber = getQuestionPartNumber(speakingQuestion);
    const speakingOverallBand = getSpeakingTestBand(practiceResult.speakingItems);
    const speakingAnswerCount = practiceResult.speakingItems.filter(
        (item) => item?.submission?.recordings?.length > 0
    ).length;

    const speakingFeedbackItems = speakingQuestion
        ? (() => {
            const byQuestion = practiceResult.speakingItems.filter(
                (item) =>
                    item.submission?.questionId === speakingQuestion.id
            );

            if (byQuestion.length > 0) return byQuestion;

            return practiceResult.speakingItems.filter(
                item => !item.submission?.questionId &&
                Number(item.submission?.partNumber ?? item.data?.part) === speakingPartNumber
            );
        })()
        : practiceResult.speakingItems;

    const passageFallback = <PassageContent passage={activePart.passage} />;

    return (
        <div className={`flex ${preview ? "h-full" : "h-[100dvh]"} flex-col overflow-hidden bg-[var(--card-bg)] text-[var(--text-primary)]`}>
            {/* ---------------- TOP BAR ---------------- */}

            <header className="relative z-30 flex h-[48px] shrink-0 items-center justify-between gap-3 px-1">
                <button
                    type="button"
                    onClick={() => {
                        if (document.fullscreenElement) {
                            document.exitFullscreen?.();
                        } else {
                            document.documentElement.requestFullscreen?.();
                        }
                    }}
                    className={`${buttonBase} h-9 rounded border border-[var(--border-color)] px-2.5 text-sm font-bold`}
                >
                    <Maximize2 size={15} />
                    Focus
                </button>

                <div className="absolute left-1/2 flex -translate-x-1/2 items-center gap-2 text-base font-extrabold">
                    <Clock3
                        size={18}
                        fill="currentColor"
                        className="text-[var(--text-primary)]"
                    />

                    <span className="font-mono tabular-nums">{timerText}</span>
                </div>

                {isSpeaking && submitted && (
                    <div className="absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap rounded bg-white/95 px-3 py-1 text-xs font-semibold text-[#17212f] shadow-sm">
                        {speakingOverallBand != null
                            ? `Speaking Overall Band Score: ${speakingOverallBand.toFixed(1)}`
                            : `Speaking Overall Band Score: available once all ${speakingAnswerCount || "submitted"} answers are graded`}
                    </div>
                )}

                <div className="flex items-center gap-2">
                    <div className="hidden items-center rounded border border-[#d1d5db] bg-white text-[#17212f] sm:flex" aria-label="Text zoom">
                        <button type="button" aria-label="Zoom out" disabled={textStep === 0}
                            onClick={() => setTextStep((step) => Math.max(0, step - 1))}
                            className={`${buttonBase} h-7 w-7 text-base`}>−</button>
                        <span className="px-1 text-xs tabular-nums">{Math.round(fontScale * 100)}%</span>
                        <button type="button" aria-label="Zoom in" disabled={textStep === TEXT_SCALES.length - 1}
                            onClick={() => setTextStep((step) => Math.min(TEXT_SCALES.length - 1, step + 1))}
                            className={`${buttonBase} h-7 w-7 text-base`}>+</button>
                    </div>
                    <span
                        className={`hidden text-xs font-semibold sm:inline ${mutedText}`}
                        aria-live="polite"
                    >
                        {savingQuestion
                            ? "Saving..."
                            : reviewMode
                                ? "Review mode"
                                : submitted
                                    ? "Submitted"
                                    : `${answeredCount}/${totalQuestions} answered`}
                    </span>

                    <button
                        type="button"
                        onClick={() => setShowMenu((value) => !value)}
                        aria-label="Open menu"
                        aria-expanded={showMenu}
                        className={`${buttonBase} h-9 w-9 rounded`}
                    >
                        <Menu size={28} />
                    </button>
                </div>
            </header>

            {/* ---------------- PART BOX ---------------- */}

            <div className={isListening
                ? "mx-2 shrink-0 rounded border border-[var(--border-color)] bg-[var(--card-bg)] px-3 py-2 sm:mx-4"
                : "mx-0 shrink-0 border-y border-[var(--border-color)] bg-[var(--card-bg)] px-3 py-2"}>
                {isSpeaking ? (
                    <div className="text-center">
                        <p className="text-base font-extrabold">
                            Part {activePart.number}
                        </p>
                        <p className="text-base">{partIntro}</p>
                    </div>
                ) : (
                    <p className="text-base">
                        <span className="font-extrabold">
                            Part {activePart.number}:
                        </span>{" "}
                        {partIntro}
                    </p>
                )}

                {/* Listening audio sits right under the part title */}

                {isListening && currentPart?.id && (
                    <div className="mt-1 w-full">
                        {audioLoading && (
                            <p className={`text-sm ${mutedText}`}>
                                Loading audio...
                            </p>
                        )}

                        {audioError && (
                            <p className="text-sm text-red-500">{audioError}</p>
                        )}

                        {listeningAudioUrl && (
                            <audio
                                ref={audioRef}
                                key={listeningAudioUrl}
                                controls
                                preload="metadata"
                                src={listeningAudioUrl}
                                className="h-10 w-full"
                            >
                                Your browser does not support audio playback.
                            </audio>
                        )}

                        {!reviewMode && (
                            <p className="mt-1 inline-block rounded bg-[#E8F0FE] px-2 py-1 text-xs font-semibold text-[#1D4E9E]">
                                Press ▶ to start the Part {activePart.number}{" "}
                                audio
                            </p>
                        )}
                    </div>
                )}
            </div>

            {saveError && (
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#F5C2CB] bg-[#FFF0F3] px-4 py-2 text-sm text-[#B42342] dark:bg-[#402a32] dark:text-[#FF9AAB]">
                    <span className="flex items-center gap-2">
                        <AlertCircle size={16} />
                        {saveError}
                    </span>

                    {!submitted && (
                        <button
                            type="button"
                            onClick={() =>
                                flushPendingAnswers().catch(() => undefined)
                            }
                            className="font-bold underline"
                        >
                            Retry save
                        </button>
                    )}
                </div>
            )}

            {/* Review summary / loading / error (Listening + Reading) */}

            {reviewMode && isObjective && (
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border-color)] bg-[var(--surface-bg)] px-4 py-2 text-sm">
                    {practiceResult.loading ? (
                        <span className="flex items-center gap-2">
                            <Loader2 size={16} className="animate-spin" />
                            Loading your answer review...
                        </span>
                    ) : reviewTotal === 0 ? (
                        <>
                            <span className="flex items-center gap-2 text-[#B42342]">
                                <AlertCircle size={16} />
                                {practiceResult.reviewError ||
                                    "The answer review is not available for this attempt."}
                            </span>

                            <button
                                type="button"
                                onClick={practiceResult.reload}
                                className="font-bold underline"
                            >
                                Retry
                            </button>
                        </>
                    ) : (
                        <span>
                            <span className="font-extrabold">
                                {reviewCorrect}/{reviewTotal} correct.
                            </span>{" "}
                            <span className={mutedText}>
                                Green is right, red is wrong. Tap{" "}
                                &quot;Explain more&quot; under a question for
                                details.
                            </span>
                        </span>
                    )}
                </div>
            )}

            {/* ---------------- SPLIT AREA ---------------- */}

            <div
                ref={splitContainerRef}
                className="relative flex min-h-0 flex-1 flex-col lg:flex-row"
                style={{ "--split": `${split}%` }}
            >
                {/* LEFT: passage */}

                {hasPassage && (
                    <div
                        ref={leftScrollRef}
                        className="max-h-[42vh] shrink-0 overflow-y-auto border-b border-[var(--border-color)] px-4 py-5 sm:px-6 lg:max-h-none lg:w-[var(--split)] lg:border-b-0 lg:pb-40"
                        style={{ fontSize: `${18 * fontScale}px` }}
                    >
                        {currentPart?.instructions && (
                            <div className="mb-4 italic leading-9 text-[var(--text-secondary)]">
                                <ContentText value={currentPart.instructions} />
                            </div>
                        )}

                        {reviewMode ? (
                            <ReviewPassage
                                passage={activePart.passage}
                                items={reviewItems}
                                onPick={pickMark}
                                fallback={passageFallback}
                            />
                        ) : (
                            passageFallback
                        )}
                    </div>
                )}

                {/* DIVIDER */}

                {hasPassage && (
                    <div className="relative hidden w-px shrink-0 bg-[var(--border-color)] lg:block">
                        <div
                            onPointerDown={(event) => {
                                event.preventDefault();
                                setDragging(true);
                            }}
                            className="absolute inset-y-0 -left-1.5 w-3 cursor-col-resize"
                        />

                        <button
                            type="button"
                            aria-label="Resize panels"
                            onPointerDown={(event) => {
                                event.preventDefault();
                                setDragging(true);
                            }}
                            onKeyDown={(event) => {
                                if (event.key === "ArrowLeft") {
                                    setSplit((value) => Math.max(25, value - 3));
                                }
                                if (event.key === "ArrowRight") {
                                    setSplit((value) => Math.min(75, value + 3));
                                }
                            }}
                            className="absolute left-1/2 top-1/2 flex h-8 w-9 -translate-x-1/2 -translate-y-1/2 cursor-col-resize items-center justify-center rounded border border-[var(--text-primary)] bg-[var(--card-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EB455F]"
                        >
                            <ArrowLeftRight size={18} />
                        </button>
                    </div>
                )}

                {/* RIGHT: questions */}

                <div
                    ref={rightScrollRef}
                    className="min-h-0 flex-1 overflow-y-auto px-3 pb-44 pt-5 sm:px-4 lg:min-w-0"
                    style={{ fontSize: `${18 * fontScale}px` }}
                >
                    {!hasPassage &&
                        !isSpeaking &&
                        currentPart?.instructions && (
                            <div className="mb-6 italic leading-8 text-[var(--text-secondary)]">
                                <ContentText value={currentPart.instructions} />
                            </div>
                        )}

                    {isSpeaking
                        ? renderSpeakingQuestion()
                        : visibleBlocks.map((block, blockIndex) =>
                            renderBlock(block, blockIndex)
                        )}

                    {/* AI feedback after the test (Writing / Speaking) */}

                    {reviewMode && isWriting && (
                        <div className="mt-10 border-t-2 border-dashed border-[var(--border-color)] pt-8">
                            <FeedbackPanel
                                items={writingFeedbackItems}
                                sectionItems={practiceResult.writingItems}
                                loading={practiceResult.loading}
                                waiting={practiceResult.aiWaiting}
                                error={practiceResult.feedbackError}
                                section="Writing"
                                label={
                                    activeWritingTask
                                        ? `Writing Task ${activeWritingTask}`
                                        : "Writing"
                                }
                            />
                        </div>
                    )}

                    {isSpeaking && (reviewMode || practiceResult.speakingItems.length > 0) && (
                        <div className="mt-10 border-t-2 border-dashed border-[var(--border-color)] pt-8">
                            <FeedbackPanel
                                items={speakingFeedbackItems}
                                sectionItems={practiceResult.speakingItems}
                                loading={practiceResult.loading}
                                waiting={practiceResult.aiWaiting && practiceResult.speakingItems.length === 0}
                                error={practiceResult.feedbackError}
                                section="Speaking"
                                label={
                                    speakingPartNumber
                                        ? `Speaking Part ${speakingPartNumber}`
                                        : "Speaking"
                                }
                            />
                        </div>
                    )}
                </div>
            </div>

            {/* ---------------- BOTTOM CONTROLS ---------------- */}

            <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30">
                <div className="flex items-end justify-between">
                    <div className="pointer-events-auto flex">
                        <button
                            type="button"
                            onClick={previousPart}
                            disabled={activePartIndex === 0}
                            aria-label="Previous part"
                            className={`${buttonBase} h-10 w-10 rounded-tr bg-[#111] text-white disabled:bg-[#A5A1AC] disabled:opacity-100`}
                        >
                            <ArrowLeft size={20} />
                        </button>

                        <button
                            type="button"
                            onClick={nextPart}
                            disabled={activePartIndex === allParts.length - 1}
                            aria-label="Next part"
                            className={`${buttonBase} ml-1 h-10 w-10 rounded-t bg-[#111] text-white disabled:bg-[#A5A1AC] disabled:opacity-100`}
                        >
                            <ArrowRight size={20} />
                        </button>
                    </div>

                    <div className="pointer-events-auto p-1.5">
                        <button
                            type="button"
                            onClick={() =>
                                preview ? onClosePreview?.() : submitted
                                    ? setShowResult(true)
                                    : setShowSubmitModal(true)
                            }
                            disabled={submitting}
                            className={`${buttonBase} h-10 rounded px-4 text-base font-bold text-white`}
                            style={{ backgroundColor: BRAND }}
                            onMouseEnter={(event) => {
                                event.currentTarget.style.backgroundColor =
                                    BRAND_HOVER;
                            }}
                            onMouseLeave={(event) => {
                                event.currentTarget.style.backgroundColor =
                                    BRAND;
                            }}
                        >
                            {preview ? "Close preview" : submitted ? "View result" : "Finish test"}
                            {submitted ? (
                                <FileText size={17} />
                            ) : (
                                <Send size={17} />
                            )}
                        </button>
                    </div>
                </div>

                {/* Part tabs: the active part lists its question numbers */}

                <div className="pointer-events-auto flex gap-2 overflow-x-auto bg-[var(--card-bg)] px-2 py-2">
                    {sectionParts.map((part) => {
                        const active = part.key === activePart.key;
                        const count = part.items.length;

                        if (!active) {
                            return (
                                <button
                                    key={part.key}
                                    type="button"
                                    onClick={() => goToPart(part.key)}
                                    className="h-12 min-w-[130px] flex-1 whitespace-nowrap rounded border border-[var(--border-color)] px-2 text-sm hover:bg-[var(--surface-bg)]"
                                >
                                    <span className="font-extrabold">
                                        Part {part.number}:
                                    </span>{" "}
                                    <span className="italic">
                                        {count}{" "}
                                        {count === 1 ? "question" : "questions"}
                                    </span>
                                </button>
                            );
                        }

                        return (
                            <div
                                key={part.key}
                                className="flex min-h-12 min-w-[200px] flex-1 flex-wrap items-center justify-center gap-1 rounded border border-[#F5A3B1] px-2 py-1"
                            >
                                <span className="text-base font-extrabold">
                                    Part {part.number}:
                                </span>

                                {part.items.map(({ question, index }) => {
                                    const status = getQuestionStatus(index);
                                    const isCurrent = index === currentQuestion;

                                    return (
                                        <button
                                            key={question.id}
                                            type="button"
                                            onClick={() => goToQuestion(index)}
                                            aria-label={`Go to question ${getQuestionNumber(
                                                question,
                                                index
                                            )}`}
                                            aria-current={
                                                isCurrent ? "step" : undefined
                                            }
                                            className={`flex h-7 min-w-[1.75rem] items-center justify-center rounded border px-1 text-sm font-medium ${status === "current"
                                                ? "border-[#EB455F] bg-[#EB455F] text-white"
                                                : status === "correct"
                                                    ? "border-[#15803D] bg-[#15803D] text-white"
                                                    : status === "wrong"
                                                        ? "border-[#B91C1C] bg-[#B91C1C] text-white"
                                                        : status === "answered"
                                                            ? "border-[#16A37A] bg-[#16A37A] text-white"
                                                            : "border-[var(--text-primary)]"
                                                } ${reviewMode && isCurrent
                                                    ? "ring-2 ring-[#EB455F] ring-offset-1"
                                                    : ""
                                                }`}
                                        >
                                            {getQuestionNumber(question, index)}
                                        </button>
                                    );
                                })}
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* ---------------- MENU ---------------- */}

            {showMenu && (
                <>
                    <div
                        className="fixed inset-0 z-40"
                        onClick={() => setShowMenu(false)}
                    />

                    <div className="fixed right-2 top-[52px] z-50 w-72 rounded-xl border border-[var(--border-color)] bg-[var(--card-bg)] p-4 shadow-2xl">
                        <p className="truncate text-sm font-extrabold">{title}</p>

                        <p className={`mt-0.5 text-xs ${mutedText}`}>
                            Practice test
                        </p>

                        <p className="mt-3 text-xs font-semibold">
                            {answeredCount}/{totalQuestions} answered
                        </p>

                        {sectionsPresent.length > 1 && (
                            <div className="mt-3 space-y-1">
                                {sectionsPresent.map((section) => {
                                    const Icon = section.icon;
                                    const active = activeSection === section.id;

                                    return (
                                        <button
                                            key={section.id}
                                            type="button"
                                            onClick={() => changeSection(section.id)}
                                            className={`flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm font-bold ${active
                                                ? "bg-[#111] text-white"
                                                : "hover:bg-[var(--surface-bg)]"
                                                }`}
                                        >
                                            <Icon size={16} />
                                            {section.label}
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        <div className="mt-3 flex items-center justify-between rounded border border-[var(--border-color)] px-3 py-2">
                            <span className="text-xs font-bold">
                                Text size ({fontScale}x)
                            </span>

                            <div className="flex gap-1">
                                <button
                                    type="button"
                                    onClick={() =>
                                        setTextStep((value) =>
                                            Math.max(0, value - 1)
                                        )
                                    }
                                    disabled={textStep === 0}
                                    aria-label="Decrease text size"
                                    className={`${buttonBase} h-6 w-6 rounded bg-[#111] text-sm font-bold text-white`}
                                >
                                    -
                                </button>

                                <button
                                    type="button"
                                    onClick={() =>
                                        setTextStep((value) =>
                                            Math.min(
                                                TEXT_SCALES.length - 1,
                                                value + 1
                                            )
                                        )
                                    }
                                    disabled={textStep === TEXT_SCALES.length - 1}
                                    aria-label="Increase text size"
                                    className={`${buttonBase} h-6 w-6 rounded bg-[#111] text-sm font-bold text-white`}
                                >
                                    +
                                </button>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                setShowMenu(false);

                                if (preview) {
                                    onClosePreview?.();
                                } else if (submitted) {
                                    setShowResult(true);
                                } else {
                                    setShowSubmitModal(true);
                                }
                            }}
                            disabled={submitting}
                            className={`${buttonBase} mt-3 w-full rounded bg-[#EB455F] px-3 py-2 text-sm font-bold text-white hover:bg-[#D63A53]`}
                        >
                            {submitted ? (
                                <FileText size={15} />
                            ) : (
                                <Send size={15} />
                            )}
                            {preview ? "Close preview" : submitted ? "View result" : "Finish test"}
                        </button>

                        <button
                            type="button"
                            onClick={() => preview ? onClosePreview?.() : navigate(-1)}
                            className="mt-2 flex w-full items-center gap-2 rounded border border-[var(--border-color)] px-3 py-2 text-sm font-bold hover:bg-[var(--surface-bg)]"
                        >
                            <LogOut size={16} />
                            Exit test
                        </button>
                    </div>
                </>
            )}

            {/* ---------------- SUBMIT MODAL ---------------- */}

            {showSubmitModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
                    <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] shadow-2xl">
                        <div className="flex items-center justify-between border-b border-[var(--border-color)] p-5">
                            <div>
                                <h2 className="text-base font-extrabold">
                                    Finish your practice test?
                                </h2>

                                <p className={`mt-1 text-xs ${mutedText}`}>
                                    This action will finish your attempt.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={() => setShowSubmitModal(false)}
                                aria-label="Close"
                                className="rounded-lg p-2 hover:bg-[var(--surface-bg)]"
                            >
                                <X size={19} />
                            </button>
                        </div>

                        <div className="space-y-3 p-5">
                            <div className="grid grid-cols-2 gap-2">
                                <SummaryBox
                                    label="Answered"
                                    value={answeredCount}
                                    color="text-[#16A37A]"
                                />

                                <SummaryBox
                                    label="Unanswered"
                                    value={totalQuestions - answeredCount}
                                    color="text-[#EB455F]"
                                />
                            </div>

                            {answeredCount < totalQuestions && (
                                <div className="rounded-xl border border-[#F1DDAE] bg-[#FFFAEC] p-3 text-xs leading-5 text-[#9A6B16]">
                                    You still have {totalQuestions - answeredCount}{" "}
                                    unanswered questions.
                                </div>
                            )}

                            <div className="flex flex-col gap-2 pt-2 sm:flex-row">
                                <button
                                    type="button"
                                    onClick={() => setShowSubmitModal(false)}
                                    className={`${buttonBase} flex-1 rounded-xl border border-[var(--border-color)] px-4 py-3 text-xs font-bold`}
                                >
                                    Review answers
                                </button>

                                <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={handleSubmit}
                                    className={`${buttonBase} flex-1 rounded-xl bg-[#EB455F] px-4 py-3 text-xs font-bold text-white hover:bg-[#D63A53]`}
                                >
                                    {submitting
                                        ? "Submitting..."
                                        : "Confirm submission"}

                                    <ArrowRight size={15} />
                                </button>
                            </div>

                            {saveError && (
                                <p className="text-xs text-[#EB455F]">{saveError}</p>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* ---------------- RESULT MODAL (after submit) ---------------- */}

            {resultModal}
        </div>
    );
}

// ------------------------------------------------------------------
// SMALL COMPONENTS
// ------------------------------------------------------------------

function ContentText({ value }) {
    if (typeof value === "string" || typeof value === "number") {
        return <>{value}</>;
    }

    if (Array.isArray(value)) {
        return (
            <div className="space-y-2">
                {value.map((item, index) => (
                    <ContentText key={index} value={item} />
                ))}
            </div>
        );
    }

    if (value && typeof value === "object") {
        const text = value.text || value.content || value.label;
        if (value.visual || value.diagramImage) return text ? <ContentText value={text} /> : null;

        if (text) return <>{text}</>;

        return (
            <div className="space-y-2">
                {Object.entries(value).map(([key, item]) => (
                    <div key={key}>
                        <span className="font-semibold">{key}: </span>
                        <ContentText value={item} />
                    </div>
                ))}
            </div>
        );
    }

    return null;
}

function getPassageParagraphs(value) {
    if (value === null || value === undefined) return [];

    if (typeof value === "string" || typeof value === "number") {
        return String(value)
            .split(/\n+/)
            .map((paragraph) => paragraph.trim())
            .filter(Boolean);
    }

    if (Array.isArray(value)) {
        return value.flatMap((item) => getPassageParagraphs(item));
    }

    if (typeof value === "object") {
        const preferredText = value.text ?? value.content ?? value.label;

        if (preferredText !== undefined && preferredText !== null) {
            return getPassageParagraphs(preferredText);
        }

        return Object.values(value).flatMap((item) =>
            getPassageParagraphs(item)
        );
    }

    return [];
}

function PassageContent({ passage }) {
    // Normalize both plain-text and CMS structured passages into separate
    // paragraphs so paragraph spacing is consistent in every content format.
    const paragraphs = getPassageParagraphs(passage);

    return (
        <div className="space-y-7 leading-[2.1]">
            {paragraphs.map((paragraph, index) => (
                <p key={index} className="m-0">
                    {paragraph}
                </p>
            ))}
        </div>
    );
}

function NumberBox({ value, compact = false }) {
    return (
        <span className={`inline-flex shrink-0 items-center justify-center border border-[var(--text-primary)] font-bold leading-none ${compact ? "h-8 min-w-8 rounded-sm px-1 text-sm" : "h-9 min-w-[2.25rem] rounded px-2 text-[0.95em]"}`}>
            {value}
        </span>
    );
}

function SummaryBox({ label, value, color }) {
    return (
        <div className="rounded-xl bg-[var(--surface-bg)] p-3 text-center">
            <p className={`text-xl font-black ${color}`}>{value}</p>

            <p className={`mt-1 text-[10px] font-semibold ${mutedText}`}>
                {label}
            </p>
        </div>
    );
}

// Marking note under a question in review mode:
// result, the correct answer, and an optional explanation / trap.
function ReviewNote({ review, open, onToggle }) {
    if (!review) return null;

    const { status } = review;
    const ok = status === "correct";
    const pending = status === "pending";

    const correctText = review.correct.length
        ? review.correct.map(displayAnswer).join(" / ")
        : "—";

    const tone = ok
        ? "border-green-600 bg-green-50"
        : pending
            ? "border-neutral-300 bg-neutral-100"
            : "border-red-500 bg-red-50";

    const label = ok
        ? "Correct"
        : status === "unanswered"
            ? "Not answered"
            : pending
                ? "Marking..."
                : "Incorrect";

    const hasMore = Boolean(review.explanation || review.trap);

    return (
        <div
            className={`mt-3 rounded border p-3 text-[0.85em] leading-6 text-black ${tone}`}
        >
            <p className="font-bold">{label}</p>

            {!ok && !pending && (
                <p>
                    Correct answer: <b>{correctText}</b>
                </p>
            )}

            {hasMore && (
                <button
                    type="button"
                    onClick={(event) => {
                        event.stopPropagation();
                        onToggle();
                    }}
                    className="mt-1 font-bold underline"
                >
                    {open ? "Hide explanation" : "Explain more"}
                </button>
            )}

            {open && hasMore && (
                <div className="mt-2 space-y-1">
                    {review.explanation && (
                        <p>
                            <ContentText value={review.explanation} />
                        </p>
                    )}

                    {review.trap && (
                        <p>
                            <b>Trap: </b>
                            <ContentText value={review.trap} />
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}

// Accuracy ring + polished transcript + word-by-word scores.
function SpeakingFeedback({ feedback, status }) {
    const [selectedWord, setSelectedWord] = useState(null);

    if (!feedback) {
        return (
            <div className="mt-6 rounded-2xl border border-[var(--border-color)] p-5 text-center text-[0.8em]">
                <p className="font-bold">Answer submitted</p>
                <p className={`mt-1 ${mutedText}`}>
                    Your feedback is being prepared
                    {status ? ` (status: ${status})` : ""}.
                </p>
            </div>
        );
    }

    const accuracy = feedback.accuracy;
    const radius = 30;
    const circumference = 2 * Math.PI * radius;
    const dash =
        accuracy === null
            ? 0
            : (Math.min(100, Math.max(0, accuracy)) / 100) * circumference;

    return (
        <div className="mt-6 rounded-2xl border border-[var(--border-color)] p-5">
            {accuracy !== null && (
                <div className="flex flex-col items-center">
                    <svg width="76" height="76" viewBox="0 0 76 76">
                        <circle
                            cx="38"
                            cy="38"
                            r={radius}
                            fill="none"
                            stroke="#D1D5DB"
                            strokeWidth="7"
                        />
                        <circle
                            cx="38"
                            cy="38"
                            r={radius}
                            fill="none"
                            stroke={scoreColor(accuracy)}
                            strokeWidth="7"
                            strokeDasharray={`${dash} ${circumference}`}
                            strokeLinecap="round"
                            transform="rotate(-90 38 38)"
                        />
                        <text
                            x="38"
                            y="43"
                            textAnchor="middle"
                            fontSize="15"
                            fontWeight="700"
                            fill="currentColor"
                        >
                            {accuracy}%
                        </text>
                    </svg>

                    <p className="mt-2 text-[0.75em] font-bold">Accuracy</p>
                </div>
            )}

            {feedback.polished && (
                <div className="mt-6">
                    <p className="text-[0.8em] underline">Polished transcript:</p>

                    <div className="mt-2 flex gap-2">
                        <button
                            type="button"
                            onClick={() => speakText(feedback.polished, "male")}
                            className="inline-flex h-9 items-center gap-1.5 rounded border border-[var(--text-primary)] px-2.5 text-[0.8em] hover:bg-[var(--surface-bg)]"
                        >
                            <Volume2 size={16} />
                            Male
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                speakText(feedback.polished, "female")
                            }
                            className="inline-flex h-9 items-center gap-1.5 rounded border border-[var(--text-primary)] px-2.5 text-[0.8em] hover:bg-[var(--surface-bg)]"
                        >
                            <Volume2 size={16} />
                            Female
                        </button>
                    </div>

                    <p className="mt-3 text-[1em]">{feedback.polished}</p>
                </div>
            )}

            {feedback.words.length > 0 && (
                <div className="mt-6">
                    <p className="text-[0.8em] underline">
                        Actual audio transcript (What native speakers are likely
                        to hear):
                    </p>

                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-2">
                        {feedback.words.map((item, index) => (
                            <button
                                key={`${item.word}-${index}`}
                                type="button"
                                onClick={() =>
                                    setSelectedWord(
                                        selectedWord === index ? null : index
                                    )
                                }
                                className="flex flex-col items-start text-left"
                            >
                                <span
                                    className="text-[0.6em] font-semibold"
                                    style={{ color: scoreColor(item.score) }}
                                >
                                    {item.score}%
                                </span>

                                <span
                                    className="text-[1.1em] font-bold"
                                    style={{ color: scoreColor(item.score) }}
                                >
                                    {item.word}
                                </span>
                            </button>
                        ))}
                    </div>

                    {selectedWord !== null &&
                        feedback.words[selectedWord] && (
                            <p className="mt-3 rounded bg-[var(--surface-bg)] p-3 text-[0.75em]">
                                <span className="font-bold">
                                    {feedback.words[selectedWord].word}
                                </span>
                                :{" "}
                                {feedback.words[selectedWord].feedback ||
                                    `Pronunciation score ${feedback.words[selectedWord].score}%.`}
                            </p>
                        )}

                    <p
                        className={`mt-5 text-center text-[0.75em] italic ${mutedText}`}
                    >
                        Tips: Click on each word to see feedback.
                    </p>
                </div>
            )}
        </div>
    );
}
