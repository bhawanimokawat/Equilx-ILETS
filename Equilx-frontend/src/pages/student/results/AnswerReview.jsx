import { useMemo, useState } from "react";
import { MessageSquareText } from "lucide-react";
import QuestionDiagram from "../../../components/common/QuestionDiagram";
import { TEXT_MAIN, TEXT_MUTED, TEXT_SOFT, BORDER, SURFACE } from "./constants.js";
import { formatStatus, displayAnswer, getQuestionSections, getSectionQuestions, getStudentAnswer, getCorrectAnswers, getQuestionStatus } from "./resultHelpers.js";
import { LoadingState, EmptyState, ErrorBox } from "./SharedUI.jsx";

export const ANSWER_STYLE = {
  partial: {label:"Partially correct",bar:"border-l-[#E9A23B]",pill:"bg-[#FFF4E5] text-[#B7791F] dark:bg-[#443323] dark:text-[#F2C27A]"},
  correct: {
    label: "Correct",
    bar: "border-l-[#00A879]",
    pill: "bg-[#DDF8EE] text-[#008A60] dark:bg-[#183A31] dark:text-[#7FE0BC]",
  },
  incorrect: {
    label: "Incorrect",
    bar: "border-l-[#FF456C]",
    pill: "bg-[#FFE8EE] text-[#E11D48] dark:bg-[#4A2230] dark:text-[#FF9BAF]",
  },
  unanswered: {
    label: "Not answered",
    bar: "border-l-[#E9A23B]",
    pill: "bg-[#FFF4E5] text-[#B7791F] dark:bg-[#443323] dark:text-[#F2C27A]",
  },
  pending: {
    label: "Awaiting marking",
    bar: "border-l-[#898394]",
    pill: "bg-[#F4F3F7] text-[#716A7B] dark:bg-[#292530] dark:text-[#C6C0CD]",
  },
};

