import { X, FolderOpen } from "lucide-react";
import { cn } from "./utils.js";

export function Modal({ title, onClose, children }) {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#10265F]/50 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#E9EEFA] bg-white shadow-2xl dark:border-[#3B3441] dark:bg-[#211E27]">
        <div className="flex items-center justify-between border-b border-[#E9EEFA] px-6 py-5 dark:border-[#3B3441]">
          <h2 className="text-lg font-bold text-[#10265F] dark:text-white">
            {title}
          </h2>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[#7183A7] transition hover:bg-[#F5F7FF] dark:text-[#B0A5BD] dark:hover:bg-[#302A36]"
          >
            <X size={19} />
          </button>
        </div>

        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, children }) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-semibold text-[#10265F] dark:text-white">
        {label}
      </span>
      {children}
    </label>
  );
}

export const inputClass =
  "h-11 w-full rounded-xl border border-[#E7ECF8] bg-[#FBFCFF] px-3 text-sm text-[#10265F] outline-none transition focus:border-[#FF2454] focus:ring-2 focus:ring-rose-100 dark:border-[#3B3441] dark:bg-[#19171E] dark:text-white dark:focus:ring-rose-500/10";

export function Status({ value }) {
  const status = String(value || "ACTIVE").toUpperCase();

  const styles = {
    ACTIVE:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300",
    DRAFT:
      "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300",
    PUBLISHED:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300",
    ARCHIVED:
      "bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300",
    PRACTICE:
      "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300",
    MOCK:
      "bg-purple-50 text-purple-700 dark:bg-purple-500/10 dark:text-purple-300",
  };

  return (
    <span
      className={cn(
        "inline-flex rounded-lg px-2.5 py-1 text-[10px] font-bold tracking-wide",
        styles[status] ||
          "bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300"
      )}
    >
      {status.replaceAll("_", " ")}
    </span>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#DCE4F5] bg-white px-6 py-14 text-center dark:border-[#514052] dark:bg-[#211E27]">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F5F7FF] text-[#7183A7] dark:bg-[#302A36] dark:text-[#B0A5BD]">
        <FolderOpen size={27} />
      </div>

      <h3 className="mt-4 text-base font-bold text-[#10265F] dark:text-white">
        {title}
      </h3>

      <p className="mt-2 max-w-sm text-sm leading-6 text-[#7183A7] dark:text-[#B0A5BD]">
        {description}
      </p>

      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

