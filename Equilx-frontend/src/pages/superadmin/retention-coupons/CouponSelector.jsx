import { useEffect, useState } from "react";
import { Ticket, ChevronLeft, ChevronRight } from "lucide-react";
import api from "../../../services/super-admin/retentionCouponService.js";
import { headingClass, mutedClass, inputClass, iconButton } from "./styles.js";
import { getError } from "./utils.js";

// ==================================================
// COUPON SELECTOR
// ==================================================

export function CouponSelector({
  selected,
  onSelect,
  refreshKey,
}) {
  const [search, setSearch] =
    useState("");

  const [page, setPage] =
    useState(1);

  const [snapshot, setSnapshot] =
    useState(null);

  const requestKey =
    JSON.stringify({
      search,
      page,
      refreshKey,
    });

  const loading =
    snapshot?.key !== requestKey;

  useEffect(() => {
    let active = true;

    const controller =
      new AbortController();

    const timer = window.setTimeout(
      async () => {
        try {
          const result =
            await api.getCoupons(
              {
                page,

                limit: 20,

                search:
                  search.trim() || undefined,
              },

              {
                signal: controller.signal,
              }
            );

          if (
            !Array.isArray(result?.items) ||
            !result?.pagination
          ) {
            throw new Error(
              "Invalid coupon list response."
            );
          }

          if (active) {
            setSnapshot({
              key: requestKey,
              data: result,
              error: "",
            });
          }
        } catch (err) {
          if (active) {
            setSnapshot({
              key: requestKey,
              data: null,
              error: getError(err),
            });
          }
        }
      },

      300
    );

    return () => {
      active = false;

      controller.abort();

      window.clearTimeout(timer);
    };
  }, [search, page, refreshKey, requestKey]);

  const data = loading
    ? null
    : snapshot?.data;

  const error = loading
    ? ""
    : snapshot?.error;

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-[#3B3441] dark:bg-[#19171E]">
      <div className="mb-3 flex items-center gap-2">
        <Ticket
          size={17}
          className="text-[#FF2454]"
        />

        <h3 className={`text-sm ${headingClass}`}>
          Select Coupon
        </h3>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <input
          aria-label="Find coupon"
          maxLength={100}
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder="Find coupon by code or name..."
          className={inputClass}
        />

        <select
          aria-label="Select coupon for redemptions"
          disabled={loading}
          value={selected?.id || ""}
          onChange={(event) => {
            const coupon =
              data?.items?.find(
                (item) =>
                  item.id === event.target.value
              );

            onSelect(coupon || null);
          }}
          className={inputClass}
        >
          <option value="">
            {loading
              ? "Loading coupons..."
              : "Choose a coupon"}
          </option>

          {selected &&
            !data?.items?.some(
              (item) => item.id === selected.id
            ) && (
              <option value={selected.id}>
                {selected.code} — {selected.name}
              </option>
            )}

          {data?.items?.map((coupon) => (
            <option
              key={coupon.id}
              value={coupon.id}
            >
              {coupon.code} — {coupon.name}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p className="mt-2 text-xs text-rose-500">
          {error}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className={`text-[11px] ${mutedClass}`}>
          Coupon-wise redemption history
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous coupon page"
            disabled={loading || page <= 1}
            onClick={() =>
              setPage((old) => old - 1)
            }
            className={iconButton}
          >
            <ChevronLeft size={15} />
          </button>

          <span className={`text-xs ${mutedClass}`}>
            {page}
          </span>

          <button
            type="button"
            aria-label="Next coupon page"
            disabled={
              loading ||
              !data?.pagination?.hasNextPage
            }
            onClick={() =>
              setPage((old) => old + 1)
            }
            className={iconButton}
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
