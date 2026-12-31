import { RefreshCw, X, Clock } from "lucide-react";
import { inputClass } from "./constants.js";

export function ModuleModal({
    form,
    setForm,
    onClose,
    onSubmit,
    saving,
    error,
}) {
    const updateField = (field, value) => {
        setForm((previous) => ({
            ...previous,
            [field]: value,
        }));
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-sm">
            <div className="my-auto w-full max-w-xl rounded-2xl bg-white shadow-2xl dark:bg-[#211E27]">
                <div className="flex items-center justify-between border-b border-[#E9EEFA] p-5 dark:border-[#3B3441]">
                    <div>
                        <h3 className="text-lg font-extrabold text-[#10265F] dark:text-white">
                            Create IELTS Module
                        </h3>
                        <p className="mt-1 text-xs text-[#7183A7] dark:text-[#B0A5BD]">
                            Add a section to this test version.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        className="rounded-lg p-2 text-[#7183A7] hover:bg-[#F5F7FF] dark:hover:bg-[#302A36]"
                    >
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={onSubmit} className="space-y-5 p-5">
                    {error && (
                        <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
                            {error}
                        </div>
                    )}

                    <div>
                        <label className="mb-2 block text-sm font-semibold text-[#10265F] dark:text-white">
                            IELTS Section
                        </label>

                        <select
                            value={form.section}
                            onChange={(event) =>
                                updateField("section", event.target.value)
                            }
                            className={inputClass}
                            required
                        >
                            <option value="LISTENING">Listening</option>
                            <option value="READING">Reading</option>
                            <option value="WRITING">Writing</option>
                            <option value="SPEAKING">Speaking</option>
                        </select>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                            <label className="mb-2 block text-sm font-semibold text-[#10265F] dark:text-white">
                                Position
                            </label>

                            <input
                                type="number"
                                min="1"
                                step="1"
                                value={form.position}
                                onChange={(event) =>
                                    updateField("position", event.target.value)
                                }
                                className={inputClass}
                                required
                            />
                            <p className="mt-1 text-xs text-[#8A9ABB]">
                                Display order of this module.
                            </p>
                        </div>

                        <div>
                            <label className="mb-2 block text-sm font-semibold text-[#10265F] dark:text-white">
                                Duration (minutes)
                            </label>

                            <div className="relative">
                                <Clock
                                    size={17}
                                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8A9ABB]"
                                />

                                <input
                                    type="number"
                                    min="1"
                                    step="1"
                                    value={form.durationMinutes}
                                    onChange={(event) =>
                                        updateField("durationMinutes", event.target.value)
                                    }
                                    className={`${inputClass} pl-10`}
                                    required
                                />
                            </div>
                        </div>
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-semibold text-[#10265F] dark:text-white">
                            Instructions
                            <span className="ml-2 font-normal text-[#8A9ABB]">
                                Optional
                            </span>
                        </label>

                        <textarea
                            rows={4}
                            value={form.instructions}
                            onChange={(event) =>
                                updateField("instructions", event.target.value)
                            }
                            placeholder="Enter instructions for this IELTS section..."
                            className={inputClass}
                        />

                        <p className="mt-1 text-xs text-[#8A9ABB]">
                            These instructions will be stored as a JSON object.
                        </p>
                    </div>

                    <div className="flex justify-end gap-3 border-t border-[#E9EEFA] pt-4 dark:border-[#3B3441]">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            className="rounded-xl border border-[#DCE4F5] px-4 py-2.5 text-sm font-semibold text-[#506995] dark:border-[#514052] dark:text-[#B0A5BD]"
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            disabled={saving}
                            className="inline-flex items-center gap-2 rounded-xl bg-[#FF2454] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#E91E4D] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {saving && <RefreshCw size={15} className="animate-spin" />}
                            {saving ? "Creating..." : "Create Module"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

