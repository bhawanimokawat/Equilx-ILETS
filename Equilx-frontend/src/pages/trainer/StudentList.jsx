import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowUpRight,
  GraduationCap,
  Layers,
  LoaderCircle,
  RefreshCw,
  Search,
  UserPlus,
  Users,
  X,
} from "lucide-react";

import useAuth from "../../context/useAuth";
import studentManagementService from "../../services/Trainer/studentManagementService";
import { getErrorMessage } from "../../utils/getErrorMessage";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";

const BORDER = "border-gray-100 dark:border-[#3b3441]";
const MUTED = "text-gray-500 dark:text-[#b0a5bd]";
const PANEL = `rounded-2xl border ${BORDER} bg-white shadow-sm dark:bg-[#211e27]`;
const INPUT =
  "w-full rounded-xl border border-gray-200 bg-white px-3.5 py-3 text-sm outline-none " +
  "focus:border-blue-400 dark:border-[#3b3441] dark:bg-[#19171e] dark:text-white";
const BUTTON = "rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-45";
const PRIMARY = `${BUTTON} bg-[#FF2454] text-white hover:bg-[#e91d49]`;
const SECONDARY = `${BUTTON} border ${BORDER} bg-white dark:bg-[#211e27]`;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SEARCH_LIMIT = 100;
const DATE_FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

function studentName(student) {
  return student.name || student.email || "Student";
}

function initials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

function formatDate(value) {
  return value ? DATE_FORMAT.format(new Date(value)) : "—";
}

function StatCard({ label, value, icon: Icon, color }) {
  return (
    <div className={`flex items-center gap-4 p-5 ${PANEL}`}>
      <div className={`grid size-12 shrink-0 place-items-center rounded-xl ${color}`}>
        <Icon size={22} aria-hidden="true" />
      </div>
      <div>
        <p className={`text-sm font-semibold ${MUTED}`}>{label}</p>
        <p className="mt-1 text-2xl font-extrabold">{value}</p>
      </div>
    </div>
  );
}

function Modal({ title, children, onClose, saving }) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section role="dialog" aria-modal="true" aria-label={title} className={`max-h-[90dvh] w-full max-w-lg overflow-y-auto ${PANEL}`}>
        <div className={`sticky top-0 z-10 flex items-center justify-between gap-4 border-b bg-white px-5 py-4 dark:bg-[#211e27] ${BORDER}`}>
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} disabled={saving} aria-label="Close dialog" className="rounded-lg p-2 hover:bg-gray-100 disabled:opacity-45 dark:hover:bg-[#302b37]">
            <X size={19} aria-hidden="true" />
          </button>
        </div>
        <div className="p-5 sm:p-6">{children}</div>
      </section>
    </div>
  );
}

function BatchAssignmentForm({ student, batches, initialBatchId, saving, onSave }) {
  const [batchId, setBatchId] = useState(() =>
    batches.find(({ id }) => id === initialBatchId)?.id || batches[0]?.id || ""
  );
  const [userId, setUserId] = useState(student?.id ?? "");
  const selectedBatch = batches.find(({ id }) => id === batchId);
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!saving && selectedBatch) void onSave(selectedBatch.id, userId.trim());
      }}
    >
      {student ? (
        <p className="font-semibold">{studentName(student)}</p>
      ) : (
        <label className="block space-y-2 text-sm font-semibold">
          <span>Student user ID</span>
          <input
            value={userId}
            onChange={(event) => setUserId(event.target.value)}
            required
            disabled={saving}
            className={INPUT}
          />
          <span className={`block text-xs font-normal ${MUTED}`}>Use the ID of an active student in this institute.</span>
        </label>
      )}
      <label className="block space-y-2 text-sm font-semibold">
        <span>Batch</span>
        <select
          value={selectedBatch?.id || ""}
          onChange={(event) => setBatchId(event.target.value)}
          required
          disabled={saving}
          className={INPUT}
        >
          <option value="">Select a batch</option>
          {batches.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <button type="submit" disabled={saving || !selectedBatch || !userId.trim()} className={`w-full ${PRIMARY}`}>
        {saving ? "Saving…" : "Add to batch"}
      </button>
    </form>
  );
}

