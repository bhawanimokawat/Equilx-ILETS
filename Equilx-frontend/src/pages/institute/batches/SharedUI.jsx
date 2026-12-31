

export function StatCard({ title, value, icon: Icon, color, description }) {
  const styles = {
    rose: "bg-rose-50 text-rose-500 dark:bg-rose-500/10 dark:text-rose-400",
    purple:
      "bg-purple-50 text-purple-600 dark:bg-purple-500/10 dark:text-purple-400",
    blue: "bg-blue-50 text-blue-500 dark:bg-blue-500/10 dark:text-blue-400",
  };

  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-colors dark:border-[#3B3441] dark:bg-[#211E27]">
      <div className="flex items-center gap-3">
        <div
          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${styles[color]}`}
        >
          <Icon size={27} />
        </div>

        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#10265F] dark:text-slate-100">
            {title}
          </p>

          <p className="mt-1 text-3xl font-extrabold text-[#10265F] dark:text-white">
            {value}
          </p>

          <p className="text-[11px] text-slate-400 dark:text-[#91899B]">
            {description}
          </p>
        </div>
      </div>
    </div>
  );
}

// Reusable panel.
export function Panel({ title, children, action }) {
  return (
    <section className="min-w-0 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-colors dark:border-[#3B3441] dark:bg-[#211E27]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold text-[#10265F] dark:text-slate-100">
          {title}
        </h2>

        {action}
      </div>

      {children}
    </section>
  );
}

// Create batch modal.
// Backend currently accepts only name and trainerId.
