import { useCallback, useEffect, useMemo, useState } from "react";
import subscriptionService from "../../../services/student/subscriptionService";
import { getPayload, getList, getSubscriptionData } from "./utils.js";
import { getIdempotencyKey, loadRazorpayScript } from "./razorpay.js";

export function useSubscriptionPlans() {
  const [plans, setPlans] = useState([]);
  const [subscription, setSubscription] = useState(null);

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
      ]);

      const [plansResult, subscriptionResult] = results;

      if (plansResult.status === "fulfilled") {
        const payload = getPayload(plansResult.value);

        const individualPlans = getList(payload).filter(
          (plan) =>
            !plan.ownerType ||
            plan.ownerType === "INDIVIDUAL"
        );

        setPlans(individualPlans);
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
    } catch (err) {
      console.error("Subscription data error:", err);
      setError("Unable to load subscription information.");
    } finally {
      setLoading(false);
    }
  }, []);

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

  return {
    plans,
    subscription,
    loading,
    paymentLoading,
    planModal,
    setPlanModal,
    notice,
    setNotice,
    error,
    loadSubscriptionData,
    currentPlanCode,
    currentPlanName,
    subscriptionStatus,
    isSubscriptionActive,
    activePlan,
    currentPrice,
    currency,
    startDate,
    endDate,
    currentDuration,
    confirmPlan
  };
}
