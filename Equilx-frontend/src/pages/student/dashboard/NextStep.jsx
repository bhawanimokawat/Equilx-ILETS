import { Target, Play } from "lucide-react";

export function NextStep({ navigate }) {
  return (
    <section className="rounded-2xl border border-[#E8EAF0] bg-gradient-to-br from-white to-[#FFF4F6] p-4 dark:border-[#393440] dark:from-[#211e27] dark:to-[#30232D] sm:p-5">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF0F3] text-[#FF456C] dark:bg-[#38202B]">
          <Target size={21} />
        </div>

        <div>
          <h3 className="text-sm font-extrabold">Ready for a challenge?</h3>

          <p className="mt-1 text-xs leading-5 text-[#898394] dark:text-[#AAA5B4]">
            Explore mock tests and practise in an exam-style environment.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => navigate("/mock-tests")}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#292331] px-4 py-3 text-xs font-bold text-white transition hover:bg-[#413746] dark:bg-[#FF456C] dark:hover:bg-[#E92E59]"
      >
        <Play size={15} />
        Explore mock tests
      </button>
    </section>
  );
}

// ======================================================
// MAIN DASHBOARD
// ======================================================

