import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import AuthContext from "../../../context/AuthContext";
import batchService from "../../../services/insitute/batchService";
import { Search } from "lucide-react";
import { PAGE_SIZE } from "./constants.js";
import { getApiError, formatDate, getTrainerName } from "./utils.js";

export function useBatches() {
  
  const { user } = useContext(AuthContext);

  // Find the active institute membership.
  // Admins can manage batches and load the trainer list.
  const instituteMembership = useMemo(() => {
    const memberships = user?.memberships || [];

    return (
      memberships.find(
        (membership) =>
          membership.role === "INSTITUTE_ADMIN" &&
          membership.status === "ACTIVE"
      ) ||
      memberships.find(
        (membership) =>
          membership.role === "TRAINER" &&
          membership.status === "ACTIVE"
      ) ||
      null
    );
  }, [user]);

  const instituteId = instituteMembership?.instituteId || null;

  const isInstituteAdmin =
    instituteMembership?.role === "INSTITUTE_ADMIN";

  // Backend data.
  const [batches, setBatches] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const navigate = useNavigate();

  // API pagination information.
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });

  // UI state.
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [activeMenu, setActiveMenu] = useState(null);

  // Request states.
  const [loading, setLoading] = useState(true);
  const [trainerLoading, setTrainerLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deletingBatchId, setDeletingBatchId] = useState(null);

  // Notice and error states.
  const [notice, setNotice] = useState("");
  const [noticeType, setNoticeType] = useState("success");
  const [error, setError] = useState("");

  // Load batches from the backend.
  const fetchBatches = useCallback(
    async (requestedPage = page, searchValue = search) => {
      if (!instituteId) {
        setBatches([]);
        setPagination({
          page: 1,
          limit: PAGE_SIZE,
          total: 0,
          totalPages: 0,
        });
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      try {
        const params = {
          page: requestedPage,
          limit: PAGE_SIZE,
        };

        if (searchValue.trim()) {
          params.search = searchValue.trim();
        }

        const response = await batchService.getBatches(
          instituteId,
          params
        );

        // Backend list response:
        // { success: true, data: { batches: [], pagination: {} } }
        const result = response?.data;

        setBatches(result?.batches || []);

        setPagination(
          result?.pagination || {
            page: requestedPage,
            limit: PAGE_SIZE,
            total: result?.batches?.length || 0,
            totalPages: 1,
          }
        );
      } catch (requestError) {
        setBatches([]);
        setError(getApiError(requestError));
      } finally {
        setLoading(false);
      }
    },
    [instituteId, page, search]
  );

  // Fetch the current page whenever the page or search changes.
  // The debounce prevents sending an API request on every keystroke.
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      fetchBatches(page, search);
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [fetchBatches, page, search]);

  // Load active trainers.
  // Membership listing is restricted to institute admins.
  const fetchTrainers = useCallback(async () => {
    if (!instituteId || !isInstituteAdmin) {
      setTrainers([]);
      return;
    }

    setTrainerLoading(true);

    try {
      const response = await batchService.getTrainers(instituteId);

      // Membership response:
      // { success: true, data: [...], pagination: {...} }
      const memberships = response?.data || [];

      setTrainers(
        memberships.filter(
          (membership) =>
            membership.role === "TRAINER" &&
            membership.status === "ACTIVE"
        )
      );
    } catch (requestError) {
      setTrainers([]);
      setNotice(getApiError(requestError));
      setNoticeType("error");
    } finally {
      setTrainerLoading(false);
    }
  }, [instituteId, isInstituteAdmin]);

  useEffect(() => {
    fetchTrainers();
  }, [fetchTrainers]);

  // Map trainer IDs to their actual names from membership data.
  const trainerMap = useMemo(() => {
    const map = new Map();

    trainers.forEach((trainer) => {
      map.set(trainer.userId, getTrainerName(trainer));
    });

    return map;
  }, [trainers]);

  // Resolve trainer names.
  // Batch list currently returns trainer id and email.
  const getBatchTrainer = (batch) => {
    if (!batch.trainerId) {
      return "Not assigned";
    }

    return (
      trainerMap.get(batch.trainerId) ||
      batch.trainer?.email ||
      "Assigned trainer"
    );
  };

  // Summary data is calculated from actual API results.
  const totalBatches = pagination.total || 0;

  // This count represents only the batches loaded on the current page.
  const studentsOnCurrentPage = batches.reduce(
    (sum, batch) => sum + (batch._count?.members || 0),
    0
  );

  const assignedTrainersOnCurrentPage = new Set(
    batches
      .filter((batch) => batch.trainerId)
      .map((batch) => batch.trainerId)
  ).size;

  const unassignedBatchesOnCurrentPage = batches.filter(
    (batch) => !batch.trainerId
  ).length;

  // Backend pagination controls the current page and total pages.
  const currentPage = pagination.page || page;
  const totalPages = Math.max(1, pagination.totalPages || 1);
  const totalRecords = pagination.total || 0;

  const firstRecord = totalRecords
    ? (currentPage - 1) * PAGE_SIZE + 1
    : 0;

  const lastRecord = Math.min(
    currentPage * PAGE_SIZE,
    totalRecords
  );

  // Create a batch using the backend API.
  const createBatch = async (form) => {
    if (!instituteId) return;

    setSubmitting(true);
    setNotice("");
    setError("");

    try {
      const response = await batchService.createBatch(
        instituteId,
        {
          name: form.name,
          trainerId: form.trainerId,
        }
      );

      setShowModal(false);
      setPage(1);
      setSearch("");

      setNotice(
        response?.message || "Batch created successfully."
      );
      setNoticeType("success");

      // Refresh the actual backend list.
      await fetchBatches(1, "");
    } catch (requestError) {
      setNotice(getApiError(requestError));
      setNoticeType("error");
    } finally {
      setSubmitting(false);
    }
  };

  // Delete a batch using the backend API.
  const deleteBatch = async (batch) => {
    if (!instituteId || !batch?.id) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete "${batch.name}"?`
    );

    if (!confirmed) {
      setActiveMenu(null);
      return;
    }

    setDeletingBatchId(batch.id);
    setActiveMenu(null);
    setNotice("");

    try {
      const response = await batchService.deleteBatch(
        instituteId,
        batch.id
      );

      setNotice(
        response?.message || "Batch deleted successfully."
      );
      setNoticeType("success");

      // If the last row on a page was deleted, move back one page.
      const nextPage =
        batches.length === 1 && currentPage > 1
          ? currentPage - 1
          : currentPage;

      setPage(nextPage);
      await fetchBatches(nextPage, search);
    } catch (requestError) {
      setNotice(getApiError(requestError));
      setNoticeType("error");
    } finally {
      setDeletingBatchId(null);
    }
  };

  // Export the currently loaded API results as CSV.
  const exportBatches = () => {
    if (!batches.length) {
      setNotice("There are no batches on this page to export.");
      setNoticeType("error");
      return;
    }

    const headers = [
      "Batch Name",
      "Trainer",
      "Trainer ID",
      "Students",
      "Created Date",
      "Updated Date",
    ];

    const rows = batches.map((batch) => [
      batch.name || "",
      getBatchTrainer(batch),
      batch.trainerId || "",
      batch._count?.members || 0,
      formatDate(batch.createdAt),
      formatDate(batch.updatedAt),
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) =>
            `"${String(value ?? "").replace(/"/g, '""')}"`
          )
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
    link.download = `institute-batches-page-${currentPage}.csv`;
    link.click();

    URL.revokeObjectURL(url);
  };

  // Search changes reset server-side pagination to page 1.
  const handleSearchChange = (event) => {
    setSearch(event.target.value);
    setPage(1);
  };

  const showNotice = noticeType === "success";

  return {
    instituteId,
    isInstituteAdmin,
    batches,
    trainers,
    navigate,
    pagination,
    search,
    page,
    setPage,
    showModal,
    setShowModal,
    activeMenu,
    setActiveMenu,
    loading,
    submitting,
    deletingBatchId,
    notice,
    setNotice,
    error,
    fetchBatches,
    getBatchTrainer,
    totalBatches,
    studentsOnCurrentPage,
    assignedTrainersOnCurrentPage,
    unassignedBatchesOnCurrentPage,
    currentPage,
    totalPages,
    totalRecords,
    firstRecord,
    lastRecord,
    createBatch,
    deleteBatch,
    exportBatches,
    handleSearchChange,
    showNotice
  };
}
