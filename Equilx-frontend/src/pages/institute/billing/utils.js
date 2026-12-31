import { Zap, Crown, Building2 } from "lucide-react";

export const getPayload = (response) => {
  return response?.data?.data ?? response?.data ?? response;
};

export const formatCurrency = (amount, currency = "INR") => {
  const value = Number(amount ?? 0);

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(value);
};

export const formatDate = (date) => {
  if (!date) return "Not available";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "Not available";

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

export const getPlanSeats = (plan) => {
  const version = plan?.version ?? {};

  return (
    version.maxStudents ??
    version.studentLimit ??
    version.maxSeats ??
    version.seatLimit ??
    version.quotas?.students ??
    null
  );
};

export const getPlanIcon = (plan) => {
  const code = String(plan?.code ?? "").toLowerCase();

  if (code.includes("pro")) return Crown;
  if (code.includes("free")) return Zap;

  return Building2;
};

export const getStatusLabel = (status) => {
  if (!status) return "Unknown";

  return String(status)
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

// --------------------------------------------------
// STAT CARD
// --------------------------------------------------

