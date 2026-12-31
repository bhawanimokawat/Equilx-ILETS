import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import attemptService from "../../../services/student/attemptService";
import { clearAttemptAnnotations } from ".././components/passageAnnotations.js";
import { RESTART_PATH_MOCK, RESTART_PATH_PRACTICE, sections, TEXT_SCALES } from "./constants.js";
import { normalizeQuestions, unwrapResponse, getInitialAnswer, getSectionFromQuestion, getPartKey, getQuestionPartNumber, getQuestionNumber, questionWidth, answeredSlots, getErrorMessage } from "./questionHelpers.js";
import { useSpeakingWorkflow } from "./useSpeakingWorkflow.js";
import { useExamTimer } from "./useExamTimer.js";
import { useExamSubmission } from "./useExamSubmission.js";
import { useExamNavigation } from "./useExamNavigation.js";
import { useAnswerManagement } from "./useAnswerManagement.js";

export function useExamSession(preview) {
    const { attemptId:routeAttemptId } = useParams();
    const attemptId=preview?null:routeAttemptId;
    const location = useLocation();
    const navigate = useNavigate();

    const isPractice = location.pathname.startsWith("/practice/attempt/");
    const restartPath = isPractice ? RESTART_PATH_PRACTICE : RESTART_PATH_MOCK;

    const [attempt, setAttempt] = useState(null);
    const [questions, setQuestions] = useState([]);
    const [answers, setAnswers] = useState({});

    const [activePartKey, setActivePartKey] = useState("");
    const [currentQuestion, setCurrentQuestion] = useState(0);
    const [scrollTarget, setScrollTarget] = useState("");

    const [flagged, setFlagged] = useState([]);

    const [showSubmitModal, setShowSubmitModal] = useState(false);
    const [showPalette, setShowPalette] = useState(false);
    const [showMenu, setShowMenu] = useState(false);

    // Result modal + "test finished" screen
    const [showResult, setShowResult] = useState(false);
    const [finished, setFinished] = useState(false);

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

    useEffect(()=>{
        if(submitted)clearAttemptAnnotations(attemptId);
    },[attemptId,submitted]);

    // Speaking recording state.
    const [recordingConsent, setRecordingConsent] = useState(false);
    const [recordingActive, setRecordingActive] = useState(false);
    const [recordingUploading, setRecordingUploading] = useState(false);
    const [recordingCompleted, setRecordingCompleted] = useState(false);
    const [recordingError, setRecordingError] = useState("");
    const [recordingSeconds, setRecordingSeconds] = useState(0);
    const [transcriptionJob, setTranscriptionJob] = useState(null);
    const [recordingBlob, setRecordingBlob] = useState(null);
    const [recordingAudioUrl, setRecordingAudioUrl] = useState("");

    // Listening audio
    const [listeningAudioUrl, setListeningAudioUrl] = useState("");
    const [audioLoading, setAudioLoading] = useState(false);
    const [audioError, setAudioError] = useState("");

    const mediaRecorderRef = useRef(null);
    const mediaStreamRef = useRef(null);
    const recordingChunksRef = useRef([]);
    const recordingStartedAtRef = useRef(null);
    const recordingSubmissionRef = useRef({});
    const recordingStatusRef = useRef({});
    const recordingPartRef = useRef(null);
    const recordingDurationRef = useRef(0);

    // Serialized answer requests, separately for every question.
    const saveQueuesRef = useRef(new Map());
    const latestAnswersRef = useRef({});
    const pendingAnswersRef = useRef(new Map());

    const submittedRef = useRef(false);
    const submittingRef = useRef(false);
    const autoSubmitStartedRef = useRef(false);
    const mountedRef = useRef(true);

    const splitContainerRef = useRef(null);
    const leftScrollRef = useRef(null);
    const rightScrollRef = useRef(null);
    const writingSubmittedTasksRef = useRef(new Set());

    const audioRef = useRef(null);

    const totalQuestions = questions.reduce((sum,q)=>sum+questionWidth(q),0);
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

    const hasPassage = Boolean(activePart?.passage);

    const currentPart = activePart?.part || null;
    const currentPartNumber = getQuestionPartNumber(
        activePart?.items?.[0]?.question
    );

    const isListening = activeSection === "LISTENING";
    const isSpeaking = activeSection === "SPEAKING";
    const isWriting = activeSection === "WRITING";
    const splitWorkspace = (activeSection === "READING" && hasPassage) || isWriting;

    const firstItem = activePart?.items?.[0];
    const lastItem = activePart?.items?.[activePart.items.length - 1];

    const rangeFrom = firstItem
        ? getQuestionNumber(firstItem.question, firstItem.index)
        : "";
    const rangeTo = lastItem
        ? getQuestionNumber(lastItem.question, lastItem.index) + questionWidth(lastItem.question) - 1
        : "";

    const answeredCount = useMemo(
        () =>
            questions.reduce((sum,question)=>sum+answeredSlots(question,answers[question.id]),0),
        [questions, answers]
    );

    const flaggedCount = flagged.length;

    const progress =
        totalQuestions > 0
            ? Math.round((answeredCount / totalQuestions) * 100)
            : 0;

    const title =
        attempt?.testVersion?.test?.title ||
        (isPractice ? "IELTS Practice Test" : "IELTS Mock Test");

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
        if(preview){
            setAttempt({testVersion:{test:{title:preview.title}}});
            setQuestions(preview.questions);
            setAnswers({});
            setFlagged([]);
            setSubmitted(false);
            setCurrentQuestion(0);
            setActivePartKey(preview.questions.length?getPartKey(preview.questions[0]):"");
            setTimeRemaining(null);
            setLoadError("");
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

            // Restore existing Speaking submissions and recording status.
            const hasSpeakingQuestions = loadedQuestions.some(
                (question) => getSectionFromQuestion(question) === "SPEAKING"
            );

            if (hasSpeakingQuestions) {
                const speakingResponse =
                    await attemptService.getSpeakingSubmissions(attemptId);

                const speakingData = unwrapResponse(speakingResponse);

                const speakingSubmissions = Array.isArray(speakingData)
                    ? speakingData
                    : speakingData?.items || [];

                recordingSubmissionRef.current = {};
                recordingStatusRef.current = {};

                speakingSubmissions.forEach((submission) => {
                    if (submission?.id && submission?.partNumber) {
                        recordingSubmissionRef.current[submission.partNumber] =
                            submission.id;

                        recordingStatusRef.current[submission.partNumber] = {
                            hasRecording: Boolean(
                                submission.recordings?.some(
                                    (recording) => recording?.id
                                )
                            ),
                            consentStatus: submission.consentStatus,
                        };
                    }
                });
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
            if(isAlreadySubmitted)setShowResult(true);

            if (loadedQuestions.length > 0) {
                setCurrentQuestion(0);
                setActivePartKey(getPartKey(loadedQuestions[0]));
            }

            autoSubmitStartedRef.current = false;

            if (attemptData.deadlineAt) {
                const remaining = Math.ceil(
                    (new Date(attemptData.deadlineAt).getTime() - Date.now()) /
                    1000
                );

                setTimeRemaining(Math.max(remaining, 0));
            } else {
                setTimeRemaining(null);
            }
        } catch (error) {
            console.error("Exam loading error:", error);

            setLoadError(getErrorMessage(error, "Unable to load exam."));
        } finally {
            setLoading(false);
        }
    }, [attemptId,preview]);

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
        };
    }, [loadExam, stopMediaStream]);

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
                    : (await attemptService.getListeningAudio(attemptId,partId,{signal:controller.signal})).data;

                if(cancelled)return;
                objectUrl = URL.createObjectURL(audioBlob);

                if (!cancelled) {
                    setListeningAudioUrl(objectUrl);
                }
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

    const { saveAnswer, selectAnswer, flushPendingAnswers } = useAnswerManagement({ attemptId, attempt, preview, submittedRef, submittingRef, saveQueuesRef, mountedRef, pendingAnswersRef, latestAnswersRef, setSavingQuestion, setSaveError, setAnswers });
    const { goToQuestion, goToPart, changeSection, previousPart, nextPart, toggleFlag, getQuestionStatus } = useExamNavigation({ questions, allParts, activePartIndex, activePartKey, currentQuestion, flagged, answers, scrollTarget, leftScrollRef, rightScrollRef, setCurrentQuestion, setActivePartKey, setShowPalette, setScrollTarget, setShowMenu, setFlagged });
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

    const { handleSubmit } = useExamSubmission({ attemptId, attempt, submittingRef, submittedRef, setSubmitting, setSaveError, latestAnswersRef, saveQueuesRef, flushPendingAnswers, questions, writingSubmittedTasksRef, setSubmitted, setShowSubmitModal, stopMediaStream, setShowResult });
    useExamTimer({ preview, loading, submitted, submitting, attempt, timeRemaining, setTimeRemaining, autoSubmitStartedRef, setShowSubmitModal, handleSubmit });
    // Closing the result modal ends the test and shows Restart / Cancel.
    const closeResult = useCallback(() => {
        setShowResult(false);
        setFinished(true);
    }, []);

    const { uploadSpeakingBlob, startSpeakingRecording, stopSpeakingRecording, completeSpeakingSubmission } = useSpeakingWorkflow({ attemptId, activePartKey, currentPartNumber, recordingActive, recordingConsent, recordingUploading, recordingCompleted, recordingBlob, mountedRef, submittedRef, mediaRecorderRef, mediaStreamRef, recordingChunksRef, recordingStartedAtRef, recordingSubmissionRef, recordingStatusRef, recordingPartRef, recordingDurationRef, setRecordingCompleted, setRecordingUploading, setRecordingError, setRecordingBlob, setTranscriptionJob, setRecordingActive, setRecordingSeconds, setRecordingAudioUrl, setRecordingConsent, stopMediaStream });
    return {
    attemptId,
    navigate,
    isPractice,
    restartPath,
    attempt,
    questions,
    answers,
    currentQuestion,
    setCurrentQuestion,
    flagged,
    showSubmitModal,
    setShowSubmitModal,
    showPalette,
    setShowPalette,
    showMenu,
    setShowMenu,
    showResult,
    setShowResult,
    finished,
    setFinished,
    textStep,
    setTextStep,
    split,
    setSplit,
    setDragging,
    loading,
    loadError,
    saveError,
    submitting,
    submitted,
    timeRemaining,
    recordingConsent,
    setRecordingConsent,
    recordingActive,
    recordingUploading,
    recordingCompleted,
    recordingError,
    recordingSeconds,
    transcriptionJob,
    recordingAudioUrl,
    listeningAudioUrl,
    audioLoading,
    audioError,
    splitContainerRef,
    leftScrollRef,
    rightScrollRef,
    audioRef,
    totalQuestions,
    fontScale,
    allParts,
    activePart,
    activeSection,
    activePartIndex,
    sectionParts,
    sectionsPresent,
    blocks,
    currentPart,
    currentPartNumber,
    isListening,
    isSpeaking,
    isWriting,
    splitWorkspace,
    rangeFrom,
    rangeTo,
    answeredCount,
    flaggedCount,
    progress,
    title,
    loadExam,
    selectAnswer,
    flushPendingAnswers,
    goToQuestion,
    goToPart,
    changeSection,
    previousPart,
    nextPart,
    toggleFlag,
    getQuestionStatus,
    handleSubmit,
    closeResult,
    startSpeakingRecording,
    stopSpeakingRecording,
    completeSpeakingSubmission
    };
}
