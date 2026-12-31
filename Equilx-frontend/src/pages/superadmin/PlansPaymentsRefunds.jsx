import { CreditCard, Search, Plus, Download, Pencil, X, CheckCircle2, Clock3, AlertCircle, RefreshCw, Receipt, ShieldCheck, Ban, Filter } from "lucide-react";
import Sidebar from "./Sidebar.jsx";
import Navbar from "./Navbar.jsx";
import { TABS } from "./billing/constants.js";
import { surfaceClass, headingClass, mutedClass, inputClass, buttonClass, primaryButton, iconButton } from "./billing/styles.js";
import { money, numberLabel, humanize } from "./billing/formatters.js";
import { StatusPill, LoadingState, ErrorState, EmptyState, SummaryCard } from "./billing/SharedUI.jsx";
import { PlanCard } from "./billing/PlanCard.jsx";
import { PlanModal } from "./billing/PlanModal.jsx";
import { RecordDetailsModal } from "./billing/RecordDetailsModal.jsx";
import { RefundModal } from "./billing/RefundModal.jsx";
import { RecordTable } from "./billing/RecordTable.jsx";
import { MobileRecords } from "./billing/MobileRecords.jsx";
import { Pagination } from "./billing/Pagination.jsx";
import { useBillingManagement } from "./billing/useBillingManagement.js";

// ==================================================
// MAIN PAGE
// ==================================================

