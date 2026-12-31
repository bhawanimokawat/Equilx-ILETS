import React, { useMemo, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";

import {
  countWords,
  escapeRegex,
  findAnswerSpans,
  findRepeatedWords,
  getCriterionLabel,
  getFeedbackSectionBand,
} from "./praticseResult";

// ------------------------------------------------------------------
// Feedback shown on the exam page after the result modal is closed.
//   <ReviewPassage>  Listening / Reading: passage with the answers highlighted
//   <FeedbackPanel>  Writing / Speaking : band, criteria, answer with highlights
//
// Keep this file in the same folder as praticseResult.js.
// ------------------------------------------------------------------

const formatBand = (value) =>
  value != null && value !== "" && Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value).toFixed(1) : "—";

const scoreColor = (band) => {
  const value = Number(band);
  if (value >= 7) return "#006400";
  if (value >= 5.5) return "#B45309";
  return "#B91C1C";
};

// ---------- passage with highlighted answers ----------
//
// items: [{ question, key, number }]
//   question = the review question (has correctAnswers / evidence)
//   key      = exam question id (used for data-mark and onPick)

export function ReviewPassage({ passage, items, onPick, fallback }) {
  const spans = useMemo(() => findAnswerSpans(passage, items), [passage, items]);

  if (typeof passage !== "string" || spans.length === 0) return fallback;

  const paragraphs = [];
  const regex = /[^\n]+/g;
  let match;

  while ((match = regex.exec(passage))) {
    // Skip lines that are only whitespace.
    if (match[0].trim()) {
      paragraphs.push({
        text: match[0],
        start: match.index,
        end: match.index + match[0].length,
      });
    }
  }

  return (
    <div className="space-y-5 leading-[2.1]">
      {paragraphs.map((paragraph, paragraphIndex) => {
        const parts = [];
        let cursor = paragraph.start;

        spans
          .filter((span) => span.start < paragraph.end && span.end > paragraph.start)
          .forEach((span, spanIndex) => {
            const start = Math.max(span.start, paragraph.start, cursor);
            const end = Math.min(span.end, paragraph.end);

            if (end <= start) return;

            if (start > cursor) {
              parts.push(
                <span key={`t${spanIndex}`}>{passage.slice(cursor, start)}</span>
              );
            }

            parts.push(
              <mark
                key={`m${spanIndex}`}
                data-mark={span.key}
                onClick={() => onPick?.(span.key)}
                className="cursor-pointer rounded bg-[#7FF5CF] px-0.5 text-black"
              >
                {passage.slice(start, end)}
              </mark>
            );

            if (span.end <= paragraph.end) {
              parts.push(
                <span
                  key={`n${spanIndex}`}
                  className="mx-1 inline-flex h-7 min-w-[1.75rem] items-center justify-center rounded border border-black bg-white px-1 align-middle text-[0.8em] font-bold leading-none text-black"
                >
                  {span.number}
                </span>
              );
            }

            cursor = end;
          });

        if (cursor < paragraph.end) {
          parts.push(<span key="end">{passage.slice(cursor, paragraph.end)}</span>);
        }

        return <p key={paragraphIndex}>{parts}</p>;
      })}
    </div>
  );
}

// ---------- text with coloured phrases ----------

// groups: [{ phrases: string[], className: string }]
function MarkedText({ text, groups }) {
  const lookup = new Map();

  groups.forEach(({ phrases, className }) => {
    phrases.forEach((phrase) => {
      const clean = String(phrase || "").trim();

      if (clean.length > 2 && !lookup.has(clean.toLowerCase())) {
        lookup.set(clean.toLowerCase(), className);
      }
    });
  });

  if (!text || lookup.size === 0) return <>{text}</>;

  const pattern = [...lookup.keys()]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegex)
    .join("|");

  let regex;

  try {
    regex = new RegExp(`(?<![A-Za-z])(${pattern})(?![A-Za-z])`, "gi");
  } catch {
    return <>{text}</>;
  }

  return text.split(regex).map((part, index) =>
    index % 2 === 1 ? (
      <span key={index} className={lookup.get(part.toLowerCase())}>
        {part}
      </span>
    ) : (
      <span key={index}>{part}</span>
    )
  );
}

const GRAMMAR_CLASS = "rounded bg-pink-300/80 px-0.5 text-black";
const REPEAT_CLASS = "underline decoration-indigo-300 decoration-2 underline-offset-4";
const FIXED_CLASS = "rounded bg-green-200 px-0.5 text-black";

function applyCorrections(text, corrections) {
  let output = text;
  let applied = 0;

  corrections.forEach((item) => {
    if (item?.original && item?.corrected && output.includes(item.original)) {
      output = output.split(item.original).join(item.corrected);
      applied += 1;
    }
  });

  return { text: output, applied };
}

