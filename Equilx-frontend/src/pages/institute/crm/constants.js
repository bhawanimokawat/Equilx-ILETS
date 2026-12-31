

export const LEAD_STATUSES = [
  "NEW",
  "CONTACTED",
  "DEMO_BOOKED",
  "NEGOTIATION",
  "ENROLLED",
  "LOST",
];

export const STATUS_LABELS = {
  NEW: "New",
  CONTACTED: "Contacted",
  DEMO_BOOKED: "Demo Booked",
  NEGOTIATION: "Negotiation",
  ENROLLED: "Enrolled",
  LOST: "Lost",
};

export const STATUS_STYLES = {
  NEW: "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400",
  CONTACTED:
    "bg-purple-50 text-purple-600 dark:bg-purple-500/10 dark:text-purple-400",
  DEMO_BOOKED:
    "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400",
  NEGOTIATION:
    "bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400",
  ENROLLED:
    "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400",
  LOST: "bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400",
};

export const PIPELINE_STAGES = [
  { name: "NEW", color: "bg-blue-500", bg: "bg-blue-50 dark:bg-blue-500/10" },
  {
    name: "CONTACTED",
    color: "bg-purple-500",
    bg: "bg-purple-50 dark:bg-purple-500/10",
  },
  {
    name: "DEMO_BOOKED",
    color: "bg-amber-500",
    bg: "bg-amber-50 dark:bg-amber-500/10",
  },
  {
    name: "NEGOTIATION",
    color: "bg-orange-500",
    bg: "bg-orange-50 dark:bg-orange-500/10",
  },
  {
    name: "ENROLLED",
    color: "bg-emerald-500",
    bg: "bg-emerald-50 dark:bg-emerald-500/10",
  },
  { name: "LOST", color: "bg-rose-500", bg: "bg-rose-50 dark:bg-rose-500/10" },
];

export const PAGE_LIMIT = 20;

