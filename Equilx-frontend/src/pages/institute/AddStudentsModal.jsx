import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";

import batchService from "../../services/insitute/batchService";
import { getErrorMessage } from "../../utils/getErrorMessage";

const PAGE_SIZE = 20;
const MAX_SELECTION = 500;

function getInitials(value) {
  if (!value) return "NA";

  return value
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default function AddStudentsModal({
  instituteId,
  batchId,
  onClose,
  onAdded,
}) {
  const [result, setResult] = useState(null);
  const [selected, setSelected] = useState(() => new Set());
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [availability, setAvailability] = useState("available");
  const [retryCount, setRetryCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const searchTerm = search.trim();
  const viewingAssigned = availability === "assigned";
  const requestKey = JSON.stringify([instituteId, batchId, page, searchTerm, availability, retryCount]);
  const currentResult = result?.key === requestKey ? result : null;
  const loading = !currentResult;
  const loadError = currentResult?.error;
  const students = currentResult?.data?.students ?? [];
  const totalPages = Math.max(1, currentResult?.data?.pagination.totalPages ?? 1);

  useEffect(() => {
    const controller = new AbortController();
    const timeoutId = setTimeout(async () => {
      try {
        const { data } = await batchService.getEligibleStudents(
          instituteId,
          batchId,
          { page, limit: PAGE_SIZE, availability, ...(searchTerm ? { search: searchTerm } : {}) },
          controller.signal
        );
        if (!controller.signal.aborted) setResult({ key: requestKey, data });
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setResult({ key: requestKey, error: getErrorMessage(requestError) });
        }
      }
    }, searchTerm ? 250 : 0);

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [instituteId, batchId, page, searchTerm, availability, requestKey]);

  const toggle = (userId) => {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(userId)) next.delete(userId);
      else if (next.size < MAX_SELECTION) next.add(userId);
      return next;
    });
  };

  const unselectedOnPage = students.filter(({ userId }) => !selected.has(userId));
  const allVisibleSelected = students.length > 0 && unselectedOnPage.length === 0;
  const canSelectPage = selected.size + unselectedOnPage.length <= MAX_SELECTION;

  const toggleAllVisible = () => {
    setSelected((previous) => {
      const next = new Set(previous);

      if (allVisibleSelected) {
        students.forEach(({ userId }) => next.delete(userId));
      } else if (canSelectPage) {
        unselectedOnPage.forEach(({ userId }) => next.add(userId));
      }

      return next;
    });
  };

  const submit = async () => {
    if (viewingAssigned || submitting || selected.size === 0) return;

    setSubmitting(true);
    setSubmitError("");

    try {
      const { data } = await batchService.addBatchMembers(
        instituteId,
        batchId,
        Array.from(selected)
      );

      onAdded(data);
    } catch (requestError) {
      setSubmitError(getErrorMessage(requestError));
      if (requestError.code === "BATCH_STUDENTS_ALREADY_ASSIGNED") {
        setSelected(new Set());
        setPage(1);
        setRetryCount((count) => count + 1);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-students-title"
        onKeyDown={(event) => {
          if (event.key === "Escape" && !submitting) onClose();
        }}
        className="flex max-h-[85vh] w-full max-w-xl flex-col rounded-2xl bg-white p-4 shadow-2xl sm:p-6 dark:border dark:border-[#3B3441] dark:bg-[#211E27]"
      >
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 id="add-students-title" className="text-xl font-bold text-[#10265F] dark:text-white">
              Add students
            </h2>

            <p className="mt-1 text-sm text-slate-500 dark:text-[#B0A5BD]">
              Add institute students who are available for a batch.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-[#302B36]"
          >
            <X size={20} />
          </button>
        </div>

        <div role="group" aria-label="Student availability" className="mb-3 flex gap-2">
          {[
            { value: "available", label: "Available" },
            { value: "assigned", label: "Assigned" },
          ].map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={availability === value}
              disabled={submitting}
              onClick={() => {
                if (availability !== value) {
                  setAvailability(value);
                  setPage(1);
                }
              }}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-600 aria-pressed:border-rose-200 aria-pressed:bg-rose-50 aria-pressed:text-rose-700 disabled:opacity-50 dark:border-[#3B3441] dark:text-[#B0A5BD] dark:aria-pressed:border-rose-500/30 dark:aria-pressed:bg-rose-500/10 dark:aria-pressed:text-rose-300"
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mb-3 flex h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 dark:border-[#3B3441] dark:bg-[#19171E]">
          <Search size={16} className="text-slate-400" />

          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            aria-label="Search students by name or email"
            maxLength={150}
            disabled={submitting}
            autoFocus
            placeholder="Search by name or email..."
            className="w-full bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400 dark:text-white dark:placeholder:text-[#91899B]"
          />
        </div>

        {(loadError || submitError) && (
          <div role="alert" className="mb-3 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400">
            {loadError || submitError}
            {loadError && (
              <button
                type="button"
                onClick={() => setRetryCount((count) => count + 1)}
                disabled={submitting}
                className="ml-2 font-semibold underline"
              >
                Retry
              </button>
            )}
          </div>
        )}

        {!viewingAssigned && students.length > 0 && (
          <label className="mb-2 flex cursor-pointer items-center gap-3 px-2 text-xs font-semibold text-slate-500 dark:text-[#B0A5BD]">
            <input
              type="checkbox"
              checked={allVisibleSelected}
              onChange={toggleAllVisible}
              disabled={submitting || !canSelectPage}
              className="h-4 w-4 accent-[#FF2454]"
            />
            Select all shown ({students.length})
          </label>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-slate-100 dark:border-[#3B3441]">
          {loading && (
            <p role="status" className="px-4 py-12 text-center text-sm text-slate-500 dark:text-[#B0A5BD]">
              Loading students...
            </p>
          )}

          {!loading && !loadError && students.length === 0 && (
            <p className="px-4 py-12 text-center text-sm text-slate-500 dark:text-[#B0A5BD]">
              {searchTerm
                ? "No students match your search."
                : viewingAssigned
                  ? "No students are assigned to batches yet."
                  : "No students without a batch are available to add."}
            </p>
          )}

          {students.map(({ userId, user }) => {
              const name = user.profile?.name || user.email;
              const checked = !viewingAssigned && selected.has(userId);
              const batchNames = user.batchMemberships?.map(({ batch }) => batch.name).join(", ");

              return (
                <label
                  key={userId}
                  className={`flex items-center gap-3 border-b border-slate-100 px-3 py-3 transition last:border-b-0 dark:border-[#3B3441] ${
                    viewingAssigned
                      ? "cursor-default"
                      : checked
                        ? "cursor-pointer bg-rose-50/60 dark:bg-rose-500/10"
                        : "cursor-pointer hover:bg-slate-50 dark:hover:bg-[#302B36]/60"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(userId)}
                    disabled={viewingAssigned || submitting || (!checked && selected.size >= MAX_SELECTION)}
                    className="h-4 w-4 accent-[#FF2454]"
                  />

                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-purple-100 text-xs font-bold text-purple-600 dark:bg-purple-500/10 dark:text-purple-400">
                    {getInitials(name)}
                  </span>

                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-[#10265F] dark:text-slate-100">
                      {name}
                    </span>

                    <span className="block truncate text-xs text-slate-500 dark:text-[#B0A5BD]">
                      {user.email}
                    </span>

                    {viewingAssigned && (
                      <span className="mt-1 block break-words text-xs font-semibold text-slate-600 dark:text-[#B0A5BD]">
                        {batchNames ? `In ${batchNames}` : "Assigned to a batch"}
                      </span>
                    )}
                  </span>
                </label>
              );
            })}
        </div>

        {(page > 1 || totalPages > 1) && !loadError && (
          <div className="mt-3 flex items-center justify-end gap-2 text-xs text-slate-500 dark:text-[#B0A5BD]">
            <button
              type="button"
              aria-label="Previous student page"
              disabled={page <= 1 || loading || submitting}
              onClick={() => setPage((value) => value - 1)}
              className="rounded-lg border border-slate-200 p-1.5 disabled:opacity-40 dark:border-[#3B3441]"
            >
              <ChevronLeft size={16} />
            </button>
            <span>Page {page}{!loading && ` of ${totalPages}`}</span>
            <button
              type="button"
              aria-label="Next student page"
              disabled={page >= totalPages || loading || submitting}
              onClick={() => setPage((value) => value + 1)}
              className="rounded-lg border border-slate-200 p-1.5 disabled:opacity-40 dark:border-[#3B3441]"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-[#B0A5BD]">
            <span aria-live="polite">
              {selected.size} selected{selected.size === MAX_SELECTION && " (maximum)"}
            </span>
            {selected.size > 0 && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setSelected(new Set());
                  setSubmitError("");
                }}
                className="font-semibold underline disabled:opacity-50"
              >
                Clear selection
              </button>
            )}
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-[#3B3441] dark:text-slate-300 dark:hover:bg-[#302B36]"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={submit}
              disabled={viewingAssigned || submitting || selected.size === 0}
              className="rounded-xl bg-[#FF2454] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? "Adding..."
                : selected.size === 0
                  ? "Add students"
                  : `Add ${selected.size} ${selected.size === 1 ? "student" : "students"}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
