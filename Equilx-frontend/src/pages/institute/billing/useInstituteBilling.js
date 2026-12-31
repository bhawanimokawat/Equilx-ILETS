import { useState, useContext, useEffect, useMemo } from "react";
import AuthContext from "../../../context/AuthContext";
import instituteBillingService from "../../../services/insitute/instituteBillingService";
import { listPublicPlans } from "../../../services/super-admin/billing.service.js";
import { getPayload, formatDate } from "./utils.js";

export function useInstituteBilling() {
  const { memberships } = useContext(AuthContext);

  const instituteMembership = memberships?.find(
    (membership) =>
      membership.role === "INSTITUTE_ADMIN" &&
      membership.status === "ACTIVE"
  );

  const instituteId = instituteMembership?.instituteId;

  const [subscription, setSubscription] = useState(null);
  const [subscriptionHistory, setSubscriptionHistory] = useState([]);
  const [plans, setPlans] = useState([]);
  const [invoices, setInvoices] = useState([]);

  const [planModal, setPlanModal] = useState(null);
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  const [invoiceFilter, setInvoiceFilter] = useState("All");
  const [notice, setNotice] = useState("");

  const [loading, setLoading] = useState(true);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [invoiceLoading, setInvoiceLoading] = useState(false);
  const [error, setError] = useState("");

  // ------------------------------------------------
  // LOAD BILLING DATA
  // ------------------------------------------------

  useEffect(() => {
    if (!instituteId) {
      setLoading(false);
      setError("No active institute admin membership found.");
      return;
    }

    let cancelled = false;

    const loadBillingData = async () => {
      setLoading(true);
      setError("");

      try {
        const results = await Promise.allSettled([
          instituteBillingService.getCurrentSubscription(instituteId),
          instituteBillingService.getSubscriptionHistory(instituteId),
          instituteBillingService.getInvoices(instituteId),
          listPublicPlans({ ownerType: "INSTITUTE" }),
        ]);

        if (cancelled) return;

        const [subscriptionResult, historyResult, invoiceResult, plansResult] =
          results;

        if (subscriptionResult.status === "fulfilled") {
          setSubscription(getPayload(subscriptionResult.value) ?? null);
        } else {
          console.error("Subscription loading error:", subscriptionResult.reason);
        }

        if (historyResult.status === "fulfilled") {
          const historyPayload = getPayload(historyResult.value);
          setSubscriptionHistory(
            Array.isArray(historyPayload) ? historyPayload : []
          );
        } else {
          console.error("Subscription history error:", historyResult.reason);
        }

        if (invoiceResult.status === "fulfilled") {
          const invoicePayload = getPayload(invoiceResult.value);
          setInvoices(Array.isArray(invoicePayload) ? invoicePayload : []);
        } else {
          console.error("Invoice loading error:", invoiceResult.reason);
        }

        if (plansResult.status === "fulfilled") {
          const plansPayload = getPayload(plansResult.value);

          const institutePlans = Array.isArray(plansPayload)
            ? plansPayload.filter(
                (plan) => plan.ownerType === "INSTITUTE"
              )
            : [];

          setPlans(institutePlans);
        } else {
          console.error("Plans loading error:", plansResult.reason);
        }

        if (
          subscriptionResult.status === "rejected" &&
          invoiceResult.status === "rejected" &&
          plansResult.status === "rejected"
        ) {
          setError("Unable to load billing information. Please try again.");
        }
      } catch (err) {
        console.error("Billing loading error:", err);
        if (!cancelled) {
          setError("Unable to load billing information.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadBillingData();

    return () => {
      cancelled = true;
    };
  }, [instituteId]);

  // ------------------------------------------------
  // CURRENT PLAN
  // ------------------------------------------------

  const currentPlanCode = subscription?.plan?.code ?? "";

  const activePlan = useMemo(() => {
    return plans.find(
      (plan) =>
        String(plan.code).toLowerCase() ===
        String(currentPlanCode).toLowerCase()
    ) || null;
  }, [plans, currentPlanCode]);

  const currentPlanName =
    subscription?.plan?.name ||
    "No Active Plan";

  const currentPrice = Number(
    subscription?.planVersion?.priceInclGst ??
    activePlan?.version?.priceInclGst ??
    0
  );

  const subscriptionStatus = subscription?.status || "NOT_SUBSCRIBED";

  const nextRenewalDate = subscription?.endsAt
    ? formatDate(subscription.endsAt)
    : "Not available";

  // ------------------------------------------------
  // INVOICE FILTER
  // ------------------------------------------------

  const filteredInvoices = invoices.filter((invoice) => {
    if (invoiceFilter === "All") return true;

    return String(invoice.status).toUpperCase() ===
      invoiceFilter.toUpperCase();
  });

  // ------------------------------------------------
  // PAYMENT ORDER
  // ------------------------------------------------

  const confirmPlan = async (plan) => {
    if (!instituteId || !plan?.version?.id) {
      setNotice("Selected plan does not have a valid plan version.");
      return;
    }

    setPaymentLoading(true);
    setNotice("");

    try {
      const idempotencyKey = crypto.randomUUID();

      const response = await instituteBillingService.createPaymentOrder(
        instituteId,
        plan.version.id,
        idempotencyKey
      );

      const order = getPayload(response);

      console.log("Payment order created:", order);

      setPlanModal(null);

      setNotice(
        "Payment order created successfully. Payment verification and Razorpay checkout integration are required to activate your subscription."
      );
    } catch (err) {
      console.error("Payment order error:", err);

      setNotice(
        err?.response?.data?.message ||
        err?.response?.data?.error?.message ||
        "Unable to create payment order. Please try again."
      );
    } finally {
      setPaymentLoading(false);
    }
  };

  // ------------------------------------------------
  // INVOICE DETAILS
  // ------------------------------------------------

  const viewInvoice = async (invoiceId) => {
    try {
      setInvoiceLoading(true);

      const response = await instituteBillingService.getInvoiceById(
        instituteId,
        invoiceId
      );

      setSelectedInvoice(getPayload(response));
    } catch (err) {
      console.error("Invoice detail error:", err);

      setNotice(
        err?.response?.data?.message ||
        "Unable to load invoice details."
      );
    } finally {
      setInvoiceLoading(false);
    }
  };

  // ------------------------------------------------
  // DOWNLOAD INVOICE PDF
  // ------------------------------------------------

  const downloadInvoice = async (invoice) => {
    try {
      const response = await instituteBillingService.downloadInvoice(
        instituteId,
        invoice.id
      );

      const blob = new Blob([response.data], {
        type: "application/pdf",
      });

      const url = window.URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = url;
      link.download = `${invoice.invoiceNumber || "invoice"}.pdf`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Invoice download error:", err);

      setNotice(
        err?.response?.data?.message ||
        "Unable to download invoice."
      );
    }
  };

  // ------------------------------------------------
  // LOADING SCREEN
  // ------------------------------------------------

  return {
    subscription,
    subscriptionHistory,
    plans,
    invoices,
    planModal,
    setPlanModal,
    selectedInvoice,
    setSelectedInvoice,
    invoiceFilter,
    setInvoiceFilter,
    notice,
    setNotice,
    loading,
    paymentLoading,
    invoiceLoading,
    error,
    currentPlanCode,
    activePlan,
    currentPlanName,
    currentPrice,
    subscriptionStatus,
    nextRenewalDate,
    filteredInvoices,
    confirmPlan,
    viewInvoice,
    downloadInvoice
  };
}
