import { useEffect, useRef, useState } from "react";
import { Ticket, BadgePercent, Receipt, Database, ShieldCheck, Trash2, Plus, Search, RefreshCw, X, CheckCircle2, AlertCircle, Clock3, Filter, IndianRupee } from "lucide-react";
import Sidebar from "./Sidebar.jsx";
import Navbar from "./Navbar.jsx";
import api from "../../services/super-admin/retentionCouponService.js";
import { surfaceClass, headingClass, mutedClass, inputClass, primaryButton, secondaryButton, iconButton } from "./retention-coupons/styles.js";
import { HOLD_SCOPES, TARGET_TYPES, JOB_TYPES, TABS, STATUS_OPTIONS } from "./retention-coupons/constants.js";
import { humanize, count, money, dateLabel, getError } from "./retention-coupons/utils.js";
import { StatusBadge, LoadingState, ErrorState, EmptyState, SummaryCard } from "./retention-coupons/SharedUI.jsx";
import { CouponModal } from "./retention-coupons/CouponModal.jsx";
import { HoldModal } from "./retention-coupons/HoldModal.jsx";
import { DeletionModal } from "./retention-coupons/DeletionModal.jsx";
import { ActionModal } from "./retention-coupons/ActionModal.jsx";
import { DetailsModal } from "./retention-coupons/DetailsModal.jsx";
import { RecordTable } from "./retention-coupons/RecordTable.jsx";
import { MobileRecords } from "./retention-coupons/MobileRecords.jsx";
import { Pagination } from "./retention-coupons/Pagination.jsx";
import { CouponSelector } from "./retention-coupons/CouponSelector.jsx";

// ==================================================
// MAIN RETENTION & COUPONS PAGE
// ==================================================