export default function PlansPaymentsRefunds() {
  const {
    activeTab,
    plans,
    loadingPlans,
    planError,
    loadingOverview,
    overviewError,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    ownerFilter,
    setOwnerFilter,
    planFilter,
    setPlanFilter,
    documentFilter,
    setDocumentFilter,
    page,
    setPage,
    limit,
    setLimit,
    saving,
    notice,
    setNotice,
    showPlanModal,
    setShowPlanModal,
    editingPlan,
    planForm,
    setPlanForm,
    selectedDetails,
    setSelectedDetails,
    refundTarget,
    setRefundTarget,
    downloadingId,
    loadingRecords,
    records,
    recordError,
    refreshAll,
    resetFilters,
    changeTab,
    filteredPlans,
    items,
    statusOptions,
    openCreatePlan,
    openEditPlan,
    savePlan,
    togglePlanStatus,
    openDetails,
    openRefund,
    submitRefund,
    handleRefundSuccess,
    handleDownload,
    handleExport,
    paymentSummary,
    refundSummary,
    invoiceSummary,
    summaryCards,
    refreshing
  } = useBillingManagement();

  // ==================================================
  // MAIN RENDER
  // ==================================================

  return (
    <div className="plans-payments-refunds min-h-screen min-w-0 overflow-x-hidden bg-[#F5F7FF] text-[#172554] transition-colors dark:bg-[#17151B] dark:text-white">
      {/* DARK MODE COMPATIBILITY */}

      <style>{`
        html.dark .plans-payments-refunds {
          background-color: #17151B !important;
          color: #fff !important;
        }

        html.dark .plans-payments-refunds .surface {
          background-color: #211E27 !important;
          border-color: #3B3441;
        }

        html.dark .plans-payments-refunds .surface:hover {
          border-color: rgba(255,36,84,.25);
        }

        html.dark .plans-payments-refunds .ink {
          color: #fff !important;
        }

        html.dark .plans-payments-refunds .muted {
          color: #B0A5BD !important;
        }

        html.dark .plans-payments-refunds input,
        html.dark .plans-payments-refunds select,
        html.dark .plans-payments-refunds textarea {
          background: #19171E;
          color: #fff;
          border-color: #3B3441;
        }

        .plans-payments-refunds table {
          border-collapse: collapse;
        }

        .plans-payments-refunds button {
          cursor: pointer;
        }

        .plans-payments-refunds button:disabled {
          cursor: not-allowed;
        }
      `}</style>

      {/* SIDEBAR */}

      <Sidebar />

      {/* MAIN LAYOUT */}

      <div className="min-h-screen min-w-0 md:ml-[260px]">
        <Navbar />

        <main className="mx-auto w-full max-w-[1600px] min-w-0 space-y-5 p-3 sm:space-y-6 sm:p-5 lg:p-8">
          {/* PAGE HEADER */}

          <header className="flex min-w-0 flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <div className={`mb-2 flex flex-wrap items-center gap-2 text-xs font-medium ${mutedClass}`}>
                <span>Super Admin</span>

                <span>/</span>

                <span className="text-[#FF2454]">
                  Plans & Payments
                </span>
              </div>

              <h1 className={`break-words text-2xl tracking-tight sm:text-3xl ${headingClass}`}>
                Plans, Payments &{" "}
                <span className="text-[#FF2454]">
                  Refunds
                </span>
              </h1>

              <p className={`mt-2 max-w-2xl text-sm leading-6 ${mutedClass}`}>
                Manage subscription plans,
                monitor platform transactions,
                submit refund requests and
                download invoices.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={refreshing}
                onClick={refreshAll}
                className={buttonClass}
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
                disabled={
                  activeTab === "Plans"
                    ? saving
                    : loadingRecords ||
                      Boolean(recordError)
                }
                onClick={
                  activeTab === "Plans"
                    ? openCreatePlan
                    : handleExport
                }
                className={primaryButton}
              >
                {activeTab === "Plans" ? (
                  <Plus size={18} />
                ) : (
                  <Download size={17} />
                )}

                {activeTab === "Plans"
                  ? "Create New Plan"
                  : "Export Current Page"}
              </button>
            </div>
          </header>

          {/* OVERVIEW ERRORS */}

          {!loadingOverview &&
            overviewError && (
              <ErrorState
                message={overviewError}
                onRetry={refreshAll}
              />
            )}

          {/* SUMMARY CARDS */}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
            {summaryCards.map((card) => (
              <SummaryCard
                key={card.title}
                {...card}
                loading={loadingOverview}
              />
            ))}
          </div>

          {/* SUBSCRIPTION PLAN CARDS */}

          <section className={`${surfaceClass} p-4 sm:p-6`}>
            <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className={headingClass}>
                  Subscription Plans
                </h2>

                <p className={`mt-1 text-xs leading-5 ${mutedClass}`}>
                  Configure plan pricing and
                  availability. Pricing edits
                  create a new plan version.
                </p>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={openCreatePlan}
                className={`${buttonClass} w-full sm:w-auto`}
              >
                <Plus size={16} />

                Add Plan
              </button>
            </div>

            {loadingPlans ? (
              <LoadingState label="Loading subscription plans..." />
            ) : planError ? (
              <ErrorState
                message={planError}
                onRetry={refreshAll}
              />
            ) : plans.length === 0 ? (
              <EmptyState
                title="No subscription plans"
                description="No plans were returned by the API."
              />
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
                {plans.map((plan) => (
                  <PlanCard
                    key={plan.id}
                    plan={plan}
                    saving={saving}
                    onEdit={openEditPlan}
                    onToggle={togglePlanStatus}
                  />
                ))}
              </div>
            )}
          </section>

          {/* ADDITIONAL BILLING STATISTICS */}

          <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              title="Total Payment Orders"
              value={numberLabel(
                paymentSummary?.totalPayments
              )}
              label="All statuses"
              description="All recorded platform payments."
              icon={CreditCard}
              color="purple"
              loading={loadingOverview}
            />

            <SummaryCard
              title="Failed Payments"
              value={numberLabel(
                paymentSummary?.failedPayments
              )}
              label="Payment failures"
              description={
                paymentSummary
                  ? `${paymentSummary.expiredPayments} expired orders separately`
                  : "Payment summary unavailable."
              }
              icon={AlertCircle}
              color="pink"
              loading={loadingOverview}
            />

            <SummaryCard
              title="Total Invoices"
              value={numberLabel(
                invoiceSummary?.totalInvoices
              )}
              label="Billing documents"
              description={
                invoiceSummary
                  ? `${invoiceSummary.issuedInvoices} issued · ${invoiceSummary.voidInvoices} void`
                  : "Invoice summary unavailable."
              }
              icon={Receipt}
              color="blue"
              loading={loadingOverview}
            />

            <SummaryCard
              title="Pending Refunds"
              value={numberLabel(
                refundSummary?.pendingRefunds
              )}
              label="Refund requests"
              description="Awaiting refund confirmation."
              icon={Clock3}
              color="orange"
              loading={loadingOverview}
            />
          </section>

          {/* MAIN RECORDS PANEL */}

          <section className={`${surfaceClass} overflow-hidden`}>
            {/* TABS */}

            <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:px-6 dark:border-[#3B3441]">
              <div
                role="tablist"
                aria-label="Billing sections"
                className="flex flex-wrap gap-2"
              >
                {TABS.map((tab) => {
                  const Icon =
                    tab.icon;

                  const selected =
                    activeTab === tab.name;

                  return (
                    <button
                      key={tab.name}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() =>
                        changeTab(tab.name)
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
                        size={16}
                        className="transition-transform duration-300 group-hover:scale-110"
                      />

                      {tab.name}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={
                  activeTab === "Plans"
                    ? loadingPlans ||
                      Boolean(planError)
                    : loadingRecords ||
                      Boolean(recordError)
                }
                onClick={handleExport}
                className={buttonClass}
              >
                <Download size={15} />

                {activeTab === "Plans"
                  ? "Export Plans"
                  : "Export Page"}
              </button>
            </div>

            {/* FILTERS */}

            <div className="border-b border-slate-100 p-4 sm:p-6 dark:border-[#3B3441]">
              <div className="mb-4 flex items-center gap-2">
                <Filter
                  size={17}
                  className="text-[#FF2454]"
                />

                <h3 className={`text-sm ${headingClass}`}>
                  Search & Filters
                </h3>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <div className="relative min-w-0">
                  <Search
                    size={17}
                    className="pointer-events-none absolute left-3 top-3.5 text-slate-400"
                  />

                  <input
                    value={search}
                    aria-label={`Search ${activeTab}`}
                    onChange={(event) => {
                      setSearch(
                        event.target.value
                      );

                      setPage(1);
                    }}
                    placeholder={`Search ${activeTab.toLowerCase()}...`}
                    maxLength={200}
                    className={`${inputClass} pl-10`}
                  />
                </div>

                <select
                  aria-label="Filter by status"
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

                  {statusOptions.map(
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

                <select
                  aria-label="Filter by owner type"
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

                {activeTab === "Payments" && (
                  <select
                    aria-label="Filter by plan"
                    value={planFilter}
                    onChange={(event) => {
                      setPlanFilter(
                        event.target.value
                      );

                      setPage(1);
                    }}
                    className={inputClass}
                  >
                    <option value="">
                      All Plans
                    </option>

                    {plans.map((plan) => (
                      <option
                        key={plan.id}
                        value={plan.id}
                      >
                        {plan.name}
                      </option>
                    ))}
                  </select>
                )}

                {activeTab === "Invoices" && (
                  <select
                    aria-label="Filter by document type"
                    value={documentFilter}
                    onChange={(event) => {
                      setDocumentFilter(
                        event.target.value
                      );

                      setPage(1);
                    }}
                    className={inputClass}
                  >
                    <option value="">
                      All Documents
                    </option>

                    <option value="COMMERCIAL">
                      Commercial Invoice
                    </option>

                    <option value="GST_TAX_INVOICE">
                      GST Tax Invoice
                    </option>
                  </select>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className={`text-[11px] ${mutedClass}`}>
                  {activeTab === "Plans"
                    ? "Filters apply to loaded subscription plans."
                    : "Filters are applied on the server."}
                </p>

                <button
                  type="button"
                  onClick={resetFilters}
                  className={buttonClass}
                >
                  <RefreshCw size={14} />

                  Reset Filters
                </button>
              </div>
            </div>

            {/* PLANS TAB */}

            {activeTab === "Plans" ? (
              loadingPlans ? (
                <LoadingState />
              ) : planError ? (
                <div className="p-5">
                  <ErrorState
                    message={planError}
                    onRetry={refreshAll}
                  />
                </div>
              ) : filteredPlans.length === 0 ? (
                <EmptyState
                  onReset={resetFilters}
                />
              ) : (
                <>
                  <div className="hidden w-full overflow-x-auto md:block">
                    <table className="w-full min-w-[900px] text-left text-sm">
                      <thead className="bg-[#F8FAFF] text-xs text-slate-500 dark:bg-[#19171E] dark:text-[#B0A5BD]">
                        <tr>
                          {[
                            "Plan",
                            "Audience",
                            "Price",
                            "Duration",
                            "Subscribers",
                            "Status",
                            "Actions",
                          ].map((label) => (
                            <th
                              key={label}
                              className="px-5 py-4"
                            >
                              {label}
                            </th>
                          ))}
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-slate-100 dark:divide-[#3B3441]">
                        {filteredPlans.map(
                          (plan) => (
                            <tr
                              key={plan.id}
                              className="transition-all duration-300 hover:bg-rose-50/60 dark:hover:bg-rose-950/20"
                            >
                              <td className="px-5 py-4">
                                <p className={headingClass}>
                                  {plan.name}
                                </p>

                                <p className={`mt-1 text-[11px] ${mutedClass}`}>
                                  {plan.code}
                                </p>
                              </td>

                              <td className={`px-5 py-4 text-xs ${mutedClass}`}>
                                {plan.audience}
                              </td>

                              <td className={`px-5 py-4 ${headingClass}`}>
                                {money(
                                  plan.price,
                                  plan.currency
                                )}
                              </td>

                              <td className={`px-5 py-4 text-xs ${mutedClass}`}>
                                {plan.isLifetime
                                  ? "Lifetime"
                                  : plan.durationMonths != null
                                    ? `${plan.durationMonths} months`
                                    : "—"}
                              </td>

                              <td className={`px-5 py-4 ${headingClass}`}>
                                {numberLabel(
                                  plan.subscribers
                                )}
                              </td>

                              <td className="px-5 py-4">
                                <StatusPill
                                  status={plan.status}
                                />
                              </td>

                              <td className="px-5 py-4">
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    disabled={saving}
                                    title="Edit plan"
                                    aria-label="Edit plan"
                                    onClick={() =>
                                      openEditPlan(plan)
                                    }
                                    className={iconButton}
                                  >
                                    <Pencil size={17} />
                                  </button>

                                  <button
                                    type="button"
                                    disabled={saving}
                                    title={
                                      plan.status === "Active"
                                        ? "Deactivate plan"
                                        : "Activate plan"
                                    }
                                    onClick={() =>
                                      togglePlanStatus(
                                        plan
                                      )
                                    }
                                    className={iconButton}
                                  >
                                    {plan.status === "Active" ? (
                                      <Ban size={17} />
                                    ) : (
                                      <CheckCircle2 size={17} />
                                    )}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="space-y-3 p-3 md:hidden">
                    {filteredPlans.map((plan) => (
                      <PlanCard
                        key={plan.id}
                        plan={plan}
                        saving={saving}
                        onEdit={openEditPlan}
                        onToggle={togglePlanStatus}
                      />
                    ))}
                  </div>

                  <div className={`border-t border-slate-100 p-4 text-xs dark:border-[#3B3441] ${mutedClass}`}>
                    {filteredPlans.length} loaded
                    plan records
                  </div>
                </>
              )
            ) : (
              <>
                {/* PAYMENT, REFUND AND INVOICE RECORDS */}

                {loadingRecords ? (
                  <LoadingState />
                ) : recordError ? (
                  <div className="p-4">
                    <ErrorState
                      message={recordError}
                      onRetry={refreshAll}
                    />
                  </div>
                ) : items.length === 0 ? (
                  <EmptyState
                    onReset={resetFilters}
                  />
                ) : (
                  <>
                    <RecordTable
                      type={activeTab}
                      items={items}
                      onDetails={openDetails}
                      onRefund={openRefund}
                      onDownload={handleDownload}
                      downloadingId={downloadingId}
                    />

                    <MobileRecords
                      type={activeTab}
                      items={items}
                      onDetails={openDetails}
                      onRefund={openRefund}
                      onDownload={handleDownload}
                      downloadingId={downloadingId}
                    />
                  </>
                )}

                {!recordError && (
                  <Pagination
                    page={page}
                    limit={limit}
                    loading={loadingRecords}
                    pagination={
                      records?.pagination
                    }
                    onPage={setPage}
                    onLimit={(value) => {
                      setLimit(value);

                      setPage(1);
                    }}
                  />
                )}
              </>
            )}
          </section>

          {/* BILLING INFORMATION */}

          <section className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-xs leading-6 text-blue-700 transition-all duration-300 hover:shadow-[0_6px_20px_rgba(255,36,84,0.08)] dark:border-blue-900/40 dark:bg-blue-950/20 dark:text-blue-300">
            <ShieldCheck
              size={21}
              className="mt-0.5 shrink-0"
            />

            <div className="min-w-0">
              <p className="font-bold">
                Billing & Refund Information
              </p>

              <p className="mt-1">
                Payment, refund and invoice
                statistics are retrieved from
                platform-wide Super Admin APIs.
                Issued invoice amounts do not
                represent net revenue.
              </p>

              <p className="mt-2">
                Refund requests are validated
                by the server. Pending refunds
                require reconciliation before
                another refund is submitted for
                the same payment.
              </p>
            </div>
          </section>

          <footer className={`pb-2 text-center text-xs ${mutedClass}`}>
            Equilx IELTS · Super Admin Billing
          </footer>
        </main>
      </div>

      {/* PLAN MODAL */}

      {showPlanModal && (
        <PlanModal
          form={planForm}
          setForm={setPlanForm}
          editing={Boolean(editingPlan)}
          saving={saving}
          onClose={() => {
            if (!saving) {
              setShowPlanModal(false);
            }
          }}
          onSubmit={savePlan}
        />
      )}

      {/* DETAILS MODAL */}

      {selectedDetails && (
        <RecordDetailsModal
          key={`${selectedDetails.type}-${selectedDetails.id}`}
          selection={selectedDetails}
          onClose={() =>
            setSelectedDetails(null)
          }
          onDownload={handleDownload}
          onRefund={openRefund}
        />
      )}

      {/* REFUND REQUEST MODAL */}

      {refundTarget && (
        <RefundModal
          key={refundTarget.id}
          payment={refundTarget}
          saving={saving}
          onClose={() => {
            if (!saving) {
              setRefundTarget(null);
            }
          }}
          onSubmit={submitRefund}
          onSuccess={handleRefundSuccess}
        />
      )}

      {/* NOTIFICATION */}

      {notice && (
        <div
          role={
            notice.type === "error"
              ? "alert"
              : "status"
          }
          className="surface fixed bottom-4 left-3 right-3 z-[100] mx-auto flex max-w-md items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium shadow-[0_10px_30px_rgba(255,36,84,0.15)] sm:bottom-5 sm:left-auto sm:right-5 dark:border-[#3B3441] dark:bg-[#211E27]"
        >
          {notice.type === "error" ? (
            <AlertCircle
              size={20}
              className="mt-0.5 shrink-0 text-[#FF2454]"
            />
          ) : (
            <CheckCircle2
              size={20}
              className="mt-0.5 shrink-0 text-emerald-600"
            />
          )}

          <span className={`min-w-0 flex-1 break-words ${headingClass}`}>
            {notice.message}
          </span>

          <button
            type="button"
            onClick={() =>
              setNotice(null)
            }
            aria-label="Dismiss notification"
            className={iconButton}
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}