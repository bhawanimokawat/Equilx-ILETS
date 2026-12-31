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
    Lock,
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
import mockService from "../../services/student/mockService";
import MockResultModal from "./MockResultModal";
import { MOCK_MODULE_ORDER } from "./mock";

// Same folder layout as the practice ExamPage (adjust if you move the file).
import { ReviewPassage, FeedbackPanel } from "../praticse/ReviewFeedback";
import {
    SKILL_NAMES,
    displayAnswer,
    getAnswerStatus,
    getCorrectAnswers,
    getSpeakingTestBand,
    usePracticeResult,
} from "../praticse/praticseResult";

// ------------------------------------------------------------------
// CONFIG  (FULL MOCK TEST)
// ------------------------------------------------------------------

const BRAND = "#EB455F";
const BRAND_HOVER = "#D63A53";
const GOOD = "#15803D";
const BAD = "#B91C1C";

// Where the student goes after leaving the mock test.
const MOCK_LIST_PATH = "/student/mock-tests";

// The order of modules in the mock test.
const SECTION_META = {
    LISTENING: { label: "Listening", icon: Headphones },
    READING: { label: "Reading", icon: BookOpen },
    WRITING: { label: "Writing", icon: PenLine },
    SPEAKING: { label: "Speaking", icon: Mic },
};

const sections = MOCK_MODULE_ORDER.map((id) => ({ id, ...SECTION_META[id] }));

// Used only when the backend does not send a module duration.
const DEFAULT_SECONDS = {
    READING: 60 * 60,
    LISTENING: 30 * 60,
    WRITING: 60 * 60,
    SPEAKING: 14 * 60,
};

const GENERAL_POINTS = [
    "This mock test follows the real IELTS exam order: Reading, Listening, Writing and Speaking.",
    "Every module has its own fixed time. The timer starts when you press the Start button of that module and it cannot be paused.",
    "You must finish one module before the next one opens. After you finish a module, or when its time ends, you cannot go back to it.",
    "When the time of a module ends, your answers are saved and the next module opens automatically.",
    "Listening: each recording plays only once. You cannot pause, rewind or replay it, so check your headphones and volume first.",
    "Writing and Speaking are marked by AI after the test. Speaking needs microphone permission in your browser.",
    "No dictionaries, notes, translators or any other help. Do not refresh, close the tab or switch devices during the test.",
    "Your answers are saved automatically. Keep a stable internet connection until you see your result.",
];

const MODULE_POINTS = {
    READING: [
        "Read each passage and answer the questions on the right.",
        "There is no extra time to transfer your answers.",
        "You can move between the parts of this module until the timer ends.",
    ],
    LISTENING: [
        "Each recording plays ONE time only. You cannot pause, rewind or replay it.",
        "Press the play button only when you are ready to listen.",
        "Use headphones and check your volume before you start.",
    ],
    WRITING: [
        "Complete every writing task in the time given.",
        "Task 1 needs at least 150 words and Task 2 needs at least 250 words.",
        "Your responses are evaluated by AI after the test.",
    ],
    SPEAKING: [
        "Allow microphone access when your browser asks for it.",
        "Record your answer for each question, then press Submit Answer.",
        "Speak clearly in a quiet place. You can record again to replace an answer.",
    ],
};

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

const SUMMARY_TEXT = {
    LISTENING: "Listen and answer questions",
    READING: "Read the text and answer questions",
    WRITING: "Complete the writing task",
    SPEAKING: "Answer questions",
};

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
    return question?.testPart?.testModule?.section || "READING";
}

function getPartKey(question) {
    const partId = question?.testPart?.id ?? question?.testPartId ?? "main";

    return `${getSectionFromQuestion(question)}::${partId}`;
}

function getQuestionPartNumber(question) {
    const part = question?.testPart;

    const number = Number(
        part?.partNumber ?? part?.partIndex ?? part?.position ?? part?.order
    );

    return Number.isInteger(number) && number >= 1 && number <= 3
        ? number
        : null;
}

function getQuestionNumber(question, index = 0) {
    const number = Number(question?.questionNumber);

    return Number.isInteger(number) && number > 0 ? number : index + 1;
}

function getWritingTaskNumber(questionType) {
    if (["REPORT", "LETTER"].includes(questionType)) return 1;
    if (questionType === "ESSAY") return 2;
    return null;
}

function isAnswered(answer) {
    if (Array.isArray(answer)) return answer.length > 0;

    if (answer && typeof answer === "object") {
        return Object.values(answer).some(
            (value) => value !== "" && value !== null && value !== undefined
        );
    }

    return answer !== undefined && answer !== null && answer !== "";
}

function formatTime(seconds) {
    const safe = Math.max(0, Math.floor(seconds || 0));

    return [Math.floor(safe / 3600), Math.floor((safe % 3600) / 60), safe % 60]
        .map((value) => String(value).padStart(2, "0"))
        .join(":");
}

function formatMinutes(seconds) {
    const minutes = Math.round((seconds || 0) / 60);
    return `${minutes} min`;
}

// Charts / diagrams of a Writing task can come from the question or its group.
function getQuestionImages(question) {
    const content = question?.content || {};
    const group = question?.questionGroup || {};

    const list = [
        content.image,
        content.imageUrl,
        content.chartUrl,
        content.diagramUrl,
        ...(Array.isArray(content.images) ? content.images : []),
        group.image,
        group.imageUrl,
        ...(Array.isArray(group.images) ? group.images : []),
    ]
        .map((item) => (typeof item === "string" ? item : item?.url || item?.src))
        .filter(Boolean);

    return Array.from(new Set(list));
}

function MockWritingQuestionImage({ attemptId, questionId, image }) {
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
            .catch(() => {
                if (!controller.signal.aborted) setFailed(true);
            });
        return () => {
            controller.abort();
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [attemptId, questionId, image.id]);

    if (failed) return <p role="status" className="mt-4 text-sm text-[#64748b]">Unable to load {image.fileName || "writing task image"}.</p>;
    if (!source) return <p role="status" className="mt-4 text-sm text-[#64748b]">Loading writing task image…</p>;
    return <img src={source} alt={image.fileName || "Writing task chart"} className="mx-auto mt-4 h-auto max-w-full rounded bg-white object-contain" onError={() => setFailed(true)} />;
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

function splitAtBlank(text) {
    if (typeof text !== "string") return null;

    const match = text.match(BLANK_PATTERN);
    if (!match) return null;

    return [
        text.slice(0, match.index),
        text.slice(match.index + match[0].length),
    ];
}

// Finds the marking info for one exam question. Question numbers restart in
// every module, so the number fallback only accepts a question of the same module.
function lookupReviewQuestion(reviewIndex, question, number) {
    if (!reviewIndex) return null;

    const byId = reviewIndex.byId[String(question.id)];
    if (byId) return byId;

    const byNumber = reviewIndex.byNumber[number];
    if (!byNumber) return null;

    const section =
        byNumber.testPart?.testModule?.section ??
        byNumber.section ??
        byNumber.module;

    return !section || section === getSectionFromQuestion(question)
        ? byNumber
        : null;
}

const normalizeAnswer = (value) =>
    String(value ?? "")
        .trim()
        .toLowerCase()
        .replace(/[_\s]+/g, " ");

function isCorrectOption(option, index, correctList) {
    const letter = String.fromCharCode(65 + index).toLowerCase();
    const targets = [option.value, option.label].map(normalizeAnswer);

    return correctList.some((item) => {
        const value = normalizeAnswer(item);
        return value === letter || targets.includes(value);
    });
}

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

function getReviewBorder(review) {
    if (!review || review.status === "pending") return undefined;

    return {
        borderColor: review.status === "correct" ? GOOD : BAD,
        borderWidth: 2,
    };
}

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
                : malePattern.test(item.name) && !femalePattern.test(item.name)
        );

        if (voice) utterance.voice = voice;
        utterance.pitch = gender === "female" ? 1.2 : 0.8;
    }

    window.speechSynthesis.speak(utterance);
}

function filterOrAll(items, predicate) {
    const matches = items.filter(predicate);
    return matches.length > 0 ? matches : items;
}

// Progress of the mock (which module, when it ends) survives a page refresh.
const progressKey = (attemptId) => `mock-progress:${attemptId}`;

function readStored(key) {
    try {
        return JSON.parse(window.localStorage.getItem(key) || "null");
    } catch {
        return null;
    }
}

function writeStored(key, value) {
    try {
        window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // Storage can be blocked; the test still works.
    }
}

// ------------------------------------------------------------------
// LISTENING PLAYER  (one play only, no pause / seek / replay)
// ------------------------------------------------------------------

