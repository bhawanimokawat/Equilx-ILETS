

export function unwrap(response) {
  let value = response?.data ?? response;

  if (value?.data !== undefined) {
    value = value.data;
  }

  return value;
}

export function getArray(response) {
  const value = unwrap(response);

  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.items)) return value.items;
  if (Array.isArray(value?.conversions)) return value.conversions;
  if (Array.isArray(value?.data)) return value.data;

  return [];
}

export function getError(error) {
  const response = error?.response?.data;
  const apiError = response?.error;

  const message =
    apiError?.message ||
    response?.message ||
    error?.message ||
    "Something went wrong. Please try again.";

  const details = apiError?.details || response?.details;

  if (Array.isArray(details) && details.length > 0) {
    return [
      message,
      ...details.map((detail) =>
        detail.path
          ? `${detail.path}: ${detail.message}`
          : detail.message
      ),
    ].join("\n");
  }

  return message;
}

