import { useMemo, useState } from "react";
import { Target, CheckCircle2, AlertCircle, FileText, MessageSquareText, Lightbulb, Sparkles } from "lucide-react";
import { TEXT_MAIN, TEXT_MUTED, TEXT_SOFT, BORDER, SURFACE, MARK_BAD, MARK_GOOD, MARK_WARN, MARK_INFO } from "./constants.js";
import { getCriterionLabel } from "./resultHelpers.js";
import { SectionTitle, StatusBadge, LoadingState, EmptyState, ErrorBox } from "./SharedUI.jsx";
import { countWords, escapeRegex, buildFeedbackItems, findRepeatedWords, FILLER_REGEX, getBandTone } from "./feedbackUtils.js";

export function Highlight({ text, marks = [] }) {
  if (!text) return null;

  const valid = marks.filter((m) => m?.text && String(m.text).trim().length > 2);
  if (!valid.length) return <>{text}</>;

  const map = new Map(valid.map((m) => [String(m.text).trim().toLowerCase(), m.className]));
  const pattern = [...map.keys()]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegex)
    .join("|");

  let regex;
  try {
    regex = new RegExp(`(?<![A-Za-z])(${pattern})(?![A-Za-z])`, "gi");
  } catch {
    return <>{text}</>;
  }

  return text.split(regex).map((part, i) => {
    const cls = map.get(String(part).toLowerCase());
    return cls ? (
      <mark key={i} className={`rounded px-1 py-0.5 font-bold ${cls}`}>
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    );
  });
}

