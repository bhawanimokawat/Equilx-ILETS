import { CreditCard, Receipt, RotateCcw, Package } from "lucide-react";
import { getPaymentHistory, getPaymentById, getRefundHistory, getRefundById, getInvoices, getInvoiceById } from "../../../services/super-admin/billing.service.js";

// ==================================================
// CONFIGURATION
// ==================================================

export const PLAN_CODES = [
  "FREE",
  "STUDENT_PRO",
  "INSTITUTE_6_MONTH",
  "INSTITUTE_12_MONTH",
];

export const EMPTY_PLAN = {
  code: "STUDENT_PRO",
  name: "",
  ownerType: "INDIVIDUAL",
  description: "",
  price: "",
  durationMonths: "1",
  isLifetime: false,
  gstRate: "18",
  currency: "INR",
};

export const TABS = [
  {
    name: "Payments",
    icon: CreditCard,
  },
  {
    name: "Refunds",
    icon: RotateCcw,
  },
  {
    name: "Plans",
    icon: Package,
  },
  {
    name: "Invoices",
    icon: Receipt,
  },
];

export const PAYMENT_STATUSES = [
  "CREATED",
  "PENDING",
  "SUCCEEDED",
  "FAILED",
  "PARTIALLY_REFUNDED",
  "REFUNDED",
  "EXPIRED",
];

export const REFUND_STATUSES = [
  "CREATED",
  "PENDING",
  "SUCCEEDED",
  "FAILED",
  "REFUNDED",
  "PARTIALLY_REFUNDED",
  "EXPIRED",
];

export const INVOICE_STATUSES = [
  "ISSUED",
  "VOID",
];

export const LIST_FUNCTIONS = {
  Payments: getPaymentHistory,
  Refunds: getRefundHistory,
  Invoices: getInvoices,
};

export const DETAIL_FUNCTIONS = {
  Payments: getPaymentById,
  Refunds: getRefundById,
  Invoices: getInvoiceById,
};
