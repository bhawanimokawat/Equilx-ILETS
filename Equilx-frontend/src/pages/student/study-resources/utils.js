import { resourceImages } from "./constants.js";

export const getResponseData = (response) =>
  response?.data?.data ?? response?.data ?? response ?? {};

export const getResourceList = (response) => {
  const data = getResponseData(response);

  return Array.isArray(data?.materials)
    ? data.materials
    : [];
};

export const getPagination = (response, currentPage) => {
  const data = getResponseData(response);
  const pagination = data?.pagination ?? {};

  return {
    page: Number(pagination.page ?? currentPage),
    totalPages: Math.max(
      1,
      Number(pagination.totalPages ?? 1)
    ),
    total: Number(pagination.total ?? 0),
  };
};

export const getResourceId = (resource) => resource?.id;

export const getResourceTitle = (resource) =>
  resource?.title || "Untitled resource";

export const getResourceDescription = (resource) =>
  resource?.description ||
  "Open this resource to view its details.";

export const getResourceCategory = (resource) =>
  resource?.category || "General";

export const getResourceImage = (resource, index = 0) =>
  resource?.imageUrl ||
  resourceImages[index % resourceImages.length];

export const getResourceColor = (category = "") => {
  const value = String(category).toLowerCase();

  if (value.includes("vocabulary")) return "purple";
  if (value.includes("grammar")) return "green";
  if (value.includes("essay") || value.includes("writing")) {
    return "blue";
  }

  return "rose";
};

export const getResourceType = (resource) =>
  resource?.type || "Study material";

export const getResourceDuration = (resource) =>
  resource?.duration || "—";

export const getResourceLevel = (resource) =>
  resource?.level || "All levels";

export const getResourceUrl = (resource) =>
  resource?.resourceUrl || "";

export const hasPdf = (resource) =>
  Boolean(resource?.fileKey || resource?.fileName);

export const getErrorMessage = (error, fallback) =>
  error?.response?.data?.error?.message ||
  error?.response?.data?.message ||
  error?.message ||
  fallback;

// =====================================================
// REUSABLE COMPONENTS
// =====================================================

