import { useState } from "react";
import toast from "react-hot-toast";
import { Phone, X, LoaderCircle } from "lucide-react";
import { LEAD_STATUSES, STATUS_LABELS } from "./constants.js";
import { getUserName, getDateInputValue } from "./utils.js";

export function LeadModal({
  lead,
  sources,
  assignableUsers,
  currentUserId,
  isTrainer,
  onClose,
  onSave,
}) {
  const [form, setForm] = useState({
    name: lead?.name || "",
    email: lead?.email || "",
    phone: lead?.phone || "",
    interestedIn: lead?.interestedIn || "",
    sourceId: lead?.sourceId || lead?.source?.id || "",
    status: lead?.status || "NEW",
    ownerId:
      lead?.ownerId ||
      (isTrainer ? currentUserId : ""),
    nextFollowUpAt: getDateInputValue(lead?.nextFollowUpAt),
    notes: lead?.notes || "",
  });

  const [saving, setSaving] = useState(false);

  const update = (key, value) => {
    setForm((previous) => ({ ...previous, [key]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.name.trim()) {
      toast.error("Please enter the lead's name.");
      return;
    }

    if (!form.email.trim() && !form.phone.trim()) {
      toast.error("Enter at least an email address or phone number.");
      return;
    }

    setSaving(true);

    try {
      await onSave(form);
    } finally {
      setSaving(false);
    }
  };

  const fieldClass =
    "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-[#10265F] outline-none transition focus:border-[#FF4778] dark:border-[#3B3441] dark:bg-[#19171E] dark:text-white dark:placeholder:text-[#91899B] dark:[color-scheme:dark]";

  const labelClass =
    "text-sm font-semibold text-[#10265F] dark:text-slate-200";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#10265F]/40 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl dark:border dark:border-[#3B3441] dark:bg-[#211E27]">
        <div className="flex items-center justify-between border-b border-slate-100 p-5 dark:border-[#3B3441]">
          <div>
            <h2 className="text-xl font-bold text-[#10265F] dark:text-white">
              {lead ? "Edit Lead" : "Add New Lead"}
            </h2>

            <p className="mt-1 text-sm text-slate-500 dark:text-[#B0A5BD]">
              Enter the prospective student's details.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 dark:text-[#B0A5BD] dark:hover:bg-[#302B36]"
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              Full Name *
              <input
                required
                value={form.name}
                onChange={(event) => update("name", event.target.value)}
                className={fieldClass}
                placeholder="Enter full name"
              />
            </label>

            <label className={labelClass}>
              Email Address
              <input
                type="email"
                value={form.email}
                onChange={(event) => update("email", event.target.value)}
                className={fieldClass}
                placeholder="name@example.com"
              />
            </label>

            <label className={labelClass}>
              Phone Number
              <input
                value={form.phone}
                onChange={(event) => update("phone", event.target.value)}
                className={fieldClass}
                placeholder="+91 XXXXX XXXXX"
              />
            </label>

            <label className={labelClass}>
              Interested In
              <input
                value={form.interestedIn}
                onChange={(event) =>
                  update("interestedIn", event.target.value)
                }
                className={fieldClass}
                placeholder="e.g. IELTS Academic"
              />
            </label>

            <label className={labelClass}>
              Lead Source
              <select
                value={form.sourceId}
                onChange={(event) => update("sourceId", event.target.value)}
                className={fieldClass}
              >
                <option value="">Select source</option>
                {sources
                  .filter((source) => source.isActive)
                  .map((source) => (
                    <option key={source.id} value={source.id}>
                      {source.name}
                    </option>
                  ))}
              </select>
            </label>

            <label className={labelClass}>
              Lead Status
              <select
                value={form.status}
                onChange={(event) => update("status", event.target.value)}
                className={fieldClass}
              >
                {LEAD_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {STATUS_LABELS[status]}
                  </option>
                ))}
              </select>
            </label>

            <label className={labelClass}>
              Next Follow-up
              <input
                type="date"
                value={form.nextFollowUpAt}
                onChange={(event) =>
                  update("nextFollowUpAt", event.target.value)
                }
                className={fieldClass}
              />
            </label>

            <label className={labelClass}>
              Assigned To
              <select
                value={form.ownerId}
                onChange={(event) => update("ownerId", event.target.value)}
                className={fieldClass}
                disabled={isTrainer}
              >
                <option value="">Unassigned</option>
                {assignableUsers.map((user) => (
                  <option key={user.id} value={user.id}>
                    {getUserName(user)} ({user.membershipRole})
                  </option>
                ))}
              </select>
              {isTrainer && (
                <span className="mt-1 block text-xs font-normal text-slate-400">
                  Trainer accounts can manage their own assigned leads.
                </span>
              )}
            </label>

            <label className={`${labelClass} sm:col-span-2`}>
              Notes
              <textarea
                rows={3}
                value={form.notes}
                onChange={(event) => update("notes", event.target.value)}
                className={fieldClass}
                placeholder="Add lead notes..."
              />
            </label>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 dark:border-[#3B3441]">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-[#3B3441] dark:text-slate-300 dark:hover:bg-[#302B36]"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 rounded-xl bg-[#FF2454] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving && <LoaderCircle size={16} className="animate-spin" />}
              {lead ? "Save Changes" : "Add Lead"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

