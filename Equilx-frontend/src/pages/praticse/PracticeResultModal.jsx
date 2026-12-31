import React, { useEffect } from "react";
import { ArrowRight, Clock3, Loader2, RotateCcw, X } from "lucide-react";

import {
  displayAnswer,
  getCorrectAnswers,
  getStudentAnswer,
  getCriterionLabel,
} from "./praticseResult";

// ------------------------------------------------------------------
// Practice result modal
//   - Listening / Reading: band score, raw score, time, answer table
//   - Writing / Speaking : loader until the AI is done, then the band score
// Closing it (X, Close, backdrop, Esc) shows the detailed feedback on the
// exam page itself.
// ------------------------------------------------------------------

const formatTime = (seconds) => {
  const safe = Math.max(0, Math.floor(seconds || 0));

  return [Math.floor(safe / 3600), Math.floor((safe % 3600) / 60), safe % 60]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
};

const formatBand = (value, forceDecimal) =>
  Number.isInteger(value) && !forceDecimal ? String(value) : Number(value).toFixed(1);

const bandColor = (band) => {
  if (band >= 7) return "#0F7B3F";
  if (band >= 5) return "#B45309";
  return "#8B0000";
};

const ROW_STYLE = {
  correct: "bg-[#DDF5E8]",
  incorrect: "bg-[#FDD8D8]",
  unanswered: "bg-[#FDD8D8]",
  pending: "bg-neutral-100",
};

function Centered({ icon, title, text, children }) {
  return (
    <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 px-4 py-10 text-center">
      {icon}
      <p className="text-base font-extrabold">{title}</p>
      {text && <p className="max-w-md text-sm text-neutral-500">{text}</p>}
      {children}
    </div>
  );
}

