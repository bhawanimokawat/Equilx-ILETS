import { useCallback, useEffect, useMemo, useState, useContext } from "react";
import assignmentService from "../../../services/insitute/assignmentService";
import AuthContext from "../../../context/AuthContext";
import { getResponseData, normalizeAssignment } from "./utils.js";

export function useAssignments() {
  const { user } = useContext(AuthContext);

  // Find the active institute membership.
  const instituteId =
    user?.memberships?.find(
      (membership) =>
        membership.role === "INSTITUTE_ADMIN" &&
        membership.status === "ACTIVE"
    )?.instituteId || null;

  // -------------------------------------------------------
  // STATE
  // -------------------------------------------------------

  const [assignments, setAssignments] = useState([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 8,
    total: 0,
    totalPages: 1,
  });

  const [search, setSearch] = useState("");

  const [typeFilter, setTypeFilter] = useState("All Types");
  const [batchFilter, setBatchFilter] = useState("All Batches");
  const [trainerFilter, setTrainerFilter] = useState("All Trainers");
  const [statusFilter, setStatusFilter] = useState("All Status");

  const [showModal, setShowModal] = useState(false);
  const [activeMenu, setActiveMenu] = useState(null);

  const [notice, setNotice] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  // -------------------------------------------------------
  // LOAD ASSIGNMENTS
  // -------------------------------------------------------

  const loadAssignments = useCallback(async () => {
    if (!instituteId) {
      setAssignments([]);
      setPagination((previous) => ({
        ...previous,
        total: 0,
        totalPages: 1,
      }));
      setError("No active institute membership found.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      // Status is sent to the backend only when a real
      // backend lifecycle status has been selected.
      const response = await assignmentService.getAssignments(
        instituteId,
        {
          page: pagination.page,
          limit: pagination.limit,
          search: search.trim() || undefined,
          status:
            statusFilter !== "All Status"
              ? statusFilter
              : undefined,
        }
      );

      const result = getResponseData(response);

      // Expected response:
      // { success, message, data: { assignments, pagination } }
      const assignmentData = result.data || {};

      const records = Array.isArray(assignmentData.assignments)
        ? assignmentData.assignments
        : [];

      setAssignments(records.map(normalizeAssignment));

      setPagination((previous) => ({
        ...previous,
        ...(assignmentData.pagination || {}),
      }));
    } catch (err) {
      console.error("Failed to load assignments:", err);

      setAssignments([]);

      setError(
        err.response?.data?.message ||
          err.message ||
          "Failed to load assignments."
      );
    } finally {
      setLoading(false);
    }
  }, [
    instituteId,
    pagination.page,
    pagination.limit,
    search,
    statusFilter,
  ]);

  // Reload whenever institute, page, search or status changes.
  useEffect(() => {
    loadAssignments();
  }, [loadAssignments]);

  // -------------------------------------------------------
  // REFRESH AFTER A SUCCESSFUL ACTION
  // -------------------------------------------------------

  const refreshAssignments = async (message) => {
    setActiveMenu(null);
    setNotice(message);

    await loadAssignments();
  };

  // -------------------------------------------------------
  // ASSIGNMENT LIFECYCLE ACTIONS
  // -------------------------------------------------------

  const publishAssignment = async (assignmentId) => {
    try {
      setActionLoading(true);

      await assignmentService.publishAssignment(
        instituteId,
        assignmentId
      );

      await refreshAssignments("Assignment published successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to publish assignment."
      );
    } finally {
      setActionLoading(false);
    }
  };

  const closeAssignment = async (assignmentId) => {
    try {
      setActionLoading(true);

      await assignmentService.closeAssignment(
        instituteId,
        assignmentId
      );

      await refreshAssignments("Assignment closed successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to close assignment."
      );
    } finally {
      setActionLoading(false);
    }
  };

  const cancelAssignment = async (assignmentId) => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this assignment?"
    );

    if (!confirmed) return;

    try {
      setActionLoading(true);

      await assignmentService.cancelAssignment(
        instituteId,
        assignmentId
      );

      await refreshAssignments("Assignment cancelled successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to cancel assignment."
      );
    } finally {
      setActionLoading(false);
    }
  };

  const deleteAssignment = async (assignmentId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this draft assignment?"
    );

    if (!confirmed) return;

    try {
      setActionLoading(true);

      await assignmentService.deleteAssignment(
        instituteId,
        assignmentId
      );

      await refreshAssignments("Assignment deleted successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to delete assignment."
      );
    } finally {
      setActionLoading(false);
    }
  };

  // -------------------------------------------------------
  // ASSIGNMENT INFORMATION APIs
  // -------------------------------------------------------

  // These actions call the real endpoints and log the returned
  // data for now. We can build dedicated detail views later.
  const loadAssignmentInformation = async (assignmentId, type) => {
    try {
      setActionLoading(true);
      setActiveMenu(null);

      let response;

      switch (type) {
        case "details":
          response = await assignmentService.getAssignmentDetails(
            instituteId,
            assignmentId
          );
          break;

        case "targets":
          response = await assignmentService.getAssignmentTargets(
            instituteId,
            assignmentId
          );
          break;

        case "progress":
          response = await assignmentService.getAssignmentProgress(
            instituteId,
            assignmentId
          );
          break;

        case "submissions":
          response = await assignmentService.getAssignmentSubmissions(
            instituteId,
            assignmentId
          );
          break;

        default:
          return;
      }

      console.log(`Assignment ${type} response:`, response);

      setNotice(
        `Assignment ${type} loaded successfully. Check the browser console for the API response.`
      );
    } catch (err) {
      console.error(`Failed to load assignment ${type}:`, err);

      setError(
        err.response?.data?.message ||
          err.message ||
          `Unable to load assignment ${type}.`
      );
    } finally {
      setActionLoading(false);
    }
  };

  // -------------------------------------------------------
  // FILTERED RECORDS
  // -------------------------------------------------------

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return assignments.filter((item) => {
      const searchableValues = [
        item.title,
        item.description,
        item.batch,
        item.trainer,
      ];

      const matchesSearch =
        !query ||
        searchableValues.some((value) =>
          String(value || "").toLowerCase().includes(query)
        );

      // The current list API does not return type or batch names.
      // Apply these filters only when the backend provides them.
      const matchesType =
        typeFilter === "All Types" ||
        !item.type ||
        item.type === typeFilter;

      const matchesBatch =
        batchFilter === "All Batches" ||
        !item.batch ||
        item.batch === batchFilter;

      const matchesTrainer =
        trainerFilter === "All Trainers" ||
        item.trainer === trainerFilter;

      const matchesStatus =
        statusFilter === "All Status" ||
        item.status === statusFilter;

      return (
        matchesSearch &&
        matchesType &&
        matchesBatch &&
        matchesTrainer &&
        matchesStatus
      );
    });
  }, [
    assignments,
    search,
    typeFilter,
    batchFilter,
    trainerFilter,
    statusFilter,
  ]);

  // -------------------------------------------------------
  // STATISTICS
  // -------------------------------------------------------

  // These statistics use actual backend lifecycle statuses.
  const total = pagination.total;

  const published = assignments.filter(
    (item) => item.status === "PUBLISHED"
  ).length;

  const drafts = assignments.filter(
    (item) => item.status === "DRAFT"
  ).length;

  // -------------------------------------------------------
  // DISTRIBUTION
  // -------------------------------------------------------

  // The current list response does not include assignment type.
  // Avoid presenting invented type statistics.
  const distribution = [
    {
      label: "Assignments",
      type: "Assignment",
      color: "#FF7199",
      count: total,
    },
  ];

  // -------------------------------------------------------
  // SERVER-SIDE PAGINATION
  // -------------------------------------------------------

  const currentPage = pagination.page;
  const totalPages = Math.max(1, pagination.totalPages);

  // The API already returns one page of records, so we must
  // not slice the records again on the frontend.
  const visible = filtered;

  const changePage = (nextPage) => {
    setPagination((previous) => ({
      ...previous,
      page: nextPage,
    }));
  };

  // -------------------------------------------------------
  // CREATE ASSIGNMENT
  // -------------------------------------------------------

  const createAssignment = () => {
    setNotice(
      "Assignment creation will be enabled after connecting real batches and published test versions."
    );

    // Do not create fake local records or submit invalid payloads.
    return false;
  };

  // -------------------------------------------------------
  // CSV EXPORT
  // -------------------------------------------------------

  const exportCSV = () => {
    const headers = [
      "Title",
      "Status",
      "Assigned Recipients",
      "Trainer",
      "Due Date",
      "Created At",
    ];

    const rows = filtered.map((item) => [
      item.title,
      item.status,
      item.students,
      item.trainer,
      item.dueDate || "",
      item.createdAt || "",
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\r\n");

    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + csv], {
        type: "text/csv;charset=utf-8;",
      })
    );

    const link = document.createElement("a");
    link.href = url;
    link.download = "institute-assignments.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  // -------------------------------------------------------
  // UPCOMING DEADLINES
  // -------------------------------------------------------

  const upcomingDeadlines = useMemo(() => {
    return assignments
      .filter(
        (item) =>
          item.dueDate &&
          item.status === "PUBLISHED" &&
          !Number.isNaN(new Date(item.dueDate).getTime())
      )
      .slice()
      .sort(
        (a, b) =>
          new Date(a.dueDate).getTime() -
          new Date(b.dueDate).getTime()
      )
      .slice(0, 4);
  }, [assignments]);

  // -------------------------------------------------------
  // RENDER
  // -------------------------------------------------------

  return {
    assignments,
    loading,
    error,
    setError,
    pagination,
    setPagination,
    search,
    setSearch,
    typeFilter,
    setTypeFilter,
    batchFilter,
    setBatchFilter,
    trainerFilter,
    setTrainerFilter,
    statusFilter,
    setStatusFilter,
    showModal,
    setShowModal,
    activeMenu,
    setActiveMenu,
    notice,
    setNotice,
    actionLoading,
    publishAssignment,
    closeAssignment,
    cancelAssignment,
    deleteAssignment,
    loadAssignmentInformation,
    filtered,
    total,
    published,
    drafts,
    distribution,
    currentPage,
    totalPages,
    visible,
    changePage,
    createAssignment,
    exportCSV,
    upcomingDeadlines
  };
}
