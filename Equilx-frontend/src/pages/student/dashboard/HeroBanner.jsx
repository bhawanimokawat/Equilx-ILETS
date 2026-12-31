import { ArrowRight, Sparkles } from "lucide-react";
import { getGreeting } from "./utils.js";

export function HeroBanner({ name, email, navigate }) {
  return (
    <section className="relative grid min-h-[250px] overflow-hidden rounded-2xl border border-[#F1DDE2] bg-[#FFF3F5] dark:border-[#44313B] dark:bg-[#30232D] md:grid-cols-[0.8fr_1.2fr]">
      <div className="relative z-10 flex flex-col items-start justify-center p-5 sm:p-7">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#FFD5DF] bg-white/90 px-3 py-1.5 text-[11px] font-semibold text-[#E83E65] dark:border-[#63404C] dark:bg-[#211e27] dark:text-[#FF829B]">
          <Sparkles size={14} />
          IELTS learning journey
        </div>

        <p className="text-sm text-[#777184] dark:text-[#B9B2C2]">
          {getGreeting()},
        </p>

        <h1 className="mt-1 max-w-full break-words text-3xl font-black tracking-tight text-[#292331] dark:text-white sm:text-[42px]">
          {name}
          <span className="text-[#FF456C]">!</span>
        </h1>

        {email && (
          <p className="mt-1 max-w-full truncate text-xs text-[#898394] dark:text-[#AAA5B4]">
            {email}
          </p>
        )}

        <p className="mt-3 max-w-[320px] text-xs leading-6 text-[#716A7B] dark:text-[#B9B2C2] sm:text-sm">
          Your IELTS preparation journey starts here. Practise consistently
          and work towards your target band score.
        </p>

        <button
          type="button"
          onClick={() => navigate("/practice")}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#FF456C] px-5 py-3 text-sm font-bold text-white shadow-md shadow-rose-200/40 transition hover:-translate-y-0.5 hover:bg-[#E92E59] dark:shadow-none"
        >
          Continue learning
          <ArrowRight size={16} />
        </button>
      </div>

      <div className="relative hidden min-h-[250px] overflow-hidden md:block">
        <img
          src="https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1600&q=90"
          alt="Students studying together"
          className="absolute inset-0 h-full w-full object-cover"
        />

        <div className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-[#FFF3F5] to-transparent dark:from-[#30232D]" />
      </div>
    </section>
  );
}

// ======================================================
// OVERVIEW CARDS
// ======================================================

