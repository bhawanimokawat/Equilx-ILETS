import { useEffect, useState } from "react";
import { AlertCircle, LoaderCircle, Plus, RefreshCw, Search, X } from "lucide-react";

import useAuth from "../../context/useAuth";
import assignmentService from "../../services/Trainer/assignmentService";
import { getErrorMessage } from "../../utils/getErrorMessage";
import AssignmentForm, { AssignmentPagination } from "./AssignmentForm";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";

const BORDER = "border-gray-100 dark:border-[#3b3441]";
const PANEL = `rounded-2xl border bg-white shadow-sm dark:bg-[#211e27] ${BORDER}`;
const MUTED = "text-gray-500 dark:text-[#b0a5bd]";
const BUTTON = "rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-45";
const SECONDARY = `border border-gray-200 dark:border-[#3b3441] ${BUTTON}`;
const PRIMARY = `bg-[#FF2454] text-white hover:bg-[#e91d49] ${BUTTON}`;
const INPUT = "rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#FF2454] dark:border-[#3b3441] dark:bg-[#19171e]";
const DATE_FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const STATUS_LABELS = { DRAFT: "Draft", PUBLISHED: "Published", CLOSED: "Closed", CANCELLED: "Cancelled" };
const STATUS_COLOR = {
  DRAFT: "bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100",
  PUBLISHED: "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100",
  CLOSED: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  CANCELLED: "bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-100",
};
const ACTIONS = {
  publish: { label: "Publish", load: assignmentService.publishAssignment, message: "Assignment published." },
  close: { label: "Close", load: assignmentService.closeAssignment, message: "Assignment closed." },
  cancel: { label: "Cancel assignment", load: assignmentService.cancelAssignment, message: "Assignment cancelled." },
  delete: { label: "Delete draft", load: assignmentService.deleteAssignment, message: "Draft deleted." },
};

function formatDate(value) {
  return value ? DATE_FORMAT.format(new Date(value)) : "—";
}

function personName(user) {
  return user?.profile?.name || user?.email || "—";
}

function Loading({ children }) {
  return (
    <p role="status" className={`flex items-center justify-center gap-2 p-6 text-sm ${MUTED}`}>
      <LoaderCircle size={16} aria-hidden="true" className="animate-spin text-[#FF2454]" />
      {children}
    </p>
  );
}

function ErrorMessage({ children }) {
  return (
    <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
      <AlertCircle size={17} aria-hidden="true" className="shrink-0" />
      <p>{children}</p>
    </div>
  );
}

