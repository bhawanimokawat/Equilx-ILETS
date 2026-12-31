import React from "react";
import { X, Loader2 } from "lucide-react";

export function InstituteFormModal({ editingId, setShowModal, handleSaveInstitute, instituteForm, setInstituteForm, actionLoading }) {
  return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="my-auto w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-lg font-bold text-[#10265F]">
                  {editingId ? "Edit Institute" : "Add Institute"}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Enter the institute name and unique URL slug.
                </p>
              </div>

              <button
                onClick={() => setShowModal(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            </div>

            <form
              onSubmit={handleSaveInstitute}
              className="space-y-4 p-5 sm:p-6"
            >
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Institute Name *
                </label>
                <input
                  required
                  minLength={2}
                  maxLength={150}
                  value={instituteForm.name}
                  onChange={(event) =>
                    setInstituteForm((previous) => ({
                      ...previous,
                      name: event.target.value,
                    }))
                  }
                  placeholder="Enter institute name"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#10265F]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Institute Slug *
                </label>
                <input
                  required
                  minLength={2}
                  maxLength={100}
                  value={instituteForm.code}
                  onChange={(event) =>
                    setInstituteForm((previous) => ({
                      ...previous,
                      code: event.target.value
                        .toLowerCase()
                        .replace(/\s+/g, "-"),
                    }))
                  }
                  placeholder="e.g. rit-college"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#10265F]"
                />
                <p className="mt-1 text-xs text-slate-400">
                  Use lowercase letters, numbers and hyphens only.
                </p>
              </div>

              <div className="rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-700">
                Plan, administrator, member count and institute status are
                managed separately. This form updates only the fields
                supported by the organization API.
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  disabled={actionLoading}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={actionLoading}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF2454] px-6 py-3 text-sm font-semibold text-white hover:bg-[#e91d49] disabled:opacity-60"
                >
                  {actionLoading && (
                    <Loader2 size={16} className="animate-spin" />
                  )}
                  {editingId ? "Save Changes" : "Create Institute"}
                </button>
              </div>
            </form>
          </div>
        </div>
  );
}