function AnswerTable({ result }) {
  const items = result.reviewIndex?.items || [];

  if (result.reviewError && !items.length) {
    return (
      <p className="mt-6 text-center text-sm text-[#B42342]">{result.reviewError}</p>
    );
  }

  if (!items.length) {
    return (
      <p className="mt-6 text-center text-sm text-neutral-500">
        No answers to show for this test.
      </p>
    );
  }

  return (
    <div className="mt-5 max-h-[48vh] overflow-y-auto border border-[#E5E7EB]">
      <table className="w-full border-collapse text-center text-base text-black">
        <thead className="sticky top-0 bg-white text-black">
          <tr>
            <th className="w-20 border border-[#E5E7EB] py-4 font-bold">#</th>
            <th className="border border-[#E5E7EB] py-4 font-bold">Your Answer</th>
            <th className="border border-[#E5E7EB] py-4 font-bold">Correct Answer</th>
          </tr>
        </thead>

        <tbody>
          {items.map(({ question, number, key, status }) => {
            const correct = getCorrectAnswers(question);

            return (
              <tr key={key} className={ROW_STYLE[status]}>
                <td className="border border-white/70 px-2 py-5">{number}</td>

                <td className="border border-white/70 px-2 py-5 break-words">
                  {status === "unanswered"
                    ? ""
                    : displayAnswer(getStudentAnswer(question))}
                </td>

                <td className="border border-white/70 px-2 py-5 break-words">
                  {correct.length ? displayAnswer(correct) : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function PracticeResultModal({
  result,
  skills = [],
  timeTaken = 0,
  title = "",
  onClose,
  onRetake,
}) {
  // Esc closes the modal and the page behind it does not scroll.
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

  const hasObjective = skills.some((skill) => skill === "Listening" || skill === "Reading");
  const isAi = result.aiSkills.length > 0 && !hasObjective;
  const single = skills.length === 1 ? skills[0] : null;

  // "12/40" for Listening / Reading
  const raw = single ? result.rawScores[single.toLowerCase()] : null;
  const scoreText = raw
    ? `${raw.rawScore}/${raw.maximumScore}`
    : result.reviewIndex?.total
      ? `${result.reviewIndex.correct}/${result.reviewIndex.total}`
      : "";

  const band = result.mainBand;
  const aiNames = result.aiSkills.map((skill) => skill.toLowerCase()).join(" and ");
  const speakingComplete = result.status?.sections?.speaking === "COMPLETED" || (result.speakingItems.length > 0 && result.speakingItems.every(item => item.evaluation?.status === "COMPLETED"));
  const hasCompletedFeedback = [...result.writingItems,...result.speakingItems].some(item => item.evaluation?.status === "COMPLETED");

  let body;

  if (result.loading) {
    body = (
      <Centered
        icon={<Loader2 size={34} className="animate-spin" />}
        title="Calculating your result..."
      />
    );
  } else if (result.error && !result.test) {
    body = (
      <Centered title="Unable to load your result" text={result.error}>
        <button
          type="button"
          onClick={result.reload}
          className="rounded-lg bg-black px-5 py-2.5 text-sm font-bold text-white dark:bg-white dark:text-black"
        >
          Try again
        </button>
      </Centered>
    );
  } else if (result.aiWaiting && !hasCompletedFeedback) {
    body = (
      <Centered
        icon={<Loader2 size={38} className="animate-spin" />}
        title={`Our AI is evaluating your ${aiNames}...`}
        text="Your band score and feedback will appear here automatically when evaluation finishes."
      />
    );
  } else {
    body = (
      <div>
        {isAi ? (
          <div className="text-center">
            <h2 className="text-2xl font-bold">Overall Band Score</h2>

            <p
              className="mt-2 text-8xl font-black leading-none"
              style={{ color: band ? "#FF4500" : "#9CA3AF" }}
            >
              {band != null ? formatBand(band, true) : "—"}
            </p>

            {band ? (
              <p className="mt-2 text-sm font-bold text-neutral-500">(+/- 0.5)</p>
            ) : (
              <p className="mx-auto mt-3 max-w-md text-sm text-neutral-500">
                {speakingComplete ? "Speaking feedback is ready. A complete band requires pronunciation assessment." : result.aiWaiting ? "Evaluation is still in progress." : "No band score is available. See the evaluation feedback below."}
              </p>
            )}
          </div>
        ) : (
          <div className="text-center">
            <h2
              className="text-2xl font-extrabold"
              style={{ color: band ? bandColor(band) : undefined }}
            >
              Band Score: {band ? formatBand(band) : "—"}
            </h2>

            {scoreText && <p className="mt-4 text-2xl">{scoreText}</p>}
          </div>
        )}

        {skills.length > 1 && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {skills.map((skill) => {
              const value = result.bands[skill.toLowerCase()];

              return (
                <span
                  key={skill}
                  className="rounded-full border border-neutral-300 px-3 py-1 text-xs font-bold"
                >
                  {skill}: {value ? formatBand(value, true) : "—"}
                </span>
              );
            })}
          </div>
        )}

        <p className="mt-4 flex items-center justify-center gap-2 text-sm font-extrabold">
          <Clock3 size={17} fill="currentColor" />
          {formatTime(timeTaken)}
        </p>

        {result.aiSkills.includes("Speaking") && (
          <div className="mt-5 rounded-lg border border-neutral-300 p-4 text-center">
            <p className="font-bold">Speaking Overall Band Score</p>
            <p className="mt-1 text-4xl font-black" style={{ color: "#FF4500" }}>
              {result.speakingOverallBand == null ? (speakingComplete ? "Not assessed" : "Pending") : formatBand(result.speakingOverallBand, true)}
            </p>
            {result.speakingOverallBand == null && (
              <p className="mt-1 text-xs text-neutral-500">{speakingComplete ? "Available criterion scores and feedback are shown below. Pronunciation has not been assessed." : "The score appears after a Speaking answer has been graded."}</p>
            )}
          </div>
        )}

        {hasObjective && <AnswerTable result={result} />}

        {result.aiSkills.flatMap((skill) =>
          (skill === "Writing" ? result.writingItems : result.speakingItems)
            .filter((item) => item.data && item.evaluation?.status === "COMPLETED")
            .map((item, index) => (
              <section key={`${skill}-${item.submission?.submissionId || index}`} className="mt-5 rounded-lg border border-neutral-300 p-4 text-left">
                <h3 className="font-bold">
                  {skill} {item.data.task ? `Task ${item.data.task}` : item.data.part ? `Part ${item.data.part}` : ""}
                  {item.data.band != null && ` · Band ${formatBand(item.data.band, true)}`}
                </h3>
                {item.data.criteria.map(([name, criterion]) => (
                  <div key={name} className="mt-3 text-sm">
                    <p className="font-semibold">{getCriterionLabel(name)} {criterion.band != null && `· ${formatBand(criterion.band, true)}`}</p>
                    {criterion.feedback && <p className="mt-1 text-neutral-600 dark:text-neutral-300">{criterion.feedback}</p>}
                  </div>
                ))}
              </section>
            ))
        )}
        {result.aiSkills.length > 0 && result.feedbackError && (
          <p className="mt-4 text-center text-sm text-red-600">{result.feedbackError} <button type="button" onClick={result.reload} className="underline">Retry</button></p>
        )}
      </div>
    );
  }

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
        aria-label="Practice test result"
        className="relative my-auto max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-4 text-black shadow-2xl dark:bg-[#1c1b22] dark:text-white sm:p-6"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close result"
          className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-neutral-400 bg-white text-black hover:bg-neutral-100"
        >
          <X size={16} strokeWidth={3} />
        </button>

        {title && (
          <p className="mb-4 px-8 text-center text-xs font-semibold text-neutral-500">
            {title}
          </p>
        )}

        {body}

        <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-neutral-200 pt-4 dark:border-neutral-700">
          <button
            type="button"
            onClick={onRetake}
            className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 px-4 py-2.5 text-xs font-bold hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <RotateCcw size={14} />
            Retake test
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 rounded-lg bg-black px-4 py-2.5 text-xs font-bold text-white hover:opacity-80 dark:bg-white dark:text-black"
          >
            View answers and feedback
            <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
