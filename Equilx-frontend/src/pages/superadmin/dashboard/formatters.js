

// ==================================================
// FORMATTERS
// ==================================================

export function toNumber(value) {
  if (
    value === null ||
    value === undefined ||
    value === "" ||
    typeof value === "boolean"
  ) {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : null;
}

export function formatNumber(value) {
  const number = toNumber(value);

  if (number === null) return "—";

  return new Intl.NumberFormat("en-IN").format(number);
}

export function formatCurrency(value, currency = "INR") {
  const number = toNumber(value);

  if (number === null || !currency) return "—";

  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 6,
    }).format(number);
  } catch {
    return `${formatNumber(number)} ${currency}`;
  }
}

export function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  });
}

export function formatDateTime(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatMonth(value) {
  if (!value) return "—";

  const text = String(value);

  if (/^\d{4}-\d{2}$/.test(text)) {
    const date = new Date(`${text}-01T00:00:00Z`);

    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleDateString("en-IN", {
        month: "short",
        year: "2-digit",
        timeZone: "UTC",
      });
    }
  }

  return text;
}

export function formatPercent(value) {
  const number = toNumber(value);

  return number === null
    ? "—"
    : `${number.toFixed(1)}%`;
}

export function formatBytes(value) {
  const number = toNumber(value);

  if (number === null || number < 0) {
    return "—";
  }

  if (number === 0) return "0 B";

  const units = ["B", "KB", "MB", "GB", "TB"];

  const index = Math.min(
    Math.floor(Math.log(number) / Math.log(1024)),
    units.length - 1
  );

  return `${(number / 1024 ** index).toFixed(
    index === 0 ? 0 : 1
  )} ${units[index]}`;
}

export function formatUptime(value) {
  if (!value) return "—";

  if (typeof value === "string") return value;

  const days = toNumber(value.days);
  const hours = toNumber(value.hours);
  const minutes = toNumber(value.minutes);

  if (
    days === null &&
    hours === null &&
    minutes === null
  ) {
    return "—";
  }

  return `${days ?? 0}d ${hours ?? 0}h ${minutes ?? 0}m`;
}

export function formatLabel(value) {
  if (!value) return "Unknown";

  return String(value)
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function getRangeLabel(days) {
  return days === 365
    ? "Last 12 months"
    : `Last ${days} days`;
}
