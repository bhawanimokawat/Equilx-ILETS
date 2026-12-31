import { useState } from "react";
import { X } from "lucide-react";
import { getTrainerName } from "./utils.js";

export function CreateBatchModal({
  onClose,
  onCreate,
  trainers,
  submitting,
}) {
  const [form, setForm] = useState({
    name: "",
    trainerId: "",
  });

  const update = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const submit = async (event) => {
    event.preventDefault();

    if (form.name.trim().length < 2) return;

    await onCreate({
      name: form.name.trim(),
      trainerId: form.trainerId || null,
    });
  };

  const inputClass =
    "h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none transition focus:border-pink-400 dark:border-[#3B3441] dark:bg-[#19171E] dark:text-white";

  const labelClass =
    "mb-1.5 block text-sm font-medium text-[#10265F] dark:text-slate-200";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
      <form
        onSubmit={submit}
        className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl dark:border dark:border-[#3B3441] dark:bg-[#211E27]"
      >
        <div className="mb-5 flex items-start justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#10265F] dark:text-white">
              Create New Batch
            </h2>

            <p className="mt-1 text-sm text-slate-500 dark:text-[#B0A5BD]">
              Create a batch and optionally assign an active trainer.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            disabled={submitting}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-[#302B36]"
          >
            <X size={20} />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="sm:col-span-2">
            <span className={labelClass}>Batch Name</span>

            <input
              name="name"
              required
              minLength={2}
              maxLength={150}
              value={form.name}
              onChange={update}
              placeholder="e.g. IELTS Foundation Batch"
              className={inputClass}
            />
          </label>

          <label className="sm:col-span-2">
            <span className={labelClass}>Assign Trainer</span>

            <select
              name="trainerId"
              value={form.trainerId}
              onChange={update}
              className={inputClass}
            >
              <option value="">No trainer assigned</option>

              {trainers.map((trainer) => (
                <option key={trainer.userId} value={trainer.userId}>
                  {getTrainerName(trainer)}
                </option>
              ))}
            </select>

            {trainers.length === 0 && (
              <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">
                No active trainers were found in this institute.
              </p>
            )}
          </label>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-[#3B3441] dark:text-slate-300 dark:hover:bg-[#302B36]"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={submitting || form.name.trim().length < 2}
            className="rounded-xl bg-[#FF2454] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Creating..." : "Create Batch"}
          </button>
        </div>
      </form>
    </div>
  );
}

