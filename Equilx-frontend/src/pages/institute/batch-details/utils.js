

export function getApiError(error) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error?.message ||
    error?.message ||
    "Something went wrong. Please try again."
  );
}

export function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function getInitials(value) {
  if (!value) return "NA";

  return value
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

// Works for both membership objects and batch-member objects.
export function getPersonName(item) {
  return (
    item?.user?.profile?.name ||
    item?.user?.name ||
    item?.name ||
    item?.user?.email ||
    item?.email ||
    "Unknown student"
  );
}

export function getPersonEmail(item) {
  return item?.user?.email || item?.email || "";
}

export function getPersonId(item) {
  return item?.userId || item?.user?.id || item?.id;
}

