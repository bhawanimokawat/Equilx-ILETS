import { useState } from "react";
import { X } from "lucide-react";

export function CreateAssignmentModal({ onClose, onCreate }) {
  const [form, setForm] = useState({
    title: "",
    description: "",
    type: "Practice Test",
    batch: "Batch A",
    trainer: "Aman Sharma",
    dueDate: "",
  });

  const update = (event) => {
    setForm({
      ...form,
      [event.target.name]: event.target.value,
    });
  };

  const submit = (event) => {
    event.preventDefault();

    if (!form.title.trim() || !form.dueDate) return;

    // Creation is intentionally held until real batch IDs and
    // published test-version IDs are available in this form.
    onCreate(form);
  };

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-pink-400 dark:border-[#3B3441] dark:bg-[#19171E] dark:text-white dark:[color-scheme:dark]";

  const labelClass =
    "mb-1.5 block text-sm font-medium text-[#10265F] dark:text-slate-200";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
      <form
        onSubmit={submit}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl dark:border dark:border-[#3B3441] dark:bg-[#211E27]"
      >
        <div className="mb-5 flex items-start justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#10265F] dark:text-white">
              Create Assignment
            </h2>

            <p className="mt-1 text-sm text-slate-500 dark:text-[#B0A5BD]">
              Assign practice work or mock tests to a batch.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#302B36]"
          >
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4">
          <label className="block">
            <span className={labelClass}>Assignment Title</span>

            <input
              name="title"
              required
              value={form.title}
              onChange={update}
              placeholder="Enter assignment title"
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className={labelClass}>Description</span>

            <textarea
              name="description"
              value={form.description}
              onChange={update}
              placeholder="Add instructions or reference material"
              rows={2}
              className={`${inputClass} resize-y`}
            />
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label>
              <span className={labelClass}>Assignment Type</span>

              <select
                name="type"
                value={form.type}
                onChange={update}
                className={inputClass}
              >
                <option>Mock Test</option>
                <option>Practice Test</option>
                <option>Study Material</option>
              </select>
            </label>

            <label>
              <span className={labelClass}>Assign Batch</span>

              <select
                name="batch"
                value={form.batch}
                onChange={update}
                className={inputClass}
              >
                <option>Batch A</option>
                <option>Batch B</option>
                <option>Batch C</option>
                <option>Batch D</option>
              </select>
            </label>
          </div>

          <label className="block">
            <span className={labelClass}>Trainer</span>

            <select
              name="trainer"
              value={form.trainer}
              onChange={update}
              className={inputClass}
            >
              <option>Aman Sharma</option>
              <option>Pooja Gupta</option>
              <option>Rahul Kumar</option>
              <option>Neha Singh</option>
              <option>Tanvi Mehta</option>
            </select>
          </label>

          <label className="block">
            <span className={labelClass}>Due Date</span>

            <input
              type="date"
              name="dueDate"
              required
              value={form.dueDate}
              onChange={update}
              className={inputClass}
            />
          </label>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-[#3B3441] dark:text-slate-300 dark:hover:bg-[#302B36]"
          >
            Cancel
          </button>

          <button
            type="submit"
            className="rounded-xl bg-[#FF2454] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-600"
          >
            Create Assignment
          </button>
        </div>
      </form>
    </div>
  );
}

// ---------------------------------------------------------
// DATE FORMATTER
// ---------------------------------------------------------

