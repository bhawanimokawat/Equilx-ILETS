import { useEffect, useState } from "react";
import { Loader2, MessageCircle, Search, Users, X } from "lucide-react";
import chatService from "../../../services/chat/chatService";
import { getErrorMessage } from "../../../utils/getErrorMessage";

const PAGE_SIZE = 20;

const CONTACT_ROLES = {
  INSTITUTE_STUDENT: { list: "Students", label: "Student" },
  TRAINER: { list: "Trainers", label: "Trainer" },
  INSTITUTE_ADMIN: { list: "Admins", label: "Admin" },
};

const contactName = ({ user }) => user?.profile?.name || user?.email || "Institute member";

export default function NewConversationModal({
  isOpen,
  instituteId,
  onClose,
  onCreateDirect,
  onCreateGroup,
  loading,
}) {
  const [type, setType] = useState("direct");
  const [directRole, setDirectRole] = useState("INSTITUTE_STUDENT");
  const [title, setTitle] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState(null);
  const [recipient, setRecipient] = useState(null);
  const [participants, setParticipants] = useState(() => new Map());
  const [submitError, setSubmitError] = useState("");
  const term = search.trim();
  const role = type === "direct" ? directRole : null;
  const contactListName = role ? CONTACT_ROLES[role].list.toLowerCase() : "contacts";
  const requestKey = JSON.stringify([instituteId, type, role, page, term, retry]);
  const current = result?.key === requestKey ? result : null;
  const members = current?.data?.items ?? [];
  const totalPages = current?.data?.pagination.totalPages ?? 1;
  const selectedCount = type === "direct" ? Number(Boolean(recipient)) : participants.size;

  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const { data } = await chatService.listChatContacts(
          instituteId,
          { type, page, limit: PAGE_SIZE, ...(role && { role }), ...(term && { search: term }) },
          { signal: controller.signal }
        );
        if (!controller.signal.aborted) setResult({ key: requestKey, data });
      } catch (error) {
        if (!controller.signal.aborted) {
          setResult({ key: requestKey, error: getErrorMessage(error, "Could not load contacts.") });
        }
      }
    }, term ? 250 : 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [isOpen, instituteId, type, role, page, term, requestKey]);

  if (!isOpen) return null;

  const choose = (member) => {
    setSubmitError("");
    if (type === "direct") {
      setRecipient(member);
      return;
    }
    setParticipants((currentSelection) => {
      const selected = new Map(currentSelection);
      if (selected.has(member.userId)) selected.delete(member.userId);
      else if (selected.size < 100) selected.set(member.userId, member);
      return selected;
    });
  };

  const submit = async (event) => {
    event.preventDefault();
    if (loading || !selectedCount) return;
    setSubmitError("");

    try {
      if (type === "direct") {
        await onCreateDirect({ recipientUserId: recipient.userId });
      } else {
        await onCreateGroup({ title: title.trim(), participantIds: [...participants.keys()] });
      }
    } catch (error) {
      setSubmitError(getErrorMessage(error, "Could not create the conversation."));
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/55 p-3 sm:p-6">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-conversation-title"
        onSubmit={submit}
        onKeyDown={(event) => {
          if (event.key === "Escape" && !loading) onClose();
        }}
        className="flex max-h-[calc(100dvh-24px)] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] text-[var(--text-primary)] shadow-2xl"
      >
        <header className="flex items-center justify-between border-b border-[var(--border-color)] px-4 py-3.5 sm:px-5">
          <h2 id="new-conversation-title" className="text-base font-bold">New conversation</h2>
          <button type="button" onClick={onClose} disabled={loading} aria-label="Close dialog" className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--surface-bg)]">
            <X size={18} />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
          <div role="group" aria-label="Conversation type" className="grid grid-cols-2 gap-2">
            {[
              { value: "direct", label: "Direct message", icon: MessageCircle },
              { value: "group", label: "Group", icon: Users },
            ].map(({ value, label, icon: Icon }) => (
              <button
                key={value} type="button" disabled={loading} aria-pressed={type === value}
                onClick={() => {
                  setType(value);
                  setPage(1);
                  setSubmitError("");
                }}
                className="flex items-center justify-center gap-2 rounded-lg border border-[var(--border-color)] px-2 py-2 text-sm font-semibold aria-pressed:border-[var(--primary-color)] aria-pressed:bg-[var(--primary-soft)] aria-pressed:text-[var(--primary-color)]"
              >
                <Icon size={16} aria-hidden="true" /> {label}
              </button>
            ))}
          </div>

          {type === "direct" && (
            <div role="group" aria-label="Contact role" className="grid grid-cols-3 gap-1 rounded-lg bg-[var(--surface-bg)] p-1">
              {Object.entries(CONTACT_ROLES).map(([value, { list }]) => (
                <button
                  key={value}
                  type="button"
                  disabled={loading}
                  aria-pressed={directRole === value}
                  onClick={() => {
                    if (directRole === value) return;
                    setDirectRole(value);
                    setPage(1);
                    setRecipient(null);
                    setSubmitError("");
                  }}
                  className="rounded-md px-2 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--primary-color)] aria-pressed:bg-[var(--card-bg)] aria-pressed:text-[var(--primary-color)]"
                >
                  {list}
                </button>
              ))}
            </div>
          )}

          {type === "group" && (
            <label className="block space-y-1 text-sm font-semibold">
              <span>Group name</span>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                minLength={2} maxLength={150} required disabled={loading}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--input-bg)] px-3 py-2 outline-none focus:border-[var(--primary-color)]"
              />
            </label>
          )}

          <label className="flex items-center gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--input-bg)] px-3 py-2.5 focus-within:border-[var(--primary-color)]">
            <Search size={16} className="text-[var(--text-muted)]" aria-hidden="true" />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              maxLength={100}
              disabled={loading}
              autoFocus
              aria-label="Search contacts by name or email"
              placeholder="Search by name or email"
              className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--text-muted)]"
            />
          </label>

          {!current && <p role="status" className="flex items-center gap-2 py-6 text-sm text-[var(--text-secondary)]"><Loader2 size={16} className="animate-spin" /> Loading contacts…</p>}
          {current?.error && (
            <p role="alert" className="py-3 text-sm text-rose-700 dark:text-rose-300">
              {current.error}{" "}
              <button type="button" onClick={() => setRetry((count) => count + 1)} className="font-semibold underline">Retry</button>
            </p>
          )}
          {current?.data && members.length === 0 && (
            <p className="py-6 text-sm text-[var(--text-secondary)]">
              {term ? `No ${contactListName} match this search.` : `No ${contactListName} available.`}
            </p>
          )}

          {members.length > 0 && (
            <ul className="max-h-60 overflow-y-auto rounded-lg border border-[var(--border-color)]">
              {members.map((member) => {
                const checked = type === "direct" ? recipient?.userId === member.userId : participants.has(member.userId);
                const roleLabel = CONTACT_ROLES[member.role]?.label;
                return (
                  <li key={member.userId} className="border-b border-[var(--border-color)] last:border-0">
                    <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-[var(--surface-bg)]">
                      <input
                        type={type === "direct" ? "radio" : "checkbox"}
                        name={type === "direct" ? "recipient" : undefined}
                        checked={checked}
                        onChange={() => choose(member)}
                        disabled={loading || (type === "group" && !checked && participants.size >= 100)}
                        className="accent-[var(--primary-color)]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{contactName(member)}</span>
                        <span className="block truncate text-xs text-[var(--text-secondary)]">{member.user?.email}</span>
                      </span>
                      {type === "group" && roleLabel && (
                        <span className="shrink-0 rounded-full border border-[var(--border-color)] bg-[var(--card-bg)] px-2 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                          {roleLabel}
                        </span>
                      )}
                    </label>
                  </li>
                );
              })}
            </ul>
          )}

          {(page > 1 || totalPages > 1) && (
            <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
              <button type="button" disabled={loading || !current || page <= 1} onClick={() => setPage((value) => value - 1)} className="rounded-md border border-[var(--border-color)] px-3 py-1.5 disabled:opacity-45">Previous</button>
              <span>Page {page}{current?.data && ` of ${totalPages}`}</span>
              <button type="button" disabled={loading || !current || page >= totalPages} onClick={() => setPage((value) => value + 1)} className="rounded-md border border-[var(--border-color)] px-3 py-1.5 disabled:opacity-45">Next</button>
            </div>
          )}

          {submitError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{submitError}</p>}
        </div>

        <footer className="flex items-center justify-between gap-2 border-t border-[var(--border-color)] px-4 py-3 sm:px-5">
          <span className="min-w-0 truncate text-xs text-[var(--text-secondary)]" aria-live="polite">
            {type === "direct" && recipient ? contactName(recipient) : `${selectedCount} selected`}
          </span>
          <button
            type="submit"
            disabled={loading || !selectedCount || (type === "group" && title.trim().length < 2)}
            className="shrink-0 rounded-lg bg-[var(--primary-color)] px-3.5 py-2 text-sm font-semibold text-white disabled:opacity-45"
          >
            {loading ? "Starting…" : "Start conversation"}
          </button>
        </footer>
      </form>
    </div>
  );
}
