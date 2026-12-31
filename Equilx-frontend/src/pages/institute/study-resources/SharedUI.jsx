import { FileText, Video, Headphones, File, Link as LinkIcon } from "lucide-react";

export function ResourceIcon({ type, size = 21 }) {
  if (type === "Video") return <Video size={size} />;
  if (type === "Audio") return <Headphones size={size} />;
  if (type === "Link") return <LinkIcon size={size} />;
  if (type === "PDF") return <FileText size={size} />;
  return <File size={size} />;
}

export function resourceColors(type) {
  const styles = {
    PDF: "bg-rose-50 text-rose-500",
    Document: "bg-blue-50 text-blue-600",
    Video: "bg-purple-50 text-purple-600",
    Audio: "bg-emerald-50 text-emerald-600",
    Link: "bg-orange-50 text-orange-600",
  };

  return styles[type] || "bg-slate-100 text-slate-600";
}

export function StatCard({ title, value, icon: Icon, color, subtitle }) {
  const styles = {
    rose: "bg-rose-50 text-rose-500",
    blue: "bg-blue-50 text-blue-500",
    purple: "bg-purple-50 text-purple-600",
    green: "bg-emerald-50 text-emerald-600",
  };

  return (
    <section className="rounded-2xl border border-slate-100 dark:border-[#3B3441] bg-white dark:bg-[#211E27] p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${styles[color]}`}>
          <Icon size={24} />
        </div>
        <div>
          <p className="text-sm font-medium text-slate-500 dark:text-[#B0A5BD]">{title}</p>
          <h2 className="mt-1 text-3xl font-extrabold text-[#10265F] dark:text-[#E8E2EF]">{value}</h2>
        </div>
      </div>
      <p className="mt-4 text-xs text-slate-400 dark:text-[#91899B]">{subtitle}</p>
    </section>
  );
}

export function Panel({ title, children, action }) {
  return (
    <section className="min-w-0 rounded-2xl border border-slate-100 dark:border-[#3B3441] bg-white dark:bg-[#211E27] p-4 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold text-[#10265F] dark:text-[#E8E2EF]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

