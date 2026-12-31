import React from "react";
import { CheckCircle2, X } from "lucide-react";

export function ManagementToast({ notice, setNotice }) {
  return (
        <div className="fixed bottom-5 right-5 z-[80] flex max-w-[calc(100vw-2.5rem)] items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-[#10265F] shadow-lg sm:max-w-sm">
          <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />
          <span className="break-words">{notice}</span>
          <button
            onClick={() => setNotice("")}
            className="ml-2 shrink-0 text-slate-400 hover:text-slate-700"
            aria-label="Dismiss notification"
          >
            <X size={16} />
          </button>
        </div>
  );
}
