import { BookOpen, Clock3, FileText, Loader2, Play, Layers3, ChevronRight } from "lucide-react";
import { SKILLS } from "./constants.js";
import { formatDuration } from "./utils.js";

export function LoadingState() {
  return (
    <div className="flex items-center justify-center gap-3 rounded-xl border border-[#E8EAF0] bg-white px-4 py-12 text-sm text-[#777184] dark:border-[#393440] dark:bg-[#211e27] dark:text-[#C6C0CD]">
      <Loader2 size={20} className="animate-spin text-[#FF456C]" />
      Loading practice tests...
    </div>
  );
}

export function PracticeCard({ item, onTakeTest, onPracticeSection, starting }) {
  const Icon =
    SKILLS.find((skill) => skill.name === item.skill)?.icon || BookOpen;

  return (
    <article className="group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#E8E3E9] bg-gradient-to-br from-white via-white to-[#FFFAFB] p-4 shadow-[0_2px_10px_rgba(37,35,51,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-[#FFB0C0] hover:shadow-[0_10px_24px_rgba(255,69,108,0.10)] dark:border-[#393440] dark:from-[#25212B] dark:via-[#211e27] dark:to-[#29222D] dark:shadow-none dark:hover:border-[#75404F]">
      <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#FF456C] via-[#B84C8B] to-[#493B88] opacity-75" />

      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#FFE0E7] bg-gradient-to-br from-[#FFF0F3] to-[#FFE5EC] text-[#FF456C] shadow-sm dark:border-[#593543] dark:from-[#38202B] dark:to-[#30212D]">
          <Icon size={22} strokeWidth={2.1} />
        </span>

        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-[14px] font-extrabold leading-5 tracking-[-0.01em] text-[#252333] dark:text-white">
            {item.title}
          </h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="rounded-md bg-[#FFF0F3] px-2 py-0.5 text-[10px] font-bold text-[#D83B60] dark:bg-[#38202B] dark:text-[#FF91A8]">
              {item.categoryLabel}
            </span>
            <span className="text-[11px] font-medium text-[#898394] dark:text-[#AAA5B4]">
              {item.skill}
            </span>
          </div>
        </div>

        <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F8F5FA] text-[#493B88] transition group-hover:bg-[#F0EBFA] sm:flex dark:bg-[#302B38] dark:text-[#B7A8F0]">
          <ChevronRight size={17} />
        </span>
      </div>

      <div className="my-4 grid grid-cols-2 gap-2">
        <div className="flex min-w-0 items-center gap-2 rounded-xl border border-[#F0ECF1] bg-white/80 px-3 py-2.5 dark:border-[#393440] dark:bg-[#19171E]/60">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF0F3] text-[#FF456C] dark:bg-[#38202B]">
            <FileText size={14} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-bold text-[#343044] dark:text-white">
              {item.questionCount ?? "—"}
            </span>
            <span className="block text-[10px] text-[#898394] dark:text-[#AAA5B4]">
              Questions
            </span>
          </span>
        </div>

        <div className="flex min-w-0 items-center gap-2 rounded-xl border border-[#F0ECF1] bg-white/80 px-3 py-2.5 dark:border-[#393440] dark:bg-[#19171E]/60">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F0EDFA] text-[#493B88] dark:bg-[#302B43] dark:text-[#B7A8F0]">
            <Clock3 size={14} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-bold text-[#343044] dark:text-white">
              {formatDuration(item.durationSeconds)}
            </span>
            <span className="block text-[10px] text-[#898394] dark:text-[#AAA5B4]">
              Duration
            </span>
          </span>
        </div>
      </div>

      <div className="mt-auto grid grid-cols-1 gap-2.5">
        <button
          type="button"
          onClick={() => onTakeTest(item)}
          disabled={starting}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#FF2454] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:-translate-y-px hover:bg-[#E51F4B] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2454] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:ring-offset-[#211e27]"
          ><Play size={15} fill="currentColor" />
          Take Test
        </button>

        <button
          type="button"
          onClick={() => onPracticeSection(item)}
          disabled={starting}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#2B3467] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:-translate-y-px hover:bg-[#222A56] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B3467] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:ring-offset-[#211e27]"
          ><Layers3 size={16} />
          Practice Section
        </button>
      </div>
    </article>
  );
}

