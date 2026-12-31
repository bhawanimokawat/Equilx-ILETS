import { useEffect, useState } from "react";
import {
    ArrowLeft,
    ArrowRight,
    Clock3,
    Maximize2,
    Menu,
    Send,
    Mic,
    Square,
    FileText,
    X
} from "lucide-react";

import {
    getQuestionText,
    getQuestionOptions,
    displayQuestionNumber,
    questionWidth,
    formatTime
} from "./questionHelpers.js";

import { ContentText, NumberBox } from "./SharedUI.jsx";
import QuestionDiagram from "../../../components/common/QuestionDiagram.jsx";

export function useDisplayElapsed(attempt, submitted) {
    const [elapsed, setElapsed] = useState(0);

    useEffect(() => {
        if (submitted) return;

        const start = Date.parse(
            attempt?.startedAt || attempt?.createdAt
        );

        if (!Number.isFinite(start)) return;

        const tick = () => setElapsed(
            Math.max(0, Math.floor((Date.now() - start) / 1000))
        );

        tick();

        const id = window.setInterval(tick, 1000);

        return () => window.clearInterval(id);
    }, [attempt?.startedAt, attempt?.createdAt, submitted]);

    return elapsed;
}

export function PracticeHeader({
    part,
    isListening,
    isSpeaking,
    summary,
    from,
    to,
    timer,
    textStep,
    setTextStep,
    textScales,
    fontScale,
    answeredCount,
    totalQuestions,
    submitted,
    showMenu,
    setShowMenu,
    audio
}) {
    return (
        <>
            <header className="practice-ref-header">

                <button
                    type="button"
                    className="practice-ref-focus"
                    onClick={() => document.fullscreenElement
                        ? document.exitFullscreen?.()
                        : document.documentElement.requestFullscreen?.()}
                >
                    <Maximize2 size={15}/>
                    Focus
                </button>

                <div className="practice-ref-timer">
                    <Clock3 size={18} fill="currentColor"/>
                    <span>{formatTime(timer)}</span>
                </div>

                <div className="practice-ref-tools">
                    <div className="practice-ref-zoom">

                        <button type="button"
                            aria-label="Zoom out"
                            disabled={textStep === 0}
                            onClick={() => setTextStep(v => Math.max(0,v-1))}
                        >−</button>

                        <span>{Math.round(fontScale * 100)}%</span>

                        <button type="button"
                            aria-label="Zoom in"
                            disabled={textStep === textScales.length-1}
                            onClick={() => setTextStep(v =>
                                Math.min(textScales.length-1,v+1))}
                        >+</button>

                    </div>

                    <small>
                        {submitted
                            ? "Review mode"
                            : `${answeredCount}/${totalQuestions} answered`}
                    </small>

                    <button
                        type="button"
                        aria-label="Open menu"
                        aria-expanded={showMenu}
                        onClick={() => setShowMenu(v => !v)}
                    >
                        <Menu size={28}/>
                    </button>
                </div>
            </header>

            <div className={
                "practice-ref-part-heading " +
                (isListening ? "listening " : "") +
                (isSpeaking ? "speaking" : "")
            }>

                {isSpeaking ? (
                    <>
                        <strong>Part {part.number}</strong>
                        <p>Answer questions {from}-{to}</p>
                    </>
                ) : (
                    <p>
                        <strong>Part {part.number}: </strong>
                        {summary}
                    </p>
                )}

                {isListening && audio}
            </div>
        </>
    );
}

export function PracticeFooter({
    parts,
    activePart,
    currentQuestion,
    previousPart,
    nextPart,
    disablePrevious,
    disableNext,
    goToPart,
    goToQuestion,
    getStatus,
    finish,
    submitted,
    submitting
}) {
    return (
        <footer className="practice-ref-footer">

            <div className="practice-ref-footer-actions">

                <div className="practice-ref-arrow-group">

                    <button
                        type="button"
                        disabled={disablePrevious}
                        onClick={previousPart}
                        aria-label="Previous part"
                    >
                        <ArrowLeft size={20}/>
                    </button>

                    <button
                        type="button"
                        disabled={disableNext}
                        onClick={nextPart}
                        aria-label="Next part"
                    >
                        <ArrowRight size={20}/>
                    </button>

                </div>

                <button
                    type="button"
                    className="practice-ref-finish"
                    onClick={finish}
                    disabled={submitting}
                >
                    {submitted ? "View result" : "Finish test"}
                    {submitted ? <FileText size={17}/> : <Send size={17}/>}
                </button>

            </div>

            <div className="practice-ref-parts">

                {parts.map(part => {
                    const active = part.key === activePart.key;

                    const total = part.items.reduce(
                        (sum,item) => sum + questionWidth(item.question),0
                    );

                    return (
                        <div
                            key={part.key}
                            className={
                                "practice-ref-part " +
                                (active ? "active" : "")
                            }
                        >
                            <button
                                type="button"
                                onClick={() => goToPart(part.key)}
                                className="practice-ref-part-label"
                            >
                                <strong>Part {part.number}:</strong>

                                {!active && (
                                    <i>
                                        {total} {total === 1 ? "question" : "questions"}
                                    </i>
                                )}
                            </button>

                            {active && part.items.map(({question,index}) => (
                                <button
                                    type="button"
                                    key={question.id}
                                    className={
                                        "practice-ref-number " +
                                        getStatus(index)
                                    }
                                    onClick={() => goToQuestion(index)}
                                    aria-current={
                                        currentQuestion === index ? "step" : undefined
                                    }
                                >
                                    {displayQuestionNumber(question,index)}
                                </button>
                            ))}
                        </div>
                    );
                })}

            </div>
        </footer>
    );
}

