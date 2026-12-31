import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, X, FileText, Loader2 } from "lucide-react";

import PracticeResultModal from "./PracticeResultModal.jsx";
import { FeedbackPanel, ReviewPassage } from "./ReviewFeedback.jsx";

import {
    buildReviewIndex,
    buildFeedbackItems,
    getStudentAnswer,
    getCorrectAnswers,
    getAnswerStatus,
    displayAnswer
} from "./praticseResult.js";

import {
    getQuestionText,
    getQuestionOptions,
    displayQuestionNumber
} from "../exam/internal/questionHelpers.js";

import {
    ContentText,
    PassageContent
} from "../exam/internal/SharedUI.jsx";

import QuestionDiagram from "../../components/common/QuestionDiagram.jsx";

export default function PracticeReferenceResult({
    context,
    test,
    reviewData,
    feedbackData,
    reviewLoading,
    feedbackLoading,
    detailLoading,
    detailError,
    reviewError,
    feedbackError,
    isPolling,
    onClose,
    onRetake
}) {
    const section = context.section;
    const skill = section.charAt(0) + section.slice(1).toLowerCase();
    const isAi = ["Writing","Speaking"].includes(skill);

    const [summary,setSummary] = useState(true);
    const [partIndex,setPartIndex] = useState(0);
    const [questionIndex,setQuestionIndex] = useState(0);

    const parts = context.parts.filter(part => part.section === section);
    const part = parts[partIndex];

    const reviewIndex = useMemo(
        () => buildReviewIndex(reviewData),
        [reviewData]
    );

    const writingItems = useMemo(
        () => buildFeedbackItems(feedbackData,"Writing"),
        [feedbackData]
    );

    const speakingItems = useMemo(
        () => buildFeedbackItems(feedbackData,"Speaking"),
        [feedbackData]
    );

    const feedbackItems = skill === "Speaking"
        ? speakingItems
        : writingItems;

    const selectedItem = feedbackItems[questionIndex];

    const mainBand = test?.[section.toLowerCase()] || test?.band || 0;

    const result = {
        loading: detailLoading,
        error: detailError,
        test,
        reload: context.reload,
        aiSkills: isAi ? [skill] : [],
        aiWaiting: isAi && isPolling,
        mainBand,
        bands: {
            reading: test?.reading,
            listening: test?.listening,
            writing: test?.writing,
            speaking: test?.speaking
        },
        rawScores: {
            reading: test?.readingRaw,
            listening: test?.listeningRaw
        },
        reviewIndex,
        reviewError,
        feedbackError,
        writingItems,
        speakingItems,
        speakingOverallBand: test?.speaking || null
    };

    const getReview = (question,index) =>
        reviewIndex.byId[String(question.id)] ||
        reviewIndex.byNumber[Number(question.questionNumber)] ||
        reviewIndex.byNumber[index+1];

    const statusFor = (question,index) => {
        const review = getReview(question,index);

        if (!review) return "unanswered";

        return getAnswerStatus(review);
    };

    const passageItems = (part?.items || [])
        .map(({question,index}) => ({
            question: getReview(question,index),
            key: String(question.id),
            number: displayQuestionNumber(question,index)
        }))
        .filter(item => item.question);

    const jump = id => document.getElementById("practice-review-"+id)
        ?.scrollIntoView({behavior:"smooth",block:"center"});

    return (
        <div className="practice-ref-result-screen">

            <header className="practice-ref-review-header">
                <button type="button" onClick={onClose}>
                    <ArrowLeft size={18}/> Exit review
                </button>

                <strong>Review mode</strong>

                <button type="button" onClick={() => setSummary(true)}>
                    View result <FileText size={16}/>
                </button>
            </header>

            {isAi ? (
                <div className="practice-ref-ai-content">

                    <div className="practice-ref-feedback-nav">

                        <button
                            disabled={questionIndex === 0}
                            onClick={() => setQuestionIndex(v => v-1)}
                        >
                            <ArrowLeft size={15}/> Previous Question
                        </button>

                        <button
                            disabled={questionIndex >= feedbackItems.length-1}
                            onClick={() => setQuestionIndex(v => v+1)}
                        >
                            Next Question <ArrowRight size={15}/>
                        </button>

                    </div>

                    <FeedbackPanel
                        items={selectedItem ? [selectedItem] : []}
                        sectionItems={feedbackItems}
                        loading={feedbackLoading}
                        waiting={isPolling}
                        error={feedbackError}
                        section={skill}
                        label={`Question ${questionIndex+1}`}
                    />

                </div>
            ) : (
                <>
                    <div className="practice-ref-review-count">
                        <strong>
                            {reviewLoading
                                ? "Loading answer review..."
                                : `${reviewIndex.correct}/${reviewIndex.total} correct.`}
                        </strong>
                        {" "}Green is right, red is wrong.
                    </div>

                    {reviewError && (
                        <div className="practice-ref-error">{reviewError}</div>
                    )}

                    <div className={
                        "practice-ref-review-workspace " +
                        (section === "READING" ? "split" : "")
                    }>

                        {section === "READING" && (
                            <div className="practice-ref-review-passage">
                                <ReviewPassage
                                    passage={part?.passage}
                                    items={passageItems}
                                    onPick={jump}
                                    fallback={<PassageContent passage={part?.passage}/>}
                                />
                            </div>
                        )}

                        <div className="practice-ref-review-questions">

                            {reviewLoading ? (
                                <Loader2 className="animate-spin"/>
                            ) : (part?.items || []).map(({question,index}) => {

                                const review = getReview(question,index);

                                const status = statusFor(question,index);

                                const answer = review
                                    ? getStudentAnswer(review)
                                    : context.answers[question.id];

                                const correct = review
                                    ? getCorrectAnswers(review)
                                    : [];

                                const options = getQuestionOptions(question.content);

                                return (
                                    <article
                                        key={question.id}
                                        id={`practice-review-${question.id}`}
                                        className="practice-ref-review-row"
                                    >
                                        <div className="practice-ref-review-question-title">
                                            <span className="practice-ref-review-number">
                                                {displayQuestionNumber(question,index)}
                                            </span>

                                            <ContentText value={getQuestionText(question.content)}/>
                                        </div>

                                        <div className="practice-ref-review-answer">

                                            <QuestionDiagram content={question.content}/>

                                            {options.length ? (
                                                options.map((option,i) => (
                                                    <div
                                                        key={String(option.value)}
                                                        className="practice-ref-review-option"
                                                    >
                                                        <b>{String.fromCharCode(65+i)}</b>
                                                        <input
                                                            type="radio"
                                                            disabled
                                                            checked={
                                                                String(answer) === String(option.value) ||
                                                                (Array.isArray(answer) && answer.includes(option.value))
                                                            }
                                                        />
                                                        {option.label}
                                                    </div>
                                                ))
                                            ) : (
                                                <input
                                                    readOnly
                                                    className={`practice-ref-readonly ${status}`}
                                                    value={answer == null ? "" : displayAnswer(answer)}
                                                />
                                            )}

                                            {review && (
                                                <div className={`practice-ref-answer-note ${status}`}>

                                                    <strong>
                                                        {status === "correct"
                                                            ? "Correct"
                                                            : status === "unanswered"
                                                            ? "Not answered"
                                                            : status === "incorrect"
                                                            ? "Incorrect"
                                                            : "Awaiting marking"}
                                                    </strong>

                                                    {correct.length > 0 && (
                                                        <p>Correct answer: <b>{displayAnswer(correct)}</b></p>
                                                    )}

                                                    {review.explanation && (
                                                        <details>
                                                            <summary>Explain more</summary>
                                                            <ContentText value={review.explanation}/>
                                                        </details>
                                                    )}

                                                </div>
                                            )}

                                        </div>
                                    </article>
                                );
                            })}

                        </div>
                    </div>

                    {part && (
                        <div className="practice-ref-footer-practice-review">

                            <PracticeReviewFooter
                                parts={parts}
                                activeIndex={partIndex}
                                setPartIndex={setPartIndex}
                                statusFor={statusFor}
                                onJump={jump}
                                onResult={() => setSummary(true)}
                            />

                        </div>
                    )}
                </>
            )}

            {summary && (
                <PracticeResultModal
                    result={result}
                    skills={[skill]}
                    title={context.title}
                    timeTaken={context.elapsed}
                    onClose={() => setSummary(false)}
                    onRetake={onRetake}
                />
            )}
        </div>
    );
}

