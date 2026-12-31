import { RefreshCw, Layers3, Plus } from "lucide-react";
import { formatStatus } from "./utils.js";

export function StatusBadge({ status }) {
    const normalized = String(status || "").toUpperCase();

    const styles = {
        DRAFT:
            "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400",
        PUBLISHED:
            "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400",
        IN_REVIEW:
            "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400",
        ARCHIVED:
            "bg-gray-100 text-gray-600 dark:bg-gray-500/10 dark:text-gray-400",
    };

    return (
        <span
            className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${styles[normalized] ||
                "bg-gray-100 text-gray-600 dark:bg-gray-500/10 dark:text-gray-400"
                }`}
        >
            {formatStatus(status)}
        </span>
    );
}

export function EmptyState({ onRefresh, onCreate }) {
    return (
        <div className="rounded-2xl border border-dashed border-[#DCE4F5] bg-white px-6 py-14 text-center dark:border-[#514052] dark:bg-[#211E27]">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F0F3FF] text-[#7183A7] dark:bg-[#302A36] dark:text-[#B0A5BD]">
                <Layers3 size={26} />
            </div>

            <h3 className="mt-4 text-lg font-bold text-[#10265F] dark:text-white">
                No modules found
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#7183A7] dark:text-[#B0A5BD]">
                Start building this IELTS test by creating its first module.
            </p>

            <div className="mt-5 flex flex-wrap justify-center gap-3">
                <button
                    type="button"
                    onClick={onCreate}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#FF2454] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#E91E4D]"
                >
                    <Plus size={16} />
                    Create Module
                </button>

                <button
                    type="button"
                    onClick={onRefresh}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#DCE4F5] px-4 py-2.5 text-sm font-semibold text-[#506995] dark:border-[#514052] dark:text-[#B0A5BD]"
                >
                    <RefreshCw size={15} />
                    Refresh
                </button>
            </div>
        </div>
    );
}

