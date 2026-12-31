import { mutedText } from "./styles.js";

export function SectionHeading({ icon: Icon, title, description }) {
  return (
    <div className="mb-7 flex items-start gap-3">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFF0F3] text-[#FF2454] dark:bg-[#402630]">
        <Icon size={20} />
      </div>

      <div className="min-w-0">
        <h2 className="text-base font-black text-[#10265F] dark:text-[#FFF8FA] sm:text-lg">
          {title}
        </h2>

        <p className={`mt-1 ${mutedText}`}>
          {description}
        </p>
      </div>
    </div>
  );
}

export function InfoCard({ icon: Icon, label, value, description }) {
  return (
    <div className="rounded-xl border border-[#E7ECF6] bg-[#FAFBFE] p-4 dark:border-[#49333D] dark:bg-[#30232B]">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] font-semibold text-[#8290AA] dark:text-[#C1B5C0]">
          {label}
        </span>

        <Icon size={16} className="text-[#9AA8C2]" />
      </div>

      <p className="mt-3 break-words text-sm font-extrabold text-[#10265F] dark:text-[#FFF8FA]">
        {value}
      </p>

      {description && (
        <p className="mt-1 text-[10px] text-[#9AA8C2] dark:text-[#B9AAB4]">
          {description}
        </p>
      )}
    </div>
  );
}

export function StatusBadge({ active, activeText, inactiveText }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${
        active
          ? "bg-[#EAF8F1] text-[#16845D] dark:bg-[#1F302B] dark:text-[#78D6B3]"
          : "bg-[#FFF0F3] text-[#D9284F] dark:bg-[#402630] dark:text-[#FF8199]"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          active ? "bg-[#16A36F]" : "bg-[#FF2454]"
        }`}
      />
      {active ? activeText : inactiveText}
    </span>
  );
}

// ======================================================
// MAIN SETTINGS PAGE
// ======================================================

