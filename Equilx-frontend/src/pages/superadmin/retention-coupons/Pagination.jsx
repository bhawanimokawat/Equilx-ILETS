import { ChevronLeft, ChevronRight } from "lucide-react";
import { mutedClass, secondaryButton } from "./styles.js";
import { count } from "./utils.js";

// ==================================================
// PAGINATION
// ==================================================

export function Pagination({
  pagination,
  page,
  limit,
  onPage,
  onLimit,
  loading,
}) {
  return (
    <div className="flex flex-col justify-between gap-4 border-t border-slate-100 p-4 sm:p-5 xl:flex-row xl:items-center dark:border-[#3B3441]">
      <div className="flex flex-wrap items-center gap-3">
        <span className={`text-xs ${mutedClass}`}>
          {loading
            ? "Loading records..."
            : `${count(pagination?.total)} matching records`}
        </span>

        <label className={`flex items-center gap-2 text-xs ${mutedClass}`}>
          Rows:

          <select
            value={limit}
            onChange={(event) =>
              onLimit(
                Number(event.target.value)
              )
            }
            className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs dark:border-[#3B3441] dark:bg-[#292530]"
          >
            {[10, 20, 50, 100].map(
              (value) => (
                <option
                  key={value}
                  value={value}
                >
                  {value}
                </option>
              )
            )}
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
          className={secondaryButton}
        >
          <ChevronLeft size={15} />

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
          className={secondaryButton}
        >
          Next

          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}
