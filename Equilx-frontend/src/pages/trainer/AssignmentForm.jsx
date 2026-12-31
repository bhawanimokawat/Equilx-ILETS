import { useEffect, useState } from "react";
import { LoaderCircle, X } from "lucide-react";

import assignmentService from "../../services/Trainer/assignmentService";
import { getErrorMessage } from "../../utils/getErrorMessage";

const INPUT = "w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#FF2454] dark:border-[#3b3441] dark:bg-[#19171e]";
const MUTED = "text-gray-500 dark:text-[#b0a5bd]";
const BUTTON = "rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold disabled:opacity-45 dark:border-[#3b3441]";

export function AssignmentPagination({ page, pagination, onPageChange, disabled }) {
  const totalPages = Math.max(1, pagination?.totalPages ?? page);
  if (page === 1 && totalPages === 1) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <button type="button" disabled={disabled || page <= 1} onClick={() => onPageChange(page - 1)} className={BUTTON}>Previous</button>
      <span aria-live="polite" className={MUTED}>{page} / {totalPages}</span>
      <button type="button" disabled={disabled || page >= totalPages} onClick={() => onPageChange(page + 1)} className={BUTTON}>Next</button>
    </div>
  );
}

function localDateInput(value) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function toggleItem(selected, item) {
  const updated = new Map(selected);
  if (updated.has(item.id)) updated.delete(item.id);
  else updated.set(item.id, item.label);
  return updated;
}

function SelectedItems({ selected, onToggle, saving }) {
  if (!selected.size) return null;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {[...selected].map(([id, label]) => (
        <li key={id} className="flex max-w-full items-center gap-1 rounded-lg bg-rose-50 px-2 py-1 text-xs text-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
          <span className="min-w-0 break-words">{label}</span>
          <button type="button" aria-label={`Remove ${label}`} disabled={saving} onClick={() => onToggle({ id, label })} className="shrink-0 rounded p-0.5 hover:bg-rose-100 disabled:opacity-45 dark:hover:bg-rose-900">
            <X size={13} aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}

function Choices({ choices, selected, onToggle, disabled, max }) {
  return (
    <ul className="max-h-52 divide-y divide-gray-100 overflow-y-auto rounded-xl border border-gray-100 dark:divide-[#3b3441] dark:border-[#3b3441]">
      {choices.map(({ id, label, detail }) => (
        <li key={id}>
          <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-gray-50 dark:hover:bg-[#302b37]">
            <input type="checkbox" checked={selected.has(id)} disabled={disabled || (!selected.has(id) && selected.size >= max)} onChange={() => onToggle({ id, label })} className="accent-[#FF2454]" />
            <span className="min-w-0">
              <span className="block break-words text-sm font-medium">{label}</span>
              {detail && <span className={`block break-words text-xs ${MUTED}`}>{detail}</span>}
            </span>
          </label>
        </li>
      ))}
    </ul>
  );
}

function PublishedTests({ selected, onToggle, saving }) {
  const [type, setType] = useState("mock");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const key = `${type}:${page}`;
  const current = result?.key === key ? result : null;
  const tests = (current?.data?.items ?? []).filter(({ publishedVersion }) => publishedVersion?.id);

  useEffect(() => {
    const controller = new AbortController();
    assignmentService.listTests(type, page, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ key, data });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ key, error: getErrorMessage(error, "Could not load published tests.") });
      });
    return () => controller.abort();
  }, [type, page, key]);

  return (
    <fieldset className="space-y-2">
      <legend className="font-semibold">Published tests</legend>
      <label className="block space-y-1 text-sm">
        <span>Test type</span>
        <select value={type} disabled={saving} onChange={(event) => {
          setType(event.target.value);
          setPage(1);
        }} className={INPUT}>
          <option value="mock">Mock tests</option>
          <option value="practice">Practice tests</option>
        </select>
      </label>
      {!current && <p role="status" className={`text-sm ${MUTED}`}>Loading tests…</p>}
      {current?.error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{current.error}</p>}
      {current?.data && (tests.length ? (
        <Choices
          choices={tests.map((test) => ({
            id: test.publishedVersion.id,
            label: test.title,
            detail: test.book?.title,
          }))}
          selected={selected}
          onToggle={onToggle}
          disabled={saving}
          max={20}
        />
      ) : <p className={`text-sm ${MUTED}`}>No published tests in this list.</p>)}
      <AssignmentPagination page={page} pagination={current?.data?.pagination} onPageChange={setPage} disabled={saving || !current?.data} />
      <SelectedItems selected={selected} onToggle={onToggle} saving={saving} />
    </fieldset>
  );
}

