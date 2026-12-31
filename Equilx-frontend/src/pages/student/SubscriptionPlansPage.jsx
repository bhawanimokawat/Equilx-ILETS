
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import StudentLayout from "./StudentLayout";
import { PlanModal } from "./subscription/PlanModal.jsx";

import {
  CreditCard,
  Crown,
  Zap,
  Check,
  CalendarDays,
  ShieldCheck,
  Sparkles,
  ArrowUpRight,
  AlertCircle,
  CheckCircle2,
  X,
  Loader2,
  Clock,
  RefreshCw,
  FileText,
  Download,
} from "lucide-react";

import subscriptionService from "../../services/student/subscriptionService";

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

const getPayload = (response) =>
  response?.data?.data ?? response?.data ?? response;

const getList = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.plans)) return payload.plans;
  return [];
};

const formatCurrency = (amount, currency = "INR") => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number(amount ?? 0));
};

const formatDate = (date) => {
  if (!date) return "Not available";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Not available";
  }

  return parsedDate.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getPlanPrice = (plan) => {
  return Number(
    plan?.version?.priceInclGst ??
    plan?.version?.price ??
    0
  );
};

const getPlanDuration = (plan) => {
  return Number(plan?.version?.durationMonths ?? 1);
};

const getPlanIcon = (code = "") => {
  const value = String(code).toLowerCase();

  if (value.includes("pro")) return Crown;
  if (value.includes("free")) return Zap;

  return Sparkles;
};

const getStatusLabel = (status) => {
  if (!status) return "Not subscribed";

  return String(status)
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const getSubscriptionData = (payload) => {
  return (
    payload?.subscription ??
    payload?.currentSubscription ??
    payload ??
    null
  );
};

const getIdempotencyKey = () => {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  return `equilx-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}`;
};

// --------------------------------------------------
// RAZORPAY SCRIPT
// --------------------------------------------------

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const existingScript = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );

    if (existingScript) {
      existingScript.addEventListener("load", () =>
        resolve(Boolean(window.Razorpay))
      );

      existingScript.addEventListener("error", () => resolve(false));
      return;
    }

    const script = document.createElement("script");

    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;

    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);

    document.body.appendChild(script);
  });
};

// --------------------------------------------------
// STAT CARD
// --------------------------------------------------

