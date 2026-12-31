import { X } from "lucide-react";

export function Field({ label, children }) {
  return (
    <div>
      <label className="mb-2 block text-sm font-semibold text-[#10265F] dark:text-white">
        {label}
      </label>
      {children}
    </div>
  );
}

export function Status({ section }) {
  const isListening = section === "LISTENING";

  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-bold ${isListening
        ? "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"
        : "bg-purple-50 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300"
        }`}
    >
      {section}
    </span>
  );
}

export function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl dark:bg-[#211E27]">
        <div className="sticky top-0 flex items-center justify-between border-b border-[#E9EEFA] bg-white px-5 py-4 dark:border-[#3B3441] dark:bg-[#211E27]">
          <h2 className="text-lg font-bold text-[#10265F] dark:text-white">
            {title}
          </h2>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[#7183A7] transition hover:bg-[#F5F7FF] dark:hover:bg-[#302A36]"
          >
            <X size={19} />
          </button>
        </div>

        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

