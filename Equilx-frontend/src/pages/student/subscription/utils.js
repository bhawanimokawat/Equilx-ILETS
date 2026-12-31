import { Crown, Zap, Sparkles } from "lucide-react";

export const getPayload = (response) =>
  response?.data?.data ?? response?.data ?? response;

export const getList = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.plans)) return payload.plans;
  return [];
};

export const formatCurrency = (amount, currency = "INR") => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number(amount ?? 0));
};

export const formatDate = (date) => {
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

export const getPlanPrice = (plan) => {
  return Number(
    plan?.version?.priceInclGst ??
      plan?.version?.price ??
      0
  );
};

export const getPlanDuration = (plan) => {
  return Number(plan?.version?.durationMonths ?? 1);
};

export const getPlanIcon = (code = "") => {
  const value = String(code).toLowerCase();

  if (value.includes("pro")) return Crown;
  if (value.includes("free")) return Zap;

  return Sparkles;
};

export const getStatusLabel = (status) => {
  if (!status) return "Not subscribed";

  return String(status)
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

export const getSubscriptionData = (payload) => {
  return (
    payload?.subscription ??
    payload?.currentSubscription ??
    payload ??
    null
  );
};

