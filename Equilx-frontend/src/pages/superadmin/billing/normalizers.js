import { customerName, customerEmail } from "./formatters.js";

export function normalizePlan(raw) {
  const version =
    raw?.versions?.[0] ||
    raw?.currentVersion ||
    raw?.version ||
    {};

  return {
    id: raw.id,

    code: raw.code,

    name:
      raw.name ||
      raw.code ||
      "Unnamed plan",

    ownerType: raw.ownerType,

    audience:
      raw.ownerType === "INSTITUTE"
        ? "Institutes"
        : "Individual students",

    description: raw.description || "",

    price:
      version.priceInclGst ??
      version.price ??
      null,

    currency:
      version.currency || "INR",

    durationMonths:
      version.durationMonths ?? null,

    isLifetime:
      Boolean(version.isLifetime),

    gstRate:
      version.gstRate ?? null,

    versionId:
      version.id || null,

    versionNumber:
      version.version ?? null,

    subscribers:
      raw._count?.subscriptions ??
      raw.subscriberCount ??
      null,

    status:
      raw.isActive ? "Active" : "Inactive",
  };
}

export function normalizePayment(raw) {
  return {
    id: raw.id || raw.paymentId,

    reference:
      raw.providerOrderId ||
      raw.orderId ||
      raw.id,

    customer: customerName(raw),

    email: customerEmail(raw),

    ownerType: raw.ownerType,

    plan:
      raw.plan?.name ||
      raw.subscription?.plan?.name ||
      "—",

    planId:
      raw.plan?.id ||
      raw.subscription?.planId ||
      null,

    amount:
      raw.amountInclGst ??
      raw.amount ??
      null,

    currency:
      raw.currency || "INR",

    date:
      raw.paidAt ||
      raw.createdAt,

    provider:
      raw.provider || "—",

    status:
      raw.paymentStatus ||
      raw.status ||
      "UNKNOWN",

    refundCount:
      raw.refundCount ?? null,

    invoiceCount:
      raw.invoiceCount ?? null,

    raw,
  };
}

export function normalizeRefund(raw) {
  return {
    id: raw.id || raw.refundId,

    paymentId:
      raw.paymentId,

    customer:
      customerName(raw),

    email:
      customerEmail(raw),

    ownerType:
      raw.ownerType,

    plan:
      raw.plan?.name || "—",

    amount:
      raw.refundAmount ??
      raw.amount ??
      null,

    currency:
      raw.currency || "INR",

    reason:
      raw.reason || "—",

    date:
      raw.refundedAt ||
      raw.createdAt,

    status:
      raw.refundStatus ||
      raw.status ||
      "UNKNOWN",

    raw,
  };
}

export function normalizeInvoice(raw) {
  return {
    id:
      raw.id || raw.invoiceId,

    invoiceNumber:
      raw.invoiceNumber,

    paymentId:
      raw.paymentId,

    customer:
      customerName(raw),

    email:
      customerEmail(raw),

    ownerType:
      raw.ownerType,

    plan:
      raw.plan?.name || "—",

    documentType:
      raw.documentType,

    amount:
      raw.totalAmount ??
      raw.amount ??
      null,

    currency:
      raw.currency || "INR",

    date:
      raw.issuedAt ||
      raw.createdAt,

    status:
      raw.status || "UNKNOWN",

    raw,
  };
}

export const NORMALIZERS = {
  Payments: normalizePayment,
  Refunds: normalizeRefund,
  Invoices: normalizeInvoice,
};