export default function RetentionCoupons() {
  const [activeTab, setActiveTab] =
    useState("coupons");

  const [refreshKey, setRefreshKey] =
    useState(0);

  const [overviewSnapshot, setOverviewSnapshot] =
    useState(null);

  const [listSnapshot, setListSnapshot] =
    useState(null);

  const [search, setSearch] =
    useState("");

  const [appliedSearch, setAppliedSearch] =
    useState("");

  const [statusFilter, setStatusFilter] =
    useState("");

  const [secondaryFilter, setSecondaryFilter] =
    useState("");

  const [ownerFilter, setOwnerFilter] =
    useState("");

  const [page, setPage] =
    useState(1);

  const [limit, setLimit] =
    useState(20);

  const [selectedCoupon, setSelectedCoupon] =
    useState(null);

  const [modal, setModal] =
    useState(null);

  const [notice, setNotice] =
    useState(null);

  const noticeTimer =
    useRef(null);

  // ================================================
  // NOTIFICATION
  // ================================================

  function notify(message, type = "success") {
    window.clearTimeout(noticeTimer.current);

    setNotice({
      message,
      type,
    });

    noticeTimer.current =
      window.setTimeout(() => {
        setNotice(null);
      }, 6000);
  }

  useEffect(() => {
    return () => {
      window.clearTimeout(
        noticeTimer.current
      );
    };
  }, []);

  // ================================================
  // REFRESH PAGE
  // ================================================

  function refresh() {
    setRefreshKey(
      (previous) => previous + 1
    );
  }

  // ================================================
  // FETCH REAL SUMMARY DATA
  // ================================================

  useEffect(() => {
    let active = true;

    const controller =
      new AbortController();

    async function loadOverview() {
      try {
        const result =
          await api.getRetentionCouponOverview({
            signal: controller.signal,
          });

        if (active) {
          setOverviewSnapshot({
            key: refreshKey,

            data: result,

            error: "",
          });
        }
      } catch (err) {
        if (active) {
          setOverviewSnapshot({
            key: refreshKey,

            data: null,

            error: getError(err),
          });
        }
      }
    }

    loadOverview();

    return () => {
      active = false;

      controller.abort();
    };
  }, [refreshKey]);

  const overviewLoading =
    overviewSnapshot?.key !== refreshKey;

  const overview = overviewLoading
    ? null
    : overviewSnapshot?.data;

  // ================================================
  // SERVER SEARCH
  // ================================================

  useEffect(() => {
    const timer = window.setTimeout(
      () => {
        setAppliedSearch(search.trim());
      },

      350
    );

    return () => {
      window.clearTimeout(timer);
    };
  }, [search]);

  // ================================================
  // LIST REQUEST KEY
  // ================================================

  const couponId =
    selectedCoupon?.id || "";

  const requestKey =
    JSON.stringify({
      activeTab,

      refreshKey,

      page,

      limit,

      appliedSearch,

      statusFilter,

      secondaryFilter,

      ownerFilter,

      couponId,
    });

  const hasSelection =
    activeTab !== "redemptions" ||
    Boolean(couponId);

  const listLoading =
    hasSelection &&
    listSnapshot?.key !== requestKey;

  const listData =
    listLoading || !hasSelection
      ? null
      : listSnapshot?.data;

  const listError =
    listLoading || !hasSelection
      ? ""
      : listSnapshot?.error || "";

  // ================================================
  // FETCH CURRENT TAB RECORDS
  // ================================================

  useEffect(() => {
    if (
      activeTab === "redemptions" &&
      !couponId
    ) {
      return undefined;
    }

    let active = true;

    const controller =
      new AbortController();

    const options = {
      signal: controller.signal,
    };

    const filters = {
      page,

      limit,

      status:
        statusFilter || undefined,
    };

    async function loadRecords() {
      try {
        let result;

        if (activeTab === "coupons") {
          result =
            await api.getCoupons(
              {
                ...filters,

                search:
                  appliedSearch || undefined,

                discountType:
                  secondaryFilter || undefined,

                ownerType:
                  ownerFilter || undefined,
              },

              options
            );
        }

        if (activeTab === "redemptions") {
          result =
            await api.getCouponRedemptions(
              couponId,

              filters,

              options
            );
        }

        if (activeTab === "jobs") {
          result =
            await api.getRetentionJobs(
              {
                ...filters,

                jobType:
                  secondaryFilter || undefined,
              },

              options
            );
        }

        if (activeTab === "holds") {
          result =
            await api.getRetentionHolds(
              {
                ...filters,

                scope:
                  secondaryFilter || undefined,
              },

              options
            );
        }

        if (activeTab === "deletions") {
          result =
            await api.getDeletionRequests(
              {
                ...filters,

                targetType:
                  secondaryFilter || undefined,
              },

              options
            );
        }

        if (
          !Array.isArray(result?.items) ||
          !result?.pagination
        ) {
          throw new Error(
            "Invalid records response."
          );
        }

        if (!active) return;

        if (
          page > 1 &&
          page > result.pagination.totalPages
        ) {
          setPage(
            Math.max(
              1,
              result.pagination.totalPages
            )
          );

          return;
        }

        setListSnapshot({
          key: requestKey,

          data: result,

          error: "",
        });
      } catch (err) {
        if (active) {
          setListSnapshot({
            key: requestKey,

            data: null,

            error: getError(err),
          });
        }
      }
    }

    loadRecords();

    return () => {
      active = false;

      controller.abort();
    };
  }, [
    activeTab,
    page,
    limit,
    appliedSearch,
    statusFilter,
    secondaryFilter,
    ownerFilter,
    couponId,
    requestKey,
  ]);

  // ================================================
  // FILTERS
  // ================================================

  function resetFilters() {
    setSearch("");

    setAppliedSearch("");

    setStatusFilter("");

    setSecondaryFilter("");

    setOwnerFilter("");

    setPage(1);
  }

  function changeTab(tab) {
    setActiveTab(tab);

    resetFilters();
  }

  const secondaryOptions = {
    coupons: [
      "PERCENTAGE",
      "FIXED_AMOUNT",
    ],

    jobs: JOB_TYPES,

    holds: HOLD_SCOPES,

    deletions: TARGET_TYPES,

    redemptions: [],
  }[activeTab];

  const secondaryLabel = {
    coupons: "All Discount Types",

    jobs: "All Job Types",

    holds: "All Scopes",

    deletions: "All Target Types",

    redemptions: "",
  }[activeTab];

  // ================================================
  // MODAL ACTIONS
  // ================================================

  function openDetails(type, row) {
    setModal({
      kind: "details",

      selection: {
        type,
        row,
      },
    });
  }

  function openCouponForm(coupon = null) {
    setModal({
      kind: "coupon",
      coupon,
    });
  }

  function openAction(type, row) {
    setModal({
      kind: "action",

      action: {
        type,
        row,
      },
    });
  }

  function openRedemptions(coupon) {
    setModal(null);

    setSelectedCoupon(coupon);

    changeTab("redemptions");
  }

  function handleSaved(result, message) {
    if (
      result?.id &&
      result.id === selectedCoupon?.id &&
      result.code
    ) {
      setSelectedCoupon(result);
    }

    setModal(null);

    notify(message);

    refresh();
  }

  const rowActions = {
    onDetails: openDetails,

    onEdit: openCouponForm,

    onAction: openAction,

    onRedemptions: openRedemptions,
  };

  // ================================================
  // REAL SUMMARY VALUES
  // ================================================

  const couponSummary =
    overview?.coupons;

  const retentionSummary =
    overview?.retention;

  const cards = [
    {
      title: "Total Coupons",

      value:
        count(couponSummary?.coupons?.total),

      description:
        "All promotional coupon records",

      icon: Ticket,

      color: "blue",
    },

    {
      title: "Active Coupons",

      value:
        count(couponSummary?.coupons?.active),

      description:
        "Currently active and valid coupons",

      icon: BadgePercent,

      color: "green",
    },

    {
      title: "Total Redemptions",

      value:
        count(couponSummary?.redemptions?.total),

      description:
        `${count(couponSummary?.redemptions?.applied)} applied coupon uses`,

      icon: Receipt,

      color: "cyan",
    },

    {
      title: "Retention Jobs",

      value:
        count(retentionSummary?.jobs?.total),

      description:
        `${count(retentionSummary?.jobs?.completed)} completed jobs`,

      icon: Database,

      color: "purple",
    },

    {
      title: "Active Legal Holds",

      value:
        count(retentionSummary?.holds?.active),

      description:
        "Active data preservation holds",

      icon: ShieldCheck,

      color: "orange",
    },

    {
      title: "Deletion Requests",

      value:
        count(retentionSummary?.deletionRequests?.total),

      description:
        `${count(retentionSummary?.deletionRequests?.pending)} pending requests`,

      icon: Trash2,

      color: "pink",
    },
  ];

  const summaryErrors = [
    overviewSnapshot?.error,

    ...Object.values(
      overview?.errors || {}
    ),
  ].filter(Boolean);

  const items =
    listData?.items || [];

  const refreshing =
    overviewLoading || listLoading;

  const activeTabLabel =
    TABS.find(
      (tab) => tab.key === activeTab
    )?.label || "";

  // ================================================
  // CREATE BUTTON
  // ================================================

  function handleCreate() {
    if (activeTab === "holds") {
      setModal({
        kind: "hold",
      });

      return;
    }

    if (activeTab === "deletions") {
      setModal({
        kind: "deletion",
      });

      return;
    }

    openCouponForm();
  }

  const createLabel =
    activeTab === "holds"
      ? "Create Legal Hold"
      : activeTab === "deletions"
        ? "New Deletion Request"
        : "Create Coupon";

  // ================================================
  // RENDER
  // ================================================

  return (
    <div className="retention-coupons min-h-screen min-w-0 overflow-x-hidden bg-[#F5F7FF] text-slate-800 transition-colors dark:bg-[#17151B] dark:text-white">
      {/* DARK MODE COMPATIBILITY */}

      <style>{`
        html.dark .retention-coupons {
          background: #17151B !important;
          color: #fff !important;
        }

        html.dark .retention-coupons .surface {
          background: #211E27 !important;
          border-color: #3B3441;
        }

        html.dark .retention-coupons .surface:hover {
          border-color: rgba(255,36,84,.25);
        }

        html.dark .retention-coupons .ink {
          color: #fff !important;
        }

        html.dark .retention-coupons .muted {
          color: #B0A5BD !important;
        }

        html.dark .retention-coupons input:not([type="checkbox"]),
        html.dark .retention-coupons textarea,
        html.dark .retention-coupons select {
          color: #fff;
          background: #19171E;
          border-color: #3B3441;
        }

        html.dark .retention-coupons input[type="datetime-local"] {
          color-scheme: dark;
        }

        .retention-coupons button {
          cursor: pointer;
        }

        .retention-coupons button:disabled {
          cursor: not-allowed;
        }

        .retention-coupons table {
          border-collapse: collapse;
        }
      `}</style>

      {/* EXISTING SIDEBAR */}

      <Sidebar />

      <div className="min-h-screen min-w-0 md:ml-[260px]">
        {/* EXISTING NAVBAR */}

        <Navbar />

        <main className="mx-auto w-full max-w-[1600px] min-w-0 space-y-5 p-3 sm:space-y-6 sm:p-5 lg:p-8">
          {/* ======================================
              PAGE HEADER
          ====================================== */}

          <header className="flex min-w-0 flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <div className={`mb-2 flex flex-wrap items-center gap-2 text-xs font-medium ${mutedClass}`}>
                <span>Super Admin</span>

                <span>/</span>

                <span className="text-[#FF2454]">
                  Retention & Coupons
                </span>
              </div>

              <h1 className={`break-words text-2xl tracking-tight sm:text-3xl ${headingClass}`}>
                Retention &{" "}

                <span className="text-[#FF2454]">
                  Coupons
                </span>
              </h1>

              <p className={`mt-2 max-w-2xl text-sm leading-6 ${mutedClass}`}>
                Manage promotional offers,
                coupon redemptions and platform
                data retention operations.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={refreshing}
                onClick={refresh}
                className={secondaryButton}
              >
                <RefreshCw
                  size={16}
                  className={
                    refreshing
                      ? "animate-spin"
                      : ""
                  }
                />

                Refresh
              </button>

              <button
                type="button"
                onClick={handleCreate}
                className={primaryButton}
              >
                <Plus size={17} />

                {createLabel}
              </button>
            </div>
          </header>

          {/* ======================================
              SUMMARY ERRORS
          ====================================== */}

          {!overviewLoading &&
            summaryErrors.length > 0 && (
              <ErrorState
                message={summaryErrors.join(" · ")}
                onRetry={refresh}
              />
            )}

          {/* ======================================
              SUMMARY CARDS
          ====================================== */}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3 2xl:grid-cols-6">
            {cards.map((card) => (
              <SummaryCard
                key={card.title}
                {...card}
                loading={overviewLoading}
              />
            ))}
          </div>

          {/* ======================================
              COUPON PERFORMANCE
          ====================================== */}

          <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <div className={`${surfaceClass} p-4 sm:p-5`}>
              <div className="mb-5 flex items-center gap-3">
                <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600 dark:bg-emerald-950/40">
                  <IndianRupee size={21} />
                </div>

                <div>
                  <h2 className={headingClass}>
                    Coupon Performance
                  </h2>

                  <p className={`mt-1 text-xs ${mutedClass}`}>
                    Applied redemption amounts
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[
                  [
                    "Original Amount",

                    couponSummary?.revenue
                      ?.originalAmount,
                  ],
                  [
                    "Total Discount",

                    couponSummary?.revenue
                      ?.totalDiscount,
                  ],
                  [
                    "Final Amount",

                    couponSummary?.revenue
                      ?.finalAmount,
                  ],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className={`${surfaceClass} p-3`}
                  >
                    <p className={`text-[11px] ${mutedClass}`}>
                      {label}
                    </p>

                    <h3 className={`mt-2 break-words text-lg ${headingClass}`}>
                      {overviewLoading
                        ? "..."
                        : money(value)}
                    </h3>
                  </div>
                ))}
              </div>

              <p className={`mt-4 text-[11px] leading-5 ${mutedClass}`}>
                Applied coupon amounts are not
                the same as net platform revenue.
              </p>
            </div>

            {/* RETENTION PERFORMANCE */}

            <div className={`${surfaceClass} p-4 sm:p-5`}>
              <div className="mb-5 flex items-center gap-3">
                <div className="rounded-xl bg-purple-50 p-3 text-purple-600 dark:bg-purple-950/40">
                  <Database size={21} />
                </div>

                <div>
                  <h2 className={headingClass}>
                    Retention Performance
                  </h2>

                  <p className={`mt-1 text-xs ${mutedClass}`}>
                    Recorded retention job results
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  [
                    "Scanned",

                    retentionSummary?.records
                      ?.scanned,
                  ],
                  [
                    "Deleted",

                    retentionSummary?.records
                      ?.deleted,
                  ],
                  [
                    "Skipped",

                    retentionSummary?.records
                      ?.skipped,
                  ],
                  [
                    "Errors",

                    retentionSummary?.records
                      ?.errors,
                  ],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className={`${surfaceClass} p-3`}
                  >
                    <p className={`text-[11px] ${mutedClass}`}>
                      {label}
                    </p>

                    <h3 className={`mt-2 text-lg ${headingClass}`}>
                      {overviewLoading
                        ? "..."
                        : count(value)}
                    </h3>
                  </div>
                ))}
              </div>

              <p className={`mt-4 text-[11px] leading-5 ${mutedClass}`}>
                Counts reflect backend job records,
                including recorded dry-run activity.
              </p>
            </div>
          </section>

          {/* ======================================
              REDEMPTION STATUS SUMMARY
          ====================================== */}

          <section className={`${surfaceClass} p-4 sm:p-5`}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className={headingClass}>
                  Redemption Overview
                </h2>

                <p className={`mt-1 text-xs ${mutedClass}`}>
                  Platform-wide coupon usage status
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  changeTab("redemptions")
                }
                className={secondaryButton}
              >
                <Receipt size={15} />

                View Redemptions
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              {[
                [
                  "Applied",

                  couponSummary?.redemptions
                    ?.applied,

                  "APPLIED",
                ],
                [
                  "Reserved",

                  couponSummary?.redemptions
                    ?.reserved,

                  "RESERVED",
                ],
                [
                  "Cancelled",

                  couponSummary?.redemptions
                    ?.cancelled,

                  "CANCELLED",
                ],
                [
                  "Expired",

                  couponSummary?.redemptions
                    ?.expired,

                  "EXPIRED",
                ],
              ].map(([label, value, status]) => (
                <div
                  key={label}
                  className={`${surfaceClass} p-4`}
                >
                  <StatusBadge status={status} />

                  <p className={`mt-3 text-2xl ${headingClass}`}>
                    {overviewLoading
                      ? "..."
                      : count(value)}
                  </p>

                  <p className={`mt-1 text-xs ${mutedClass}`}>
                    {label} redemptions
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* ======================================
              MAIN MANAGEMENT PANEL
          ====================================== */}

          <section className={`${surfaceClass} overflow-hidden`}>
            {/* TABS */}

            <div className="border-b border-slate-100 p-3 sm:p-4 dark:border-[#3B3441]">
              <div
                role="tablist"
                aria-label="Retention and coupon sections"
                className="flex flex-wrap gap-2"
              >
                {TABS.map((tab) => {
                  const Icon = tab.icon;

                  const selected =
                    activeTab === tab.key;

                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() =>
                        changeTab(tab.key)
                      }
                      className={`
                        group inline-flex
                        items-center gap-2
                        rounded-xl border
                        px-3 py-2.5
                        text-xs font-semibold
                        transition-all duration-300
                        sm:px-4 sm:text-sm
                        ${
                          selected
                            ? "border-[#FF2454]/20 bg-rose-50 text-[#FF2454] dark:bg-rose-950/30"
                            : "border-transparent text-slate-500 hover:bg-rose-50 hover:text-[#FF2454] dark:text-[#B0A5BD] dark:hover:bg-rose-950/20"
                        }
                      `}
                    >
                      <Icon
                        size={17}
                        className="transition-transform duration-300 group-hover:scale-110"
                      />

                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* SECTION HEADER */}

            <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-6">
              <div>
                <h2 className={`text-lg ${headingClass}`}>
                  {activeTabLabel}
                </h2>

                <p className={`mt-1 text-xs leading-5 ${mutedClass}`}>
                  {{
                    coupons:
                      "Create and manage platform promotional discounts.",

                    redemptions:
                      "View redemption history for a selected coupon.",

                    jobs:
                      "Monitor retention job execution and recorded outcomes.",

                    holds:
                      "Manage data preservation and legal retention holds.",

                    deletions:
                      "Review and manage controlled deletion requests.",
                  }[activeTab]}
                </p>
              </div>

              {[
                "coupons",
                "holds",
                "deletions",
              ].includes(activeTab) && (
                <button
                  type="button"
                  onClick={handleCreate}
                  className={secondaryButton}
                >
                  <Plus size={16} />

                  {createLabel}
                </button>
              )}
            </div>

            {/* FILTERS */}

            <div className="space-y-4 border-b border-slate-100 px-4 pb-5 sm:px-6 dark:border-[#3B3441]">
              {activeTab === "redemptions" && (
                <CouponSelector
                  selected={selectedCoupon}
                  refreshKey={refreshKey}
                  onSelect={(coupon) => {
                    setSelectedCoupon(coupon);

                    setPage(1);

                    setStatusFilter("");
                  }}
                />
              )}

              <div className="flex items-center gap-2">
                <Filter
                  size={16}
                  className="text-[#FF2454]"
                />

                <h3 className={`text-xs ${headingClass}`}>
                  Search & Filters
                </h3>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {activeTab === "coupons" && (
                  <div className="relative min-w-0">
                    <Search
                      size={17}
                      className="pointer-events-none absolute left-3 top-3 text-slate-400"
                    />

                    <input
                      value={search}
                      maxLength={100}
                      aria-label="Search coupons"
                      onChange={(event) => {
                        setSearch(
                          event.target.value
                        );

                        setPage(1);
                      }}
                      placeholder="Search coupons..."
                      className={`${inputClass} pl-10`}
                    />
                  </div>
                )}

                <select
                  aria-label="Filter status"
                  value={statusFilter}
                  onChange={(event) => {
                    setStatusFilter(
                      event.target.value
                    );

                    setPage(1);
                  }}
                  className={inputClass}
                >
                  <option value="">
                    All Statuses
                  </option>

                  {STATUS_OPTIONS[activeTab].map(
                    (status) => (
                      <option
                        key={status}
                        value={status}
                      >
                        {humanize(status)}
                      </option>
                    )
                  )}
                </select>

                {secondaryOptions.length > 0 && (
                  <select
                    aria-label="Filter record type"
                    value={secondaryFilter}
                    onChange={(event) => {
                      setSecondaryFilter(
                        event.target.value
                      );

                      setPage(1);
                    }}
                    className={inputClass}
                  >
                    <option value="">
                      {secondaryLabel}
                    </option>

                    {secondaryOptions.map(
                      (value) => (
                        <option
                          key={value}
                          value={value}
                        >
                          {humanize(value)}
                        </option>
                      )
                    )}
                  </select>
                )}

                {activeTab === "coupons" && (
                  <select
                    aria-label="Filter customer type"
                    value={ownerFilter}
                    onChange={(event) => {
                      setOwnerFilter(
                        event.target.value
                      );

                      setPage(1);
                    }}
                    className={inputClass}
                  >
                    <option value="">
                      All Customers
                    </option>

                    <option value="INDIVIDUAL">
                      Individual Students
                    </option>

                    <option value="INSTITUTE">
                      Institutes
                    </option>
                  </select>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className={`text-[11px] ${mutedClass}`}>
                  Filters and pagination are
                  applied by the backend.
                </p>

                <button
                  type="button"
                  onClick={resetFilters}
                  className={secondaryButton}
                >
                  <RefreshCw size={14} />

                  Reset Filters
                </button>
              </div>
            </div>

            {/* DATA CONTENT */}

            {!hasSelection ? (
              <EmptyState
                title="Select a Coupon"
                description="Choose a coupon above to view its actual redemption history."
              />
            ) : listLoading ? (
              <LoadingState />
            ) : listError ? (
              <div className="p-4 sm:p-6">
                <ErrorState
                  message={listError}
                  onRetry={refresh}
                />
              </div>
            ) : items.length === 0 ? (
              <EmptyState
                title={`No ${activeTabLabel.toLowerCase()} found`}
                description="No records match the selected filters."
              />
            ) : (
              <>
                <RecordTable
                  type={activeTab}
                  items={items}
                  actions={rowActions}
                />

                <MobileRecords
                  type={activeTab}
                  items={items}
                  actions={rowActions}
                />
              </>
            )}

            {hasSelection && !listError && (
              <Pagination
                pagination={
                  listData?.pagination
                }
                page={page}
                limit={limit}
                loading={listLoading}
                onPage={setPage}
                onLimit={(value) => {
                  setLimit(value);

                  setPage(1);
                }}
              />
            )}
          </section>

          {/* ======================================
              RETENTION INFORMATION
          ====================================== */}

          <section className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 transition-all duration-300 hover:shadow-[0_6px_20px_rgba(255,36,84,0.08)] dark:border-amber-900/40 dark:bg-amber-950/20">
            <ShieldCheck
              size={22}
              className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-300"
            />

            <div className="min-w-0">
              <h3 className="text-sm font-bold text-amber-800 dark:text-amber-200">
                Data Retention & Compliance
              </h3>

              <p className="mt-2 text-xs leading-6 text-amber-700 dark:text-amber-300">
                Legal holds and deletion requests
                are controlled administrative
                operations. All management actions
                remain subject to backend validation
                and authorization.
              </p>

              <p className="mt-2 text-xs leading-6 text-amber-700 dark:text-amber-300">
                Request approval does not guarantee
                that permanent deletion has occurred.
                Execution and scheduling must be
                verified separately before production use.
              </p>
            </div>
          </section>

          {/* ======================================
              LAST UPDATED
          ====================================== */}

          <div className="flex flex-wrap items-center justify-between gap-3 pb-2">
            <div className={`flex items-center gap-2 text-[11px] ${mutedClass}`}>
              <Clock3 size={14} />

              {overviewLoading
                ? "Updating summary..."
                : overview?.fetchedAt
                  ? `Last fetched: ${dateLabel(overview.fetchedAt)}`
                  : "Summary unavailable"}
            </div>

            <p className={`text-[11px] ${mutedClass}`}>
              Equilx IELTS · Super Admin
            </p>
          </div>
        </main>
      </div>

      {/* ==========================================
          COUPON MODAL
      ========================================== */}

      {modal?.kind === "coupon" && (
        <CouponModal
          key={modal.coupon?.id || "new-coupon"}
          coupon={modal.coupon}
          onClose={() =>
            setModal(null)
          }
          onSaved={handleSaved}
        />
      )}

      {/* ==========================================
          HOLD MODAL
      ========================================== */}

      {modal?.kind === "hold" && (
        <HoldModal
          onClose={() =>
            setModal(null)
          }
          onSaved={handleSaved}
        />
      )}

      {/* ==========================================
          DELETION REQUEST MODAL
      ========================================== */}

      {modal?.kind === "deletion" && (
        <DeletionModal
          onClose={() =>
            setModal(null)
          }
          onSaved={handleSaved}
        />
      )}

      {/* ==========================================
          ACTION MODAL
      ========================================== */}

      {modal?.kind === "action" && (
        <ActionModal
          key={`${modal.action.type}-${modal.action.row.id}`}
          action={modal.action}
          onClose={() =>
            setModal(null)
          }
          onSaved={handleSaved}
        />
      )}

      {/* ==========================================
          DETAILS MODAL
      ========================================== */}

      {modal?.kind === "details" && (
        <DetailsModal
          key={`${modal.selection.type}-${modal.selection.row.id}`}
          selection={modal.selection}
          onClose={() =>
            setModal(null)
          }
          onAction={openAction}
          onEditCoupon={openCouponForm}
          onRedemptions={openRedemptions}
        />
      )}

      {/* ==========================================
          NOTIFICATION
      ========================================== */}

      {notice && (
        <div
          role={
            notice.type === "error"
              ? "alert"
              : "status"
          }
          className="
            surface fixed bottom-4
            left-3 right-3 z-[110]
            mx-auto flex max-w-md
            items-start gap-3 rounded-xl
            border border-slate-200
            bg-white px-4 py-3
            shadow-[0_10px_30px_rgba(255,36,84,0.15)]
            sm:bottom-5 sm:left-auto sm:right-5
            dark:border-[#3B3441]
            dark:bg-[#211E27]
          "
        >
          {notice.type === "error" ? (
            <AlertCircle
              size={20}
              className="shrink-0 text-[#FF2454]"
            />
          ) : (
            <CheckCircle2
              size={20}
              className="shrink-0 text-emerald-600"
            />
          )}

          <span className={`min-w-0 flex-1 break-words text-sm ${headingClass}`}>
            {notice.message}
          </span>

          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() =>
              setNotice(null)
            }
            className={iconButton}
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}