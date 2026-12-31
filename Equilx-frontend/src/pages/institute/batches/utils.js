

export function getApiError(error) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error?.message ||
    error?.message ||
    "Something went wrong. Please try again."
  );
}

// Format backend timestamps for display.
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

// Generate initials for trainer avatars.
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

// Extract the actual trainer name from a membership response.
export function getTrainerName(trainer) {
  return (
    trainer?.user?.profile?.name ||
    trainer?.user?.name ||
    trainer?.user?.email ||
    trainer?.email ||
    "Unknown trainer"
  );
}

// Summary card.