// ---------- vocabulary level (CEFR) from the Lexical Resource band ----------

function getVocabularyLevel(data) {
  if (data.vocabularyLevel) return { label: data.vocabularyLevel, tip: "" };

  const lexical = data.criteria.find(([name]) => /lexical/i.test(name));
  const band = Number(lexical?.[1]?.band ?? data.band);

  if (!Number.isFinite(band) || band <= 0) {
    return { label: "Not available", tip: "" };
  }

  if (band >= 8.5) {
    return { label: "C2 - Proficient", tip: "Excellent range. Keep using precise vocabulary." };
  }
  if (band >= 7) {
    return { label: "C1 - Advanced", tip: "Good range. Aim for more precise, less common words." };
  }
  if (band >= 5.5) {
    return { label: "B2 - Upper Intermediate", tip: "Opt for even more advanced words when appropriate." };
  }
  if (band >= 4) {
    return { label: "B1 - Intermediate", tip: "Try to use a wider range of topic-specific words." };
  }

  return { label: "A2 - Elementary", tip: "Focus on common topic vocabulary and collocations." };
}

// ---------- export to Word ----------

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n/g, "<br/>");

function exportToWord(data, label) {
  const criteria = data.criteria
    .map(
      ([name, value]) =>
        `<h3>${escapeHtml(getCriterionLabel(name))}: ${formatBand(value?.band)}</h3><p>${escapeHtml(value?.feedback)}</p>`
    )
    .join("");

  const corrections = data.corrections
    .map(
      (item) =>
        `<p><b>Before:</b> ${escapeHtml(item.original)}<br/><b>After:</b> ${escapeHtml(item.corrected)}<br/><i>${escapeHtml(item.explanation)}</i></p>`
    )
    .join("");

  const html = `<html><head><meta charset="utf-8"><title>${escapeHtml(label)}</title></head><body>
<h1>${escapeHtml(label)} - Overall Band Score: ${formatBand(data.band)}</h1>
${criteria}
${data.summary ? `<h2>Overall feedback</h2><p>${escapeHtml(data.summary)}</p>` : ""}
<h2>Your answer</h2><p>${escapeHtml(data.original)}</p>
${data.improved ? `<h2>Improved answer</h2><p>${escapeHtml(data.improved)}</p>` : ""}
${corrections ? `<h2>Sentence corrections</h2>${corrections}` : ""}
</body></html>`;

  const blob = new Blob(["\ufeff", html], { type: "application/msword" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `${label.replace(/[^\w\- ]+/g, "").trim() || "result"}.doc`;
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- one evaluation ----------

function InfoBox({ className, children }) {
  return (
    <div className={`rounded-md px-4 py-3 text-center text-black shadow-sm ${className}`}>
      {children}
    </div>
  );
}

function AiFeedbackView({ data, label }) {
  const [view, setView] = useState("original");

  const speaking = data.isSpeaking;
  const repeated = useMemo(() => findRepeatedWords(data.original), [data.original]);
  const grammarPhrases = useMemo(
    () => data.corrections.map((item) => item.original).filter(Boolean),
    [data.corrections]
  );
  const level = useMemo(() => getVocabularyLevel(data), [data]);

  const polished = useMemo(() => {
    const result = applyCorrections(data.original, data.corrections);

    if (result.applied > 0) return { text: result.text, fixed: true };
    if (data.improved) return { text: data.improved, fixed: false };

    return { text: data.original, fixed: false, nothing: true };
  }, [data]);

  const toggle = (name) => setView((current) => (current === name ? "original" : name));

  let shownText = data.original;
  if (view === "polished") shownText = polished.text;
  if (view === "enhanced") shownText = data.improved;

  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-6">
      {/* Overall band */}
      <div className="pt-2 text-center">
        <h2 className="text-2xl font-bold text-[#1E293B] dark:text-white">Overall Band Score</h2>

        <p className="mt-1 text-8xl font-black leading-none" style={{ color: "#FF4500" }}>
          {formatBand(data.band)}
        </p>

        <p className="mt-1 text-sm font-bold text-neutral-500">
          {data.official ? "Official IELTS result" : speaking && data.band == null ? "Feedback complete — full band not assessed" : "(+/- 0.5)"}
        </p>

        <button
          type="button"
          onClick={() => exportToWord(data, label)}
          className="mt-4 inline-flex items-center gap-2 rounded bg-[#0B4F99] px-6 py-3 text-[0.85em] font-bold text-white hover:bg-[#093f7a]"
        >
          Export Result to Word
        </button>
      </div>

      <InfoBox className="bg-[#FEFFA3]">
        <p className="text-[0.9em]">Vocabulary Complexity:</p>
        <p className="text-[1em] font-extrabold">{level.label}</p>
        {level.tip && <p className="mt-1 text-[0.7em] font-bold">{level.tip}</p>}
      </InfoBox>

      <InfoBox className="bg-[#FFD7DC]">
        <p className="text-[0.9em]">
          Grammar Mistakes: <span className="font-extrabold">{data.corrections.length}</span>
        </p>
      </InfoBox>

      <InfoBox className="bg-[#D5D3FF]">
        <p className="text-[0.9em]">Vocabulary Repetition:</p>

        {repeated.length > 0 ? (
          <>
            <div className="mt-2 space-y-2">
              {repeated.map(([word, count]) => (
                <p
                  key={word}
                  className="rounded bg-white py-2 text-[0.95em] font-extrabold"
                >
                  {word}: {count}
                </p>
              ))}
            </div>

            <p className="mt-2 text-[0.7em] font-bold">
              Try using synonyms for the above words
            </p>
          </>
        ) : (
          <p className="mt-1 text-[0.8em] font-bold">No repeated words found. Well done!</p>
        )}
      </InfoBox>

      {/* Criteria */}
      <div className="border-b-2 border-dashed border-neutral-300 dark:border-neutral-600">
        {data.criteria.length === 0 && (
          <p className="py-6 text-center text-[0.85em] text-neutral-500">
            Criterion scores were not returned for this evaluation.
          </p>
        )}

        {data.criteria.map(([name, value]) => (
          <div
            key={name}
            className="border-t-2 border-dashed border-neutral-300 px-2 py-6 text-center dark:border-neutral-600"
          >
            <h3 className="text-[1.2em] font-semibold text-[#1E293B] dark:text-white">
              {getCriterionLabel(name)}
            </h3>

            <p
              className="mt-1 text-[2.2em] font-bold leading-tight"
              style={{ color: scoreColor(value?.band) }}
            >
              {formatBand(value?.band)}
            </p>

            {value?.feedback && (
              <p className="mt-2 whitespace-pre-line text-[0.9em] leading-7">
                {value.feedback}
              </p>
            )}
          </div>
        ))}
      </div>

      {(data.summary || data.strengths.length > 0 || data.improvements.length > 0) && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {data.summary && (
            <div className="rounded-md bg-neutral-100 p-4 text-[0.85em] leading-7 text-black md:col-span-2">
              <p className="font-extrabold">Overall feedback</p>
              <p className="mt-1 whitespace-pre-line">{data.summary}</p>
            </div>
          )}

          {data.strengths.length > 0 && (
            <div className="rounded-md bg-[#E5F7EC] p-4 text-[0.85em] leading-7 text-black">
              <p className="font-extrabold">What you did well</p>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {data.strengths.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {data.improvements.length > 0 && (
            <div className="rounded-md bg-[#FFF3E0] p-4 text-[0.85em] leading-7 text-black">
              <p className="font-extrabold">How to improve</p>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {data.improvements.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* AI description of the chart / image */}
      {!speaking && data.imageDescription && (
        <fieldset className="border-t border-neutral-400 bg-neutral-100 px-3 pb-3 text-black">
          <legend className="px-1 text-[0.7em]">Brief Image Description</legend>

          <p className="text-[0.8em] font-bold italic">
            Our system evaluates your report based on this AI-generated description.
          </p>

          <p className="mt-2 whitespace-pre-line text-[0.9em] leading-8">
            {data.imageDescription}
          </p>

          <p className="mt-1 text-[0.8em] font-bold italic">
            Given the complexity of the image, the above description may not be entirely
            accurate.
          </p>
        </fieldset>
      )}

      {speaking && data.audioUrl && (
        <div className="rounded-md border border-neutral-300 p-3">
          <p className="mb-2 text-[0.75em] font-bold">Your recording</p>
          <audio controls src={data.audioUrl} className="w-full" />
        </div>
      )}

      {/* The student's answer */}
      <fieldset className="border-t border-neutral-400 px-1 pb-2">
        <legend className="px-1 text-[0.7em]">{label} Answer</legend>

        <div className="mb-2 flex justify-end">
          <button
            type="button"
            onClick={() => toggle("polished")}
            className="rounded bg-[#FF8C00] px-3 py-2 text-[0.75em] font-bold text-white hover:bg-[#e07b00]"
          >
            {view === "polished" ? "Show Original" : "Show Polished"}
          </button>
        </div>

        {view === "natural" ? (
          <div className="space-y-3">
            {data.corrections.length === 0 && (
              <p className="text-[0.85em] text-neutral-500">
                No sentence-level suggestions were returned for this answer.
              </p>
            )}

            {data.corrections.map((item, index) => (
              <div
                key={index}
                className="rounded-md border border-neutral-300 p-3 text-[0.85em] leading-7"
              >
                <p>
                  <span className="font-extrabold">Before: </span>
                  <span className="line-through opacity-70">{item.original}</span>
                </p>
                <p>
                  <span className="font-extrabold">After: </span>
                  <span className="font-semibold">{item.corrected}</span>
                </p>
                {item.explanation && (
                  <p className="mt-1 text-neutral-500">
                    <span className="font-extrabold">Why: </span>
                    {item.explanation}
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : view === "enhanced" && !data.improved ? (
          <p className="text-[0.85em] text-neutral-500">
            No enhanced version was returned for this answer.
          </p>
        ) : (
          <div className="rounded-md border border-neutral-300 p-4 text-[1em] leading-9">
            <p className="whitespace-pre-wrap break-words">
              {view === "original" ? (
                <MarkedText
                  text={shownText}
                  groups={[
                    { phrases: grammarPhrases, className: GRAMMAR_CLASS },
                    { phrases: repeated.map(([word]) => word), className: REPEAT_CLASS },
                  ]}
                />
              ) : view === "polished" && polished.fixed ? (
                <MarkedText
                  text={shownText}
                  groups={[
                    {
                      phrases: data.corrections.map((item) => item.corrected),
                      className: FIXED_CLASS,
                    },
                  ]}
                />
              ) : (
                shownText
              )}
            </p>

            {view === "polished" && polished.nothing && (
              <p className="mt-3 text-[0.75em] italic text-neutral-500">
                No corrections were needed, so your answer is shown unchanged.
              </p>
            )}
          </div>
        )}

        {view !== "natural" && (
          <p className="mt-2 text-[0.7em] italic text-neutral-500">
            Word Count: {countWords(shownText)}
          </p>
        )}
      </fieldset>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => toggle("natural")}
          className={`rounded px-5 py-3 text-[0.85em] font-bold text-white ${
            view === "natural" ? "bg-[#0A6B64]" : "bg-[#0E8F86] hover:bg-[#0A6B64]"
          }`}
        >
          Improve Naturalness
        </button>

        <button
          type="button"
          onClick={() => toggle("enhanced")}
          className={`rounded px-5 py-3 text-[0.85em] font-bold text-white ${
            view === "enhanced" ? "bg-[#3B3080]" : "bg-[#4B3F9E] hover:bg-[#3B3080]"
          }`}
        >
          Enhance Answer
        </button>
      </div>
    </div>
  );
}

// ---------- Writing / Speaking panel ----------

export function FeedbackPanel({ items, sectionItems = items, loading, error, waiting, section, label }) {
  if (loading) {
    return (
      <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 text-center">
        <Loader2 size={32} className="animate-spin" />
        <p className="text-[0.85em] font-semibold">Loading your feedback...</p>
      </div>
    );
  }

  if (waiting && !items.some(item => item.evaluation?.status === "COMPLETED")) {
    return (
      <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 px-4 text-center">
        <Loader2 size={38} className="animate-spin" />
        <p className="text-[1em] font-extrabold">
          Our AI is evaluating your {section.toLowerCase()}...
        </p>
        <p className="max-w-md text-[0.8em] text-neutral-500">
          Your feedback will appear here automatically when evaluation finishes.
        </p>
      </div>
    );
  }

  if (error && items.length === 0) {
    return (
      <div className="mx-auto flex max-w-xl items-start gap-2 rounded bg-[#FFF0F3] p-4 text-[0.8em] text-[#B42342]">
        <AlertCircle size={16} className="mt-0.5 shrink-0" />
        {error}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <p className="py-16 text-center text-[0.9em] text-neutral-500">
        No {section.toLowerCase()} answer was found for {label}.
      </p>
    );
  }

  const sectionBand = sectionItems.length && sectionItems.every((item) => item?.data?.band != null)
    ? getFeedbackSectionBand(sectionItems, section) : null;

  return (
    <div className="space-y-10">
      {sectionBand != null && (
        <p className="text-center font-bold">Estimated {section} Overall Band Score: {formatBand(sectionBand)}</p>
      )}
      {items.map((item, index) =>
        item.data ? (
          <AiFeedbackView
            key={item.submission?.id || index}
            data={item.data}
            label={label}
          />
        ) : (
          <div
            key={item.submission?.id || index}
            className="mx-auto max-w-xl rounded-md border border-neutral-300 p-5 text-center text-[0.85em]"
          >
            <p className="font-extrabold">{label}</p>
            <p className="mt-1 text-neutral-500">
              Your answer is saved. Its evaluation is not ready yet.
            </p>
          </div>
        )
      )}
    </div>
  );
}
