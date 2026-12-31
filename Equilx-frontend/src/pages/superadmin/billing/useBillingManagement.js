import { useCallback, useEffect, useRef, useState } from "react";
import { CreditCard, Clock3, Wallet, RotateCcw } from "lucide-react";
import { getAdminPlanById, createPlan, updatePlan, updatePlanStatus, createPlanVersion, createRefund, saveInvoicePdf, getBillingOverview } from "../../../services/super-admin/billing.service.js";
import { EMPTY_PLAN, PAYMENT_STATUSES, REFUND_STATUSES, INVOICE_STATUSES, LIST_FUNCTIONS } from "./constants.js";
import { unwrap, asArray, errorMessage, money, numberLabel, dateLabel, humanize } from "./formatters.js";
import { normalizePlan, NORMALIZERS } from "./normalizers.js";
import { exportCSV } from "./csvExport.js";
export function useBillingManagement() {
  const [activeTab, setActiveTab] =
    useState("Payments");

  const [plans, setPlans] =
    useState([]);

  const [loadingPlans, setLoadingPlans] =
    useState(true);

  const [planError, setPlanError] =
    useState("");

  const [overview, setOverview] =
    useState(null);

  const [loadingOverview, setLoadingOverview] =
    useState(true);

  const [overviewError, setOverviewError] =
    useState("");

  const [snapshot, setSnapshot] =
    useState(null);

  const [refreshKey, setRefreshKey] =
    useState(0);

  const [search, setSearch] =
    useState("");

  const [appliedSearch, setAppliedSearch] =
    useState("");

  const [statusFilter, setStatusFilter] =
    useState("");

  const [ownerFilter, setOwnerFilter] =
    useState("");

  const [planFilter, setPlanFilter] =
    useState("");

  const [documentFilter, setDocumentFilter] =
    useState("");

  const [page, setPage] =
    useState(1);

  const [limit, setLimit] =
    useState(20);

  const [saving, setSaving] =
    useState(false);

  const [notice, setNotice] =
    useState(null);

  const [showPlanModal, setShowPlanModal] =
    useState(false);

  const [editingPlan, setEditingPlan] =
    useState(null);

  const [planForm, setPlanForm] =
    useState(EMPTY_PLAN);

  const [selectedDetails, setSelectedDetails] =
    useState(null);

  const [refundTarget, setRefundTarget] =
    useState(null);

  const [downloadingId, setDownloadingId] =
    useState(null);

  const noticeTimer =
    useRef(null);

  const mutationLock =
    useRef(false);

  const downloadLock =
    useRef(false);

  // ==================================================
  // NOTIFICATIONS
  // ==================================================

  const notify = useCallback(
    (message, type = "success") => {
      window.clearTimeout(
        noticeTimer.current
      );

      setNotice({
        message,
        type,
      });

      noticeTimer.current =
        window.setTimeout(() => {
          setNotice(null);
        }, 6500);
    },
    []
  );

  useEffect(() => {
    return () => {
      window.clearTimeout(
        noticeTimer.current
      );
    };
  }, []);

  // ==================================================
  // PLANS AND PLATFORM SUMMARY
  // ==================================================

  useEffect(() => {
    let active = true;

    const controller =
      new AbortController();

    async function loadOverview() {
      try {
        const result =
          await getBillingOverview({
            signal: controller.signal,
          });

        if (!active) return;

        if (result.plans) {
          setPlans(
            asArray(result.plans).map(
              normalizePlan
            )
          );

          setPlanError("");
        } else {
          setPlans([]);

          setPlanError(
            result.errors?.plans ||
              "Unable to load plans."
          );
        }

        setOverview(result);

        setOverviewError(
          Object.entries(result.errors || {})
            .filter(
              ([key]) => key !== "plans"
            )
            .map(
              ([key, message]) =>
                `${humanize(key)}: ${message}`
            )
            .join(" · ")
        );
      } catch (error) {
        if (active) {
          setOverview(null);

          setPlans([]);

          setPlanError(
            errorMessage(error)
          );

          setOverviewError(
            errorMessage(error)
          );
        }
      } finally {
        if (active) {
          setLoadingOverview(false);

          setLoadingPlans(false);
        }
      }
    }

    loadOverview();

    return () => {
      active = false;

      controller.abort();
    };
  }, [refreshKey]);

  // ==================================================
  // DEBOUNCED SEARCH
  // ==================================================

  useEffect(() => {
    const timer = window.setTimeout(
      () => {
        setAppliedSearch(
          search.trim()
        );
      },

      350
    );

    return () => {
      window.clearTimeout(timer);
    };
  }, [search]);

  // ==================================================
  // SERVER-SIDE LIST QUERY
  // ==================================================

  const requestKey = JSON.stringify({
    activeTab,

    page,

    limit,

    search: appliedSearch,

    statusFilter,

    ownerFilter,

    planFilter,

    documentFilter,

    refreshKey,
  });

  const loadingRecords =
    activeTab !== "Plans" &&
    snapshot?.requestKey !== requestKey;

  const records =
    loadingRecords
      ? null
      : snapshot?.data;

  const recordError =
    loadingRecords
      ? ""
      : snapshot?.error || "";

  useEffect(() => {
    if (activeTab === "Plans") {
      return undefined;
    }

    let active = true;

    const controller =
      new AbortController();

    const filters = {
      page,

      limit,

      search: appliedSearch || undefined,

      status: statusFilter || undefined,

      ownerType: ownerFilter || undefined,
    };

    if (
      activeTab === "Payments" &&
      planFilter
    ) {
      filters.planId = planFilter;
    }

    if (
      activeTab === "Invoices" &&
      documentFilter
    ) {
      filters.documentType =
        documentFilter;
    }

    async function loadRecords() {
      try {
        const response =
          await LIST_FUNCTIONS[activeTab](
            filters,

            {
              signal: controller.signal,
            }
          );

        const data =
          unwrap(response);

        if (
          !Array.isArray(data?.items) ||
          !data?.pagination
        ) {
          throw new Error(
            "Invalid records response."
          );
        }

        if (!active) return;

        if (
          page > 1 &&
          page > data.pagination.totalPages
        ) {
          setPage(
            Math.max(
              1,
              data.pagination.totalPages
            )
          );

          return;
        }

        setSnapshot({
          requestKey,

          data,

          error: "",
        });
      } catch (error) {
        if (active) {
          setSnapshot({
            requestKey,

            data: null,

            error: errorMessage(error),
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
    ownerFilter,
    planFilter,
    documentFilter,
    requestKey,
  ]);

  // ==================================================
  // REFRESH
  // ==================================================

  const refreshAll = useCallback(() => {
    setLoadingPlans(true);

    setLoadingOverview(true);

    setRefreshKey(
      (previous) => previous + 1
    );
  }, []);

  // ==================================================
  // FILTERS
  // ==================================================

  function resetFilters() {
    setSearch("");

    setAppliedSearch("");

    setStatusFilter("");

    setOwnerFilter("");

    setPlanFilter("");

    setDocumentFilter("");

    setPage(1);
  }

  function changeTab(tab) {
    setActiveTab(tab);

    resetFilters();
  }

  const filteredPlans = plans.filter(
    (plan) => {
      const term =
        search.trim().toLowerCase();

      const matchesSearch = [
        plan.name,
        plan.code,
        plan.audience,
        plan.description,
      ].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(term)
      );

      return (
        matchesSearch &&
        (
          !statusFilter ||
          plan.status === statusFilter
        ) &&
        (
          !ownerFilter ||
          plan.ownerType === ownerFilter
        )
      );
    }
  );

  const normalizer =
    NORMALIZERS[activeTab];

  const items = normalizer
    ? asArray(records).map(normalizer)
    : [];

  const statusOptions =
    activeTab === "Payments"
      ? PAYMENT_STATUSES
      : activeTab === "Refunds"
        ? REFUND_STATUSES
        : activeTab === "Invoices"
          ? INVOICE_STATUSES
          : ["Active", "Inactive"];

  // ==================================================
  // PLAN MANAGEMENT
  // ==================================================

  function openCreatePlan() {
    if (saving) return;

    setEditingPlan(null);

    setPlanForm({
      ...EMPTY_PLAN,
    });

    setShowPlanModal(true);
  }

  async function openEditPlan(plan) {
    if (mutationLock.current) return;

    mutationLock.current = true;

    setSaving(true);

    try {
      const result = unwrap(
        await getAdminPlanById(plan.id)
      );

      const fresh = normalizePlan(
        result.plan || result
      );

      setEditingPlan(fresh);

      setPlanForm({
        code: fresh.code,

        name: fresh.name,

        ownerType: fresh.ownerType,

        description: fresh.description,

        price:
          fresh.price == null
            ? ""
            : String(fresh.price),

        durationMonths:
          fresh.durationMonths == null
            ? ""
            : String(
                fresh.durationMonths
              ),

        isLifetime:
          fresh.isLifetime,

        gstRate:
          fresh.gstRate == null
            ? ""
            : String(fresh.gstRate),

        currency:
          fresh.currency,
      });

      setShowPlanModal(true);
    } catch (error) {
      notify(
        errorMessage(error),
        "error"
      );
    } finally {
      mutationLock.current = false;

      setSaving(false);
    }
  }

  async function savePlan(event) {
    event.preventDefault();

    if (mutationLock.current) return;

    const name =
      planForm.name.trim();

    const price =
      Number(planForm.price);

    const gstRate =
      Number(planForm.gstRate);

    const durationMonths =
      planForm.isLifetime
        ? null
        : Number(
            planForm.durationMonths
          );

    if (!name) {
      return notify(
        "Plan name is required.",
        "error"
      );
    }

    if (
      planForm.price.trim() === "" ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      return notify(
        "Enter a valid plan price.",
        "error"
      );
    }

    if (
      planForm.gstRate.trim() === "" ||
      !Number.isFinite(gstRate) ||
      gstRate < 0 ||
      gstRate > 100
    ) {
      return notify(
        "Enter a valid GST rate.",
        "error"
      );
    }

    if (
      !planForm.isLifetime &&
      (
        !Number.isInteger(durationMonths) ||
        durationMonths <= 0
      )
    ) {
      return notify(
        "Enter a valid duration.",
        "error"
      );
    }

    const versionPayload = {
      priceInclGst: price,

      currency:
        planForm.currency || "INR",

      gstRate,

      durationMonths,

      isLifetime:
        Boolean(planForm.isLifetime),
    };

    mutationLock.current = true;

    setSaving(true);

    let metadataSaved = false;

    try {
      if (!editingPlan) {
        unwrap(
          await createPlan({
            code: planForm.code,

            name,

            ownerType:
              planForm.ownerType,

            description:
              planForm.description.trim() ||
              null,

            version: versionPayload,
          })
        );

        notify(
          "Plan created successfully."
        );
      } else {
        const metadataChanged =
          editingPlan.name !== name ||
          editingPlan.description !==
            planForm.description.trim();

        const pricingChanged =
          Number(editingPlan.price) !== price ||
          Number(editingPlan.gstRate) !== gstRate ||
          Number(
            editingPlan.durationMonths ?? 0
          ) !== Number(durationMonths ?? 0) ||
          editingPlan.isLifetime !==
            planForm.isLifetime;

        if (metadataChanged) {
          unwrap(
            await updatePlan(
              editingPlan.id,

              {
                name,

                description:
                  planForm.description.trim() ||
                  null,
              }
            )
          );

          metadataSaved = true;
        }

        if (pricingChanged) {
          unwrap(
            await createPlanVersion(
              editingPlan.id,

              versionPayload
            )
          );
        }

        notify(
          !metadataChanged &&
            !pricingChanged
            ? "No changes to save."
            : "Plan updated successfully."
        );
      }

      setShowPlanModal(false);

      refreshAll();
    } catch (error) {
      notify(
        metadataSaved
          ? `Plan information was saved, but the pricing update failed: ${errorMessage(error)}`
          : errorMessage(error),

        "error"
      );

      if (metadataSaved) {
        setShowPlanModal(false);

        refreshAll();
      }
    } finally {
      mutationLock.current = false;

      setSaving(false);
    }
  }

  async function togglePlanStatus(plan) {
    if (mutationLock.current) return;

    const activate =
      plan.status !== "Active";

    const accepted = window.confirm(
      `${activate ? "Activate" : "Deactivate"} ${plan.name}?`
    );

    if (!accepted) return;

    mutationLock.current = true;

    setSaving(true);

    try {
      unwrap(
        await updatePlanStatus(
          plan.id,
          activate
        )
      );

      notify(
        `${plan.name} is now ${
          activate
            ? "active"
            : "inactive"
        }.`
      );

      refreshAll();
    } catch (error) {
      notify(
        errorMessage(error),
        "error"
      );
    } finally {
      mutationLock.current = false;

      setSaving(false);
    }
  }

  // ==================================================
  // DETAILS MODAL
  // ==================================================

  function openDetails(type, id) {
    setSelectedDetails({
      type,
      id,
    });
  }

  // ==================================================
  // REFUND MANAGEMENT
  // ==================================================

  function openRefund(payment) {
    setSelectedDetails(null);

    setRefundTarget(payment);
  }

  async function submitRefund(
    paymentId,
    payload,
    idempotencyKey
  ) {
    if (mutationLock.current) {
      throw new Error(
        "Another operation is already in progress."
      );
    }

    mutationLock.current = true;

    setSaving(true);

    try {
      return unwrap(
        await createRefund(
          paymentId,

          payload,

          {
            idempotencyKey,
          }
        )
      );
    } finally {
      mutationLock.current = false;

      setSaving(false);
    }
  }

  function handleRefundSuccess() {
    setRefundTarget(null);

    notify(
      "Refund request accepted. Check Refund History for the current status."
    );

    refreshAll();
  }

  // ==================================================
  // PDF DOWNLOAD
  // ==================================================

  async function handleDownload(invoice) {
    if (downloadLock.current) {
      return;
    }

    downloadLock.current = true;

    setDownloadingId(
      invoice.id
    );

    try {
      await saveInvoicePdf(
        invoice.id ||
          invoice.invoiceId,

        invoice.invoiceNumber
      );

      notify(
        "Invoice download started."
      );
    } catch (error) {
      notify(
        errorMessage(error),
        "error"
      );
    } finally {
      downloadLock.current = false;

      setDownloadingId(null);
    }
  }

  // ==================================================
  // EXPORT CURRENT RECORDS
  // ==================================================

  function handleExport() {
    let rows;

    if (activeTab === "Plans") {
      rows = [
        [
          "Plan",
          "Code",
          "Audience",
          "Price",
          "Currency",
          "Duration Months",
          "Subscribers",
          "Status",
        ],

        ...filteredPlans.map(
          (plan) => [
            plan.name,
            plan.code,
            plan.audience,
            plan.price,
            plan.currency,
            plan.isLifetime
              ? "Lifetime"
              : plan.durationMonths,
            plan.subscribers,
            plan.status,
          ]
        ),
      ];
    } else if (activeTab === "Payments") {
      rows = [
        [
          "Payment ID",
          "Order ID",
          "Customer",
          "Email",
          "Plan",
          "Amount",
          "Currency",
          "Date",
          "Provider",
          "Status",
        ],

        ...items.map((item) => [
          item.id,
          item.reference,
          item.customer,
          item.email,
          item.plan,
          item.amount,
          item.currency,
          dateLabel(item.date),
          item.provider,
          item.status,
        ]),
      ];
    } else if (activeTab === "Refunds") {
      rows = [
        [
          "Refund ID",
          "Payment ID",
          "Customer",
          "Amount",
          "Currency",
          "Reason",
          "Date",
          "Status",
        ],

        ...items.map((item) => [
          item.id,
          item.paymentId,
          item.customer,
          item.amount,
          item.currency,
          item.reason,
          dateLabel(item.date),
          item.status,
        ]),
      ];
    } else {
      rows = [
        [
          "Invoice ID",
          "Invoice Number",
          "Customer",
          "Payment ID",
          "Document Type",
          "Amount",
          "Currency",
          "Issued At",
          "Status",
        ],

        ...items.map((item) => [
          item.id,
          item.invoiceNumber,
          item.customer,
          item.paymentId,
          item.documentType,
          item.amount,
          item.currency,
          dateLabel(item.date),
          item.status,
        ]),
      ];
    }

    if (rows.length <= 1) {
      return notify(
        "No records available to export.",
        "error"
      );
    }

    exportCSV(
      rows,

      `${activeTab.toLowerCase()}-${
        activeTab === "Plans"
          ? "loaded"
          : `page-${page}`
      }-report.csv`
    );

    notify(
      "Report download started."
    );
  }

  // ==================================================
  // REAL PLATFORM SUMMARY
  // ==================================================

  const paymentSummary =
    overview?.payments?.summary;

  const refundSummary =
    overview?.refunds?.summary;

  const invoiceSummary =
    overview?.invoices?.summary;

  const awaitingPayment =
    paymentSummary
      ? Number(
          paymentSummary.createdPayments
        ) +
        Number(
          paymentSummary.pendingPayments
        )
      : null;

  const issuedAmounts =
    invoiceSummary?.amountsByCurrencyAndStatus
      ?.filter(
        (item) => item.status === "ISSUED"
      ) || [];

  const issuedAmountLabel =
    invoiceSummary
      ? issuedAmounts.length > 0
        ? issuedAmounts
            .map((item) =>
              money(
                item.totalAmount,
                item.currency
              )
            )
            .join(" · ")
        : invoiceSummary.issuedInvoices === 0
          ? "0"
          : "—"
      : "—";

  const refundedAmounts =
    refundSummary?.amountsByCurrencyAndStatus
      ?.filter(
        (item) =>
          item.status === "REFUNDED"
      ) || [];

  const refundedAmountLabel =
    refundSummary
      ? refundedAmounts.length > 0
        ? refundedAmounts
            .map((item) =>
              money(
                item.amount,
                item.currency
              )
            )
            .join(" · ")
        : refundSummary.refundedRecords === 0
          ? "0"
          : "—"
      : "—";

  const summaryCards = [
    {
      title: "Issued Invoice Amount",

      value: issuedAmountLabel,

      description:
        "Gross issued invoice value, not net revenue.",

      label: "Platform-wide",

      icon: Wallet,

      color: "blue",
    },

    {
      title: "Successful Payments",

      value: numberLabel(
        paymentSummary?.successfulPayments
      ),

      description:
        "Payments with SUCCEEDED status.",

      label: "Transactions",

      icon: CreditCard,

      color: "green",
    },

    {
      title: "Awaiting Payment",

      value: numberLabel(
        awaitingPayment
      ),

      description:
        "Created and pending payment orders.",

      label: "Requires attention",

      icon: Clock3,

      color: "orange",
    },

    {
      title: "Refund Records",

      value: numberLabel(
        refundSummary?.totalRefunds
      ),

      description:
        refundSummary
          ? `${refundSummary.pendingRefunds} pending · ${refundedAmountLabel} refunded`
          : "Refund summary unavailable.",

      label: "Platform-wide",

      icon: RotateCcw,

      color: "pink",
    },
  ];

  const refreshing =
    loadingPlans ||
    loadingOverview ||
    loadingRecords;

  return {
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
  };
}
