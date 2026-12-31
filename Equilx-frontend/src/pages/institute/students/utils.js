

export function getErrorMessage(error, fallback) {
  return (
    error?.response?.data?.error?.message ||
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
}

export function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function getInitials(name) {
  if (!name) return "S";

  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();
}

export function getMembershipStatusLabel(status) {
  const labels = {
    ACTIVE: "Active",
    PENDING_APPROVAL: "Pending Approval",
    SUSPENDED: "Suspended",
    REVOKED: "Revoked",
  };

  return labels[status] || status || "Unknown";
}

export function getInvitationStatusLabel(status) {
  const labels = {
    PENDING: "Pending",
    ACCEPTED_PENDING_APPROVAL: "Awaiting Approval",
    APPROVED: "Approved",
    REJECTED: "Rejected",
    EXPIRED: "Expired",
    CANCELLED: "Cancelled",
  };

  return labels[status] || status || "Unknown";
}

export function getMembershipStatusClass(status) {
  const styles = {
    ACTIVE:
      "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
    PENDING_APPROVAL:
      "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
    SUSPENDED:
      "bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400",
    REVOKED:
      "bg-rose-50 text-rose-500 dark:bg-rose-500/15 dark:text-rose-400",
  };

  return styles[status] || "bg-slate-100 text-slate-600 dark:bg-[#302A36] dark:text-[#B0A5BD]";
}

export function getInvitationStatusClass(status) {
  const styles = {
    PENDING:
      "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400",
    ACCEPTED_PENDING_APPROVAL:
      "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
    APPROVED:
      "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
    REJECTED:
      "bg-rose-50 text-rose-500 dark:bg-rose-500/15 dark:text-rose-400",
    EXPIRED:
      "bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400",
    CANCELLED:
      "bg-slate-100 text-slate-600 dark:bg-[#302A36] dark:text-[#B0A5BD]",
  };

  return styles[status] || "bg-slate-100 text-slate-600 dark:bg-[#302A36] dark:text-[#B0A5BD]";
}

// Statistics Card