function PracticeReviewFooter({
    parts,activeIndex,setPartIndex,statusFor,onJump,onResult
}) {
    return (
        <footer className="practice-ref-footer">

            <div className="practice-ref-footer-actions">

                <div className="practice-ref-arrow-group">
                    <button
                        disabled={activeIndex === 0}
                        onClick={() => setPartIndex(v => v-1)}
                    ><ArrowLeft size={20}/></button>

                    <button
                        disabled={activeIndex >= parts.length-1}
                        onClick={() => setPartIndex(v => v+1)}
                    ><ArrowRight size={20}/></button>
                </div>

                <button className="practice-ref-finish" onClick={onResult}>
                    View result <FileText size={16}/>
                </button>

            </div>

            <div className="practice-ref-parts">

                {parts.map((part,i) => (
                    <div
                        key={part.key}
                        className={`practice-ref-part ${i === activeIndex ? "active" : ""}`}
                    >
                        <button
                            className="practice-ref-part-label"
                            onClick={() => setPartIndex(i)}
                        >
                            <strong>Part {part.number}:</strong>
                            {i !== activeIndex && <i>{part.items.length} questions</i>}
                        </button>

                        {i === activeIndex && part.items.map(({question,index}) => (
                            <button
                                key={question.id}
                                className={`practice-ref-number ${statusFor(question,index)}`}
                                onClick={() => onJump(question.id)}
                            >
                                {displayQuestionNumber(question,index)}
                            </button>
                        ))}
                    </div>
                ))}
            </div>
        </footer>
    );
}