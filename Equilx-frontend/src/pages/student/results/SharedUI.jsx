import { FileText, Loader2 } from "lucide-react";
import { BRAND, TEXT_MAIN, TEXT_MUTED, BORDER } from "./constants.js";
import { formatStatus, getStatusStyle } from "./resultHelpers.js";

export function Panel({ children, className = "" }) {
  return (
    <section
      className={`min-w-0 rounded-2xl border bg-white p-4 shadow-[0_2px_12px_rgba(20,20,40,0.04)] dark:bg-[#211e27] sm:p-5 ${BORDER} ${className}`}
    >
      {children}
    </section>
  );
}

export function SectionTitle({ title, subtitle, action }) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className={`text-base font-extrabold ${TEXT_MAIN}`}>{title}</h2>
        {subtitle && <p className={`mt-1 text-xs leading-5 ${TEXT_MUTED}`}>{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function BandRing({ score = 0, size = 150, stroke = 11, label = "Current" }) {
  const radius = (100 - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(Math.max(score / 9, 0), 1);

  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label}: IELTS band ${score} out of 9`}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="#EEEDF2"
          strokeWidth={stroke}
          className="dark:stroke-[#393440]"
        />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={BRAND}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${circumference * progress} ${circumference}`}
          className="transition-all duration-500"
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-3xl font-black tracking-tight ${TEXT_MAIN}`}>
          {score > 0 ? Number(score).toFixed(1) : "—"}
        </span>
        <span className={`mt-0.5 text-[10px] ${TEXT_MUTED}`}>{label}</span>
      </div>
    </div>
  );
}

export function BandBadge({ score }) {
  let style = "bg-[#FFF4E5] text-[#D97706] dark:bg-[#443323] dark:text-[#F2C27A]";

  if (score <= 0) {
    style = "bg-[#F4F3F7] text-[#898394] dark:bg-[#292530] dark:text-[#AAA5B4]";
  } else if (score >= 6.5) {
    style = "bg-[#DDF8EE] text-[#008A60] dark:bg-[#183A31] dark:text-[#7FE0BC]";
  } else if (score >= 6) {
    style = "bg-[#E5F0FF] text-[#2466C2] dark:bg-[#1F2D44] dark:text-[#8DB8FF]";
  } else if (score < 5.5) {
    style = "bg-[#FFE8EE] text-[#E11D48] dark:bg-[#4A2230] dark:text-[#FF9BAF]";
  }

  return (
    <span className={`inline-flex min-w-10 justify-center rounded-lg px-2 py-1 text-[11px] font-extrabold ${style}`}>
      {score > 0 ? Number(score).toFixed(1) : "—"}
    </span>
  );
}

export function StatusBadge({ status }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-extrabold ${getStatusStyle(status)}`}>
      {formatStatus(status)}
    </span>
  );
}

export function LoadingState({ text = "Loading..." }) {
  return (
    <div className="flex min-h-[160px] flex-col items-center justify-center gap-3">
      <Loader2 className="animate-spin text-[#FF456C]" size={28} />
      <p className={`text-xs font-semibold ${TEXT_MUTED}`}>{text}</p>
    </div>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="flex min-h-[160px] flex-col items-center justify-center px-4 py-8 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF0F3] text-[#FF456C] dark:bg-[#38202B]">
        <FileText size={22} />
      </span>

      <h3 className={`mt-3 text-sm font-extrabold ${TEXT_MAIN}`}>{title}</h3>

      <p className={`mt-1 max-w-sm text-xs leading-5 ${TEXT_MUTED}`}>{description}</p>

      {action}
    </div>
  );
}

export function ErrorBox({ message }) {
  return (
    <div className="rounded-xl bg-[#FFF0F3] p-4 text-xs text-[#C12B4C] dark:bg-[#38202B] dark:text-[#FF9BAF]">
      {message}
    </div>
  );
}

export function MetricCard({ label, value, icon: Icon, color, bg }) {
  return (
    <Panel className="flex items-center gap-3 !p-4">
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${bg}`}
        style={{ color }}
      >
        <Icon size={20} />
      </span>
      <div className="min-w-0">
        <p className="text-xl font-black leading-none">{value}</p>
        <p className={`mt-1 truncate text-[11px] ${TEXT_MUTED}`}>{label}</p>
      </div>
    </Panel>
  );
}

// =====================================================
// ANSWER REVIEW (Listening + Reading)
// =====================================================

