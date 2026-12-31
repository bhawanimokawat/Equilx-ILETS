import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getUsers,
  updateUserStatus,
  getOrganizations,
  createOrganization,
  updateOrganization,
  getOrganizationById,
  getOrganizationMembers,
} from "../../../services/super-admin/userInstitute.service.js";
import { emptyInstitute } from "./constants.js";
import { getErrorMessage, normalizeUser, normalizeInstitute, normalizeStatus } from "./utils.js";

export function useUserInstituteManagement() {
  const [activeTab, setActiveTab] = useState("Users");

  const [users, setUsers] = useState([]);
  const [institutes, setInstitutes] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("All Roles");
  const [statusFilter, setStatusFilter] = useState("All Status");

  const [showModal, setShowModal] = useState(false);
  const [showDetails, setShowDetails] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [instituteForm, setInstituteForm] = useState(emptyInstitute);

  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const [usersResponse, institutesResponse] = await Promise.all([
        getUsers({ page: 1, limit: 100 }),
        getOrganizations({ page: 1, limit: 100 }),
      ]);

      // User API response: { success, data: { users, pagination } }
      const userPayload = usersResponse?.data;
      const userList = Array.isArray(userPayload)
        ? userPayload
        : userPayload?.users || [];

      // Organization response may expose the list as data or nested data.
      const organizationPayload = institutesResponse?.data;
      const organizationList = Array.isArray(organizationPayload)
        ? organizationPayload
        : organizationPayload?.data ||
          organizationPayload?.organizations ||
          [];

      setUsers(userList.map(normalizeUser));
      setInstitutes(organizationList.map(normalizeInstitute));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredUsers = useMemo(() => {
    const term = search.toLowerCase().trim();

    return users.filter((user) => {
      const matchesSearch = [
        user.name,
        user.email,
        user.phone,
        user.role,
      ].some((value) =>
        String(value || "").toLowerCase().includes(term)
      );

      return (
        matchesSearch &&
        (roleFilter === "All Roles" || user.role === roleFilter) &&
        (statusFilter === "All Status" || user.status === statusFilter)
      );
    });
  }, [users, search, roleFilter, statusFilter]);

  const filteredInstitutes = useMemo(() => {
    const term = search.toLowerCase().trim();

    return institutes.filter((institute) => {
      const matchesSearch = [
        institute.name,
        institute.code,
      ].some((value) =>
        String(value || "").toLowerCase().includes(term)
      );

      return (
        matchesSearch &&
        (statusFilter === "All Status" ||
          normalizeStatus(institute.status) === statusFilter)
      );
    });
  }, [institutes, search, statusFilter]);

  const activeUsers = users.filter(
    (user) => user.status === "Active"
  ).length;

  const activeInstitutes = institutes.filter(
    (institute) =>
      normalizeStatus(institute.status) === "Active"
  ).length;

  const inactiveUsers = users.filter(
    (user) => user.status === "Inactive"
  ).length;

  const resetFilters = () => {
    setSearch("");
    setRoleFilter("All Roles");
    setStatusFilter("All Status");
  };

  const openAddInstitute = () => {
    setEditingId(null);
    setInstituteForm(emptyInstitute);
    setShowModal(true);
  };

  const openEditInstitute = (institute) => {
    setEditingId(institute.id);
    setInstituteForm({
      name: institute.name,
      code: institute.code === "—" ? "" : institute.code,
    });
    setShowModal(true);
  };

  const handleSaveInstitute = async (event) => {
    event.preventDefault();

    const name = instituteForm.name.trim();
    const slug = instituteForm.code.trim().toLowerCase();

    if (!name || !slug) {
      setNotice("Institute name and slug are required.");
      return;
    }

    if (!/^[a-z0-9-]+$/.test(slug)) {
      setNotice(
        "Slug can contain only lowercase letters, numbers and hyphens."
      );
      return;
    }

    try {
      setActionLoading(true);
      setError("");

      if (editingId) {
        await updateOrganization(editingId, { name, slug });
        setNotice("Institute updated successfully.");
      } else {
        await createOrganization({ name, slug });
        setNotice("Institute created successfully.");
      }

      setShowModal(false);
      await loadData(true);
    } catch (err) {
      setNotice(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleUserStatus = async (user) => {
    const isActive = user.status !== "Active";

    const confirmed = window.confirm(
      `Are you sure you want to ${
        isActive ? "activate" : "deactivate"
      } ${user.name}'s account?`
    );

    if (!confirmed) return;

    try {
      setActionLoading(true);

      await updateUserStatus(user.id, isActive);

      setUsers((previous) =>
        previous.map((item) =>
          item.id === user.id
            ? {
                ...item,
                status: isActive ? "Active" : "Inactive",
              }
            : item
        )
      );

      setNotice(
        `${user.name} is now ${
          isActive ? "active" : "inactive"
        }.`
      );

      if (showDetails?.id === user.id) {
        setShowDetails((previous) => ({
          ...previous,
          status: isActive ? "Active" : "Inactive",
        }));
      }
    } catch (err) {
      setNotice(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleViewInstitute = async (institute) => {
    try {
      setActionLoading(true);

      const [detailsResponse, membersResponse] = await Promise.all([
        getOrganizationById(institute.id),
        getOrganizationMembers(institute.id, {
          page: 1,
          limit: 100,
        }),
      ]);

      const details = detailsResponse?.data;
      const membersPayload = membersResponse?.data;

      const members = Array.isArray(membersPayload)
        ? membersPayload
        : membersPayload?.data || [];

      setShowDetails({
        ...institute,
        entityType: "institute",
        rawDetails: details,
        members,
        memberCount:
          membersResponse?.pagination?.total ??
          membersPayload?.pagination?.total ??
          institute.users,
      });
    } catch (err) {
      setNotice(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleViewUser = (user) => {
    setShowDetails({
      ...user,
      entityType: "user",
    });
  };

  const exportCSV = () => {
    const rows =
      activeTab === "Users"
        ? [
            ["Name", "Email", "Phone", "Platform Role", "Status", "Joined"],
            ...filteredUsers.map((user) => [
              user.name,
              user.email,
              user.phone,
              user.role,
              user.status,
              user.joined,
            ]),
          ]
        : [
            ["Institute", "Slug", "Memberships", "Status", "Created"],
            ...filteredInstitutes.map((institute) => [
              institute.name,
              institute.code,
              institute.users,
              normalizeStatus(institute.status),
              institute.joined,
            ]),
          ];

    const escapeCSV = (value) =>
      `"${String(value ?? "").replace(/"/g, '""')}"`;

    const csv = rows
      .map((row) => row.map(escapeCSV).join(","))
      .join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download =
      activeTab === "Users"
        ? "users-management.csv"
        : "institutes-management.csv";

    link.click();
    URL.revokeObjectURL(url);
  };
  return {
    activeTab,
    setActiveTab,
    users,
    institutes,
    loading,
    refreshing,
    actionLoading,
    search,
    setSearch,
    roleFilter,
    setRoleFilter,
    statusFilter,
    setStatusFilter,
    showModal,
    setShowModal,
    showDetails,
    setShowDetails,
    editingId,
    instituteForm,
    setInstituteForm,
    notice,
    setNotice,
    error,
    loadData,
    filteredUsers,
    filteredInstitutes,
    activeUsers,
    activeInstitutes,
    inactiveUsers,
    resetFilters,
    openAddInstitute,
    openEditInstitute,
    handleSaveInstitute,
    handleToggleUserStatus,
    handleViewInstitute,
    handleViewUser,
    exportCSV
  };
}