function StatCard({ title, value, note, icon: Icon, color }) {
  const colors = {
    blue: "bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400",
    pink: "bg-rose-50 text-rose-500 dark:bg-rose-950/40 dark:text-rose-400",
    purple:
      "bg-purple-50 text-purple-600 dark:bg-purple-950/40 dark:text-purple-400",
    green:
      "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400",
  };

  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm dark:border-[#3B3441] dark:bg-[#211E27]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-slate-500 dark:text-[#B0A5BD]">
            {title}
          </p>

          <h2 className="mt-2 break-words text-2xl font-extrabold text-[#10265F] dark:text-[#E8E2EF]">
            {value}
          </h2>

          <p className="mt-2 text-xs text-slate-400 dark:text-[#91899B]">
            {note}
          </p>
        </div>

        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${colors[color] || colors.blue
            }`}
        >
          <Icon size={22} />
        </div>
      </div>
    </div>
  );
}

// --------------------------------------------------
// PLAN CARD
// --------------------------------------------------

function PlanCard({
  plan,
  currentPlanCode,
  onSelect,
  loading,
}) {
  const Icon = getPlanIcon(plan.code);

  const isCurrent =
    currentPlanCode &&
    String(currentPlanCode).toLowerCase() ===
    String(plan.code).toLowerCase();

  const isPro = String(plan.code).toLowerCase().includes("pro");
  const isIndividual = plan.ownerType === "INDIVIDUAL";
  const isInstitute = plan.ownerType === "INSTITUTE";
  const isLifetime = Boolean(plan?.version?.isLifetime);
  const isFree = plan.code === "FREE";

  const price = getPlanPrice(plan);
  const duration = getPlanDuration(plan);

  return (
    <div
      className={`relative flex h-full min-h-[570px] min-w-0 flex-col rounded-2xl border bg-white p-4 shadow-sm transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-md dark:bg-[#211E27] ${isPro
        ? "border-[#FF4778] ring-1 ring-[#FF4778]/20"
        : "border-slate-100 dark:border-[#3B3441]"
        }`}
    >
      {isPro && (
        <span className="absolute right-4 top-4 rounded-full bg-rose-50 px-3 py-1 text-[10px] font-bold tracking-wide text-[#FF2454] dark:bg-rose-950/40 dark:text-rose-300">
          POPULAR
        </span>
      )}

      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-[#FF2454] dark:bg-rose-950/40">
        <Icon size={24} />
      </div>

      <h3 className="mt-4 break-words text-lg font-extrabold text-[#10265F] dark:text-[#E8E2EF]">
        {plan.name}
      </h3>

      <p className="mt-2 min-h-10 text-xs leading-5 text-slate-500 dark:text-[#B0A5BD]">
        {plan.description || "Choose a plan that fits your IELTS preparation."}
      </p>

      <div className="mt-5 flex flex-wrap items-end gap-1">
        <span className="break-words text-2xl font-extrabold text-[#10265F] dark:text-[#E8E2EF]">
          {formatCurrency(price, plan.version?.currency || "INR")}
        </span>

        <span className="pb-1 text-xs text-slate-400 dark:text-[#91899B]">
          {isLifetime
            ? "/ lifetime"
            : `/ ${duration} month${duration > 1 ? "s" : ""}`}
        </span>
      </div>

      <div className="mt-4 flex items-center gap-2 rounded-xl bg-slate-50 p-2.5 dark:bg-[#19171E]">
        <CalendarDays size={17} className="shrink-0 text-[#FF4778]" />

        <span className="text-xs font-semibold text-[#10265F] dark:text-[#E8E2EF]">
          {isLifetime ? "Lifetime access" : `${duration} month subscription`}
        </span>
      </div>

      <div className="my-5 h-px bg-slate-100 dark:bg-[#3B3441]" />

      <p className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-[#91899B]">
        Plan benefits
      </p>

      <ul className="flex-1 space-y-3">
        {isFree ? (
          <>
            <li className="flex items-start gap-2 text-xs text-slate-600 dark:text-[#B0A5BD]">
              <Check size={15} className="mt-0.5 shrink-0 text-emerald-500" />
              8 IELTS Practice Tests
            </li>

            <li className="flex items-start gap-2 text-xs text-slate-600 dark:text-[#B0A5BD]">
              <Check size={15} className="mt-0.5 shrink-0 text-emerald-500" />
              2 IELTS Mock Tests
            </li>
          </>
        ) : (
          <>
            <li className="flex items-start gap-2 text-xs text-slate-600 dark:text-[#B0A5BD]">
              <Check size={15} className="mt-0.5 shrink-0 text-emerald-500" />
              Access to all IELTS Practice Tests
            </li>

            <li className="flex items-start gap-2 text-xs text-slate-600 dark:text-[#B0A5BD]">
              <Check size={15} className="mt-0.5 shrink-0 text-emerald-500" />
              Access to all IELTS Mock Tests
            </li>
          </>
        )}

        <li className="flex items-start gap-2 text-xs text-slate-600 dark:text-[#B0A5BD]">
          <Check size={15} className="mt-0.5 shrink-0 text-emerald-500" />
          {isLifetime
            ? "Lifetime plan validity"
            : `${duration} month plan validity`}
        </li>

        <li className="flex items-start gap-2 text-xs text-slate-600 dark:text-[#B0A5BD]">
          <Check size={15} className="mt-0.5 shrink-0 text-emerald-500" />
          Secure subscription management
        </li>

        {isPro && (
          <li className="flex items-start gap-2 text-xs text-slate-600 dark:text-[#B0A5BD]">
            <Check size={15} className="mt-0.5 shrink-0 text-emerald-500" />
            Premium learning features
          </li>
        )}
      </ul>

      <button
        type="button"
        disabled={isCurrent || loading}
        onClick={() => {
          if (!isCurrent && !loading) onSelect(plan);
        }}
        className={`mt-6 w-full rounded-xl py-3 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2454] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#211E27] ${isCurrent
          ? "cursor-default border border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-400"
          : "cursor-pointer bg-[#FF2454] text-white hover:bg-[#FF2454] active:bg-[#FF2454] disabled:cursor-not-allowed disabled:opacity-50"
          }`}
      >
        {isCurrent
          ? "Current Plan"
          : loading
              ? "Please wait..."
              : isInstitute
                ? "Choose Institute Plan"
                : "Choose Plan"}
      </button>
    </div>
  );
}

// --------------------------------------------------
// PLAN CONFIRMATION MODAL
// --------------------------------------------------


// --------------------------------------------------
// MAIN COMPONENT
// --------------------------------------------------

export default function SubscriptionPlansPage() {
  const [plans, setPlans] = useState([]);
  const [subscription, setSubscription] = useState(null);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [paymentLoading, setPaymentLoading] = useState(false);

  const [planModal, setPlanModal] = useState(null);
  const [notice, setNotice] = useState(null);
  const [error, setError] = useState("");

  // ------------------------------------------------
  // LOAD SUBSCRIPTION DATA
  // ------------------------------------------------

  const loadSubscriptionData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);

    setError("");

    try {
      const results = await Promise.allSettled([
        subscriptionService.getPlans(),
        subscriptionService.getMySubscription(),
        subscriptionService.getAllPaymentHistory(),
        subscriptionService.getAllInvoices(),
      ]);

      const [plansResult, subscriptionResult, paymentsResult, invoicesResult] = results;

      if (plansResult.status === "fulfilled") {
        const payload = getPayload(plansResult.value);

        setPlans(getList(payload).filter(plan => !plan.ownerType || plan.ownerType === "INDIVIDUAL"));
      } else {
        console.error("Plans loading error:", plansResult.reason);
        setError("Unable to load available plans.");
      }

      if (subscriptionResult.status === "fulfilled") {
        const payload = getPayload(subscriptionResult.value);
        setSubscription(getSubscriptionData(payload));
      } else {
        console.error(
          "Subscription loading error:",
          subscriptionResult.reason
        );

        setSubscription(null);
      }

      if (paymentsResult.status === "fulfilled") {
        const paymentPayload = getPayload(paymentsResult.value);
        setPaymentHistory(Array.isArray(paymentPayload) ? paymentPayload : []);
      } else {
        console.error("Payment history loading error:", paymentsResult.reason);
      }

      if (invoicesResult.status === "fulfilled") {
        const invoicePayload = getPayload(invoicesResult.value);
        setInvoices(Array.isArray(invoicePayload) ? invoicePayload : []);
      } else {
        console.error("Invoice history loading error:", invoicesResult.reason);
      }
    } catch (err) {
      console.error("Subscription data error:", err);
      setError("Unable to load subscription information.");
    } finally {
      setLoading(false);
    }
  }, []);

  const downloadInvoice = async (invoice) => {
    if (!invoice?.id) return;
    setDownloadingInvoiceId(invoice.id);
    try {
      const blob = await subscriptionService.downloadInvoice(invoice.id);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${invoice.invoiceNumber || "Equilx-invoice"}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (downloadError) {
      setNotice({
        type: "error",
        message: downloadError?.response?.data?.message || "Unable to download this invoice. Please try again.",
      });
    } finally {
      setDownloadingInvoiceId(null);
    }
  };

  useEffect(() => {
    loadSubscriptionData();
  }, [loadSubscriptionData]);

  // ------------------------------------------------
  // CURRENT PLAN DETAILS
  // ------------------------------------------------

  const currentPlanCode =
    subscription?.plan?.code ??
    subscription?.planCode ??
    "";

  const currentPlanName =
    subscription?.plan?.name ??
    subscription?.planName ??
    "No Active Plan";

  const subscriptionStatus =
    subscription?.status ?? "NOT_SUBSCRIBED";

  const isSubscriptionActive =
    String(subscriptionStatus).toUpperCase() === "ACTIVE";

  const activePlan = useMemo(() => {
    return (
      plans.find(
        (plan) =>
          String(plan.code).toLowerCase() ===
          String(currentPlanCode).toLowerCase()
      ) || null
    );
  }, [plans, currentPlanCode]);

  const currentPrice = Number(
    subscription?.planVersion?.priceInclGst ??
    subscription?.planVersion?.price ??
    activePlan?.version?.priceInclGst ??
    activePlan?.version?.price ??
    0
  );

  const currency =
    subscription?.planVersion?.currency ??
    activePlan?.version?.currency ??
    "INR";

  const startDate = subscription?.startsAt;
  const endDate = subscription?.endsAt;

  const currentDuration =
    subscription?.planVersion?.durationMonths ??
    activePlan?.version?.durationMonths ??
    1;

  // ------------------------------------------------
  // PAYMENT FLOW
  // ------------------------------------------------

  const confirmPlan = async (plan,couponCode) => {
    if (!plan?.version?.id) {
      setNotice({
        type: "error",
        message: "Selected plan does not have a valid plan version.",
      });
      return;
    }

    setPaymentLoading(true);
    setNotice(null);

    try {
      const scriptLoaded = await loadRazorpayScript();

      if (!scriptLoaded || !window.Razorpay) {
        throw new Error(
          "Unable to load Razorpay checkout. Please try again."
        );
      }

      const idempotencyKey = getIdempotencyKey();

      const response = await subscriptionService.createPaymentOrder(
        plan.version.id,
        idempotencyKey,
        couponCode
      );

      const order = getPayload(response);

      if (
        !order?.orderId ||
        !order?.paymentId ||
        !order?.keyId
      ) {
        console.error("Invalid payment order response:", order);
        throw new Error(
          "Payment order response is incomplete. Please contact support."
        );
      }

      setPlanModal(null);

      const options = {
        key: order.keyId,
        amount: Math.round(Number(order.amount) * 100),
        currency: order.currency || "INR",
        name: "Equilx IELTS",
        description: `${plan.name} Subscription`,
        order_id: order.orderId,

        handler: async (paymentResponse) => {
          try {
            setPaymentLoading(true);

            await subscriptionService.verifyPayment({
              paymentId: order.paymentId,
              razorpay_order_id: paymentResponse.razorpay_order_id,
              razorpay_payment_id: paymentResponse.razorpay_payment_id,
              razorpay_signature: paymentResponse.razorpay_signature,
            });

            setNotice({
              type: "success",
              message:
                "Payment verification successful! Your subscription activation is being processed. Please refresh your subscription details shortly.",
            });

            await loadSubscriptionData(true);
          } catch (verificationError) {
            console.error(
              "Payment verification error:",
              verificationError
            );

            setNotice({
              type: "error",
              message:
                verificationError?.response?.data?.message ||
                verificationError?.response?.data?.error?.message ||
                "Payment verification failed. Please contact support with your payment details.",
            });
          } finally {
            setPaymentLoading(false);
          }
        },

        modal: {
          ondismiss: () => {
            setPaymentLoading(false);

            setNotice({
              type: "info",
              message: "Payment window was closed. No activation was confirmed.",
            });
          },
        },

        theme: {
          color: "#FF2454",
        },
      };

      const razorpay = new window.Razorpay(options);

      razorpay.on("payment.failed", (paymentError) => {
        console.error("Razorpay payment failed:", paymentError);

        setPaymentLoading(false);

        setNotice({
          type: "error",
          message:
            paymentError?.error?.description ||
            "Payment failed. Please try again.",
        });
      });

      razorpay.open();
    } catch (err) {
      console.error("Payment order error:", err);

      setNotice({
        type: "error",
        message:
          err?.response?.data?.message ||
          err?.response?.data?.error?.message ||
          err?.message ||
          "Unable to initiate payment. Please try again.",
      });

      setPaymentLoading(false);
    }
  };

  // ------------------------------------------------
  // LOADING SCREEN
  // ------------------------------------------------

  if (loading) {
    return (
      <StudentLayout>
        <div className="flex min-h-[70vh] items-center justify-center">
          <Loader2
            size={36}
            className="animate-spin text-[#FF2454]"
          />
        </div>
      </StudentLayout>
    );
  }

  // ------------------------------------------------
  // MAIN UI
  // ------------------------------------------------

  return (
    <StudentLayout>
      <main className="min-w-0 space-y-6 overflow-x-hidden bg-[#F5F7FF] p-4 transition-colors duration-300 dark:bg-[#17151B] md:p-6">

        {/* HEADING */}

        <section className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-[#6B7FA8] dark:text-[#B0A5BD]">
              Student <span className="mx-1">›</span> Subscription Plans
            </p>

            <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-[#10265F] dark:text-[#E8E2EF]">
              Subscription <span className="text-[#FF2454]">Plans</span>
            </h1>

            <p className="mt-2 text-sm text-[#7183A7] dark:text-[#B0A5BD]">
              Manage your IELTS learning subscription and explore available plans.
            </p>
          </div>

          <div
            className={`flex items-center gap-2 rounded-xl border px-4 py-3 ${isSubscriptionActive
              ? "border-emerald-100 bg-emerald-50 dark:border-emerald-900/50 dark:bg-emerald-950/30"
              : "border-amber-100 bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/30"
              }`}
          >
            {isSubscriptionActive ? (
              <CheckCircle2 size={18} className="text-emerald-600" />
            ) : (
              <Clock size={18} className="text-amber-600" />
            )}

            <div>
              <p
                className={`text-xs font-bold ${isSubscriptionActive
                  ? "text-emerald-700 dark:text-emerald-300"
                  : "text-amber-700 dark:text-amber-300"
                  }`}
              >
                {getStatusLabel(subscriptionStatus)}
              </p>

              <p className="mt-0.5 text-[10px] text-slate-500 dark:text-[#91899B]">
                Subscription status
              </p>
            </div>
          </div>
        </section>

        {/* ERROR */}

        {error && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
            <p>{error}</p>

            <button
              type="button"
              onClick={() => loadSubscriptionData()}
              className="flex shrink-0 items-center gap-1 font-semibold"
            >
              <RefreshCw size={14} />
              Retry
            </button>
          </div>
        )}

        {/* NOTICE */}

        {notice && (
          <div
            className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${notice.type === "success"
              ? "border-emerald-100 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300"
              : notice.type === "error"
                ? "border-red-100 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
                : "border-blue-100 bg-blue-50 text-blue-700 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-300"
              }`}
          >
            <p>{notice.message}</p>

            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss notification"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {/* SUMMARY CARDS */}

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Current Plan"
            value={currentPlanName}
            note="Your current subscription"
            icon={Crown}
            color="purple"
          />

          <StatCard
            title="Subscription Amount"
            value={formatCurrency(currentPrice, currency)}
            note="Current plan amount"
            icon={CreditCard}
            color="pink"
          />

          <StatCard
            title="Plan Duration"
            value={`${currentDuration} Month${Number(currentDuration) > 1 ? "s" : ""}`}
            note="Subscription validity"
            icon={CalendarDays}
            color="blue"
          />

          <StatCard
            title="Subscription Ends"
            value={formatDate(endDate)}
            note="Current subscription expiry"
            icon={Clock}
            color="green"
          />
        </section>

        {/* CURRENT SUBSCRIPTION */}

        <section className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          <div className="relative overflow-hidden rounded-2xl bg-[#10265F] p-6 text-white shadow-sm xl:col-span-2">
            <div className="pointer-events-none absolute -right-10 -top-14 h-56 w-56 rounded-full border-[35px] border-white/5" />

            <div className="pointer-events-none absolute -bottom-20 right-40 h-48 w-48 rounded-full bg-[#FF4778]/10 blur-2xl" />

            <div className="relative">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Crown size={20} className="text-[#FF7897]" />

                    <span className="text-sm font-semibold text-blue-100">
                      Current Subscription
                    </span>
                  </div>

                  <h2 className="mt-3 text-3xl font-extrabold">
                    {currentPlanName}
                  </h2>

                  <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100">
                    {activePlan?.description ||
                      "Your current Equilx IELTS subscription details."}
                  </p>
                </div>

                <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold">
                  {getStatusLabel(subscriptionStatus)}
                </span>
              </div>

              <div className="mt-7 flex flex-wrap items-end gap-2">
                <span className="text-4xl font-extrabold">
                  {formatCurrency(currentPrice, currency)}
                </span>

                <span className="pb-1 text-sm text-blue-200">
                  / {currentDuration} month(s)
                </span>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                  <div className="flex items-center gap-2 text-blue-200">
                    <CalendarDays size={16} />

                    <p className="text-xs">Subscription started</p>
                  </div>

                  <p className="mt-2 text-base font-bold">
                    {formatDate(startDate)}
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                  <div className="flex items-center gap-2 text-blue-200">
                    <Clock size={16} />

                    <p className="text-xs">Subscription expires</p>
                  </div>

                  <p className="mt-2 text-base font-bold">
                    {formatDate(endDate)}
                  </p>
                </div>
              </div>

              <div className="mt-7">
                <button
                  type="button"
                  onClick={() =>
                    document
                      .getElementById("available-plans")
                      ?.scrollIntoView({ behavior: "smooth" })
                  }
                  className="flex items-center gap-2 rounded-xl bg-[#FF4778] px-4 py-3 text-sm font-semibold text-white transition hover:bg-rose-500"
                >
                  <ArrowUpRight size={17} />
                  Explore Plans
                </button>
              </div>
            </div>
          </div>

          {/* BILLING INFORMATION */}

          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm dark:border-[#3B3441] dark:bg-[#211E27]">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">
                <ShieldCheck size={22} />
              </div>

              <div>
                <h2 className="font-bold text-[#10265F] dark:text-[#E8E2EF]">
                  Billing Information
                </h2>

                <p className="mt-1 text-xs text-slate-400 dark:text-[#91899B]">
                  Your subscription details
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-4">
              <div className="rounded-xl bg-slate-50 p-4 dark:bg-[#19171E]">
                <p className="text-xs text-slate-400 dark:text-[#91899B]">
                  Subscription status
                </p>

                <p className="mt-2 text-lg font-extrabold text-[#10265F] dark:text-[#E8E2EF]">
                  {getStatusLabel(subscriptionStatus)}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-4 dark:bg-[#19171E]">
                <p className="text-xs text-slate-400 dark:text-[#91899B]">
                  Subscription expiry
                </p>

                <p className="mt-2 text-lg font-extrabold text-[#10265F] dark:text-[#E8E2EF]">
                  {formatDate(endDate)}
                </p>
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50 p-3 dark:border-blue-900/50 dark:bg-blue-950/25">
                <AlertCircle
                  size={17}
                  className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400"
                />

                <p className="text-xs leading-5 text-blue-700 dark:text-blue-300">
                  Subscription activation and validity are managed by the
                  billing system after successful payment verification.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm dark:border-[#3B3441] dark:bg-[#211E27]">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-[#3B3441]">
              <div className="flex items-center gap-3">
                <CreditCard className="text-[#FF4778]" size={20} />
                <div>
                  <h2 className="font-bold text-[#10265F] dark:text-[#E8E2EF]">Payment history</h2>
                  <p className="text-xs text-slate-500 dark:text-[#B0A5BD]">Student and institute plans on this account</p>
                </div>
              </div>
              <button type="button" onClick={() => loadSubscriptionData(true)} aria-label="Refresh payment and plan history" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-[#302B36]">
                <RefreshCw size={16} />
              </button>
            </div>
            {paymentHistory.length ? (
              <div className="divide-y divide-slate-100 dark:divide-[#3B3441]">
                {paymentHistory.map((payment) => (
                  <div key={payment.paymentId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#10265F] dark:text-[#E8E2EF]">{payment.subscription?.plan?.name || "Subscription plan"}</p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-[#B0A5BD]">{formatDate(payment.paidAt || payment.createdAt)} · {payment.subscription?.plan?.ownerType === "INSTITUTE" ? "Institute" : "Student"} plan</p>
                      {payment.subscription?.startsAt && <p className="mt-1 text-xs text-slate-500 dark:text-[#B0A5BD]">Valid {formatDate(payment.subscription.startsAt)} – {formatDate(payment.subscription.endsAt)}</p>}
                      {payment.providerPaymentId && <p className="mt-1 break-all text-[11px] text-slate-400 dark:text-[#91899B]">Razorpay payment: {payment.providerPaymentId}</p>}
                      {payment.orderId && <p className="mt-1 break-all text-[11px] text-slate-400 dark:text-[#91899B]">Order: {payment.orderId}</p>}
                      {payment.invoice?.invoiceNumber && <p className="mt-1 text-xs text-slate-500 dark:text-[#B0A5BD]">Invoice {payment.invoice.invoiceNumber}</p>}
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-[#10265F] dark:text-[#E8E2EF]">{formatCurrency(payment.amount, payment.currency)}</p>
                      <span className={`mt-1 inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${payment.paymentStatus === "SUCCEEDED" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" : "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"}`}>
                        {getStatusLabel(payment.paymentStatus)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="px-5 py-8 text-center text-sm text-slate-500 dark:text-[#B0A5BD]">No payments have been recorded for this account yet.</p>
            )}
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm dark:border-[#3B3441] dark:bg-[#211E27]">
            <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 dark:border-[#3B3441]">
              <FileText className="text-[#FF4778]" size={20} />
              <div>
                <h2 className="font-bold text-[#10265F] dark:text-[#E8E2EF]">Invoices</h2>
                <p className="text-xs text-slate-500 dark:text-[#B0A5BD]">Invoices issued for successful payments</p>
              </div>
            </div>
            {invoices.length ? (
              <div className="divide-y divide-slate-100 dark:divide-[#3B3441]">
                {invoices.map((invoice) => (
                  <div key={invoice.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <div>
                      <p className="font-semibold text-[#10265F] dark:text-[#E8E2EF]">{invoice.invoiceNumber}</p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-[#B0A5BD]">{invoice.subscription?.plan?.name || "Subscription"} · {formatDate(invoice.issuedAt)} · {invoice.status}</p>
                      {invoice.subscription?.startsAt && <p className="mt-1 text-xs text-slate-500 dark:text-[#B0A5BD]">Plan valid {formatDate(invoice.subscription.startsAt)} – {formatDate(invoice.subscription.endsAt)}</p>}
                    </div>
                    <div className="flex items-center gap-3">
                      <p className="font-bold text-[#10265F] dark:text-[#E8E2EF]">{formatCurrency(invoice.totalAmount, invoice.currency)}</p>
                      <button type="button" onClick={() => downloadInvoice(invoice)} disabled={downloadingInvoiceId === invoice.id} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#10265F] disabled:opacity-50 dark:border-[#514A5A] dark:text-[#E8E2EF]">
                        <Download size={14} /> {downloadingInvoiceId === invoice.id ? "Downloading…" : "PDF"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="px-5 py-8 text-center text-sm text-slate-500 dark:text-[#B0A5BD]">No invoices are available yet.</p>
            )}
          </div>
        </section>

        {/* AVAILABLE PLANS */}

        <section id="available-plans">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-[#10265F] dark:text-[#E8E2EF]">
                Available Plans
              </h2>

              <p className="mt-1 text-sm text-slate-500 dark:text-[#B0A5BD]">
                Compare plans and choose the right subscription for your IELTS preparation.
              </p>
            </div>

            <span className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-[#FF2454] dark:bg-rose-950/40 dark:text-rose-300">
              {plans.length} Plans Available
            </span>
          </div>

          {plans.length === 0 ? (
            <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center dark:border-[#3B3441] dark:bg-[#211E27]">
              <CreditCard
                size={32}
                className="mx-auto text-slate-300 dark:text-[#655D6D]"
              />

              <p className="mt-3 text-sm font-semibold text-[#10265F] dark:text-[#E8E2EF]">
                No plans available
              </p>

              <p className="mt-1 text-xs text-slate-500 dark:text-[#B0A5BD]">
                There are currently no subscription plans available.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {plans.map((plan) => (
                <PlanCard
                  key={plan.id}
                  plan={plan}
                  currentPlanCode={currentPlanCode}
                  onSelect={setPlanModal}
                  loading={paymentLoading}
                />
              ))}
            </div>
          )}
        </section>

        {/* FOOTER */}

        <footer className="pb-2 text-center text-xs text-slate-400 dark:text-[#91899B]">
          Equilx IELTS · Student Portal
        </footer>
      </main>

      {/* PLAN MODAL */}

      {planModal && (
        <PlanModal
          key={planModal.version?.id || planModal.id}
          plan={planModal}
          paymentError={notice?.type === "error" ? notice.message : ""}
          onClose={() => setPlanModal(null)}
          onConfirm={confirmPlan}
          loading={paymentLoading}
        />
      )}
    </StudentLayout>
  );
}
