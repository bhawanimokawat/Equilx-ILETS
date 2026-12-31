import { ChevronLeft, ChevronRight } from "lucide-react";
import { mutedClass, buttonClass } from "./styles.js";
import { numberLabel } from "./formatters.js";

// ==================================================
// PAGINATION
// ==================================================

export function Pagination({
  pagination,
  page,
  limit,
  loading,
  onPage,
  onLimit,
}) {
  return (
    <div className="flex flex-col justify-between gap-4 border-t border-slate-100 p-4 sm:px-6 xl:flex-row xl:items-center dark:border-[#3B3441]">
      <div className="flex flex-wrap items-center gap-3">
        <p className={`text-xs ${mutedClass}`}>
          {loading
            ? "Loading records..."
            : `${numberLabel(
                pagination?.total
              )} matching records`}
        </p>

        <label className={`flex items-center gap-2 text-xs ${mutedClass}`}>
          Rows:

          <select
            value={limit}
            onChange={(event) =>
              onLimit(
                Number(event.target.value)
              )
            }
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-[#3B3441] dark:bg-[#292530] dark:text-white"
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={loading || page <= 1}
          onClick={() =>
            onPage(page - 1)
          }
          className={buttonClass}
        >
          <ChevronLeft size={16} />

          Previous
        </button>

        <span className="rounded-lg bg-rose-50 px-3 py-2.5 text-xs font-semibold text-[#FF2454] dark:bg-rose-950/25">
          {loading
            ? "Loading..."
            : `Page ${
                pagination?.totalPages
                  ? page
                  : 0
              } of ${
                pagination?.totalPages ?? 0
              }`}
        </span>

        <button
          type="button"
          disabled={
            loading ||
            !pagination?.hasNextPage
          }
          onClick={() =>
            onPage(page + 1)
          }
          className={buttonClass}
        >
          Next

          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
