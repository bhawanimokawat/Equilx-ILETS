import { ArrowRight } from "lucide-react";
import { practiceCards } from "./constants.js";

export function PracticeSection({ navigate }) {
  return (
    <section>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold sm:text-lg">
            Continue practising
          </h2>
          <p className="mt-1 text-xs text-[#898394] dark:text-[#AAA5B4]">
            Choose a skill and keep improving
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/practice")}
          className="flex items-center gap-1 text-xs font-bold text-[#FF456C]"
        >
          View all <ArrowRight size={15} />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {practiceCards.map((card) => {
          const Icon = card.icon;

          return (
            <article
              key={card.title}
              className="group overflow-hidden rounded-2xl border border-[#E8EAF0] bg-white shadow-[0_4px_20px_rgba(20,20,40,0.035)] transition duration-200 hover:-translate-y-1 hover:shadow-lg dark:border-[#393440] dark:bg-[#211e27]"
            >
              <div className="relative h-36 overflow-hidden">
                <img
                  src={card.image}
                  alt={`${card.title} practice`}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />

                <div className="absolute inset-0 bg-gradient-to-t from-black/45 to-transparent" />

                <div
                  className="absolute bottom-3 left-3 flex h-10 w-10 items-center justify-center rounded-xl bg-white shadow-md"
                  style={{ color: card.color }}
                >
                  <Icon size={21} />
                </div>
              </div>

              <div className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold">
                    {card.title}
                  </h3>

                  <span
                    className="rounded-full px-2 py-1 text-[9px] font-bold"
                    style={{
                      backgroundColor: card.bg,
                      color: card.color,
                    }}
                  >
                    IELTS Skill
                  </span>
                </div>

                <p className="mt-2 min-h-[36px] text-xs leading-5 text-[#898394] dark:text-[#AAA5B4]">
                  {card.description}
                </p>

                <button
                  type="button"
                  onClick={() => navigate(card.path)}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#FFF0F3] py-3 text-xs font-bold text-[#FF456C] transition hover:bg-[#FF456C] hover:text-white dark:bg-[#38202B] dark:hover:bg-[#FF456C]"
                >
                  Start practising
                  <ArrowRight size={15} />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

// ======================================================
// RECENT ACTIVITY
// ======================================================

