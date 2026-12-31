

export function extractInstitute(response) {
  return (
    response?.data?.institute ||
    response?.data?.profile ||
    response?.data ||
    response?.institute ||
    response?.profile ||
    response
  );
}

export function extractAdmin(response) {
  return (
    response?.data?.user ||
    response?.user ||
    response?.data ||
    response
  );
}

export function getErrorMessage(error, fallback) {
  return (
    error?.response?.data?.error?.message ||
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
}

export function formatDate(value) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not available";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

