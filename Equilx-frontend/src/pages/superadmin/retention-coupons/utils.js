

// ==================================================
// HELPERS
// ==================================================

export function humanize(value) {
  if (!value) return "—";

  return String(value)
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) =>
      char.toUpperCase()
    );
}

export function count(value) {
  if (
    value === null ||
    value === undefined ||
    value === "" ||
    !Number.isFinite(Number(value))
  ) {
    return "—";
  }

  return Number(value).toLocaleString("en-IN");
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
      currency,
      maximumFractionDigits: 2,
    }).format(Number(value));
  } catch {
    return `${currency} ${value}`;
  }
}

export function dateLabel(value) {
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

export function toLocalInput(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Date(
    date.getTime() -
      date.getTimezoneOffset() * 60000
  )
    .toISOString()
    .slice(0, 16);
}

export function toISO(value) {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid date.");
  }

  return date.toISOString();
}

export function getError(error) {
  return (
    error?.response?.data?.error?.message ||
    error?.message ||
    "Unable to complete the request."
  );
}

export function holdStatus(hold) {
  if (
    hold.releasedAt ||
    hold.isActive === false
  ) {
    return hold.releasedAt
      ? "RELEASED"
      : "INACTIVE";
  }

  if (
    hold.expiresAt &&
    new Date(hold.expiresAt).getTime() <=
      Date.now()
  ) {
    return "EXPIRED";
  }

  return hold.isActive === true
    ? "ACTIVE"
    : "UNKNOWN";
}

export function recordStatus(type, row) {
  return type === "holds"
    ? holdStatus(row)
    : row.status || "UNKNOWN";
}

export function discountLabel(coupon) {
  return coupon.discountType === "PERCENTAGE"
    ? `${coupon.discountValue}%`
    : money(
        coupon.discountValue,
        coupon.currency || "INR"
      );
}

export function validateUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );
}

export function validateReason(value) {
  const reason = value.trim();

  if (
    reason.length < 3 ||
    reason.length > 200
  ) {
    throw new Error(
      "Reason must contain 3–200 characters."
    );
  }

  return reason;
}

export function positiveAmount(value, label) {
  const number = Number(value);

  if (
    !String(value).trim() ||
    !Number.isFinite(number) ||
    number <= 0 ||
    number > 9999999999.99 ||
    Math.abs(
      number * 100 - Math.round(number * 100)
    ) > 0.00001
  ) {
    throw new Error(
      `${label} must be a positive amount with up to two decimal places.`
    );
  }

  return number;
}

export function optionalAmount(value, label) {
  if (
    value === "" ||
    value === null ||
    value === undefined
  ) {
    return null;
  }

  return positiveAmount(value, label);
}

export function positiveInteger(value, label) {
  const number = Number(value);

  if (
    !Number.isInteger(number) ||
    number < 1 ||
    number > 1000000
  ) {
    throw new Error(
      `${label} must be between 1 and 1,000,000.`
    );
  }

  return number;
}