function Recipients({ instituteId, mode, onModeChange, batchId, onBatchChange, students, onToggleStudent, saving }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const term = mode === "students" ? search.trim() : "";
  const requestPage = mode === "students" ? page : 1;
  const key = JSON.stringify([requestPage, term]);
  const current = result?.key === key ? result : null;
  const batches = result?.data?.batches ?? [];

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await assignmentService.listRecipients(instituteId, {
          page: requestPage,
          limit: 10,
          search: term || undefined,
        }, { signal: controller.signal });
        if (!controller.signal.aborted) setResult({ key, data });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ key, error: getErrorMessage(error, "Could not load recipients.") });
      }
    }, term ? 250 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [instituteId, requestPage, term, key]);

  return (
    <fieldset className="space-y-2">
      <legend className="font-semibold">Recipients</legend>
      <label className="block space-y-1 text-sm">
        <span>Assign to</span>
        <select value={mode} disabled={saving} onChange={(event) => onModeChange(event.target.value)} className={INPUT}>
          <option value="batch">Batch</option>
          <option value="students">Individual students</option>
        </select>
      </label>
      {mode === "batch" ? (
        <label className="block space-y-1 text-sm">
          <span>Batch</span>
          <select value={batchId} disabled={saving || !batches.length} onChange={(event) => onBatchChange(event.target.value)} className={INPUT}>
            <option value="">{current?.data && !batches.length ? "No assigned batches" : "Choose a batch"}</option>
            {batches.map((batch) => <option value={batch.id} key={batch.id}>{batch.name}</option>)}
          </select>
        </label>
      ) : (
        <input
          type="search"
          aria-label="Search assigned students"
          placeholder="Search by name or email"
          value={search}
          maxLength={100}
          disabled={saving}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          className={INPUT}
        />
      )}
      {!current && <p role="status" className={`text-sm ${MUTED}`}>Loading recipients…</p>}
      {current?.error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{current.error}</p>}
      {mode === "students" && current?.data && (
        current.data.students.length ? (
          <Choices
            choices={current.data.students.map((student) => ({ id: student.id, label: student.name, detail: student.email }))}
            selected={students}
            onToggle={onToggleStudent}
            disabled={saving}
            max={500}
          />
        ) : <p className={`text-sm ${MUTED}`}>{term ? "No students match this search." : "No students assigned yet."}</p>
      )}
      {mode === "students" && (
        <>
          <AssignmentPagination page={page} pagination={current?.data?.pagination} onPageChange={setPage} disabled={saving || !current?.data} />
          <SelectedItems selected={students} onToggle={onToggleStudent} saving={saving} />
        </>
      )}
    </fieldset>
  );
}

export default function AssignmentForm({ instituteId, draft, onSave, onCancel, saving }) {
  const originalDueDate = localDateInput(draft?.dueAt);
  const [title, setTitle] = useState(draft?.title ?? "");
  const [instructions, setInstructions] = useState(draft?.instructions ?? "");
  const [dueDate, setDueDate] = useState(originalDueDate);
  const [mode, setMode] = useState("batch");
  const [batchId, setBatchId] = useState("");
  const [tests, setTests] = useState(() => new Map());
  const [students, setStudents] = useState(() => new Map());
  const hasRecipient = mode === "batch" ? Boolean(batchId) : students.size > 0;
  const canSave = !saving && title.trim().length >= 3 && (draft || (tests.size > 0 && hasRecipient));

  const submit = (event) => {
    event.preventDefault();
    if (!canSave) return;
    const payload = {
      title: title.trim(),
      instructions: instructions.trim() || null,
      dueAt: draft && dueDate === originalDueDate
        ? draft.dueAt
        : dueDate ? new Date(dueDate).toISOString() : null,
    };
    if (!draft) {
      payload.contents = [...tests.keys()].map((testVersionId, index) => ({ testVersionId, position: index + 1 }));
      payload.batchIds = mode === "batch" ? [batchId] : [];
      payload.directUserIds = mode === "students" ? [...students.keys()] : [];
    }
    void onSave(payload);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block space-y-1 text-sm font-semibold">
        <span>Title</span>
        <input value={title} onChange={(event) => setTitle(event.target.value)} minLength={3} maxLength={200} required disabled={saving} autoFocus className={INPUT} />
      </label>
      <label className="block space-y-1 text-sm font-semibold">
        <span>Due date</span>
        <input type="datetime-local" value={dueDate} onChange={(event) => setDueDate(event.target.value)} disabled={saving} className={INPUT} />
      </label>
      <label className="block space-y-1 text-sm font-semibold">
        <span>Instructions</span>
        <textarea value={instructions} onChange={(event) => setInstructions(event.target.value)} rows={3} maxLength={10_000} disabled={saving} className={INPUT} />
      </label>
      {!draft && (
        <>
          <PublishedTests selected={tests} saving={saving} onToggle={(item) => setTests((current) => toggleItem(current, item))} />
          <Recipients
            instituteId={instituteId}
            mode={mode}
            onModeChange={setMode}
            batchId={batchId}
            onBatchChange={setBatchId}
            students={students}
            onToggleStudent={(item) => setStudents((current) => toggleItem(current, item))}
            saving={saving}
          />
        </>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} disabled={saving} className={BUTTON}>Cancel</button>
        <button type="submit" disabled={!canSave} className="inline-flex items-center gap-2 rounded-lg bg-[#FF2454] px-4 py-2 text-sm font-semibold text-white hover:bg-[#e91d49] disabled:opacity-45">
          {saving && <LoaderCircle size={16} aria-hidden="true" className="animate-spin" />}
          {draft ? "Save changes" : "Create draft"}
        </button>
      </div>
    </form>
  );
}
