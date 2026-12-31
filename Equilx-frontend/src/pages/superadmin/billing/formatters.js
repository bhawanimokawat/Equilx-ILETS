

// ==================================================
// HELPERS
// ==================================================

export function unwrap(response) {
  if (response?.success !== true) {
    throw new Error(
      response?.error?.message ||
        response?.message ||
        "Invalid server response."
    );
  }

  return response.data;
}

export function asArray(value) {
  if (Array.isArray(value)) return value;

  const candidates = [
    value?.items,
    value?.plans,
    value?.payments,
    value?.refunds,
    value?.invoices,
    value?.records,
    value?.results,
  ];

  return (
    candidates.find(Array.isArray) || []
  );
}

export function errorMessage(error) {
  return (
    error?.response?.data?.error?.message ||
    error?.response?.data?.message ||
    error?.message ||
    "Unable to complete the request."
  );
}

export function money(value, currency = "INR") {
  if (
    value === null ||
    value === undefined ||
    value === "" ||
    !Number.isFinite(Number(value))
  ) {
    return "—";
  }

  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 2,
    }).format(Number(value));
  } catch {
    return `${currency} ${value}`;
  }
}

export function numberLabel(value) {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(Number(value))
  ) {
    return "—";
  }

  return new Intl.NumberFormat("en-IN").format(
    Number(value)
  );
}

export function dateLabel(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function dateTimeLabel(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function humanize(value) {
  if (!value) return "Unknown";

  return String(value)
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) =>
      char.toUpperCase()
    );
}

export function customerName(raw) {
  return (
    raw?.owner?.name ||
    raw?.buyerName ||
    raw?.institute?.name ||
    raw?.user?.name ||
    raw?.user?.email ||
    raw?.subscription?.institute?.name ||
    raw?.subscription?.user?.email ||
    "—"
  );
}

export function customerEmail(raw) {
  return (
    raw?.owner?.email ||
    raw?.buyerEmail ||
    raw?.user?.email ||
    raw?.institute?.email ||
    raw?.subscription?.user?.email ||
    "—"
  );
}
