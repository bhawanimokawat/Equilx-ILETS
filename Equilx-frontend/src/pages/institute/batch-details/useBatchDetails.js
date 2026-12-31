import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import AuthContext from "../../../context/AuthContext";
import batchService from "../../../services/insitute/batchService";
import { PAGE_SIZE } from "./constants.js";
import { getApiError, getPersonName, getPersonId } from "./utils.js";

export function useBatchDetails() {
  const { batchId } = useParams();
  const { user } = useContext(AuthContext);

  const instituteMembership = useMemo(() => {
    const memberships = user?.memberships || [];

    return (
      memberships.find(
        (m) => m.role === "INSTITUTE_ADMIN" && m.status === "ACTIVE"
      ) ||
      memberships.find(
        (m) => m.role === "TRAINER" && m.status === "ACTIVE"
      ) ||
      null
    );
  }, [user]);

  const instituteId = instituteMembership?.instituteId || null;
  const isInstituteAdmin = instituteMembership?.role === "INSTITUTE_ADMIN";

  const [batch, setBatch] = useState(null);
  const [members, setMembers] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [showModal, setShowModal] = useState(false);

  const [batchLoading, setBatchLoading] = useState(true);
  const [membersLoading, setMembersLoading] = useState(true);
  const [removingId, setRemovingId] = useState(null);

  const [notice, setNotice] = useState("");
  const [noticeType, setNoticeType] = useState("success");
  const [error, setError] = useState("");

  // Load batch header info.
  const fetchBatch = useCallback(async () => {
    if (!instituteId || !batchId) return;

    setBatchLoading(true);

    try {
      const response = await batchService.getBatchById(instituteId, batchId);
      const result = response?.data;

      setBatch(result?.batch || result || null);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setBatchLoading(false);
    }
  }, [instituteId, batchId]);

  useEffect(() => {
    fetchBatch();
  }, [fetchBatch]);

  // Load enrolled students (server-side pagination and search).
  const fetchMembers = useCallback(
    async (requestedPage = page, searchValue = search) => {
      if (!instituteId || !batchId) {
        setMembersLoading(false);
        return;
      }

      setMembersLoading(true);
      setError("");

      try {
        const params = { page: requestedPage, limit: PAGE_SIZE };
        if (searchValue.trim()) params.search = searchValue.trim();

        const response = await batchService.getBatchMembers(
          instituteId,
          batchId,
          params
        );

        // Accepts either { data: { members, pagination } }
        // or { data: [...], pagination }.
        const result = response?.data;
        const list = Array.isArray(result) ? result : result?.members || [];

        setMembers(list);
        setPagination(
          result?.pagination ||
            response?.pagination || {
              page: requestedPage,
              limit: PAGE_SIZE,
              total: list.length,
              totalPages: 1,
            }
        );
      } catch (requestError) {
        setMembers([]);
        setError(getApiError(requestError));
      } finally {
        setMembersLoading(false);
      }
    },
    [instituteId, batchId, page, search]
  );

  // Debounced fetch so we do not call the API on every keystroke.
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      fetchMembers(page, search);
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [fetchMembers, page, search]);

  const currentPage = pagination.page || page;
  const totalPages = Math.max(1, pagination.totalPages || 1);
  const totalRecords = pagination.total || 0;
  const firstRecord = totalRecords ? (currentPage - 1) * PAGE_SIZE + 1 : 0;
  const lastRecord = Math.min(currentPage * PAGE_SIZE, totalRecords);

  const trainerLabel =
    batch?.trainer?.profile?.name ||
    batch?.trainer?.name ||
    batch?.trainer?.email ||
    (batch?.trainerId ? "Assigned trainer" : "Not assigned");

  const handleStudentsAdded = async (message) => {
    setShowModal(false);
    setNotice(message || "Students added successfully.");
    setNoticeType("success");
    setPage(1);
    setSearch("");

    await Promise.all([fetchMembers(1, ""), fetchBatch()]);
  };

  const removeStudent = async (member) => {
    const userId = getPersonId(member);
    if (!userId) return;

    const confirmed = window.confirm(
      `Remove ${getPersonName(member)} from this batch?`
    );
    if (!confirmed) return;

    setRemovingId(userId);
    setNotice("");

    try {
      const response = await batchService.removeBatchMember(
        instituteId,
        batchId,
        userId
      );

      setNotice(response?.message || "Student removed from batch.");
      setNoticeType("success");

      // If the last row on a page was removed, go back one page.
      const nextPage =
        members.length === 1 && currentPage > 1
          ? currentPage - 1
          : currentPage;

      setPage(nextPage);
      await Promise.all([fetchMembers(nextPage, search), fetchBatch()]);
    } catch (requestError) {
      setNotice(getApiError(requestError));
      setNoticeType("error");
    } finally {
      setRemovingId(null);
    }
  };

  const handleSearchChange = (event) => {
    setSearch(event.target.value);
    setPage(1);
  };

  const studentCount = batch?._count?.members ?? totalRecords;

  return {
    instituteId,
    isInstituteAdmin,
    batch,
    members,
    search,
    page,
    setPage,
    showModal,
    setShowModal,
    batchLoading,
    membersLoading,
    removingId,
    notice,
    setNotice,
    noticeType,
    error,
    fetchMembers,
    currentPage,
    totalPages,
    totalRecords,
    firstRecord,
    lastRecord,
    trainerLabel,
    handleStudentsAdded,
    removeStudent,
    handleSearchChange,
    studentCount,
    batchId
  };
}
