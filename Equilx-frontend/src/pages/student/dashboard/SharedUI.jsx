import { ArrowRight, ClipboardList } from "lucide-react";

export function Panel({ children, className = "" }) {
  return (
    <section
      className={`min-w-0 rounded-2xl border border-[#E8EAF0] bg-white shadow-[0_4px_22px_rgba(20,20,40,0.035)] dark:border-[#393440] dark:bg-[#211e27] ${className}`}
    >
      {children}
    </section>
  );
}

export function PanelHeader({ icon: Icon, title, subtitle, action, onClick }) {
  return (
    <div className="mb-5 flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        {Icon && (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF0F3] text-[#FF456C] dark:bg-[#38202B]">
            <Icon size={20} />
          </div>
        )}

        <div className="min-w-0">
          <h2 className="truncate text-sm font-extrabold text-[#292331] dark:text-white sm:text-base">
            {title}
          </h2>

          {subtitle && (
            <p className="mt-1 text-[11px] text-[#898394] dark:text-[#AAA5B4]">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {action && (
        <button
          type="button"
          onClick={onClick}
          className="flex shrink-0 items-center gap-1 text-xs font-bold text-[#FF456C] transition hover:text-[#E51F50]"
        >
          {action}
          <ArrowRight size={15} />
        </button>
      )}
    </div>
  );
}

// ======================================================
// EMPTY STATE
// ======================================================

export function EmptyState({ icon: Icon = ClipboardList, title, description }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E5E2EA] bg-[#FAF9FB] px-4 py-8 text-center dark:border-[#403B46] dark:bg-[#292530]">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#FFF0F3] text-[#FF456C] dark:bg-[#38202B]">
        <Icon size={22} />
      </div>

      <p className="text-sm font-bold text-[#292331] dark:text-white">
        {title}
      </p>

      <p className="mt-1 max-w-xs text-xs leading-5 text-[#898394] dark:text-[#AAA5B4]">
        {description}
      </p>
    </div>
  );
}

// ======================================================
// LOADING
// ======================================================

export function DashboardSkeleton() {
  return (
    <div className="animate-pulse space-y-5">
      <div className="h-[245px] rounded-2xl bg-[#F1EDF2] dark:bg-[#302B36]" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-28 rounded-2xl bg-[#F1EDF2] dark:bg-[#302B36]"
          />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(280px,0.85fr)]">
        <div className="space-y-5">
          <div className="h-56 rounded-2xl bg-[#F1EDF2] dark:bg-[#302B36]" />
          <div className="h-64 rounded-2xl bg-[#F1EDF2] dark:bg-[#302B36]" />
        </div>

        <div className="space-y-5">
          <div className="h-56 rounded-2xl bg-[#F1EDF2] dark:bg-[#302B36]" />
          <div className="h-56 rounded-2xl bg-[#F1EDF2] dark:bg-[#302B36]" />
        </div>
      </div>
    </div>
  );
}

// ======================================================
// HERO
// ======================================================