// Bolds anything the AI put inside quotes, e.g. 'decline of 15 percentage points'.
export function QuotedText({ text }) {
  if (!text) return null;

  const parts = String(text).split(/((?<!\w)'[^']{3,70}'(?!\w)|"[^"]{3,70}")/g);

  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className={`rounded px-1 py-0.5 font-bold ${MARK_INFO}`}>
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

// Splits criterion feedback into "what the AI saw" and "how to improve".
export function CriterionFeedback({ text }) {
  if (!text) return null;

  const value = String(text);
  const index = value.search(/\bTo improve\b/i);
  const assessment = index > 0 ? value.slice(0, index).trim() : value.trim();
  const tip = index > 0 ? value.slice(index).replace(/^To improve[,:]?\s*/i, "").trim() : "";

  return (
    <div className="mt-4 space-y-3">
      <div>
        <p className={`mb-1 text-[10px] font-extrabold uppercase tracking-wider ${TEXT_MUTED}`}>
          Assessment
        </p>
        <p className={`text-xs leading-6 ${TEXT_SOFT}`}>
          <QuotedText text={assessment} />
        </p>
      </div>

      {tip && (
        <div className="rounded-lg bg-[#FFF8E8] p-3 dark:bg-[#3A2E20]">
          <p className="mb-1 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#B7791F] dark:text-[#F2C27A]">
            <Lightbulb size={12} />
            How to improve
          </p>
          <p className={`text-xs leading-6 ${TEXT_SOFT}`}>
            <QuotedText text={tip} />
          </p>
        </div>
      )}
    </div>
  );
}

// =====================================================
// AI FEEDBACK UI
// =====================================================

export function CriteriaCard({ name, band, feedback, isFocus }) {
  const score = Number(band);
  const valid = Number.isFinite(score);
  const tone = getBandTone(score);

  return (
    <div className={`flex min-w-0 flex-col rounded-2xl border p-4 sm:p-5 ${BORDER}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-sm font-extrabold leading-5 ${TEXT_MAIN}`}>{getCriterionLabel(name)}</p>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${tone.chip} ${tone.text}`}>
              {tone.label}
            </span>
            {isFocus && (
              <span className="rounded-full bg-[#FFF0F3] px-2 py-0.5 text-[10px] font-extrabold text-[#FF456C] dark:bg-[#38202B]">
                Work on this first
              </span>
            )}
          </div>
        </div>

        <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-2xl font-black ${tone.chip} ${tone.text}`}>
          {valid ? score.toFixed(1) : "—"}
        </span>
      </div>

      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#EEEDF2] dark:bg-[#393440]">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${valid ? Math.min((score / 9) * 100, 100) : 0}%`, backgroundColor: tone.bar }}
        />
      </div>

      <CriterionFeedback text={feedback} />
    </div>
  );
}

export function PointList({ title, items, good }) {
  if (!items.length) return null;

  return (
    <div className={`rounded-xl border p-4 ${BORDER}`}>
      <h4 className={`flex items-center gap-2 text-sm font-extrabold ${TEXT_MAIN}`}>
        {good ? <CheckCircle2 size={16} className="text-[#00A879]" /> : <Target size={16} className="text-[#FF456C]" />}
        {title}
      </h4>

      <ul className="mt-3 space-y-3">
        {items.map((item, i) => (
          <li key={i} className="flex items-start gap-2.5">
            <span
              className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black ${
                good
                  ? "bg-[#DDF8EE] text-[#008A60] dark:bg-[#183A31] dark:text-[#7FE0BC]"
                  : "bg-[#FFF0F3] text-[#FF456C] dark:bg-[#38202B]"
              }`}
            >
              {i + 1}
            </span>
            <p className={`text-xs leading-6 ${TEXT_SOFT}`}>
              <QuotedText text={item} />
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Legend({ items }) {
  if (!items.length) return null;

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      {items.map(([label, cls]) => (
        <span key={label} className={`rounded px-2 py-0.5 text-[10px] font-bold ${cls}`}>
          {label}
        </span>
      ))}
    </div>
  );
}

export function TextBox({ title, text, good, marks }) {
  return (
    <div className={`min-w-0 rounded-xl border p-4 ${BORDER} ${good ? "bg-[#F3FCF8] dark:bg-[#152B25]" : SURFACE}`}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className={`text-[11px] font-extrabold ${good ? "text-[#008A60] dark:text-[#7FE0BC]" : TEXT_MAIN}`}>{title}</p>
        <p className={`text-[10px] font-semibold ${TEXT_MUTED}`}>{countWords(text)} words</p>
      </div>
      <p className={`whitespace-pre-wrap break-words text-xs leading-7 ${TEXT_SOFT}`}>
        <Highlight text={text} marks={marks} />
      </p>
    </div>
  );
}

export function ResponseCompare({ original, improved, originalLabel, originalMarks, improvedMarks, legend }) {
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
      <SectionTitle
        title="Your answer vs improved version"
        subtitle="Highlighted parts show what to fix and how the improved answer fixes it."
        action={
          <div className={`flex rounded-xl border p-1 ${BORDER}`}>
            {modes.map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${mode === id ? "bg-[#FF456C] text-white" : TEXT_SOFT}`}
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

export function Corrections({ items }) {
  if (!items.length) return null;

  return (
    <div>
      <h4 className={`mb-3 flex items-center gap-2 text-sm font-extrabold ${TEXT_MAIN}`}>
        <MessageSquareText size={16} className="text-[#2784FF]" />
        Sentence corrections ({items.length})
      </h4>

      <div className="space-y-3">
        {items.map((item, i) => (
          <div key={i} className={`rounded-xl border p-4 ${BORDER}`}>
            <p className="rounded-lg bg-[#FFF0F3] p-3 text-xs leading-6 text-[#B93A56] dark:bg-[#38202B] dark:text-[#FFB0C0]">
              <span className="font-extrabold">Before: </span>
              <span className="line-through decoration-[#FF456C]/60">{item?.original || "—"}</span>
            </p>
            <p className="mt-2 rounded-lg bg-[#E5F9F1] p-3 text-xs leading-6 text-[#006B4A] dark:bg-[#183A31] dark:text-[#9DE8C9]">
              <span className="font-extrabold">After: </span>
              <span className="font-semibold">{item?.corrected || "—"}</span>
            </p>
            {item?.explanation && (
              <p className={`mt-3 text-xs leading-6 ${TEXT_MUTED}`}>
                <span className={`font-extrabold ${TEXT_MAIN}`}>Why: </span>
                <QuotedText text={item.explanation} />
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function StatChip({ label, value, tone }) {
  return (
    <div className={`rounded-xl px-3 py-2 ${tone || "bg-white dark:bg-[#211e27]"}`}>
      <p className={`text-[10px] font-bold ${TEXT_MUTED}`}>{label}</p>
      <p className={`text-sm font-black ${TEXT_MAIN}`}>{value}</p>
    </div>
  );
}

export function AiEvaluation({ data }) {
  const tone = getBandTone(data.band);
  const speaking = data.isSpeaking;

  const repeated = useMemo(() => findRepeatedWords(data.original), [data.original]);

  const fillerCount = useMemo(
    () => (speaking ? (String(data.original).match(FILLER_REGEX) || []).length : 0),
    [data.original, speaking]
  );

  const lowest = useMemo(() => {
    const scored = data.criteria
      .map(([name, v]) => ({ name, band: Number(v?.band) }))
      .filter((c) => Number.isFinite(c.band));

    if (scored.length < 2) return null;

    const min = scored.reduce((a, b) => (b.band < a.band ? b : a));
    return scored.every((c) => c.band === min.band) ? null : min.name;
  }, [data.criteria]);

  // phrases highlighted inside the user's own answer
  const originalMarks = useMemo(() => {
    const marks = [];

    data.corrections.forEach((c) => {
      if (c?.original) marks.push({ text: c.original, className: MARK_BAD });
    });

    repeated.forEach(([word]) => marks.push({ text: word, className: MARK_WARN }));

    if (speaking) {
      (String(data.original).match(FILLER_REGEX) || []).forEach((f) =>
        marks.push({ text: f, className: MARK_WARN })
      );
    }

    return marks;
  }, [data.corrections, data.original, repeated, speaking]);

  // phrases highlighted inside the improved answer
  const improvedMarks = useMemo(
    () =>
      data.corrections
        .filter((c) => c?.corrected)
        .map((c) => ({ text: c.corrected, className: MARK_GOOD })),
    [data.corrections]
  );

  const legend = [
    data.corrections.length > 0 && ["Needs correction", MARK_BAD],
    (repeated.length > 0 || fillerCount > 0) && [speaking ? "Repeated / filler words" : "Repeated words", MARK_WARN],
    data.corrections.length > 0 && ["Corrected version", MARK_GOOD],
  ].filter(Boolean);

  const title = speaking ? `Speaking Part ${data.part ?? 1}` : `Writing Task ${data.task ?? 1}`;

  return (
    <div className="space-y-6">
      {/* Band header */}
      <div className="rounded-2xl bg-[#FFF0F3] p-4 dark:bg-[#38202B] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-xs font-extrabold text-[#FF456C]">
              <Sparkles size={15} />
              AI {speaking ? "speaking" : "writing"} assessment
            </p>
            <p className={`mt-2 text-lg font-black ${TEXT_MAIN}`}>{title}</p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-[11px] font-bold text-[#B93A56] dark:text-[#FFB0C0]">Estimated band</p>
              <p className={`text-[10px] font-bold ${tone.text}`}>{tone.label}</p>
            </div>
            <span className={`flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-3xl font-black dark:bg-[#211e27] ${tone.text}`}>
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

        <p className="mt-4 flex items-start gap-2 text-[10px] leading-5 text-[#9C5365] dark:text-[#DFA4B1]">
          <AlertCircle size={13} className="mt-0.5 shrink-0" />
          {data.official
            ? "Official IELTS result."
            : "AI estimate based on the criteria below. It is not an official IELTS score."}
        </p>
      </div>

      {data.question && (
        <div className={`rounded-xl p-4 ${SURFACE}`}>
          <p className={`text-[11px] font-extrabold ${TEXT_MAIN}`}>Question</p>
          <p className={`mt-1 whitespace-pre-wrap text-xs leading-6 ${TEXT_SOFT}`}>{data.question}</p>
        </div>
      )}

      {speaking && data.audioUrl && (
        <div className={`rounded-xl border p-4 ${BORDER}`}>
          <p className={`mb-2 text-[11px] font-extrabold ${TEXT_MAIN}`}>Your recording</p>
          <audio controls src={data.audioUrl} className="w-full" />
        </div>
      )}

      {/* Criteria */}
      <div>
        <SectionTitle
          title="Score breakdown"
          subtitle="Each IELTS criterion with your band, what the AI noticed and how to improve it."
        />

        {data.criteria.length ? (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {data.criteria.map(([name, v]) => (
              <CriteriaCard key={name} name={name} band={v?.band} feedback={v?.feedback} isFocus={name === lowest} />
            ))}
          </div>
        ) : (
          <EmptyState title="No criterion scores" description="Criterion scores were not returned for this evaluation." />
        )}
      </div>

      {data.summary && (
        <div className={`rounded-xl border p-4 ${BORDER}`}>
          <p className={`flex items-center gap-2 text-sm font-extrabold ${TEXT_MAIN}`}>
            <MessageSquareText size={16} className="text-[#2784FF]" />
            Overall feedback
          </p>
          <p className={`mt-2 whitespace-pre-wrap text-xs leading-6 ${TEXT_SOFT}`}>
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
        <div className={`rounded-xl border p-4 ${BORDER}`}>
          <h4 className={`flex items-center gap-2 text-sm font-extrabold ${TEXT_MAIN}`}>
            <Lightbulb size={16} className="text-[#E9A23B]" />
            Words you repeated
          </h4>
          <p className={`mt-1 text-[11px] ${TEXT_MUTED}`}>Try synonyms to show a wider vocabulary.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {repeated.map(([word, count]) => (
              <span key={word} className={`rounded-lg px-3 py-1.5 text-xs font-bold ${MARK_WARN}`}>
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
        <details className={`overflow-hidden rounded-xl border ${BORDER}`}>
          <summary className={`flex cursor-pointer items-center gap-2 p-4 text-xs font-extrabold ${TEXT_MAIN}`}>
            <FileText size={15} className="text-[#2784FF]" />
            How the AI read the chart or image
          </summary>
          <p className={`whitespace-pre-wrap border-t p-4 text-xs leading-6 ${BORDER} ${TEXT_SOFT}`}>
            {data.imageDescription}
          </p>
        </details>
      )}
    </div>
  );
}

// One section = Writing OR Speaking. Task / part pills switch between submissions.
export function FeedbackSection({ feedback, loading, error, section }) {
  const [selected, setSelected] = useState(0);

  const items = useMemo(() => buildFeedbackItems(feedback, section), [feedback, section]);

  if (loading) return <LoadingState text="Loading feedback..." />;
  if (error) return <ErrorBox message={error} />;

  if (!items.length) {
    return (
      <EmptyState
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
                    ? "border-[#FF456C] bg-[#FF456C] text-white"
                    : `bg-white hover:border-[#FFB3C2] dark:bg-[#211e27] ${BORDER} ${TEXT_SOFT}`
                }`}
              >
                {labelFor(item, i)}
                {band ? (
                  <span className={`rounded-md px-1.5 py-0.5 text-[10px] ${i === index ? "bg-white/25" : "bg-[#F4F3F7] dark:bg-[#292530]"}`}>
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
        <div className={`rounded-xl border p-4 ${BORDER}`}>
          <div className="flex items-center justify-between gap-2">
            <p className={`text-sm font-extrabold ${TEXT_MAIN}`}>
              {section === "Writing" ? "Writing" : "Speaking"} {labelFor(current, index)}
            </p>
            <StatusBadge status="PENDING" />
          </div>
          <p className={`mt-2 text-xs ${TEXT_MUTED}`}>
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

