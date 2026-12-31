

export const getPayload = (response) => response?.data ?? response ?? {};

export const getList = (response) => {
  const data = getPayload(response);
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.items)) return data.items;
  if (Array.isArray(data.tests)) return data.tests;
  return [];
};

export const getErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "Something went wrong. Please try again.";

export const getSkillName = (module) => {
  const value = [
    module?.section,
    module?.name,
    module?.title,
    module?.type,
    module?.moduleType,
    module?.skill,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (value.includes("listen")) return "Listening";
  if (value.includes("read")) return "Reading";
  if (value.includes("writ")) return "Writing";
  if (value.includes("speak")) return "Speaking";
  return "Other";
};

export const formatDuration = (seconds) => {
  if (!seconds || Number.isNaN(Number(seconds))) return "—";
  return `${Math.ceil(Number(seconds) / 60)} min`;
};

export const getModules = (test) => {
  const modules = test?.publishedVersion?.modules;
  return Array.isArray(modules) ? modules : [];
};

export const getVersion = (test) =>
  test?.publishedVersion || test?.test?.publishedVersion || null;

