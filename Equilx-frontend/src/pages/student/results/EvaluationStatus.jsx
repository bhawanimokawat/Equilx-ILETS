import { Headphones, BookOpen, PenLine, Mic, CheckCircle2, Loader2 } from "lucide-react";
import { TEXT_MAIN, TEXT_MUTED, BORDER, SURFACE } from "./constants.js";
import { formatStatus, getStatusEntries } from "./resultHelpers.js";
import { StatusBadge, LoadingState, EmptyState, ErrorBox } from "./SharedUI.jsx";

export function EvaluationStatus({ status, loading, error, isPolling, visibleSkills }) {
  if (loading) return <LoadingState text="Checking status..." />;
  if (error) return <ErrorBox message={error} />;

  if (!status) {
    return (
      <EmptyState
        title="Status unavailable"
        description="Status information could not be loaded for this attempt."
      />
    );
  }

  const allEntries = getStatusEntries(status);

  // Practice attempts only show the module that was taken.
  const filtered = allEntries.filter(([section]) =>
    visibleSkills.some((skill) => String(section).toUpperCase().includes(skill.toUpperCase()))
  );
  const entries = filtered.length ? filtered : allEntries;

  return (
    <div className="space-y-4">
      <div className={`flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 ${SURFACE}`}>
        <div>
          <p className={`text-[10px] font-extrabold uppercase tracking-wider ${TEXT_MUTED}`}>
            Overall evaluation
          </p>
          <p className={`mt-1 text-lg font-black ${TEXT_MAIN}`}>
            {formatStatus(status?.overallStatus || status?.status || "UNKNOWN")}
          </p>

          {isPolling && (
            <p className="mt-2 flex items-center gap-2 text-[11px] font-semibold text-[#2784FF]">
              <Loader2 size={13} className="animate-spin" />
              Automatically checking every 5 seconds...
            </p>
          )}

          {!isPolling && String(status?.overallStatus || "").toUpperCase() === "COMPLETED" && (
            <p className="mt-2 flex items-center gap-2 text-[11px] font-semibold text-[#00A879]">
              <CheckCircle2 size={13} />
              All applicable evaluations completed.
            </p>
          )}
        </div>

        <StatusBadge status={status?.overallStatus || status?.status} />
      </div>

      {entries.length ? (
        <div className="space-y-2">
          {entries.map(([section, sectionStatus]) => {
            const upper = String(section).toUpperCase();

            const Icon = upper.includes("LISTENING")
              ? Headphones
              : upper.includes("READING")
                ? BookOpen
                : upper.includes("WRITING")
                  ? PenLine
                  : Mic;

            const iconColor = upper.includes("LISTENING")
              ? "text-[#FF456C]"
              : upper.includes("READING")
                ? "text-[#873BFA]"
                : upper.includes("WRITING")
                  ? "text-[#2784FF]"
                  : "text-[#00A879]";

            return (
              <div
                key={section}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${BORDER}`}
              >
                <div className="flex items-center gap-3">
                  <Icon size={18} className={iconColor} />
                  <p className={`text-xs font-extrabold ${TEXT_MAIN}`}>{formatStatus(section)}</p>
                </div>
                <StatusBadge status={sectionStatus} />
              </div>
            );
          })}
        </div>
      ) : (
        <p className={`text-xs leading-5 ${TEXT_MUTED}`}>No section statuses were returned by the server.</p>
      )}
    </div>
  );
}

// =====================================================
// WHICH MODULES TO SHOW
// =====================================================
//
// MOCK test      -> always all 4 modules.
// PRACTICE test  -> only the module the student actually took.

