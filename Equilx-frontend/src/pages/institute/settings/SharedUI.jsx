import { fieldClass } from "./constants.js";

export function SectionCard({ icon: Icon, title, subtitle, children }) {
  return (
    <section className="rounded-2xl border border-slate-100 dark:border-[#3B3441] bg-white dark:bg-[#211E27] p-5 shadow-sm md:p-6">
      <div className="mb-6 flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#10265F] dark:text-blue-300">
          <Icon size={21} />
        </div>

        <div>
          <h2 className="text-lg font-bold text-[#10265F] dark:text-[#E8E2EF]">
            {title}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#B0A5BD]">
            {subtitle}
          </p>
        </div>
      </div>

      {children}
    </section>
  );
}

export function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  disabled = false,
  maxLength,
}) {
  return (
    <label className="block text-sm font-semibold text-[#10265F] dark:text-[#E8E2EF]">
      {label}
      <input
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
        maxLength={maxLength}
        className={fieldClass}
      />
    </label>
  );
}

export function ReadOnlyField({ label, value, icon: Icon }) {
  return (
    <div className="block text-sm font-semibold text-[#10265F] dark:text-[#E8E2EF]">
      <span className="flex items-center gap-2">
        {Icon && <Icon size={15} />}
        {label}
      </span>

      <div className={`${fieldClass} flex min-h-[46px] items-center break-all bg-slate-50 dark:bg-[#211E27]`}>
        {value || "Not available"}
      </div>
    </div>
  );
}

