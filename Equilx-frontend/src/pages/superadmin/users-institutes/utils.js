export const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export const getErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.response?.data?.error?.message ||
  error?.message ||
  "Something went wrong. Please try again.";

export const normalizeUser = (user) => ({
  id: user.id,
  name: user.profile?.name || "Unnamed User",
  email: user.email || "—",
  phone: user.profile?.phone || "",
  role: user.platformRole === "SUPER_ADMIN" ? "Super Admin" : "User",
  status: user.isActive ? "Active" : "Inactive",
  joined: formatDate(user.createdAt),
  raw: user,
});

export const normalizeInstitute = (institute) => ({
  id: institute.id,
  name: institute.name || "Unnamed Institute",
  code: institute.slug || "—",
  users: institute._count?.memberships ?? 0,
  status: institute.status || "UNKNOWN",
  joined: formatDate(institute.createdAt),
  raw: institute,
});

export const normalizeStatus = (status) => {
  const value = String(status || "").toUpperCase();

  if (value === "ACTIVE") return "Active";
  if (value === "INACTIVE") return "Inactive";
  if (value === "SUSPENDED") return "Suspended";
  if (value === "PENDING_APPROVAL") return "Pending";
  if (value === "REVOKED") return "Revoked";

  return status || "Unknown";
};