export function AnswerReview({ review, loading, error }) {
  const [filter, setFilter] = useState("all");
  const [sectionFilter,setSectionFilter]=useState("all");

  const allSections=useMemo(()=>getQuestionSections(review).filter(s=>getSectionQuestions(s).length),[review]);
  const sections=useMemo(()=>allSections.filter(s=>sectionFilter==="all"||String(s.section||s.name)===sectionFilter),[allSections,sectionFilter]);

  const counts = useMemo(() => {
    const result = { all: 0, correct: 0, partial: 0, incorrect: 0, unanswered: 0, pending: 0 };

    sections.forEach((section) => {
      getSectionQuestions(section).forEach((question) => {
        result.all += 1;
        result[getQuestionStatus(question)] += 1;
      });
    });

    return result;
  }, [sections]);

  if (loading) return <LoadingState text="Loading answer review..." />;
  if (error) return <ErrorBox message={error} />;

  if (!sections.length || counts.all === 0) {
    return (
      <EmptyState
        title="No answer review available"
        description="Answer review appears here when the attempt has Listening or Reading questions."
      />
    );
  }

  const filters = [
    { id: "all", label: "All" },
    { id: "correct", label: "Correct" },
    { id: "partial", label: "Partially correct" },
    { id: "incorrect", label: "Incorrect" },
    { id: "unanswered", label: "Not answered" },
  ];

  return (

    <div className="space-y-5">

      <div className="eq-review-selector">

        {[
          "all",
          ...allSections.map(s=>String(s.section||s.name))
        ].map(key=>(
          <button
            type="button"
            key={key}
            className={sectionFilter===key?"active":""}
            onClick={()=>{
              setSectionFilter(key);
              setFilter("all");
            }}
          >
            {key==="all"?"All sections":formatStatus(key)}
          </button>
        ))}

      </div>

      <div className="eq-review-grid">

        {sections.map((section,n)=>(
          <div key={section.section||section.name||n}>

            <b>
              {formatStatus(section.section||section.name)}
            </b>

            <div>

              {getSectionQuestions(section)
                .filter(q=>
                  filter==="all"||
                  getQuestionStatus(q)===filter
                )
                .map(q=>(
                  <button
                    type="button"
                    key={q.questionId||q.id}
                    className={
                      ANSWER_STYLE[getQuestionStatus(q)].pill
                    }
                    onClick={()=>
                      document.getElementById(
                        "review-"+(q.questionId||q.id)
                      )?.scrollIntoView({
                        block:"center",
                        behavior:"smooth"
                      })
                    }
                  >
                    {q.questionNumber}
                  </button>
                ))
              }

            </div>

          </div>
        ))}

      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`rounded-full border px-3 py-1.5 text-[11px] font-bold transition ${
                filter === item.id
                  ? "border-[#FF456C] bg-[#FF456C] text-white"
                  : `bg-white hover:border-[#FFB3C2] dark:bg-[#211e27] ${BORDER} ${TEXT_SOFT}`
              }`}
            >
              {item.label} ({counts[item.id]})
            </button>
          ))}
        </div>

        <p className={`text-xs font-semibold ${TEXT_MUTED}`}>
          {counts.correct} correct of {counts.all}
        </p>
      </div>

      {sections.map((section, sectionIndex) => {
        const questions = getSectionQuestions(section).filter(
          (question) => filter === "all" || getQuestionStatus(question) === filter
        );

        if (!questions.length) return null;

        return (
          <div key={section?.section || section?.name || sectionIndex} className="space-y-3">
            <h3 className={`text-sm font-extrabold ${TEXT_MAIN}`}>
              {formatStatus(section?.section || section?.name || "Section")}
            </h3>

            {questions.map((question, questionIndex) => {
              const status = getQuestionStatus(question);
              const style = ANSWER_STYLE[status];
              const correctAnswers = getCorrectAnswers(question);

              return (
                <div
                  key={question?.questionId || question?.id || questionIndex}
                  id={"review-"+(question.questionId||question.id)}
                  className={`rounded-xl border border-l-4 p-4 ${BORDER} ${style.bar}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className={`text-xs font-extrabold ${TEXT_MAIN}`}>
                      Question {question?.questionNumber || questionIndex + 1}{question?.questionType==="MULTIPLE_SELECT" && Number(question?.maximumMarks)>1 ? "–"+(Number(question.questionNumber)+Number(question.maximumMarks)-1):""}
                    </p>
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${style.pill}`}>
                      {style.label}
                    </span>
                  </div>

                  {question?.questionGroup?.title && (
                    <p className="mt-2 text-[11px] font-bold text-[#873BFA]">
                      {question.questionGroup.title}
                    </p>
                  )}

                  <p className={`mt-2 text-xs leading-6 ${TEXT_SOFT}`}>
                    {question?.content?.question ||
                      question?.content?.text ||
                      question?.content?.prompt ||
                      (typeof question?.content === "string" ? question.content : "Question content")}
                  </p>

                  <QuestionDiagram content={question?.content}/>
                  <QuestionDiagram content={question?.questionGroup?.instructions}/>
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className={`rounded-lg p-3 ${SURFACE}`}>
                      <p className={`text-[10px] font-extrabold uppercase ${TEXT_MUTED}`}>Your answer</p>
                      <p className={`mt-1 break-words text-xs font-semibold ${TEXT_MAIN}`}>
                        {displayAnswer(getStudentAnswer(question))}
                      </p>
                    </div>

                    <div className="rounded-lg bg-[#E5F9F1] p-3 dark:bg-[#183A31]">
                      <p className="text-[10px] font-extrabold uppercase text-[#008A60] dark:text-[#7FE0BC]">
                        Correct answer
                      </p>
                      <p className="mt-1 break-words text-xs font-semibold text-[#006B4A] dark:text-[#9DE8C9]">
                        {correctAnswers.length ? displayAnswer(correctAnswers) : "Not available"}
                      </p>
                    </div>
                  </div>

                  {question?.explanation && (
                    <details className={`mt-3 rounded-lg border p-3 ${BORDER}`}>
                      <summary className="flex cursor-pointer items-center gap-2 text-[11px] font-extrabold text-[#873BFA]">
                        <MessageSquareText size={14} />
                        Explanation
                      </summary>
                      <p className={`mt-2 whitespace-pre-wrap text-xs leading-5 ${TEXT_SOFT}`}>
                        {displayAnswer(question.explanation)}
                      </p>
                    </details>
                  )}

                  {question?.questionGroup?.passage && (
                    <details className={`mt-3 rounded-lg border p-3 ${BORDER}`}>
                      <summary className={`cursor-pointer text-[11px] font-extrabold ${TEXT_SOFT}`}>
                        Show passage
                      </summary>
                      <p className={`mt-2 whitespace-pre-wrap text-xs leading-6 ${TEXT_SOFT}`}>
                        {displayAnswer(question.questionGroup.passage)}
                      </p>
                    </details>
                  )}

                  <p className={`mt-3 text-[11px] ${TEXT_MUTED}`}>
                    Marks: {question?.awardedMarks ?? "—"} /{" "}
                    {question?.maximumMarks ?? question?.marks ?? "—"}
                  </p>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

// =====================================================
// AI FEEDBACK HELPERS (writing + speaking)
// =====================================================

