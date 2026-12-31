import { Search, Bookmark, AlertCircle, RefreshCw } from "lucide-react";

export function Panel({ children, className = "" }) {
  return (
    <section
      className={`rounded-2xl border border-[#E7ECF6] bg-white p-4 shadow-[0_3px_14px_rgba(16,38,95,0.035)] dark:border-[#49333D] dark:bg-[#211e27] sm:p-5 ${className}`}
    >
      {children}
    </section>
  );
}

export function LoadingCard() {
  return (
    <div className="animate-pulse overflow-hidden rounded-2xl border border-[#E7ECF6] bg-white dark:border-[#49333D] dark:bg-[#211e27]">
      <div className="h-40 bg-[#EEF1F8] dark:bg-[#30232B]" />
      <div className="space-y-3 p-4">
        <div className="h-3 w-1/3 rounded bg-[#EEF1F8] dark:bg-[#30232B]" />
        <div className="h-4 w-4/5 rounded bg-[#EEF1F8] dark:bg-[#30232B]" />
        <div className="h-3 w-full rounded bg-[#EEF1F8] dark:bg-[#30232B]" />
        <div className="h-9 w-full rounded-xl bg-[#EEF1F8] dark:bg-[#30232B]" />
      </div>
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#F3B7C3] bg-white px-5 py-12 text-center dark:border-[#71404D] dark:bg-[#211e27]">
      <AlertCircle
        size={32}
        className="mx-auto text-[#FF456C]"
      />

      <h3 className="mt-3 text-base font-extrabold">
        Unable to load resources
      </h3>

      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#71809D] dark:text-[#AFA2AE]">
        {message}
      </p>

      <button
        type="button"
        onClick={onRetry}
        className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#FF456C] px-5 py-3 text-xs font-bold text-white transition hover:bg-[#E81745]"
      >
        <RefreshCw size={15} />
        Try again
      </button>
    </div>
  );
}

export function EmptyState({
  onReset,
  savedOnly = false,
  hasFilters = false,
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[#DCE4F3] bg-white px-5 py-14 text-center dark:border-[#49333D] dark:bg-[#211e27]">
      {savedOnly ? (
        <Bookmark
          size={30}
          className="mx-auto text-[#8A9ABB]"
        />
      ) : (
        <Search
          size={30}
          className="mx-auto text-[#8A9ABB]"
        />
      )}

      <h3 className="mt-3 text-base font-extrabold">
        {savedOnly
          ? "No saved resources found"
          : "No resources found"}
      </h3>

      <p className="mt-2 text-sm text-[#71809D] dark:text-[#AFA2AE]">
        {savedOnly
          ? "Save a study resource to find it here later."
          : hasFilters
            ? "Try another search or category."
            : "No published study materials are available yet."}
      </p>

      <button
        type="button"
        onClick={onReset}
        className="mt-4 rounded-xl bg-[#FF456C] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#E81745]"
      >
        {savedOnly ? "Browse resources" : "Reset filters"}
      </button>
    </div>
  );
}

