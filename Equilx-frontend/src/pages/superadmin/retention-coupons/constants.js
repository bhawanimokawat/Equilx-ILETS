import { Ticket, Receipt, Database, ShieldCheck, Trash2 } from "lucide-react";

// ==================================================
// VERIFIED BACKEND ENUMS
// ==================================================

export const PLAN_CODES = [
  "FREE",
  "STUDENT_PRO",
  "INSTITUTE_6_MONTH",
  "INSTITUTE_12_MONTH",
];

export const HOLD_SCOPES = [
  "DATA_CATEGORY",
  "USER",
  "INSTITUTE",
  "RECORD",
];

export const TARGET_TYPES = [
  "USER",
  "INSTITUTE",
];

export const JOB_TYPES = [
  "AUDIT_LOGS",
  "SECURITY_EVENTS",
  "ATTEMPT_DETAILS",
  "WRITING_SPEAKING_DETAILS",
  "MESSAGES",
  "ATTACHMENTS",
  "NOTIFICATIONS",
  "CRM_LEADS",
  "ACCOUNT_DELETION",
  "INSTITUTE_DELETION",
];

export const TABS = [
  {
    key: "coupons",
    label: "Coupons",
    icon: Ticket,
  },
  {
    key: "redemptions",
    label: "Redemptions",
    icon: Receipt,
  },
  {
    key: "jobs",
    label: "Retention Jobs",
    icon: Database,
  },
  {
    key: "holds",
    label: "Legal Holds",
    icon: ShieldCheck,
  },
  {
    key: "deletions",
    label: "Deletion Requests",
    icon: Trash2,
  },
];

export const STATUS_OPTIONS = {
  coupons: [
    "ACTIVE",
    "INACTIVE",
    "EXPIRED",
    "UPCOMING",
  ],

  redemptions: [
    "RESERVED",
    "APPLIED",
    "CANCELLED",
    "EXPIRED",
  ],

  jobs: [
    "RUNNING",
    "COMPLETED",
    "COMPLETED_WITH_ERRORS",
    "FAILED",
  ],

  holds: [
    "ACTIVE",
    "EXPIRED",
    "RELEASED",
  ],

  deletions: [
    "REQUESTED",
    "VERIFICATION_REQUIRED",
    "VERIFIED",
    "APPROVED",
    "PROCESSING",
    "COMPLETED",
    "REJECTED",
    "CANCELLED",
    "FAILED",
  ],
};