function ListeningPlayer({ attemptId, partId, partNumber, review, hidden, globallyPlayed, onStarted, previewAudio }) {
    const flagKey = `mock-audio-played:${attemptId}`;

    const [url, setUrl] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [status, setStatus] = useState(() => !previewAudio && readStored(flagKey) ? "played" : "ready");

    const audioRef = useRef(null);
    const statusRef = useRef(status);
    const allowedTimeRef = useRef(0);
    statusRef.current = status;

    useEffect(() => {
        if (!review && (globallyPlayed || readStored(flagKey))) return undefined;

        let cancelled = false;
        let objectUrl = "";
        const controller = new AbortController();

        const load = async () => {
            setLoading(true);
            setError("");

            try {
                const blob = previewAudio
                    ? await previewAudio(partId)
                    : (await attemptService.getListeningAudio(attemptId, partId, { signal: controller.signal })).data;

                if (cancelled) return;

                objectUrl = URL.createObjectURL(blob);
                setUrl(objectUrl);
            } catch (loadError) {
                if (!cancelled && loadError.name !== "CanceledError") {
                    setError("Unable to load the audio. Please refresh the page.");
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        load();

        return () => {
            cancelled = true;
            controller.abort();
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [attemptId, partId, review, flagKey, previewAudio]);

    const lockedByAnotherPart = !review && globallyPlayed && status !== "playing";

    if (review) {
        return (
            <div className={hidden ? "hidden" : "mt-2"}>
                {loading && (
                    <p className={`text-sm ${mutedText}`}>Loading audio...</p>
                )}

                {error && <p className="text-sm text-red-500">{error}</p>}

                {url && (
                    <audio
                        controls
                        preload="metadata"
                        src={url}
                        className="h-12 w-full"
                    />
                )}
            </div>
        );
    }

    return (
        <div className={hidden ? "hidden" : "mt-2"}>
            {url && status !== "played" && !lockedByAnotherPart && (
                <audio
                    ref={audioRef}
                    controls
                    src={url}
                    preload="metadata"
                    controlsList="nodownload noplaybackrate"
                    disablePictureInPicture
                    onContextMenu={(event) => event.preventDefault()}
                    onTimeUpdate={(event) => {
                        const time = event.currentTarget.currentTime || 0;
                        allowedTimeRef.current = time;
                    }}
                    onPlay={() => {
                        if (globallyPlayed && statusRef.current !== "playing") {
                            audioRef.current?.pause();
                            return;
                        }
                        if (statusRef.current === "played") {
                            audioRef.current?.pause();
                            return;
                        }
                        if (statusRef.current === "ready") {
                            writeStored(flagKey, true);
                            setStatus("playing");
                            onStarted?.();
                        }
                    }}
                    onSeeking={(event) => {
                        if (statusRef.current === "playing") {
                            event.currentTarget.currentTime = allowedTimeRef.current;
                        }
                    }}
                    onEnded={() => {
                        setStatus("played");
                        statusRef.current = "played";
                    }}
                    onPause={(event) => {
                        // The recording cannot be paused once it has started.
                        const element = event.currentTarget;

                        if (statusRef.current === "playing" && !element.ended) {
                            element.play().catch(() => undefined);
                        }
                    }}
                    onError={() => {
                        if (statusRef.current === "playing") {
                            setStatus("played");
                            setError("Could not load the audio. Please try again.");
                        }
                    }}
                    className="h-10 w-full"
                />
            )}

            {status === "played" || lockedByAnotherPart ? (
                <p className="mt-1 flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
                    <Lock size={14} /> {lockedByAnotherPart ? "Listening audio has already started in another part." : `Part ${partNumber} audio has finished and cannot be played again.`}
                </p>
            ) : (
                <p className="mt-1 inline-block rounded bg-[#E8F0FE] px-2 py-1 text-xs font-semibold text-[#1D4E9E]">
                    {loading ? "Loading audio..." : `Press ▶ to start the Part ${partNumber} audio (one play only)`}
                </p>
            )}

            {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
        </div>
    );
}

// ------------------------------------------------------------------
// MOCK SCORE (overall band + module bands, AI parts can take a while)
// ------------------------------------------------------------------

function useMockScore({ attemptId, enabled }) {
    const [score, setScore] = useState(null);
    const [waiting, setWaiting] = useState(false);

    useEffect(() => {
        if (!enabled || !attemptId) return undefined;

        let cancelled = false;
        let timer;
        let tries = 0;

        const poll = async () => {
            tries += 1;

            try {
                const response = await mockService.getHistory(1, 50);
                const data = response?.data?.data ?? response?.data ?? response ?? {};
                const items = Array.isArray(data.items) ? data.items : [];

                const item = items.find(
                    (entry) => String(entry.id) === String(attemptId)
                );

                if (item?.mockScore && !cancelled) setScore(item.mockScore);

                if (item?.mockScore?.overallBand != null) {
                    if (!cancelled) setWaiting(false);
                    return;
                }
            } catch {
                // Try again on the next round.
            }

            if (cancelled) return;

            if (tries < 24) {
                setWaiting(true);
                timer = window.setTimeout(poll, 5000);
            } else {
                setWaiting(false);
            }
        };

        poll();

        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [attemptId, enabled]);

    return { score, waiting };
}

// ------------------------------------------------------------------
// PAGE
// ------------------------------------------------------------------

// EQUILX_ADMIN_PREVIEW_V2
export default function MockTestAttemptPage({ preview = null, previewSection = null, onClosePreview } = {}) {
    const { attemptId } = useParams();
    const navigate = useNavigate();

    const [attempt, setAttempt] = useState(null);
    const [questions, setQuestions] = useState([]);
    const [answers, setAnswers] = useState({});
    const [listeningAudioStarted, setListeningAudioStarted] = useState(() =>
        preview ? false : readStored(`mock-audio-played:${attemptId}`)
    );

    // Mock flow: general -> (intro -> module) for every module -> done
    const [stage, setStage] = useState("general");
    const [moduleSection, setModuleSection] = useState("");
    const [moduleRemaining, setModuleRemaining] = useState(null);
    const [showFinishModal, setShowFinishModal] = useState(false);
    const [finishing, setFinishing] = useState(false);

    const [activePartKey, setActivePartKey] = useState("");
    const [currentQuestion, setCurrentQuestion] = useState(0);
    const [scrollTarget, setScrollTarget] = useState("");
    const [focusBlockKey, setFocusBlockKey] = useState("");

    const [showMenu, setShowMenu] = useState(false);
    const [showResult, setShowResult] = useState(false);
    const [reviewMode, setReviewMode] = useState(false);
    const [timeTaken, setTimeTaken] = useState(0);
    const [openNotes, setOpenNotes] = useState({});
    const [pickedDrag, setPickedDrag] = useState(null);

    const [textStep, setTextStep] = useState(1);
    const [split, setSplit] = useState(50);
    const [dragging, setDragging] = useState(false);

    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    const [savingQuestion, setSavingQuestion] = useState("");
    const [saveError, setSaveError] = useState("");
    const [submitted, setSubmitted] = useState(false);

    const [speakingMap, setSpeakingMap] = useState({});

    // Writing tasks that were already submitted (the answer box is locked).
    const [writingDone, setWritingDone] = useState({});
    const [writingConfirm, setWritingConfirm] = useState(0);
    const [writingBusy, setWritingBusy] = useState(false);
    const [writingError, setWritingError] = useState("");

    const [recordingActive, setRecordingActive] = useState(false);
    const [recordingBusy, setRecordingBusy] = useState(false);
    const [recordingError, setRecordingError] = useState("");
    const [recordingSeconds, setRecordingSeconds] = useState(0);
    const [recordingBlob, setRecordingBlob] = useState(null);
    const [recordingDuration, setRecordingDuration] = useState(0);
    const [recordingAudioUrl, setRecordingAudioUrl] = useState("");

    const mediaRecorderRef = useRef(null);
    const mediaStreamRef = useRef(null);
    const recordingChunksRef = useRef([]);
    const recordingStartedAtRef = useRef(null);
    const recordingDurationRef = useRef(0);
    const speakingSubmissionRef = useRef({});
    const fileInputRef = useRef(null);

    const saveQueuesRef = useRef(new Map());
    const latestAnswersRef = useRef({});
    const pendingAnswersRef = useRef(new Map());

    const submittedRef = useRef(false);
    const finishingRef = useRef(false);
    const advanceLockRef = useRef(false);
    const mountedRef = useRef(true);
    const moduleDeadlineRef = useRef(0);
    const attemptStartedMsRef = useRef(Date.now());

    const splitContainerRef = useRef(null);
    const leftScrollRef = useRef(null);
    const rightScrollRef = useRef(null);
    const writingSubmittedTasksRef = useRef(new Set());

    const totalQuestions = questions.length;
    const fontScale = TEXT_SCALES[textStep];

    // ----------------------------------------------------------------
    // Derived structure
    // ----------------------------------------------------------------

    // Parts in module order: Reading, Listening, Writing, Speaking.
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

        const ordered = Array.from(map.values()).sort(
            (a, b) =>
                sections.findIndex((item) => item.id === a.section) -
                sections.findIndex((item) => item.id === b.section)
        );

        const counters = {};

        return ordered.map((part) => {
            counters[part.section] = (counters[part.section] || 0) + 1;

            const passage = part.items
                .map((item) => item.question.questionGroup?.passage)
                .find(Boolean);

            return { ...part, number: counters[part.section], passage };
        });
    }, [questions]);

    const sectionsPresent = sections.filter((section) =>
        allParts.some((part) => part.section === section.id)
    );

    const moduleOrder = sectionsPresent.map((section) => section.id);
    const moduleIndex = moduleOrder.indexOf(moduleSection);
    const isLastModule = moduleIndex === moduleOrder.length - 1;

    const moduleDurations = useMemo(() => {
        const map = {};

        (attempt?.testVersion?.modules || []).forEach((module) => {
            if (module?.section && module?.durationSeconds) {
                map[module.section] = module.durationSeconds;
            }
        });

        questions.forEach((question) => {
            const module = question.testPart?.testModule;

            if (module?.section && module?.durationSeconds && !map[module.section]) {
                map[module.section] = module.durationSeconds;
            }
        });

        return map;
    }, [attempt, questions]);

    const secondsFor = useCallback(
        (section) => moduleDurations[section] || DEFAULT_SECONDS[section] || 3600,
        [moduleDurations]
    );

    // During the test only the running module is reachable; in review all are.
    const navParts = reviewMode
        ? allParts
        : allParts.filter((part) => part.section === moduleSection);

    const activePart =
        navParts.find((part) => part.key === activePartKey) ||
        navParts[0] ||
        null;

    const activeSection = activePart?.section || moduleSection || "READING";
    const activePartIndex = activePart
        ? navParts.findIndex((part) => part.key === activePart.key)
        : 0;

    const sectionParts = allParts.filter(
        (part) => part.section === activeSection
    );

    const takenSkills = useMemo(
        () =>
            SKILL_NAMES.filter((name) =>
                allParts.some((part) => SECTION_META[part.section]?.label === name)
            ),
        [allParts]
    );

    const practiceResult = usePracticeResult({
        attemptId,
        enabled: submitted && !preview,
        skills: takenSkills,
    });

    const mockScore = useMockScore({ attemptId, enabled: submitted && !preview });

    const getReview = (question) => {
        if (!reviewMode) return null;

        const number = getQuestionNumber(question, questions.indexOf(question));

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

    const hasPassage = Boolean(activePart?.passage);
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

    // Speaking works one question at a time (only questions of the module).
    const speakingIndexes = useMemo(
        () =>
            questions
                .map((question, index) => ({ question, index }))
                .filter(
                    (item) => getSectionFromQuestion(item.question) === "SPEAKING"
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

    // Counters only cover the running module during the test.
    const scopeQuestions = useMemo(
        () =>
            reviewMode
                ? questions
                : questions.filter(
                    (question) => getSectionFromQuestion(question) === moduleSection
                ),
        [questions, reviewMode, moduleSection]
    );

    const answeredCount = useMemo(
        () => scopeQuestions.filter((question) => isQuestionDone(question)).length,
        [scopeQuestions, isQuestionDone]
    );

    const scopeTotal = scopeQuestions.length;

    const title = attempt?.testVersion?.test?.title || "IELTS Mock Test";

    const stopMediaStream = useCallback(() => {
        if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach((track) => track.stop());
            mediaStreamRef.current = null;
        }
    }, []);

    // ----------------------------------------------------------------
    // Load exam
    // ----------------------------------------------------------------

    const loadExam = useCallback(async () => {
        if (preview) {
            const loaded = normalizeQuestions(preview.questions);
            const chosen = previewSection || getSectionFromQuestion(loaded[0]);
            const first = loaded.find(q => getSectionFromQuestion(q) === chosen);
            setAttempt({ testVersion: {test:{title:preview.title}, modules:preview.modules || []} });
            setQuestions(loaded);
            setAnswers({});
            latestAnswersRef.current = {};
            pendingAnswersRef.current.clear();
            setLoadError("");
            if (first) {
                setModuleSection(chosen);
                setActivePartKey(getPartKey(first));
                setCurrentQuestion(loaded.indexOf(first));
                setModuleRemaining(preview.modules?.find(m=>m.section===chosen)?.durationSeconds || DEFAULT_SECONDS[chosen] || 3600);
                setStage("module");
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
                            submission.recordings?.some((recording) => recording?.id)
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
                    console.error("Speaking restore error:", speakingError);
                }
            }

            const answerData = answerResponse
                ? unwrapResponse(answerResponse)
                : null;

            const answerItems = answerData?.answers || attemptData.answers || [];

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

            const doneTasks = readStored(`mock-writing-done:${attemptId}`);

            if (Array.isArray(doneTasks)) {
                writingSubmittedTasksRef.current = new Set(doneTasks);
                setWritingDone(
                    Object.fromEntries(doneTasks.map((task) => [task, true]))
                );
            }

            setAttempt(attemptData);
            setQuestions(loadedQuestions);
            setAnswers(restoredAnswers);

            const isAlreadySubmitted = ["SUBMITTED", "AUTO_SUBMITTED"].includes(
                attemptData.status
            );

            submittedRef.current = isAlreadySubmitted;
            setSubmitted(isAlreadySubmitted);

            const order = sections
                .map((section) => section.id)
                .filter((id) =>
                    loadedQuestions.some(
                        (question) => getSectionFromQuestion(question) === id
                    )
                );

            const startedAtMs = new Date(
                attemptData.startedAt || attemptData.createdAt || Date.now()
            ).getTime();

            attemptStartedMsRef.current = Number.isFinite(startedAtMs)
                ? startedAtMs
                : Date.now();

            const focusFirstOf = (section) => {
                const first =
                    loadedQuestions.find(
                        (question) => getSectionFromQuestion(question) === section
                    ) || loadedQuestions[0];

                if (!first) return;

                setCurrentQuestion(loadedQuestions.indexOf(first));
                setActivePartKey(getPartKey(first));
            };

            if (isAlreadySubmitted) {
                // An already submitted attempt opens straight in review mode.
                const endedAtMs = attemptData.submittedAt
                    ? new Date(attemptData.submittedAt).getTime()
                    : Date.now();

                setTimeTaken(
                    Number.isFinite(endedAtMs)
                        ? Math.max(
                            0,
                            Math.floor((endedAtMs - attemptStartedMsRef.current) / 1000)
                        )
                        : 0
                );

                focusFirstOf(order[0]);
                setStage("done");
                setReviewMode(false);
                setShowResult(true);
            } else {
                const saved = readStored(progressKey(attemptId));

                if (
                    saved?.section &&
                    order.includes(saved.section) &&
                    ["intro", "module"].includes(saved.stage)
                ) {
                    setModuleSection(saved.section);
                    focusFirstOf(saved.section);

                    if (saved.stage === "module" && saved.deadline) {
                        moduleDeadlineRef.current = saved.deadline;

                        setModuleRemaining(
                            Math.max(
                                0,
                                Math.ceil((saved.deadline - Date.now()) / 1000)
                            )
                        );

                        setStage("module");
                    } else {
                        setStage("intro");
                    }
                } else {
                    focusFirstOf(order[0]);
                    setStage("general");
                }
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

    // Module countdown (computed from a fixed deadline, so it is always accurate).
    useEffect(() => {
        if (preview || stage !== "module" || reviewMode || submitted) return undefined;

        const tick = () => {
            setModuleRemaining(
                Math.max(
                    0,
                    Math.ceil((moduleDeadlineRef.current - Date.now()) / 1000)
                )
            );
        };

        tick();

        const interval = window.setInterval(tick, 1000);

        return () => window.clearInterval(interval);
    }, [stage, moduleSection, reviewMode, submitted, preview]);

    // ----------------------------------------------------------------
    // Saving answers
    // ----------------------------------------------------------------

    const saveAnswer = useCallback(
        async (questionId, value) => {
            if (preview) { pendingAnswersRef.current.delete(questionId); return; }
            if (!attemptId || !questionId || submittedRef.current) return;

            const previousRequest =
                saveQueuesRef.current.get(questionId) || Promise.resolve();

            const request = previousRequest
                .catch(() => undefined)
                .then(async () => {
                    if (submittedRef.current) return;

                    await attemptService.saveAnswer(attemptId, questionId, value);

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

            setAnswers((previous) => ({ ...previous, [questionId]: value }));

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
                "Some answers could not be saved. Please retry before continuing."
            );
        }
    }, [saveAnswer]);

    // ----------------------------------------------------------------
    // Navigation (inside the running module)
    // ----------------------------------------------------------------

    const goToQuestion = useCallback(
        (index) => {
            const question = questions[index];
            if (!question) return;

            setCurrentQuestion(index);
            setActivePartKey(getPartKey(question));
            setScrollTarget(question.id);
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
        if (activePartIndex > 0) goToPart(navParts[activePartIndex - 1].key);
    };

    const nextPart = () => {
        if (activePartIndex < navParts.length - 1) {
            goToPart(navParts[activePartIndex + 1].key);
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

    useEffect(() => {
        if (leftScrollRef.current) leftScrollRef.current.scrollTop = 0;
        if (rightScrollRef.current) rightScrollRef.current.scrollTop = 0;

        setFocusBlockKey("");
    }, [activePartKey]);

    useEffect(() => {
        if (!scrollTarget) return;

        const element = document.getElementById(`q-${scrollTarget}`);

        if (element) {
            element.scrollIntoView({ behavior: "smooth", block: "center" });
        }

        const mark = leftScrollRef.current?.querySelector(
            `[data-mark="${scrollTarget}"]`
        );

        if (mark) {
            mark.scrollIntoView({ behavior: "smooth", block: "center" });
        }

        setScrollTarget("");
    }, [scrollTarget, activePartKey]);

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

            return isQuestionDone(question) ? "answered" : "unanswered";
        }

        if (index === currentQuestion) return "current";

        return isQuestionDone(question) ? "answered" : "unanswered";
    };

    // Resizable divider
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
    // Speaking: record / upload / submit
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
        setRecordingDuration(0);
        setRecordingSeconds(0);
        setRecordingError("");
    }, [stopMediaStream]);

    useEffect(() => {
        resetRecording();

        if (typeof window !== "undefined" && window.speechSynthesis) {
            window.speechSynthesis.cancel();
        }
    }, [speakingQuestionId, resetRecording]);

    useEffect(() => {
        if (!recordingBlob) {
            setRecordingAudioUrl("");
            return undefined;
        }

        const audioUrl = URL.createObjectURL(recordingBlob);

        setRecordingAudioUrl(audioUrl);

        return () => URL.revokeObjectURL(audioUrl);
    }, [recordingBlob]);

    useEffect(() => {
        if (!recordingActive) return undefined;

        const interval = window.setInterval(() => {
            if (recordingStartedAtRef.current) {
                setRecordingSeconds(
                    Math.floor((Date.now() - recordingStartedAtRef.current) / 1000)
                );
            }
        }, 500);

        return () => window.clearInterval(interval);
    }, [recordingActive]);

    const startSpeakingRecording = useCallback(async () => {
        if (preview) { setRecordingError("Recording is disabled in admin preview. No audio is saved."); return; }
        if (submittedRef.current || recordingActive || recordingBusy) return;

        if (!navigator.mediaDevices?.getUserMedia) {
            setRecordingError("Your browser does not support microphone recording.");
            return;
        }

        if (typeof MediaRecorder === "undefined") {
            setRecordingError("Audio recording is not supported in this browser.");
            return;
        }

        try {
            setRecordingError("");
            setRecordingBlob(null);

            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                },
            });

            mediaStreamRef.current = stream;

            const mimeType = [
                "audio/webm;codecs=opus",
                "audio/webm",
                "audio/mp4",
            ].find((type) => MediaRecorder.isTypeSupported(type));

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

                recordingChunksRef.current = [];

                stopMediaStream();

                setRecordingActive(false);
                setRecordingDuration(durationSeconds);
                setRecordingBlob(blob);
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
    }, [recordingActive, recordingBusy, stopMediaStream, preview]);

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
        const file = event.target.files?.[0];

        event.target.value = "";

        if (!file) return;

        if (!file.type.startsWith("audio/")) {
            setRecordingError("Please choose an audio file.");
            return;
        }

        if (file.size > MAX_AUDIO_BYTES) {
            setRecordingError("Audio file exceeds the maximum allowed size of 25 MB.");
            return;
        }

        setRecordingError("");
        setRecordingBlob(file);
        setRecordingDuration(0);
        setRecordingSeconds(0);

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
    }, [preview]);

    const submitSpeakingAnswer = useCallback(async () => {
        if (preview) { setRecordingError("Speaking submission is disabled in admin preview."); return; }
        const question = speakingQuestion;

        if (!question || !recordingBlob || recordingBusy) return;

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

            let submissionId = speakingSubmissionRef.current[question.id];

            if (!submissionId) {
                const submissionResponse =
                    await attemptService.createSpeakingSubmission(attemptId, {
                        partNumber,
                        questionId: question.id,
                        consentStatus: "GRANTED",
                    });

                const submissionData = unwrapResponse(submissionResponse);

                submissionId = submissionData?.id || submissionData?.submission?.id;

                if (!submissionId) {
                    throw new Error("Speaking submission could not be created.");
                }

                speakingSubmissionRef.current[question.id] = submissionId;
            }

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

            await attemptService.uploadSpeakingRecording(
                submissionId,
                recordingFile,
                Math.max(1, Math.ceil(recordingDuration || recordingSeconds))
            );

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
        } catch (error) {
            setRecordingError(getErrorMessage(error, "Unable to submit your answer."));
        } finally {
            if (mountedRef.current) setRecordingBusy(false);
        }
    }, [
        attemptId,
        recordingBlob,
        recordingBusy,
        recordingDuration,
        recordingSeconds,
        speakingQuestion,
        preview,
    ]);

    // ----------------------------------------------------------------
    // Mock flow: general -> module intro -> module -> ... -> submit
    // ----------------------------------------------------------------

    const beginTest = () => {
        const first = moduleOrder[0];
        if (!first) return;

        setModuleSection(first);
        setStage("intro");
        writeStored(progressKey(attemptId), { stage: "intro", section: first });
    };

    const startModule = () => {
        const first = allParts.find((part) => part.section === moduleSection);
        if (!first) return;

        const seconds = secondsFor(moduleSection);
        const deadline = Date.now() + seconds * 1000;

        moduleDeadlineRef.current = deadline;
        advanceLockRef.current = false;

        setModuleRemaining(seconds);
        setActivePartKey(first.key);
        setCurrentQuestion(first.items[0].index);
        setSaveError("");
        setStage("module");

        writeStored(progressKey(attemptId), {
            stage: "module",
            section: moduleSection,
            deadline,
        });
    };

    // Final step: save everything, send the Writing tasks, submit the attempt.
    const submitAll = useCallback(async () => {
        if (preview) { onClosePreview?.(); return; }
        await flushPendingAnswers();

        const writingTasks = new Map();

        questions
            .filter(
                (question) =>
                    getSectionFromQuestion(question) === "WRITING" &&
                    getWritingTaskNumber(question.questionType)
            )
            .forEach((question) => {
                const taskNumber = getWritingTaskNumber(question.questionType);

                if (!writingTasks.has(taskNumber)) writingTasks.set(taskNumber, []);

                writingTasks.get(taskNumber).push(question);
            });

        for (const [taskNumber, taskQuestions] of writingTasks) {
            if (writingSubmittedTasksRef.current.has(taskNumber)) continue;

            if (taskQuestions.length > 1) {
                throw new Error(
                    `Multiple questions found for Writing Task ${taskNumber}. Please contact support.`
                );
            }

            const question = taskQuestions[0];
            const responseText = String(
                latestAnswersRef.current[question.id] ?? ""
            ).trim();

            if (!responseText) continue;

            const writingResponse = await attemptService.submitWriting(attemptId, {
                taskNumber,
                responseText,
            });

            if (!writingResponse?.success) {
                throw new Error(
                    writingResponse?.message ||
                    `Unable to submit Writing Task ${taskNumber}.`
                );
            }

            writingSubmittedTasksRef.current.add(taskNumber);
        }

        const response = await attemptService.submitAttempt(attemptId);

        if (!response?.success) {
            throw new Error(response?.message || "Submission failed.");
        }

        submittedRef.current = true;
        setSubmitted(true);
        setStage("done");
        setShowFinishModal(false);

        stopMediaStream();

        try {
            window.localStorage.removeItem(progressKey(attemptId));
        } catch {
            // ignore
        }

        setTimeTaken(
            Math.floor((Date.now() - attemptStartedMsRef.current) / 1000)
        );
        setReviewMode(false);
        setShowResult(true);
    }, [attemptId, questions, flushPendingAnswers, stopMediaStream, preview, onClosePreview]);

    // Ends the running module (by button or by timer) and moves to the next one.
    const finishModule = useCallback(
        async (auto = false) => {
            if (preview) { onClosePreview?.(); return; }
            if (finishingRef.current || submittedRef.current) return;

            finishingRef.current = true;
            setFinishing(true);
            setSaveError("");

            try {
                resetRecording();

                if (typeof window !== "undefined" && window.speechSynthesis) {
                    window.speechSynthesis.cancel();
                }

                // On timeout we move on even if one save failed.
                try {
                    await flushPendingAnswers();
                } catch (flushError) {
                    if (!auto) throw flushError;
                }

                const index = moduleOrder.indexOf(moduleSection);

                if (index < moduleOrder.length - 1) {
                    const next = moduleOrder[index + 1];

                    setShowFinishModal(false);
                    setModuleSection(next);
                    setStage("intro");

                    writeStored(progressKey(attemptId), {
                        stage: "intro",
                        section: next,
                    });
                } else {
                    await submitAll();
                }
            } catch (error) {
                setSaveError(getErrorMessage(error, "Unable to finish this module."));
            } finally {
                finishingRef.current = false;
                if (mountedRef.current) setFinishing(false);
            }
        },
        [
            attemptId,
            moduleOrder,
            moduleSection,
            flushPendingAnswers,
            resetRecording,
            submitAll,
            preview,
            onClosePreview,
        ]
    );

    // Module time is over: move on automatically (only tries once).
    useEffect(() => {
        if (
            !preview && stage === "module" &&
            !reviewMode &&
            moduleRemaining === 0 &&
            !advanceLockRef.current
        ) {
            advanceLockRef.current = true;
            finishModule(true);
        }
    }, [stage, reviewMode, moduleRemaining, finishModule, preview]);

    // Closing the result modal opens the review of every module.
    const closeResult = useCallback(() => {
        setShowResult(false);
        setReviewMode(true);

        if (allParts[0]) {
            setActivePartKey(allParts[0].key);
            setCurrentQuestion(allParts[0].items[0].index);
        }
    }, [allParts]);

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

            return (
                <div role="radiogroup" className="space-y-1">
                    {choices.length === 0 && (
                        <p className={`text-sm ${mutedText}`}>
                            No answer options were provided for this question.
                        </p>
                    )}

                    {choices.map((option, index) => {
                        const selected = currentAnswer === option.value;
                        const state = getOptionState(review, option, index, selected);

                        return (
                            <button
                                key={`${option.value}-${index}`}
                                type="button"
                                role="radio"
                                aria-checked={selected}
                                disabled={submitted}
                                onClick={() => selectAnswer(question.id, option.value)}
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
                                    style={{ borderColor: selected ? BRAND : "#6B7280" }}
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
                                    <Check size={18} className="ml-auto shrink-0 text-[#15803D]" />
                                )}

                                {state === "wrong" && (
                                    <X size={18} className="ml-auto shrink-0 text-[#B91C1C]" />
                                )}
                            </button>
                        );
                    })}
                </div>
            );
        }

        if (questionType === "MULTIPLE_SELECT") {
            const selectedValues = Array.isArray(currentAnswer) ? currentAnswer : [];
            const requiredSelections = Number(
                content.selectionCount ?? content.requiredSelections ?? content.maxSelections ?? 2
            );
            const selectionLimit = Number.isInteger(requiredSelections) && requiredSelections > 0
                ? requiredSelections
                : 2;

            return (
                <div className="space-y-1">
                    <p className="mb-2 text-xs font-medium text-[var(--text-muted)]">
                        Choose exactly {selectionLimit} options ({selectedValues.length}/{selectionLimit} selected)
                    </p>
                    {options.map((option, index) => {
                        const selected = selectedValues.includes(option.value);
                        const state = getOptionState(review, option, index, selected);
                        const selectionLimitReached = selectedValues.length >= selectionLimit;

                        return (
                            <button
                                key={`${option.value}-${index}`}
                                type="button"
                                role="checkbox"
                                aria-checked={selected}
                                disabled={submitted || (!selected && selectionLimitReached)}
                                onClick={() => {
                                    const next = selected
                                        ? selectedValues.filter((item) => item !== option.value)
                                        : selectedValues.length < selectionLimit
                                            ? [...selectedValues, option.value]
                                            : selectedValues;

                                    selectAnswer(question.id, next);
                                }}
                                className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition disabled:cursor-default ${state
                                    ? OPTION_STATE_CLASS[state]
                                    : selectedValues.length >= selectionLimit && !selected
                                        ? "cursor-not-allowed opacity-50"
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
                                        backgroundColor: selected ? BRAND : "transparent",
                                    }}
                                >
                                    {selected && <Check size={15} className="text-white" />}
                                </span>

                                <span>{option.label}</span>

                                {state === "correct" && (
                                    <Check size={18} className="ml-auto shrink-0 text-[#15803D]" />
                                )}

                                {state === "wrong" && (
                                    <X size={18} className="ml-auto shrink-0 text-[#B91C1C]" />
                                )}
                            </button>
                        );
                    })}
                </div>
            );
        }

        if (questionType === "DRAG_AND_DROP") {
            const dragOptions = (content.options || []).map((option, index) => ({
                label: typeof option === "string" ? option : option.text || option.label || `Option ${index + 1}`,
                value: typeof option === "string" ? option : String(option.value ?? option.id ?? option.text ?? index),
            }));
            const blanks = Array.isArray(content.blanks) && content.blanks.length
                ? content.blanks
                : [{ id: "answer", label: "Answer" }];
            const singleBlank = blanks.length === 1;
            const value = currentAnswer && typeof currentAnswer === "object" && !Array.isArray(currentAnswer) ? currentAnswer : {};
            const place = (key, option) => {
                if (submitted) return;
                selectAnswer(question.id, singleBlank ? option : { ...value, [String(key)]: option });
                setPickedDrag(null);
            };
            return (
                <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.9fr)]">
                    <div className="space-y-3">
                        {blanks.map((blank, index) => {
                            const key = String(blank.id ?? blank.number ?? index);
                            const selectedValue = singleBlank && typeof currentAnswer === "string"
                                ? currentAnswer
                                : value[key];
                            return (
                                <div key={key} className="flex flex-wrap items-center gap-2">
                                    {blank.label && <span className="min-w-24 text-sm">{blank.label}</span>}
                                    <button type="button" disabled={submitted}
                                        onDragOver={(event) => event.preventDefault()}
                                        onDrop={(event) => { event.preventDefault(); const dropped = event.dataTransfer.getData("text/plain"); if (dropped) place(key, dropped); }}
                                        onClick={() => { if (pickedDrag?.questionId === question.id) place(key, pickedDrag.value); }}
                                        className="flex min-h-12 min-w-48 items-center gap-2 rounded border border-dashed border-[#9CA3AF] bg-white px-2 py-2 text-left text-sm">
                                        <NumberBox value={blank.number ?? question.questionNumber ?? index + 1} />
                                        <span className={selectedValue ? "font-medium" : "text-[var(--text-muted)]"}>
                                            {dragOptions.find((option) => option.value === selectedValue)?.label || "Drop or select an answer"}
                                        </span>
                                        {selectedValue && !submitted && <span onClick={(event) => { event.stopPropagation(); place(key, ""); }} className="ml-auto font-bold text-[#B42342]">×</span>}
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                    <div className="rounded border border-[#dbe3f1] bg-[#FFFBFC] p-3">
                        <p className="mb-2 text-xs italic text-[var(--text-muted)]">Drag an option into a blank, or click an option and then its answer box.</p>
                        <div className="space-y-2">
                            {dragOptions.map((option, index) => (
                                <button key={`${option.value}-${index}`} type="button" draggable={!submitted} disabled={submitted}
                                    onDragStart={(event) => event.dataTransfer.setData("text/plain", option.value)}
                                    onClick={() => setPickedDrag({ questionId: question.id, value: option.value })}
                                    className={`flex w-full items-start gap-3 rounded border px-3 py-2 text-left text-sm ${pickedDrag?.questionId === question.id && pickedDrag.value === option.value ? "border-[#EB455F] bg-[#FFF0F3]" : "border-[#dbe3f1] bg-white hover:bg-[#FFF7F8]"}`}>
                                    <span className="font-semibold">{String.fromCharCode(65 + index)}.</span>
                                    <span>{option.label}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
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
                        onChange={(event) => selectAnswer(question.id, event.target.value)}
                        rows={16}
                        placeholder="Write your response here..."
                        className="w-full resize-y rounded border border-[#9CA3AF] bg-[var(--input-bg)] p-4 leading-7 outline-none focus:border-[#EB455F] focus:ring-1 focus:ring-[#EB455F]"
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
                                    : item.text || item.label || `Item ${index + 1}`;

                            const key =
                                typeof item === "object"
                                    ? String(item.id ?? item.number ?? index)
                                    : String(index);

                            return (
                                <div key={key} className="flex flex-wrap items-center gap-3">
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
                                            <option key={optionIndex} value={option.value}>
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
                onChange={(event) => selectAnswer(question.id, event.target.value)}
                aria-label={`Answer for question ${question.questionNumber || ""}`}
                autoComplete="off"
                style={getReviewBorder(review)}
                className={`${inputClass} ${inline ? "w-44 sm:w-56" : "w-full max-w-md"}`}
            />
        );
    };

    const renderInput = (question, inline = false) => {
        const input = renderInputRaw(question, inline);
        if (isWriting || isSpeaking || !getDiagramSrc(question.content)) return input;
        return <><QuestionDiagram content={question.content} />{input}</>;
    };

    const renderCompletionItem = (question, index) => {
        const number = getQuestionNumber(question, index);
        const content = question.content || {};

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

                            <NumberBox value={number} />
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

                            <NumberBox value={number} />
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
                    <NumberBox value={number} />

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
        const from = getQuestionNumber(block.items[0].question, block.items[0].index);

        const last = block.items[block.items.length - 1];
        const to = getQuestionNumber(last.question, last.index);

        const isCompletionBlock = COMPLETION_TYPES.includes(
            block.items[0].question.questionType
        );

        const blockInstruction = isCompletionBlock
            ? getQuestionInstruction(block.items[0].question.content)
            : "";

        const focused = focusBlockKey === String(block.key);

        return (
            <section key={`${block.key}-${blockIndex}`} className="mb-10">
                <div className="flex flex-wrap items-center gap-3">
                    <h2 className="text-[1.6em] font-medium leading-tight text-[#1D3557] dark:text-[var(--text-primary)]">
                        {from === to ? `Question ${from}` : `Questions ${from}-${to}`}
                    </h2>

                    {blocks.length > 1 && (
                        <button
                            type="button"
                            onClick={() => setFocusBlockKey(focused ? "" : String(block.key))}
                            className={`${buttonBase} h-6 gap-1 rounded border border-[#9CC4F2] bg-[#EAF3FE] px-2 text-[11px] font-semibold text-[#1D6FD8]`}
                        >
                            <Target size={12} />
                            {focused ? "Show all sections" : "Practice this section only"}
                        </button>
                    )}
                </div>

                <div className={isListening
                    ? "mt-4 overflow-x-auto rounded border border-[#dbe3f1] bg-white text-[#17212f]"
                    : "mt-4 rounded border border-[var(--border-color)] p-4 sm:p-5"}>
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
                        )} />                    ) : isListening ? (
                        <table className="w-full min-w-[640px] border-collapse text-left">
                            <tbody>
                                {block.items.map(({ question, index }) => {
                                    const number = getQuestionNumber(question, index);
                                    const questionText = getQuestionText(question.content || {});
                                    const completion = COMPLETION_TYPES.includes(question.questionType);
                                    return (
                                        <tr key={question.id} id={`q-${question.id}`} onClick={() => setCurrentQuestion(index)} className="border-b border-[#dbe3f1] last:border-b-0 hover:bg-[#fffafb]">
                                            <td className="w-20 border-r border-[#dbe3f1] px-4 py-4 align-middle"><NumberBox value={number} /></td>
                                            <td className="px-4 py-4 align-middle">
                                                {completion ? (
                                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-2 leading-8"><ContentText value={questionText} />{renderInput(question, true)}</div>
                                                ) : (
                                                    <div className="space-y-3"><p className="leading-7"><ContentText value={questionText} /></p>{renderInput(question)}</div>
                                                )}
                                                <ReviewNote review={getReview(question)} open={Boolean(openNotes[question.id])} onToggle={() => toggleNote(question.id)} />
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    ) : isCompletionBlock ? (
                        <ul className="mt-4 list-disc space-y-3 pl-8">
                            {block.items.map((item) => (
                                <li key={item.question.id}>
                                    {renderCompletionItem(item.question, item.index)}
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
    // Writing: task on the left, answer box on the right
    // ----------------------------------------------------------------

    const submitWritingTask = async (question) => {
        const taskNumber = getWritingTaskNumber(question.questionType);

        if (!taskNumber || writingBusy || submittedRef.current) return;

        // First click asks for a confirmation, second click submits.
        if (writingConfirm !== taskNumber) {
            setWritingConfirm(taskNumber);
            return;
        }

        const responseText = String(
            latestAnswersRef.current[question.id] ?? answers[question.id] ?? ""
        ).trim();

        if (!responseText) {
            setWritingError("Write your answer before submitting.");
            setWritingConfirm(0);
            return;
        }

        if (preview) {
            setWritingDone(previous => ({...previous, [taskNumber]:true}));
            setWritingConfirm(0);
            setWritingError("");
            return;
        }

        try {
            setWritingBusy(true);
            setWritingError("");

            await flushPendingAnswers();

            const response = await attemptService.submitWriting(attemptId, {
                taskNumber,
                responseText,
            });

            if (!response?.success) {
                throw new Error(
                    response?.message || `Unable to submit Writing Task ${taskNumber}.`
                );
            }

            writingSubmittedTasksRef.current.add(taskNumber);

            const doneList = Array.from(writingSubmittedTasksRef.current);

            writeStored(`mock-writing-done:${attemptId}`, doneList);
            setWritingDone(Object.fromEntries(doneList.map((task) => [task, true])));
        } catch (error) {
            setWritingError(getErrorMessage(error, "Unable to submit this task."));
        } finally {
            setWritingBusy(false);
            setWritingConfirm(0);
        }
    };

    const renderWritingTask = () => (
        <div className="space-y-6">
            {activePart.passage && <PassageContent passage={activePart.passage} />}

            {activePart.items.map(({ question }) => {
                const content = question.content || {};
                const images = getQuestionImages(question);

                return (
                    <div key={question.id} id={`q-${question.id}`}>
                        <p className="leading-8">
                            <ContentText value={getQuestionText(content)} />
                        </p>

                        <QuestionDiagram content={content} />
                        {images.map((src) => (
                            <img
                                key={src}
                                src={src}
                                alt="Writing task"
                                className="mx-auto mt-4 max-w-full rounded bg-white"
                            />
                        ))}
                        {(!preview ? question.media || [] : []).map((image) => (
                            <MockWritingQuestionImage
                                key={image.id}
                                attemptId={attemptId}
                                questionId={question.id}
                                image={image}
                            />
                        ))}
                    </div>
                );
            })}
        </div>
    );

    const renderWritingAnswer = () => (
        <div className="space-y-8">
            {activePart.items.map(({ question, index }) => {
                const taskNumber = getWritingTaskNumber(question.questionType);
                const value =
                    typeof answers[question.id] === "string"
                        ? answers[question.id]
                        : "";

                const done = Boolean(taskNumber && writingDone[taskNumber]);
                const locked = submitted || done;
                const words = countWords(value);
                const minWords = taskNumber === 1 ? 150 : taskNumber === 2 ? 250 : 0;
                const confirming = writingConfirm === taskNumber && !locked;

                return (
                    <div
                        key={question.id}
                        id={`q-${question.id}`}
                        onClick={() => setCurrentQuestion(index)}
                    >
                        <fieldset className="rounded-2xl border border-[#F5A3B1] bg-[var(--surface-bg)] px-3 pb-3 pt-1 shadow-sm focus-within:border-[#EB455F]">
                            <legend className="px-2 text-[0.75em]">
                                Part {activePart.number} Answer
                            </legend>

                            <textarea
                                disabled={locked}
                                value={value}
                                onChange={(event) =>
                                    selectAnswer(question.id, event.target.value)
                                }
                                placeholder={`Enter your part ${activePart.number} answer...`}
                                className="h-[calc(100dvh-460px)] min-h-[260px] w-full resize-none bg-transparent p-2 leading-7 outline-none disabled:opacity-70"
                            />
                        </fieldset>

                        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
                            <p className={`text-[0.8em] italic ${mutedText}`}>
                                Word Count: {words}
                                {minWords > 0 && (
                                    <span
                                        className={
                                            words >= minWords ? "text-[#15803D]" : ""
                                        }
                                    >
                                        {" "}
                                        (minimum {minWords})
                                    </span>
                                )}
                            </p>

                            {!submitted && (
                                <button
                                    type="button"
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        submitWritingTask(question);
                                    }}
                                    disabled={locked || writingBusy}
                                    className={`${buttonBase} h-10 rounded px-5 text-[0.85em] font-bold text-white`}
                                    style={{ backgroundColor: done ? "#15803D" : "#2B3467" }}
                                >
                                    {done ? (
                                        <>
                                            Submitted <Check size={16} />
                                        </>
                                    ) : writingBusy ? (
                                        "Submitting..."
                                    ) : confirming ? (
                                        <>
                                            Confirm submit <Send size={15} />
                                        </>
                                    ) : (
                                        <>
                                            Submit <Send size={15} />
                                        </>
                                    )}
                                </button>
                            )}
                        </div>

                        {confirming && (
                            <p className="mt-2 text-right text-[0.75em] font-semibold text-[#9A6B16]">
                                Click again to confirm. You cannot edit this task after
                                submitting.
                            </p>
                        )}

                        {done && !submitted && (
                            <p className={`mt-2 text-right text-[0.75em] ${mutedText}`}>
                                This task is submitted. You can still finish the other
                                parts of Writing.
                            </p>
                        )}
                    </div>
                );
            })}

            {writingError && (
                <div className="flex items-start gap-2 rounded bg-[#FFF0F3] p-3 text-[0.75em] text-[#B42342]">
                    <AlertCircle size={16} className="mt-0.5 shrink-0" />
                    {writingError}
                </div>
            )}
        </div>
    );

    // ----------------------------------------------------------------
    // Speaking: question section on top, answer section below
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

        const navButton = `${buttonBase} h-10 rounded bg-[#2B3467] px-3 text-[0.7em] font-bold text-white hover:bg-[#222A56] disabled:bg-[#A5A1AC] disabled:opacity-100`;

        return (
            <div className="mx-auto max-w-5xl space-y-4">
                {/* Section 1: the question */}

                <section className="rounded-2xl border border-t-4 border-[var(--border-color)] border-t-[#EB455F] bg-[var(--card-bg)] p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                        <button
                            type="button"
                            onClick={previousSpeakingQuestion}
                            disabled={atStart || recordingBusy}
                            className={navButton}
                        >
                            <ArrowLeft size={15} />
                            Previous Question
                        </button>

                        <div className="flex items-center gap-2 pt-1">
                            <span>
                                Question {number} of {speakingIndexes.length}
                            </span>

                            <button
                                type="button"
                                onClick={() => speakText(questionText)}
                                aria-label="Read the question aloud"
                                className="flex h-8 w-9 items-center justify-center rounded border border-[#EB455F] text-[#EB455F] hover:bg-[#FFF0F3] dark:hover:bg-[#38202B]"
                            >
                                <Volume2 size={16} />
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={nextSpeakingQuestion}
                            disabled={atEnd || recordingBusy}
                            className={navButton}
                        >
                            Next Question
                            <ArrowRight size={15} />
                        </button>
                    </div>

                    <h2
                        id={`q-${speakingQuestion.id}`}
                        className="mx-auto mt-4 max-w-4xl text-center text-[1.35em] font-extrabold leading-snug"
                    >
                        <ContentText value={questionText} />
                    </h2>
                <QuestionDiagram content={speakingQuestion.content} />
                </section>

                {/* Section 2: the answer */}

                {!reviewMode && (
                    <section>
                        <fieldset className="rounded-2xl border border-[#F5A3B1] bg-[var(--surface-bg)] px-4 pb-6 pt-2 shadow-sm">
                            <legend className="px-2 text-[0.75em]">
                                Question {number} Answer
                            </legend>

                            <p className={`mt-3 text-center text-[1.05em] ${mutedText}`}>
                                {statusText}
                            </p>

                            <div className="mt-8 flex flex-col items-center gap-5">
                                {recordingActive ? (
                                    <button
                                        type="button"
                                        onClick={stopSpeakingRecording}
                                        aria-label="Stop recording"
                                        className="flex h-20 w-20 animate-pulse items-center justify-center rounded-full bg-[#2B3467] text-white shadow-md"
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
                                        style={{ backgroundColor: BRAND }}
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
                                    disabled={submitted || recordingActive || recordingBusy}
                                    className={`${buttonBase} h-11 rounded border-2 border-[#2B3467] px-5 text-[0.8em] font-bold text-[#2B3467] hover:bg-[#EEF0FA] dark:border-[#AEB8F0] dark:text-[#AEB8F0] dark:hover:bg-[#2B2E45]`}
                                >
                                    Or upload an audio file
                                    <Upload size={16} />
                                </button>

                                {recordingAudioUrl && (
                                    <audio
                                        controls
                                        preload="metadata"
                                        src={recordingAudioUrl}
                                        className="h-10 w-full max-w-md"
                                    >
                                        Your browser does not support audio playback.
                                    </audio>
                                )}
                            </div>
                        </fieldset>

                        <p className={`mt-1 text-[0.75em] italic ${mutedText}`}>
                            Speaking Time: {recordingSeconds}s
                        </p>

                        {recordingError && (
                            <div className="mx-auto mt-3 flex max-w-xl items-start gap-2 rounded bg-[#FFF0F3] p-3 text-[0.75em] text-[#B42342]">
                                <AlertCircle size={16} className="mt-0.5 shrink-0" />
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
                                className={`${buttonBase} h-11 rounded bg-[#2B3467] px-5 text-[0.8em] font-bold text-white hover:bg-[#222A56]`}
                            >
                                {recordingBusy ? "Submitting..." : "Submit Answer"}
                                <Send size={15} />
                            </button>
                        </div>
                    </section>
                )}

                {reviewMode && !saved?.submitted && (
                    <p className={`mt-6 text-center text-[0.9em] italic ${mutedText}`}>
                        No answer was recorded for this question.
                    </p>
                )}

                {saved?.submitted && (
                    <SpeakingFeedback feedback={saved.feedback} status={saved.status} />
                )}
            </div>
        );
    };

    // ----------------------------------------------------------------
    // Early states and instruction screens
    // ----------------------------------------------------------------

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[var(--page-bg)]">
                <div className="text-center">
                    <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#EB455F] border-t-transparent" />
                    <p className="mt-4 text-sm font-semibold">Loading your mock test...</p>
                </div>
            </div>
        );
    }

    if (loadError) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[var(--page-bg)] p-4">
                <div className={`${cardClass} w-full max-w-md p-6 text-center`}>
                    <X size={32} className="mx-auto text-[#EB455F]" />

                    <h2 className="mt-3 text-lg font-extrabold">Unable to load test</h2>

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

    if (totalQuestions === 0) {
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

    const moduleInfo = moduleOrder.map((id) => ({
        id,
        label: SECTION_META[id].label,
        icon: SECTION_META[id].icon,
        seconds: secondsFor(id),
        count: questions.filter((question) => getSectionFromQuestion(question) === id)
            .length,
    }));

    if (stage === "general") {
        return (
            <InstructionScreen
                eyebrow="Full mock test"
                heading="General instructions"
                subtitle={title}
                modules={moduleInfo}
                points={GENERAL_POINTS}
                totalSeconds={moduleInfo.reduce((sum, item) => sum + item.seconds, 0)}
                requireAgree
                actionLabel="Start test"
                onAction={beginTest}
                onExit={() => preview ? onClosePreview?.() : navigate(MOCK_LIST_PATH)}
            />
        );
    }

    if (stage === "intro") {
        const info = moduleInfo.find((item) => item.id === moduleSection);

        return (
            <InstructionScreen
                eyebrow={`Module ${moduleIndex + 1} of ${moduleOrder.length}`}
                heading={`${info?.label || "Module"} module`}
                subtitle={`${info ? formatMinutes(info.seconds) : ""} · ${info?.count || 0
                    } ${moduleSection === "WRITING" ? "tasks" : "questions"}`}
                modules={moduleInfo}
                activeModule={moduleSection}
                points={MODULE_POINTS[moduleSection] || []}
                note="The timer starts as soon as you press the button."
                autoStartSeconds={5}
                actionLabel={`Start ${info?.label || "module"}`}
                onAction={startModule}
                onExit={() => preview ? onClosePreview?.() : navigate(MOCK_LIST_PATH)}
            />
        );
    }

    if (!activePart) return null;

    // ----------------------------------------------------------------
    // Render values
    // ----------------------------------------------------------------

    const partIntro = isSpeaking
        ? `Answer questions ${rangeFrom}-${rangeTo}`
        : ["LISTENING", "READING"].includes(activeSection)
            ? `${SUMMARY_TEXT[activeSection]} ${rangeFrom}-${rangeTo}`
            : SUMMARY_TEXT[activeSection] || "Answer the questions";

    const timerText = reviewMode
        ? formatTime(timeTaken)
        : formatTime(moduleRemaining ?? 0);

    const timeIsLow = !reviewMode && (moduleRemaining ?? 0) <= 300;

    const reviewTotal = practiceResult.reviewIndex?.total || 0;
    const reviewCorrect = practiceResult.reviewIndex?.correct || 0;

    const activeWritingTask = isWriting
        ? getWritingTaskNumber(activePart.items[0]?.question.questionType)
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
                (item) => item.submission?.questionId === speakingQuestion.id
            );

            if (byQuestion.length > 0) return byQuestion;

            return practiceResult.speakingItems.filter(
                item => !item.submission?.questionId &&
                Number(item.submission?.partNumber ?? item.data?.part) === speakingPartNumber
            );
        })()
        : practiceResult.speakingItems;

    const passageFallback = <PassageContent passage={activePart.passage} />;

    // Reading passages and Writing tasks use the two-panel layout.
    const showLeftPane = isWriting || (hasPassage && !isListening);

    const listeningParts = navParts.filter((part) => part.section === "LISTENING");

    const finishLabel = preview ? "Close preview" : submitted
        ? "View result"
        : isLastModule
            ? "Finish test"
            : "Finish module";

    const openFinish = () => {
        if (preview) { onClosePreview?.(); return; }
        setShowMenu(false);

        if (submitted) setShowResult(true);
        else setShowFinishModal(true);
    };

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

                <div
                    className={`absolute left-1/2 flex -translate-x-1/2 items-center gap-2 text-base font-extrabold ${timeIsLow ? "text-[#DC2626]" : ""
                        }`}
                >
                    <Clock3 size={18} fill="currentColor" />

                    <span className="font-mono tabular-nums">{timerText}</span>
                </div>

                {isSpeaking && submitted && (
                    <div className="absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap rounded bg-white/95 px-3 py-1 text-xs font-semibold text-[#17212f] shadow-sm">
                        {speakingOverallBand != null
                            ? `Speaking Overall Band Score: ${speakingOverallBand.toFixed(1)}`
                            : `Speaking Overall Band Score: available once all ${speakingAnswerCount || "submitted"} answers are graded`}
                    </div>
                )}

                <div className="flex items-center gap-3">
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
                                : `${answeredCount}/${scopeTotal} answered`}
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
                        <p className="text-base font-extrabold">Part {activePart.number}</p>
                        <p className="text-base">{partIntro}</p>
                    </div>
                ) : isWriting ? (
                    <div>
                        <p className="text-base font-extrabold">Part {activePart.number}</p>
                        <div className="text-base">
                            <ContentText value={currentPart?.instructions || partIntro} />
                        </div>
                    </div>
                ) : (
                    <p className="text-base">
                        <span className="font-extrabold">Part {activePart.number}:</span>{" "}
                        {partIntro}
                    </p>
                )}

                {/* Every listening part keeps its own one-time player mounted. */}

                {isListening &&
                    listeningParts.map((part) =>
                        part.part?.id && (!(reviewMode || preview) || part.key === activePart.key) ? (
                            <ListeningPlayer
                                key={part.key}
                                attemptId={attemptId}
                                partId={part.part.id}
                                partNumber={part.number}
                                review={reviewMode || Boolean(preview)}
                                previewAudio={preview?.loadAudio}
                                hidden={part.key !== activePart.key}
                                globallyPlayed={listeningAudioStarted}
                                onStarted={() => setListeningAudioStarted(true)}
                            />
                        ) : null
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
                            onClick={() => flushPendingAnswers().catch(() => undefined)}
                            className="font-bold underline"
                        >
                            Retry save
                        </button>
                    )}
                </div>
            )}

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
                                {reviewCorrect}/{reviewTotal} correct (Listening + Reading).
                            </span>{" "}
                            <span className={mutedText}>
                                Green is right, red is wrong. Tap &quot;Explain more&quot;
                                under a question for details.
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
                {showLeftPane && (
                    <div
                        ref={leftScrollRef}
                        className="max-h-[42vh] shrink-0 overflow-y-auto border-b border-[var(--border-color)] px-4 py-5 sm:px-6 lg:max-h-none lg:w-[var(--split)] lg:border-b-0 lg:pb-40"
                        style={{ fontSize: `${18 * fontScale}px` }}
                    >
                        {!isWriting && currentPart?.instructions && (
                            <div className="mb-4 italic leading-9 text-[var(--text-secondary)]">
                                <ContentText value={currentPart.instructions} />
                            </div>
                        )}

                        {isWriting ? (
                            renderWritingTask()
                        ) : reviewMode ? (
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

                {showLeftPane && (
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

                <div
                    ref={rightScrollRef}
                    className="min-h-0 flex-1 overflow-y-auto px-3 pb-44 pt-5 sm:px-4 lg:min-w-0"
                    style={{ fontSize: `${18 * fontScale}px` }}
                >
                    {!showLeftPane && !isSpeaking && currentPart?.instructions && (
                        <div className="mb-6 italic leading-8 text-[var(--text-secondary)]">
                            <ContentText value={currentPart.instructions} />
                        </div>
                    )}

                    {isSpeaking
                        ? renderSpeakingQuestion()
                        : isWriting
                            ? renderWritingAnswer()
                            : visibleBlocks.map((block, blockIndex) =>
                            renderBlock(block, blockIndex)
                        )}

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

                    {reviewMode && isSpeaking && (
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
                            disabled={activePartIndex === navParts.length - 1}
                            aria-label="Next part"
                            className={`${buttonBase} ml-1 h-10 w-10 rounded-t bg-[#111] text-white disabled:bg-[#A5A1AC] disabled:opacity-100`}
                        >
                            <ArrowRight size={20} />
                        </button>
                    </div>

                    <div className="pointer-events-auto p-1.5">
                        <button
                            type="button"
                            onClick={openFinish}
                            disabled={finishing}
                            className={`${buttonBase} h-10 rounded px-4 text-base font-bold text-white`}
                            style={{ backgroundColor: BRAND }}
                            onMouseEnter={(event) => {
                                event.currentTarget.style.backgroundColor = BRAND_HOVER;
                            }}
                            onMouseLeave={(event) => {
                                event.currentTarget.style.backgroundColor = BRAND;
                            }}
                        >
                            {finishLabel}
                            {submitted ? <FileText size={17} /> : <Send size={17} />}
                        </button>
                    </div>
                </div>

                <div className="pointer-events-auto flex gap-3 bg-[var(--card-bg)] px-0 py-2">
                    {sectionParts
                        .filter((part) => reviewMode || part.section === moduleSection)
                        .map((part) => {
                            const active = part.key === activePart.key;
                            const count = part.items.length;

                            if (!active) {
                                return (
                                    <button
                                        key={part.key}
                                        type="button"
                                        onClick={() => goToPart(part.key)}
                                        className="h-14 flex-1 rounded border border-[var(--border-color)] px-2 text-base hover:bg-[var(--surface-bg)]"
                                    >
                                        <span className="font-extrabold">Part {part.number}:</span>{" "}
                                        <span className="italic">
                                            {count} {count === 1 ? "question" : "questions"}
                                        </span>
                                    </button>
                                );
                            }

                            return (
                                <div
                                    key={part.key}
                                    className="flex h-14 flex-1 flex-wrap items-center justify-center gap-1.5 overflow-hidden rounded border border-[#F5A3B1] px-2"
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
                                                aria-current={isCurrent ? "step" : undefined}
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

                        <p className={`mt-0.5 text-xs ${mutedText}`}>Full mock test</p>

                        <p className="mt-3 text-xs font-semibold">
                            {answeredCount}/{scopeTotal} answered
                            {reviewMode ? "" : ` in ${SECTION_META[moduleSection]?.label}`}
                        </p>

                        <div className="mt-3 space-y-1">
                            {sectionsPresent.map((section, index) => {
                                const Icon = section.icon;
                                const active = activeSection === section.id;
                                const finished = !reviewMode && index < moduleIndex;
                                const upcoming = !reviewMode && index > moduleIndex;

                                return (
                                    <button
                                        key={section.id}
                                        type="button"
                                        disabled={!reviewMode}
                                        onClick={() => changeSection(section.id)}
                                        className={`flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm font-bold disabled:cursor-default ${active
                                            ? "bg-[#111] text-white"
                                            : "enabled:hover:bg-[var(--surface-bg)]"
                                            } ${upcoming ? "opacity-50" : ""}`}
                                    >
                                        <Icon size={16} />
                                        {section.label}

                                        {finished && (
                                            <Check size={15} className="ml-auto text-[#16A37A]" />
                                        )}

                                        {upcoming && <Lock size={14} className="ml-auto" />}
                                    </button>
                                );
                            })}
                        </div>

                        <div className="mt-3 flex items-center justify-between rounded border border-[var(--border-color)] px-3 py-2">
                            <span className="text-xs font-bold">Text size ({fontScale}x)</span>

                            <div className="flex gap-1">
                                <button
                                    type="button"
                                    onClick={() => setTextStep((value) => Math.max(0, value - 1))}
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
                                            Math.min(TEXT_SCALES.length - 1, value + 1)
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
                            onClick={openFinish}
                            disabled={finishing}
                            className={`${buttonBase} mt-3 w-full rounded bg-[#EB455F] px-3 py-2 text-sm font-bold text-white hover:bg-[#D63A53]`}
                        >
                            {submitted ? <FileText size={15} /> : <Send size={15} />}
                            {finishLabel}
                        </button>

                        <button
                            type="button"
                            onClick={() => preview ? onClosePreview?.() : navigate(MOCK_LIST_PATH)}
                            className="mt-2 flex w-full items-center gap-2 rounded border border-[var(--border-color)] px-3 py-2 text-sm font-bold hover:bg-[var(--surface-bg)]"
                        >
                            <LogOut size={16} />
                            Exit test
                        </button>
                    </div>
                </>
            )}

            {/* ---------------- FINISH MODULE / TEST MODAL ---------------- */}

            {showFinishModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
                    <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] shadow-2xl">
                        <div className="flex items-center justify-between border-b border-[var(--border-color)] p-5">
                            <div>
                                <h2 className="text-base font-extrabold">
                                    {isLastModule
                                        ? "Finish your mock test?"
                                        : `Finish the ${SECTION_META[moduleSection]?.label} module?`}
                                </h2>

                                <p className={`mt-1 text-xs ${mutedText}`}>
                                    {isLastModule
                                        ? "Your full test will be submitted and marked."
                                        : "You cannot come back to this module."}
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={() => setShowFinishModal(false)}
                                disabled={finishing}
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
                                    value={scopeTotal - answeredCount}
                                    color="text-[#EB455F]"
                                />
                            </div>

                            {answeredCount < scopeTotal && (
                                <div className="rounded-xl border border-[#F1DDAE] bg-[#FFFAEC] p-3 text-xs leading-5 text-[#9A6B16]">
                                    You still have {scopeTotal - answeredCount} unanswered
                                    questions.
                                </div>
                            )}

                            <div className="flex flex-col gap-2 pt-2 sm:flex-row">
                                <button
                                    type="button"
                                    onClick={() => setShowFinishModal(false)}
                                    disabled={finishing}
                                    className={`${buttonBase} flex-1 rounded-xl border border-[var(--border-color)] px-4 py-3 text-xs font-bold`}
                                >
                                    Keep working
                                </button>

                                <button
                                    type="button"
                                    disabled={finishing}
                                    onClick={() => finishModule(false)}
                                    className={`${buttonBase} flex-1 rounded-xl bg-[#EB455F] px-4 py-3 text-xs font-bold text-white hover:bg-[#D63A53]`}
                                >
                                    {finishing
                                        ? "Please wait..."
                                        : isLastModule
                                            ? "Confirm submission"
                                            : "Finish module"}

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

            {/* ---------------- RESULT MODAL ---------------- */}

            {showResult && (
                <MockResultModal
                    title={title}
                    score={mockScore.score}
                    result={practiceResult}
                    timeTaken={timeTaken}
                    onReview={closeResult}
                    onExit={() => preview ? onClosePreview?.() : navigate(MOCK_LIST_PATH)}
                />
            )}
        </div>
    );
}

// ------------------------------------------------------------------
// SMALL COMPONENTS
// ------------------------------------------------------------------

// General instructions and the intro of each module (exam style).
function InstructionScreen({
    eyebrow,
    heading,
    subtitle,
    modules,
    activeModule,
    points,
    note,
    totalSeconds,
    requireAgree,
    autoStartSeconds = 0,
    actionLabel,
    onAction,
    onExit,
}) {
    const [agree, setAgree] = useState(false);
    const [countdown, setCountdown] = useState(autoStartSeconds);

    useEffect(() => {
        if (!autoStartSeconds) return undefined;
        setCountdown(autoStartSeconds);
        const interval = window.setInterval(() => {
            setCountdown((value) => {
                if (value <= 1) {
                    window.clearInterval(interval);
                    return 0;
                }
                return value - 1;
            });
        }, 1000);
        return () => window.clearInterval(interval);
    }, [autoStartSeconds, activeModule]);

    const activeIndex = modules.findIndex((module) => module.id === activeModule);

    return (
        <div className="flex min-h-[100dvh] justify-center overflow-y-auto bg-[var(--page-bg)] p-4 text-[var(--text-primary)] sm:items-center">
            <div className={`${cardClass} my-auto w-full max-w-3xl overflow-hidden shadow-xl`}>
                <div className="border-b border-t-4 border-[var(--border-color)] border-t-[#EB455F] p-5 sm:p-6">
                    <span className="rounded-full bg-[#FFF0F3] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#D92E55] dark:bg-[#38202B] dark:text-[#FF91A8]">
                        {eyebrow}
                    </span>

                    <h1 className="mt-3 text-2xl font-black">{heading}</h1>

                    {subtitle && (
                        <p className={`mt-1 text-sm ${mutedText}`}>{subtitle}</p>
                    )}
                </div>

                <div className="space-y-5 p-5 sm:p-6">
                    {/* Module order and time of every module */}

                    <div className="overflow-hidden rounded-xl border border-[var(--border-color)]">
                        {modules.map((module, index) => {
                            const Icon = module.icon;
                            const active = module.id === activeModule;
                            const finished = activeIndex > index;
                            const upcoming = activeIndex >= 0 && activeIndex < index;

                            return (
                                <div
                                    key={module.id}
                                    className={`flex items-center gap-3 border-b border-[var(--border-color)] px-4 py-3 last:border-b-0 ${active
                                        ? "bg-[#FFF0F3] dark:bg-[#38202B]"
                                        : ""
                                        } ${upcoming ? "opacity-60" : ""}`}
                                >
                                    <span
                                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-white"
                                        style={{
                                            backgroundColor: finished ? "#16A37A" : active ? BRAND : "#2B3467",
                                        }}
                                    >
                                        {finished ? <Check size={16} /> : index + 1}
                                    </span>

                                    <Icon size={18} className="shrink-0 text-[#EB455F]" />

                                    <span className="flex-1 text-sm font-extrabold">
                                        {module.label}
                                    </span>

                                    <span className={`hidden text-xs sm:inline ${mutedText}`}>
                                        {module.count}{" "}
                                        {module.id === "WRITING" ? "tasks" : "questions"}
                                    </span>

                                    <span className="flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums">
                                        <Clock3 size={14} />
                                        {formatMinutes(module.seconds)}
                                    </span>
                                </div>
                            );
                        })}

                        {totalSeconds > 0 && (
                            <div className="flex items-center justify-between bg-[var(--surface-bg)] px-4 py-2.5 text-sm font-extrabold">
                                <span>Total test time</span>
                                <span className="font-mono tabular-nums">
                                    {formatMinutes(totalSeconds)}
                                </span>
                            </div>
                        )}
                    </div>

                    <ul className="space-y-2.5">
                        {points.map((point) => (
                            <li key={point} className="flex items-start gap-2.5 text-sm leading-6">
                                <Check size={16} className="mt-1 shrink-0 text-[#16A37A]" />
                                {point}
                            </li>
                        ))}
                    </ul>

                    {note && (
                        <p className="rounded-xl border border-[#F1DDAE] bg-[#FFFAEC] p-3 text-xs font-semibold text-[#9A6B16]">
                            {note}
                        </p>
                    )}

                    {requireAgree && (
                        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--border-color)] p-3 text-sm font-semibold">
                            <input
                                type="checkbox"
                                checked={agree}
                                onChange={(event) => setAgree(event.target.checked)}
                                className="mt-1 h-4 w-4 accent-[#EB455F]"
                            />
                            I have read and understood the instructions above.
                        </label>
                    )}

                    <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                        <button
                            type="button"
                            onClick={onExit}
                            className={`${buttonBase} rounded-xl border border-[var(--border-color)] px-5 py-3 text-sm font-bold sm:w-40`}
                        >
                            Exit
                        </button>

                        <button
                            type="button"
                            onClick={onAction}
                            disabled={(requireAgree && !agree) || countdown > 0}
                            className={`${buttonBase} flex-1 rounded-xl px-5 py-3 text-sm font-bold text-white`}
                            style={{ backgroundColor: BRAND }}
                        >
                            {countdown > 0 ? `Read instructions · ${countdown}s` : actionLabel}
                            {countdown === 0 && <ArrowRight size={16} />}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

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

function PassageContent({ passage }) {
    if (typeof passage === "string") {
        const paragraphs = passage
            .split(/\n+/)
            .map((paragraph) => paragraph.trim())
            .filter(Boolean);

        return (
            <div className="space-y-5 leading-[2.1]">
                {paragraphs.map((paragraph, index) => (
                    <p key={index}>{paragraph}</p>
                ))}
            </div>
        );
    }

    return (
        <div className="space-y-5 leading-[2.1]">
            <ContentText value={passage} />
        </div>
    );
}

function NumberBox({ value }) {
    return (
        <span className="inline-flex h-9 min-w-[2.25rem] shrink-0 items-center justify-center rounded border border-[var(--text-primary)] px-2 text-[0.95em] font-bold leading-none">
            {value}
        </span>
    );
}

function SummaryBox({ label, value, color }) {
    return (
        <div className="rounded-xl bg-[var(--surface-bg)] p-3 text-center">
            <p className={`text-xl font-black ${color}`}>{value}</p>

            <p className={`mt-1 text-[10px] font-semibold ${mutedText}`}>{label}</p>
        </div>
    );
}

// Marking note under a question in review mode.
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
        <div className={`mt-3 rounded border p-3 text-[0.85em] leading-6 text-black ${tone}`}>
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
                    Your feedback is being prepared{status ? ` (status: ${status})` : ""}.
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
                        <circle cx="38" cy="38" r={radius} fill="none" stroke="#D1D5DB" strokeWidth="7" />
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
                        {["male", "female"].map((voice) => (
                            <button
                                key={voice}
                                type="button"
                                onClick={() => speakText(feedback.polished, voice)}
                                className="inline-flex h-9 items-center gap-1.5 rounded border border-[var(--text-primary)] px-2.5 text-[0.8em] capitalize hover:bg-[var(--surface-bg)]"
                            >
                                <Volume2 size={16} />
                                {voice}
                            </button>
                        ))}
                    </div>

                    <p className="mt-3 text-[1em]">{feedback.polished}</p>
                </div>
            )}

            {feedback.words.length > 0 && (
                <div className="mt-6">
                    <p className="text-[0.8em] underline">
                        Actual audio transcript (What native speakers are likely to hear):
                    </p>

                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-2">
                        {feedback.words.map((item, index) => (
                            <button
                                key={`${item.word}-${index}`}
                                type="button"
                                onClick={() =>
                                    setSelectedWord(selectedWord === index ? null : index)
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

                    {selectedWord !== null && feedback.words[selectedWord] && (
                        <p className="mt-3 rounded bg-[var(--surface-bg)] p-3 text-[0.75em]">
                            <span className="font-bold">{feedback.words[selectedWord].word}</span>
                            :{" "}
                            {feedback.words[selectedWord].feedback ||
                                `Pronunciation score ${feedback.words[selectedWord].score}%.`}
                        </p>
                    )}

                    <p className={`mt-5 text-center text-[0.75em] italic ${mutedText}`}>
                        Tips: Click on each word to see feedback.
                    </p>
                </div>
            )}
        </div>
    );
}