export function PracticeMatchingGroup({
    items,
    answers,
    submitted,
    selectAnswer,
    setCurrentQuestion,
    children
}) {
    const [picked, setPicked] = useState(null);

    const options = getQuestionOptions(
        items[0]?.question?.content || {}
    );

    const compatible =
        items.length > 1 &&
        options.length > 1 &&
        items.every(({question}) =>
            question.questionType?.startsWith("MATCHING") &&
            !question.questionType.includes("HEADINGS") &&
            question.content?.formatVersion === 1 &&
            JSON.stringify(getQuestionOptions(question.content)) ===
                JSON.stringify(options)
        );

    if (!compatible) {
        return children;
    }

    const choose = (question,index,value) => {
        const option = options.find(o => String(o.value) === String(value));

        if (submitted || !option) return;

        setCurrentQuestion(index);
        selectAnswer(question.id,option.value);
        setPicked(null);
    };

    return (
        <div className="practice-ref-matching">

            <div className="practice-ref-matching-questions">

                {items.map(({question,index}) => {
                    const chosen = options.find(o =>
                        String(o.value) === String(answers[question.id])
                    );

                    return (
                        <div
                            key={question.id}
                            id={`q-${question.id}`}
                            className="practice-ref-matching-row"
                        >
                            <ContentText value={getQuestionText(question.content)}/>

                            <button
                                type="button"
                                disabled={submitted}
                                className="practice-ref-drop"
                                onClick={() => choose(question,index,picked)}
                                onDragOver={e => e.preventDefault()}
                                onDrop={e => {
                                    e.preventDefault();
                                    choose(question,index,e.dataTransfer.getData("text/plain"));
                                }}
                            >
                                <NumberBox value={displayQuestionNumber(question,index)}/>
                                {chosen?.label || "Drop or select an answer"}
                            </button>
                        </div>
                    );
                })}

            </div>

            <aside className="practice-ref-option-bank">

                <p>Drag an option, or select an option and then its answer box.</p>

                {options.map((option,index) => (
                    <button
                        key={String(option.value)}
                        type="button"
                        draggable={!submitted}
                        disabled={submitted}
                        className={picked === String(option.value) ? "picked" : ""}
                        onDragStart={e => e.dataTransfer.setData(
                            "text/plain",String(option.value)
                        )}
                        onClick={() => setPicked(String(option.value))}
                    >
                        <b>{String.fromCharCode(65+index)}.</b>
                        {option.label}
                    </button>
                ))}

            </aside>

        </div>
    );
}

export function PracticeSpeaking({
    activePart,
    currentQuestion,
    goToQuestion,
    recordingConsent,
    setRecordingConsent,
    recordingActive,
    recordingUploading,
    recordingCompleted,
    recordingSeconds,
    recordingAudioUrl,
    recordingError,
    transcriptionJob,
    submitted,
    startSpeakingRecording,
    stopSpeakingRecording,
    completeSpeakingSubmission
}) {
    const items = activePart.items;
    const position = Math.max(
        0,items.findIndex(item => item.index === currentQuestion)
    );

    const item = items[position];

    if (!item) return null;

    const busy = recordingActive || recordingUploading;
    const q = item.question;
    const number = displayQuestionNumber(q,item.index);

    return (
        <div className="practice-ref-speaking">

            <div className="practice-ref-speaking-nav">

                <button
                    type="button"
                    disabled={position === 0 || busy}
                    onClick={() => goToQuestion(items[position-1].index)}
                >
                    <ArrowLeft size={15}/> Previous Question
                </button>

                <span>Question {number}:</span>

                <button
                    type="button"
                    disabled={position === items.length-1 || busy}
                    onClick={() => goToQuestion(items[position+1].index)}
                >
                    Next Question <ArrowRight size={15}/>
                </button>

            </div>

            <h2 id={`q-${q.id}`}>
                <ContentText value={getQuestionText(q.content)}/>
            </h2>

            <QuestionDiagram content={q.content}/>

            <fieldset className="practice-ref-record-box">

                <legend>Question {number} Answer</legend>

                <p>
                    {recordingActive
                        ? "Recording... click the stop button when you are done."
                        : recordingUploading
                            ? "Uploading recording..."
                            : recordingCompleted
                                ? "Recording ready."
                                : "Click the mic icon to start recording..."}
                </p>

                <button
                    type="button"
                    aria-label={recordingActive ? "Stop recording" : "Start recording"}
                    className={
                        "practice-ref-mic " +
                        (recordingActive ? "recording" : "")
                    }
                    disabled={submitted || recordingUploading ||
                        recordingCompleted || !recordingConsent}
                    onClick={recordingActive
                        ? stopSpeakingRecording
                        : startSpeakingRecording}
                >
                    {recordingActive ? <Square size={28}/> : <Mic size={32}/>}
                </button>

                <label className="practice-ref-consent">
                    <input
                        type="checkbox"
                        checked={recordingConsent}
                        disabled={submitted || busy}
                        onChange={e => setRecordingConsent(e.target.checked)}
                    />
                    I consent to recording and processing my Speaking response.
                </label>

                {recordingAudioUrl && (
                    <audio controls src={recordingAudioUrl}/>
                )}

            </fieldset>

            <p className="practice-ref-speaking-time">
                Speaking Time: {recordingSeconds}s
            </p>

            {recordingError && (
                <p className="practice-ref-error">{recordingError}</p>
            )}

            <div className="practice-ref-submit-answer">

                <button
                    type="button"
                    disabled={!recordingCompleted || busy ||
                        submitted || Boolean(transcriptionJob)}
                    onClick={completeSpeakingSubmission}
                >
                    {transcriptionJob ? "Answer submitted" : "Submit Answer"}
                    <Send size={17}/>
                </button>

            </div>
        </div>
    );
}