function StudentDetails({ student, onAssign, canAssign, onRemove, saving }) {
  const details = [
    ["Email", student.email],
    ["Phone", student.phone],
    ["Joined institute", formatDate(student.joinedAt)],
    ["Student user ID", student.id],
  ];
  return (
    <>
      <h3 className="text-base font-bold">{studentName(student)}</h3>
      <dl className={`my-4 divide-y divide-gray-100 border-y ${BORDER} dark:divide-[#3b3441]`}>
        {details.map(([label, value]) => (
          <div key={label} className="py-2.5">
            <dt className={`text-xs ${MUTED}`}>{label}</dt>
            <dd className="mt-1 break-words text-sm font-medium">{value || "—"}</dd>
          </div>
        ))}
      </dl>
      <h4 className="text-sm font-bold">Batches</h4>
      {student.batches.length ? (
        <ul className="mt-2 space-y-2">
          {student.batches.map((batch) => (
            <li key={batch.id} className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm ${BORDER}`}>
              <span className="min-w-0 break-words">{batch.name}</span>
              <button type="button" onClick={() => onRemove(batch)} disabled={saving} aria-label={`Remove from ${batch.name}`} className="shrink-0 rounded-lg px-2 py-1 font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-45 dark:text-rose-300 dark:hover:bg-rose-950/30">
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={`mt-2 text-sm ${MUTED}`}>Assigned individually</p>
      )}
      {canAssign && (
        <button type="button" onClick={onAssign} disabled={saving} className={`mt-4 ${SECONDARY}`}>
          Assign to batch
        </button>
      )}
    </>
  );
}

function StudentRoster({ instituteId }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const search = (searchParams.get("search") ?? "").slice(0, SEARCH_LIMIT);
  const term = search.trim();
  const [pageState, setPageState] = useState({ term, page: 1 });
  const [pageSize, setPageSize] = useState(10);
  const [batchId, setBatchId] = useState("");
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");

  const page = pageState.term === term ? pageState.page : 1;
  const requestKey = JSON.stringify([term, page, pageSize, batchId, revision]);
  const current = result?.key === requestKey ? result : null;
  const loading = !current;
  const rosterError = current?.error;
  const visibleData = rosterError ? null : current?.data;
  const students = visibleData?.students ?? [];
  const pagination = visibleData?.pagination;
  const pages = Math.max(1, pagination?.totalPages ?? page);
  const batches = result?.data?.batches ?? [];
  const selectedStudent = dialog?.student;
  const availableBatches = selectedStudent
    ? batches.filter(({ id }) => !selectedStudent.batches.some((batch) => batch.id === id))
    : batches;

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await studentManagementService.listStudents(instituteId, {
          page,
          limit: pageSize,
          search: term || undefined,
          batchId: batchId || undefined,
        }, { signal: controller.signal });
        if (controller.signal.aborted) return;

        if (batchId && !data.batches.some(({ id }) => id === batchId)) {
          setBatchId("");
          setPageState({ term, page: 1 });
          return;
        }
        const lastPage = Math.max(1, data.pagination.totalPages);
        if (page > lastPage) {
          setPageState({ term, page: lastPage });
          return;
        }
        setResult({ key: requestKey, data });
      } catch (error) {
        if (!controller.signal.aborted) {
          setResult((previous) => ({
            key: requestKey,
            data: previous?.data,
            error: getErrorMessage(error, "Could not load your students."),
          }));
        }
      }
    }, term ? 250 : 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [instituteId, page, pageSize, term, batchId, requestKey]);

  const changePage = (nextPage) => setPageState({ term, page: nextPage });

  const changeSearch = (value) => {
    const params = new URLSearchParams(searchParams);
    if (value) params.set("search", value);
    else params.delete("search");
    setSearchParams(params, { replace: true });
    setPageState({ term: value.trim(), page: 1 });
  };

  const changeBatch = (nextId) => {
    setBatchId(nextId);
    changePage(1);
  };

  const closeDialog = () => {
    if (saving) return;
    setDialog(null);
    setActionError("");
  };

  const openDialog = (kind, student) => {
    setActionError("");
    setNotice("");
    setDialog({ kind, student });
  };

  const runBatchAction = async (action, message) => {
    if (saving) return;
    setSaving(true);
    setActionError("");
    setNotice("");
    try {
      await action();
      setDialog(null);
      setRevision((value) => value + 1);
      setNotice(message);
    } catch (error) {
      setActionError(getErrorMessage(error, "Could not update the batch."));
    } finally {
      setSaving(false);
    }
  };

  const addToBatch = async (targetBatchId, studentId) => {
    if (!UUID.test(studentId)) {
      setActionError("Enter a valid student user ID.");
      return;
    }
    await runBatchAction(
      () => studentManagementService.addExistingStudent(instituteId, targetBatchId, studentId),
      "Student added to the batch."
    );
  };

  const removeFromBatch = async (batch) => {
    if (saving || !window.confirm(`Remove ${studentName(selectedStudent)} from ${batch.name}?`)) return;
    await runBatchAction(
      () => studentManagementService.removeStudentFromBatch(instituteId, batch.id, selectedStudent.id),
      "Student removed from the batch."
    );
  };

  return (
    <>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <h1 className="text-2xl font-bold sm:text-3xl">Your students</h1>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setRevision((value) => value + 1)} disabled={loading || saving} className={`inline-flex items-center gap-2 ${SECONDARY}`}>
            <RefreshCw size={17} aria-hidden="true" className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
          <button type="button" onClick={() => openDialog("add")} disabled={!batches.length || saving} className={`inline-flex items-center gap-2 ${PRIMARY}`}>
            <UserPlus size={17} aria-hidden="true" />
            Add to batch
          </button>
        </div>
      </div>

      {rosterError && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
          <AlertCircle size={18} aria-hidden="true" className="shrink-0" />
          <p>{rosterError}</p>
        </div>
      )}
      {notice && (
        <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">{notice}</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard label="Assigned students" value={result?.data?.summary.totalStudents ?? (loading ? "…" : "—")} icon={Users} color="bg-blue-50 text-blue-700 dark:bg-[#202b3b] dark:text-blue-300" />
        <StatCard label="Your batches" value={result?.data ? batches.length : (loading ? "…" : "—")} icon={Layers} color="bg-purple-50 text-purple-700 dark:bg-[#30263d] dark:text-purple-300" />
      </div>

      {batches.length > 0 && (
        <section aria-label="Your batches" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {batches.map((batch) => (
            <button
              key={batch.id}
              type="button"
              aria-pressed={batchId === batch.id}
              onClick={() => {
                changeBatch(batch.id);
                document.getElementById("trainer-students")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className={`flex items-start gap-3 p-5 text-left transition hover:-translate-y-0.5 aria-pressed:border-[#FF2454] ${PANEL}`}
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700 dark:bg-[#202b3b] dark:text-blue-300">
                <GraduationCap size={22} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block break-words font-bold">{batch.name}</span>
                <span className={`mt-1 block text-sm ${MUTED}`}>{batch.studentCount} {batch.studentCount === 1 ? "student" : "students"}</span>
              </span>
              <ArrowUpRight size={17} aria-hidden="true" className="shrink-0 text-[#FF2454]" />
            </button>
          ))}
        </section>
      )}

      <section id="trainer-students" aria-labelledby="trainer-students-title" aria-busy={loading} className={`scroll-mt-24 overflow-hidden ${PANEL}`}>
        <div className={`border-b p-5 sm:p-6 ${BORDER}`}>
          <h2 id="trainer-students-title" className="font-bold">Student list</h2>
          <div className="mt-4 flex flex-col gap-3 md:flex-row">
            <label className="relative min-w-0 flex-1">
              <Search size={17} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="search"
                aria-label="Search students"
                placeholder="Search by name, email, phone or user ID"
                value={search}
                onChange={(event) => changeSearch(event.target.value)}
                maxLength={SEARCH_LIMIT}
                className={`${INPUT} pl-10`}
              />
            </label>
            <select value={batchId} onChange={(event) => changeBatch(event.target.value)} aria-label="Filter by batch" className={`${INPUT} md:w-auto md:min-w-44`}>
              <option value="">All assigned students</option>
              {batches.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </div>
        </div>

        {loading ? (
          <div role="status" className={`flex items-center justify-center gap-2 px-5 py-12 text-sm ${MUTED}`}>
            <LoaderCircle size={19} aria-hidden="true" className="animate-spin text-[#FF2454]" />
            Loading students…
          </div>
        ) : students.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className={`bg-gray-50 text-xs uppercase tracking-wide dark:bg-[#302b37] ${MUTED}`}>
                <tr>
                  <th scope="col" className="px-5 py-3.5">Student</th>
                  <th scope="col" className="px-5 py-3.5">Batches</th>
                  <th scope="col" className="px-5 py-3.5">Joined institute</th>
                  <th scope="col" className="px-5 py-3.5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-[#3b3441]">
                {students.map((student) => (
                  <tr key={student.id} className="hover:bg-gray-50/70 dark:hover:bg-[#302b37]">
                    <th scope="row" className="px-5 py-4 font-normal">
                      <div className="flex items-center gap-3">
                        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-blue-50 font-bold text-blue-700 dark:bg-[#202b3b] dark:text-blue-300">
                          {initials(studentName(student))}
                        </span>
                        <span className="min-w-0">
                          <span className="block break-words font-semibold">{studentName(student)}</span>
                          <span className={`mt-0.5 block break-all text-xs ${MUTED}`}>{student.email}</span>
                          {student.phone && <span className={`mt-0.5 block text-xs ${MUTED}`}>{student.phone}</span>}
                        </span>
                      </div>
                    </th>
                    <td className="px-5 py-4">
                      {student.batches.length ? (
                        <div className="flex flex-wrap gap-1.5">
                          {student.batches.map((batch) => (
                            <span key={batch.id} className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 dark:bg-[#202b3b] dark:text-blue-300">{batch.name}</span>
                          ))}
                        </div>
                      ) : (
                        <span className={MUTED}>Assigned individually</span>
                      )}
                    </td>
                    <td className={`whitespace-nowrap px-5 py-4 ${MUTED}`}>{formatDate(student.joinedAt)}</td>
                    <td className="px-5 py-4 text-right">
                      <button type="button" onClick={() => openDialog("details", student)} aria-label={`View details for ${studentName(student)}`} className="whitespace-nowrap rounded-lg px-2 py-1.5 font-semibold text-[#e91d49] hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/30">
                        View details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : !rosterError && (
          <div className="px-5 py-12 text-center">
            <Users size={27} aria-hidden="true" className="mx-auto mb-3 text-gray-400" />
            <p className="font-semibold">{term || batchId ? "No students match your filters" : "No students assigned yet"}</p>
            {(term || batchId) && (
              <button
                type="button"
                onClick={() => {
                  changeSearch("");
                  setBatchId("");
                }}
                className="mt-2 text-sm font-semibold text-[#e91d49] dark:text-rose-300"
              >
                Clear filters
              </button>
            )}
          </div>
        )}

        {pagination && (
          <div className={`flex flex-col gap-3 border-t px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between ${BORDER}`}>
            <p className={MUTED}>
              {pagination.total > 0
                ? `Showing ${(page - 1) * pageSize + 1}–${(page - 1) * pageSize + students.length} of ${pagination.total} students`
                : "0 students"}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  changePage(1);
                }}
                aria-label="Rows per page"
                className={`${INPUT} w-auto py-2`}
              >
                {[10, 20, 50].map((size) => <option key={size} value={size}>{size} / page</option>)}
              </select>
              <button type="button" disabled={page <= 1} onClick={() => changePage(page - 1)} className={SECONDARY}>Previous</button>
              <span className={`text-xs ${MUTED}`}>{page} / {pages}</span>
              <button type="button" disabled={page >= pages} onClick={() => changePage(page + 1)} className={SECONDARY}>Next</button>
            </div>
          </div>
        )}
      </section>

      {dialog && (
        <Modal
          title={dialog.kind === "details" ? "Student details" : "Add student to batch"}
          onClose={closeDialog}
          saving={saving}
        >
          {actionError && <p role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{actionError}</p>}
          {dialog.kind === "details" ? (
            <StudentDetails
              student={selectedStudent}
              canAssign={availableBatches.length > 0}
              onAssign={() => openDialog("assign", selectedStudent)}
              onRemove={removeFromBatch}
              saving={saving}
            />
          ) : (
            <BatchAssignmentForm
              student={selectedStudent}
              batches={availableBatches}
              initialBatchId={batchId}
              saving={saving}
              onSave={addToBatch}
            />
          )}
        </Modal>
      )}
    </>
  );
}

export default function StudentList() {
  const { user, memberships } = useAuth();
  const instituteId = memberships.find(({ role, status }) => role === "TRAINER" && status === "ACTIVE")?.instituteId;

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F5F7FF] text-[#10265F] transition-colors duration-300 dark:bg-[#17151B] dark:text-white">
      <Sidebar />
      <div className="min-w-0 lg:ml-[260px]">
        <Navbar />
        <main className="mx-auto max-w-[1600px] space-y-6 p-4 sm:p-6 lg:p-8">
          {instituteId ? (
            <StudentRoster key={`${user.id}:${instituteId}`} instituteId={instituteId} />
          ) : (
            <p role="status" className={`p-5 text-sm ${PANEL}`}>An active trainer membership is required to view students.</p>
          )}
        </main>
      </div>
    </div>
  );
}