function AssignmentModal({ title, onClose, saving, children }) {
  useEffect(() => {
    const closeOnEscape = (event) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-black/55 p-4 backdrop-blur-sm"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <section role="dialog" aria-modal="true" aria-label={title} className={`max-h-[90dvh] w-full max-w-2xl overflow-y-auto ${PANEL}`}>
        <header className={`sticky top-0 z-10 flex items-start justify-between gap-3 border-b bg-white px-5 py-4 dark:bg-[#211e27] ${BORDER}`}>
          <h2 className="break-words text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} disabled={saving} aria-label="Close dialog" className="shrink-0 rounded-lg p-1.5 hover:bg-gray-100 disabled:opacity-45 dark:hover:bg-[#302b37]">
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div className="space-y-4 p-5 sm:p-6">{children}</div>
      </section>
    </div>
  );
}

function StatusBadge({ status }) {
  return <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_COLOR[status] || ""}`}>{STATUS_LABELS[status] || status}</span>;
}

function AssignmentPeople({ instituteId, assignmentId }) {
  const [section, setSection] = useState("targets");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const key = `${section}:${page}`;
  const current = result?.key === key ? result : null;
  const rows = current?.data?.[section] ?? [];
  const isTargets = section === "targets";

  useEffect(() => {
    const controller = new AbortController();
    const load = section === "targets" ? assignmentService.getAssignmentTargets : assignmentService.getAssignmentSubmissions;
    load(instituteId, assignmentId, { page, limit: 10 }, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setResult({ key, data });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ key, error: getErrorMessage(error, "Could not load this list.") });
      });
    return () => controller.abort();
  }, [instituteId, assignmentId, section, page, key]);

  return (
    <section className={`space-y-3 border-t pt-4 ${BORDER}`}>
      <div role="group" aria-label="Assignment records" className="flex flex-wrap gap-2">
        {[["targets", "Assigned students"], ["submissions", "Submissions"]].map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={section === value}
            onClick={() => {
              setSection(value);
              setPage(1);
            }}
            className={`${SECONDARY} aria-pressed:border-[#FF2454] aria-pressed:text-[#e91d49] dark:aria-pressed:text-rose-300`}
          >
            {label}
          </button>
        ))}
      </div>
      {!current && <Loading>Loading {isTargets ? "students" : "submissions"}…</Loading>}
      {current?.error && <ErrorMessage>{current.error}</ErrorMessage>}
      {current?.data && (
        rows.length ? (
          <div className={`overflow-x-auto rounded-lg border ${BORDER}`}>
            <table className="w-full min-w-[430px] text-left text-sm">
              <thead className="bg-gray-50 dark:bg-[#302b37]">
                <tr>
                  <th scope="col" className="px-3 py-2">Student</th>
                  <th scope="col" className="px-3 py-2">Status</th>
                  <th scope="col" className="px-3 py-2">{isTargets ? "Assigned" : "Submitted"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-[#3b3441]">
                {rows.map((row) => (
                  <tr key={row.id}>
                    <th scope="row" className="break-words px-3 py-2 font-medium">{personName(row.user)}</th>
                    <td className="whitespace-nowrap px-3 py-2 capitalize">{row.status.replaceAll("_", " ").toLowerCase()}</td>
                    <td className={`whitespace-nowrap px-3 py-2 ${MUTED}`}>{formatDate(isTargets ? row.assignedAt : row.completedAt || row.completions?.[0]?.completedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className={`py-3 text-sm ${MUTED}`}>{isTargets ? "No student records yet." : "No submissions yet."}</p>
      )}
      <AssignmentPagination page={page} pagination={current?.data?.pagination} onPageChange={setPage} disabled={!current?.data} />
    </section>
  );
}

function AssignmentDetails({ instituteId, item, saving, onEdit, onAction }) {
  const [result, setResult] = useState(null);
  const assignmentId = item.id;

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    Promise.allSettled([
      assignmentService.getAssignmentDetails(instituteId, assignmentId, { signal, includeTargets: false }),
      assignmentService.getAssignmentProgress(instituteId, assignmentId, { signal }),
    ]).then(([details, progress]) => {
      if (signal.aborted) return;
      if (details.status === "rejected") {
        setResult({ error: getErrorMessage(details.reason, "Could not load this assignment.") });
        return;
      }
      setResult({
        assignment: details.value.data,
        summary: progress.status === "fulfilled" ? progress.value.data.summary : null,
        progressError: progress.status === "rejected" ? getErrorMessage(progress.reason, "Could not load assignment progress.") : null,
      });
    });
    return () => controller.abort();
  }, [instituteId, assignmentId]);

  if (!result) return <Loading>Loading assignment details…</Loading>;
  if (result.error) return <ErrorMessage>{result.error}</ErrorMessage>;

  const { assignment, summary, progressError } = result;
  const isDraft = assignment.status === "DRAFT";
  const actions = isDraft ? ["publish", "delete"] : assignment.status === "PUBLISHED" ? ["close", "cancel"] : [];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StatusBadge status={assignment.status} />
        <p className={`text-sm ${MUTED}`}>Due {assignment.dueAt ? formatDate(assignment.dueAt) : "date unset"}</p>
      </div>
      {assignment.instructions && (
        <section>
          <h3 className="text-sm font-bold">Instructions</h3>
          <p className={`mt-1 whitespace-pre-wrap break-words text-sm ${MUTED}`}>{assignment.instructions}</p>
        </section>
      )}
      <section>
        <h3 className="text-sm font-bold">Tests</h3>
        <ol className={`mt-1 list-inside list-decimal break-words text-sm ${MUTED}`}>
          {assignment.contents.map((content) => (
            <li key={content.id}>{content.testVersion?.test?.title || content.testVersionId}</li>
          ))}
        </ol>
      </section>
      {assignment.batchTargets.length > 0 && (
        <section>
          <h3 className="text-sm font-bold">Batches</h3>
          <p className={`mt-1 break-words text-sm ${MUTED}`}>{assignment.batchTargets.map(({ batch }) => batch.name).join(", ")}</p>
        </section>
      )}
      {!isDraft && summary && (
        <section>
          <h3 className="text-sm font-bold">Completion</h3>
          <progress value={summary.completedStudents} max={Math.max(1, summary.totalStudents)} className="mt-2 h-2 w-full accent-[#FF2454]" />
          <p className={`mt-1 text-sm ${MUTED}`}>{summary.completedStudents} of {summary.totalStudents} students completed</p>
        </section>
      )}
      {progressError && <ErrorMessage>{progressError}</ErrorMessage>}
      <AssignmentPeople instituteId={instituteId} assignmentId={assignmentId} />
      {(isDraft || actions.length > 0) && (
        <div className={`flex flex-wrap gap-2 border-t pt-4 ${BORDER}`}>
          {isDraft && <button type="button" disabled={saving} onClick={() => onEdit(assignment)} className={SECONDARY}>Edit draft</button>}
          {actions.map((key) => (
            <button
              key={key}
              type="button"
              disabled={saving}
              onClick={() => onAction(assignment, key)}
              className={key === "publish" ? PRIMARY : SECONDARY}
            >
              {ACTIONS[key].label}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function AssignmentWorkspace({ instituteId }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");

  const term = search.trim();
  const key = JSON.stringify([term, status, page, pageSize, revision]);
  const current = result?.key === key ? result : null;
  const assignments = current?.data?.assignments ?? [];
  const pagination = current?.data?.pagination;

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const { data } = await assignmentService.getAssignments(instituteId, {
          page,
          limit: pageSize,
          status: status || undefined,
          search: term || undefined,
        }, { signal: controller.signal });
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, data.pagination.totalPages);
        if (page > lastPage) setPage(lastPage);
        else setResult({ key, data });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ key, error: getErrorMessage(error, "Could not load assignments.") });
      }
    }, term ? 250 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [instituteId, page, pageSize, status, term, key]);

  const openDialog = (kind, item) => {
    setActionError("");
    setDialog({ kind, item });
  };

  const closeDialog = () => {
    if (!saving) setDialog(null);
  };

  const runAction = async (action, message, onSaved) => {
    if (saving) return;
    setSaving(true);
    setActionError("");
    setNotice("");
    try {
      await action();
      onSaved?.();
      setDialog(null);
      setNotice(message);
      setRevision((value) => value + 1);
    } catch (error) {
      setActionError(getErrorMessage(error, "Could not save the assignment."));
    } finally {
      setSaving(false);
    }
  };

  const saveAssignment = (payload) => {
    const draft = dialog.kind === "edit" ? dialog.item : null;
    if (draft) {
      return runAction(
        () => assignmentService.updateAssignment(instituteId, draft.id, payload),
        "Draft updated."
      );
    }
    return runAction(
      () => assignmentService.createAssignment(instituteId, payload),
      "Draft created.",
      () => {
        setSearch("");
        setStatus("DRAFT");
        setPage(1);
      }
    );
  };

  const changeStatus = (assignment, key) => {
    const action = ACTIONS[key];
    if (saving || !window.confirm(`${action.label} “${assignment.title}”?`)) return;
    return runAction(() => action.load(instituteId, assignment.id), action.message);
  };

  const dialogTitle = dialog?.kind === "details" ? dialog.item.title : dialog?.kind === "edit" ? "Edit draft" : "New assignment";

  return (
    <>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <h1 className="text-2xl font-bold sm:text-3xl">Assignments</h1>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setRevision((value) => value + 1)} disabled={!current || saving} className={`inline-flex items-center gap-2 ${SECONDARY}`}>
            <RefreshCw size={17} aria-hidden="true" />
            Refresh
          </button>
          <button type="button" onClick={() => openDialog("create")} className={`inline-flex items-center gap-2 ${PRIMARY}`}>
            <Plus size={17} aria-hidden="true" />
            New assignment
          </button>
        </div>
      </div>

      {current?.error && <ErrorMessage>{current.error}</ErrorMessage>}
      {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">{notice}</p>}

      <section aria-label="Assignments list" aria-busy={!current} className={`overflow-hidden ${PANEL}`}>
        <div className={`flex flex-col gap-3 border-b p-4 md:flex-row ${BORDER}`}>
          <label className="relative min-w-0 flex-1">
            <Search size={17} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              aria-label="Search assignments by title"
              placeholder="Search by title"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              maxLength={200}
              className={`w-full pl-9 ${INPUT}`}
            />
          </label>
          <select
            aria-label="Filter assignments by status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className={INPUT}
          >
            <option value="">All statuses</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>

        {!current ? (
          <Loading>Loading assignments…</Loading>
        ) : assignments.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[665px] text-left text-sm">
              <thead className={`bg-gray-50 text-xs uppercase tracking-wide dark:bg-[#302b37] ${MUTED}`}>
                <tr>
                  <th scope="col" className="px-4 py-3.5">Assignment</th>
                  <th scope="col" className="px-4 py-3.5">Status</th>
                  <th scope="col" className="px-4 py-3.5">Due date</th>
                  <th scope="col" className="px-4 py-3.5">Students</th>
                  <th scope="col" className="px-4 py-3.5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-[#3b3441]">
                {assignments.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50/70 dark:hover:bg-[#302b37]">
                    <th scope="row" className="px-4 py-4 font-normal">
                      <span className="block break-words font-semibold">{item.title}</span>
                      <span className={`mt-1 block break-words text-xs ${MUTED}`}>{personName(item.createdBy)}</span>
                    </th>
                    <td className="px-4 py-4"><StatusBadge status={item.status} /></td>
                    <td className={`whitespace-nowrap px-4 py-4 ${MUTED}`}>{formatDate(item.dueAt)}</td>
                    <td className="px-4 py-4">{item.status === "DRAFT" ? "—" : item._count.targets}</td>
                    <td className="px-4 py-4 text-right">
                      <button type="button" onClick={() => openDialog("details", item)} aria-label={`View details for ${item.title}`} className={`whitespace-nowrap text-[#e91d49] hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/30 ${BUTTON}`}>
                        View details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : !current.error && (
          <div className="space-y-2 px-5 py-12 text-center">
            <p className="font-semibold">{status || term ? "No assignments match your filters" : "No assignments yet"}</p>
            {(status || term) && (
              <button type="button" onClick={() => {
                setSearch("");
                setStatus("");
                setPage(1);
              }} className={`text-[#e91d49] dark:text-rose-300 ${BUTTON}`}>
                Clear filters
              </button>
            )}
          </div>
        )}

        {pagination && (
          <div className={`flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm ${BORDER}`}>
            <p className={MUTED}>
              {pagination.total ? `Showing ${(page - 1) * pageSize + 1}–${(page - 1) * pageSize + assignments.length} of ${pagination.total}` : "0 assignments"}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setPage(1);
                }}
                aria-label="Assignments per page"
                className={INPUT}
              >
                {[10, 20, 50].map((size) => <option key={size} value={size}>{size} / page</option>)}
              </select>
              <AssignmentPagination page={page} pagination={pagination} onPageChange={setPage} />
            </div>
          </div>
        )}
      </section>

      {dialog && (
        <AssignmentModal title={dialogTitle} onClose={closeDialog} saving={saving}>
          {actionError && <ErrorMessage>{actionError}</ErrorMessage>}
          {dialog.kind === "details" ? (
            <AssignmentDetails
              key={dialog.item.id}
              instituteId={instituteId}
              item={dialog.item}
              saving={saving}
              onEdit={(assignment) => openDialog("edit", assignment)}
              onAction={changeStatus}
            />
          ) : (
            <AssignmentForm
              instituteId={instituteId}
              draft={dialog.item}
              onSave={saveAssignment}
              onCancel={closeDialog}
              saving={saving}
            />
          )}
        </AssignmentModal>
      )}
    </>
  );
}

export default function Assignments() {
  const { user, memberships } = useAuth();
  const instituteId = memberships.find(({ role, status }) => role === "TRAINER" && status === "ACTIVE")?.instituteId;

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F5F7FF] text-[#10265F] transition-colors duration-300 dark:bg-[#17151B] dark:text-white">
      <Sidebar />
      <div className="min-w-0 lg:ml-[260px]">
        <Navbar />
        <main className="mx-auto max-w-[1600px] space-y-6 p-4 sm:p-6 lg:p-8">
          {instituteId ? (
            <AssignmentWorkspace key={`${user.id}:${instituteId}`} instituteId={instituteId} />
          ) : (
            <p role="status" className={`p-5 text-sm ${PANEL}`}>An active trainer membership is required to view assignments.</p>
          )}
        </main>
      </div>
    </div>
  );
}
