

export const cn = (...classes) => classes.filter(Boolean).join(" ");

export function unwrap(response) {
  let value = response?.data ?? response;

  if (value?.data !== undefined) {
    value = value.data;
  }

  return value;
}

export function getArray(response, keys = []) {
  const value = unwrap(response);

  if (Array.isArray(value)) return value;

  for (const key of keys) {
    if (Array.isArray(value?.[key])) return value[key];
  }

  return [];
}

export function getError(error) {
  return (
    error?.response?.data?.message ||
    error?.message ||
    "Something went wrong. Please try again."
  );
}

