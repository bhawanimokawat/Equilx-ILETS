import { useState } from "react";
import { Upload, X, File } from "lucide-react";
import { categories, fileTypes } from "./data.js";

export function ResourceModal({ resource, onClose, onSave }) {
  const [form, setForm] = useState(
    resource || {
      title: "",
      description: "",
      category: "Writing",
      type: "PDF",
      audience: "All Students",
      status: "Draft",
      url: "",
    }
  );

  const update = (event) => {
    setForm((previous) => ({
      ...previous,
      [event.target.name]: event.target.value,
    }));
  };

  const submit = (event) => {
    event.preventDefault();
    if (!form.title.trim()) return;
    onSave(form);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <form
        onSubmit={submit}
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-100 dark:border-[#3B3441] bg-white dark:bg-[#211E27] p-6 shadow-2xl"
      >
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#10265F] dark:text-[#E8E2EF]">
              {resource ? "Edit Study Resource" : "Add Study Resource"}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-[#B0A5BD]">
              Organize and share learning material with your students.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-2 text-slate-500 dark:text-[#B0A5BD] hover:bg-slate-100 dark:hover:bg-[#302B36]"
          >
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-[#10265F] dark:text-[#E8E2EF]">
              Resource Title
            </span>
            <input
              name="title"
              required
              value={form.title}
              onChange={update}
              placeholder="Enter resource title"
              className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#3B3441] bg-white dark:bg-[#19171E] px-3 text-sm text-slate-800 dark:text-[#E8E2EF] outline-none focus:border-pink-400"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-[#10265F] dark:text-[#E8E2EF]">
              Description
            </span>
            <textarea
              name="description"
              value={form.description}
              onChange={update}
              rows={3}
              placeholder="Describe this resource"
              className="w-full rounded-xl border border-slate-200 dark:border-[#3B3441] bg-white dark:bg-[#19171E] p-3 text-sm text-slate-800 dark:text-[#E8E2EF] outline-none focus:border-pink-400"
            />
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label>
              <span className="mb-1.5 block text-sm font-medium text-[#10265F] dark:text-[#E8E2EF]">
                Category
              </span>
              <select
                name="category"
                value={form.category}
                onChange={update}
                className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#3B3441] bg-white dark:bg-[#19171E] px-3 text-sm text-slate-800 dark:text-[#E8E2EF]"
              >
                {categories.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </select>
            </label>

            <label>
              <span className="mb-1.5 block text-sm font-medium text-[#10265F] dark:text-[#E8E2EF]">
                Resource Type
              </span>
              <select
                name="type"
                value={form.type}
                onChange={update}
                className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#3B3441] bg-white dark:bg-[#19171E] px-3 text-sm text-slate-800 dark:text-[#E8E2EF]"
              >
                {fileTypes.map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-[#10265F] dark:text-[#E8E2EF]">
              Resource URL (optional)
            </span>
            <input
              type="url"
              name="url"
              value={form.url || ""}
              onChange={update}
              placeholder="https://example.com/resource"
              className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#3B3441] bg-white dark:bg-[#19171E] px-3 text-sm text-slate-800 dark:text-[#E8E2EF] outline-none focus:border-pink-400"
            />
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label>
              <span className="mb-1.5 block text-sm font-medium text-[#10265F] dark:text-[#E8E2EF]">
                Visible To
              </span>
              <select
                name="audience"
                value={form.audience}
                onChange={update}
                className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#3B3441] bg-white dark:bg-[#19171E] px-3 text-sm text-slate-800 dark:text-[#E8E2EF]"
              >
                <option>All Students</option>
                <option>Batch A</option>
                <option>Batch B</option>
                <option>Batch C</option>
              </select>
            </label>

            <label>
              <span className="mb-1.5 block text-sm font-medium text-[#10265F] dark:text-[#E8E2EF]">
                Publication Status
              </span>
              <select
                name="status"
                value={form.status}
                onChange={update}
                className="h-11 w-full rounded-xl border border-slate-200 dark:border-[#3B3441] bg-white dark:bg-[#19171E] px-3 text-sm text-slate-800 dark:text-[#E8E2EF]"
              >
                <option>Draft</option>
                <option>Published</option>
              </select>
            </label>
          </div>

          <div className="rounded-xl border border-dashed border-slate-200 dark:border-[#3B3441] bg-slate-50 dark:bg-[#19171E] p-4">
            <div className="flex items-center gap-3">
              <Upload size={20} className="text-[#FF2454]" />
              <div>
                <p className="text-sm font-semibold text-[#10265F] dark:text-[#E8E2EF]">
                  File upload integration
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-[#B0A5BD]">
                  This demo form stores resource details only. Actual file upload requires storage integration.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 dark:border-[#3B3441] px-4 py-2.5 text-sm font-semibold text-slate-600 dark:text-[#B0A5BD] hover:bg-slate-50 dark:hover:bg-[#302B36]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-[#FF2454] px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-600"
          >
            {resource ? "Save Changes" : "Add Resource"}
          </button>
        </div>
      </form>
    </div>
  );
}

