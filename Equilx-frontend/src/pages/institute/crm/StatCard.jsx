

export function StatCard({ title, value, change, icon: Icon, color }) {
  const styles = {
    pink: "bg-rose-50 text-rose-500 dark:bg-rose-500/10 dark:text-rose-400",
    blue: "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400",
    purple:
      "bg-purple-50 text-purple-600 dark:bg-purple-500/10 dark:text-purple-400",
    green:
      "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400",
  };

  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition-colors dark:border-[#3B3441] dark:bg-[#211E27]">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-slate-500 dark:text-[#B0A5BD]">
            {title}
          </p>

          <h2 className="mt-2 text-3xl font-extrabold text-[#10265F] dark:text-white">
            {value}
          </h2>

          <p className="mt-2 text-xs font-semibold text-slate-400 dark:text-[#91899B]">
            {change}
          </p>
        </div>

        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${styles[color]}`}
        >
          <Icon size={22} />
        </div>
      </div>
    </div>
  );
}

