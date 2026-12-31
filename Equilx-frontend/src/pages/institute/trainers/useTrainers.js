import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import AuthContext from "../../../context/AuthContext";
import trainerService from "../../../services/insitute/trainerService";
import { PAGE_SIZE, API_PAGE_SIZE, STATUS_LABELS } from "./constants.js";
import { getErrorMessage, getTrainerName } from "./utils.js";

export function useTrainers() {
  const { user } = useContext(AuthContext);

  const instituteId =
    user?.memberships?.find(
      (membership) =>
        membership.role === "INSTITUTE_ADMIN" &&
        membership.status === "ACTIVE"
    )?.instituteId || null;

  const [trainers, setTrainers] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All Trainers");

  const [showModal, setShowModal] = useState(false);
  const [activeMenu, setActiveMenu] = useState(null);

  const [notice, setNotice] = useState("");
  const [noticeType, setNoticeType] = useState("success");

  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const [pagination, setPagination] = useState({
    total: 0,
    totalPages: 1,
  });

  const showNotice = useCallback((message, type = "success") => {
    setNotice(message);
    setNoticeType(type);
  }, []);

  // Fetch all trainer memberships using backend pagination.
  const fetchTrainers = useCallback(
    async ({ showLoader = true } = {}) => {
      if (!instituteId) {
        setTrainers([]);
        setPagination({ total: 0, totalPages: 1 });
        setLoading(false);

        showNotice(
          "Active institute administrator membership was not found.",
          "error"
        );

        return;
      }

      if (showLoader) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }

      try {
        const firstResponse = await trainerService.getTrainers(
          instituteId,
          {
            page: 1,
            limit: API_PAGE_SIZE,
          }
        );

        const firstPage = firstResponse?.data || [];
        const totalPages = firstResponse?.pagination?.totalPages || 1;
        const total = firstResponse?.pagination?.total ?? firstPage.length;

        let allTrainers = [...firstPage];

        for (let currentPage = 2; currentPage <= totalPages; currentPage++) {
          const response = await trainerService.getTrainers(instituteId, {
            page: currentPage,
            limit: API_PAGE_SIZE,
          });

          allTrainers = allTrainers.concat(response?.data || []);
        }

        setTrainers(allTrainers);
        setPagination({
          total,
          totalPages,
        });
      } catch (error) {
        showNotice(getErrorMessage(error), "error");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [instituteId, showNotice]
  );

  useEffect(() => {
    fetchTrainers();
  }, [fetchTrainers]);

  // Client-side search and status filtering.
  const filteredTrainers = useMemo(() => {
    const query = search.toLowerCase().trim();

    return trainers.filter((trainer) => {
      const name = getTrainerName(trainer);
      const email = trainer.user?.email || "";
      const userId = trainer.userId || "";

      const matchesSearch =
        !query ||
        [name, email, userId].some((value) =>
          value.toLowerCase().includes(query)
        );

      const matchesStatus =
        status === "All Trainers" ||
        (status === "Active" && trainer.status === "ACTIVE") ||
        (status === "Inactive" && trainer.status !== "ACTIVE");

      return matchesSearch && matchesStatus;
    });
  }, [trainers, search, status]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredTrainers.length / PAGE_SIZE)
  );

  const currentPage = Math.min(page, totalPages);

  const visibleTrainers = filteredTrainers.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  // Membership statistics derived from real API data.
  const activeCount = trainers.filter(
    (trainer) => trainer.status === "ACTIVE"
  ).length;

  const inactiveCount = trainers.length - activeCount;

  const pendingCount = trainers.filter(
    (trainer) => trainer.status === "PENDING_APPROVAL"
  ).length;

  // Send a trainer invitation.
  const addTrainer = async (trainer) => {
    if (!instituteId) {
      showNotice("Institute information is unavailable.", "error");
      return;
    }

    setSubmitting(true);

    try {
      await trainerService.inviteTrainer(instituteId, trainer);

      setShowModal(false);
      setSearch("");
      setStatus("All Trainers");
      setPage(1);

      showNotice(
        "Trainer invitation sent successfully. The trainer can now check their email to set up their account."
      );

      await fetchTrainers({ showLoader: false });
    } catch (error) {
      showNotice(getErrorMessage(error), "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Change actual membership status through the backend.
  const toggleStatus = async (trainer) => {
    if (!instituteId) return;

    const nextStatus =
      trainer.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";

    setUpdatingId(trainer.id);
    setActiveMenu(null);

    try {
      await trainerService.updateTrainerStatus(
        instituteId,
        trainer.id,
        nextStatus
      );

      showNotice(
        `Trainer status changed to ${STATUS_LABELS[nextStatus]}.`
      );

      await fetchTrainers({ showLoader: false });
    } catch (error) {
      showNotice(getErrorMessage(error), "error");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRefresh = () => {
    fetchTrainers({ showLoader: false });
  };

  return {
    trainers,
    search,
    setSearch,
    status,
    setStatus,
    showModal,
    setShowModal,
    activeMenu,
    setActiveMenu,
    notice,
    setNotice,
    noticeType,
    page,
    setPage,
    loading,
    refreshing,
    submitting,
    updatingId,
    pagination,
    showNotice,
    filteredTrainers,
    totalPages,
    currentPage,
    visibleTrainers,
    activeCount,
    inactiveCount,
    pendingCount,
    addTrainer,
    toggleStatus,
    handleRefresh,
    user
  };
}
