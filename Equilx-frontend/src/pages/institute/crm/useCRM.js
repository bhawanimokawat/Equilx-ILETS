import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import AuthContext from "../../../context/AuthContext";
import crmService from "../../../services/insitute/crmService";
import toast from "react-hot-toast";
import { LEAD_STATUSES, PAGE_LIMIT } from "./constants.js";
import { getErrorMessage } from "./utils.js";

export function useCRM() {
  const { user } = useContext(AuthContext);

  const activeMembership = user?.memberships?.find(
    (membership) =>
      ["INSTITUTE_ADMIN", "TRAINER"].includes(membership.role) &&
      membership.status === "ACTIVE"
  );

  const instituteId = activeMembership?.instituteId || null;
  const currentUserId = user?.id || null;
  const isTrainer = activeMembership?.role === "TRAINER";

  const [leads, setLeads] = useState([]);
  const [sources, setSources] = useState([]);
  const [assignableUsers, setAssignableUsers] = useState([]);
  const [followUps, setFollowUps] = useState([]);

  const [stats, setStats] = useState({
    total: 0,
    NEW: 0,
    CONTACTED: 0,
    DEMO_BOOKED: 0,
    NEGOTIATION: 0,
    ENROLLED: 0,
    LOST: 0,
    pendingFollowUps: 0,
  });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_LIMIT,
    total: 0,
    totalPages: 1,
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState(null);
  const [selectedLead, setSelectedLead] = useState(null);

  const [detailsLoading, setDetailsLoading] = useState(false);
  const [savingStatusId, setSavingStatusId] = useState(null);
  const [completingFollowUpId, setCompletingFollowUpId] = useState(null);

  const [listRefreshKey, setListRefreshKey] = useState(0);

  const loadLeads = useCallback(
    async (showLoader = true) => {
      if (!instituteId) {
        setLeads([]);
        setLoading(false);
        return;
      }

      if (showLoader) setLoading(true);
      else setRefreshing(true);

      try {
        const response = await crmService.getLeads(instituteId, {
          page,
          limit: PAGE_LIMIT,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
        });

        setLeads(response.data || []);
        setPagination(
          response.pagination || {
            page: 1,
            limit: PAGE_LIMIT,
            total: 0,
            totalPages: 1,
          }
        );
      } catch (error) {
        toast.error(getErrorMessage(error));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [instituteId, page, search, statusFilter]
  );

  const loadReferenceData = useCallback(async () => {
    if (!instituteId) return;

    try {
      const [sourceResponse, usersResponse, followUpResponse] =
        await Promise.all([
          crmService.getLeadSources(instituteId),
          crmService.getAssignableUsers(instituteId),
          crmService.getFollowUps(instituteId, {
            page: 1,
            limit: 100,
            status: "PENDING",
          }),
        ]);

      setSources(sourceResponse.data || []);
      setAssignableUsers(usersResponse.data || []);
      setFollowUps(followUpResponse.data || []);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }, [instituteId]);

  const loadStats = useCallback(async () => {
    if (!instituteId) return;

    try {
      const statusResponses = await Promise.all(
        LEAD_STATUSES.map((status) =>
          crmService.getLeads(instituteId, {
            page: 1,
            limit: 1,
            status,
          })
        )
      );

      const nextStats = {};

      LEAD_STATUSES.forEach((status, index) => {
        nextStats[status] = statusResponses[index].pagination?.total || 0;
      });

      nextStats.total = LEAD_STATUSES.reduce(
        (total, status) => total + nextStats[status],
        0
      );

      const followUpResponse = await crmService.getFollowUps(instituteId, {
        page: 1,
        limit: 1,
        status: "PENDING",
      });

      nextStats.pendingFollowUps =
        followUpResponse.pagination?.total || 0;

      setStats(nextStats);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }, [instituteId]);

  useEffect(() => {
    loadLeads();
  }, [loadLeads, listRefreshKey]);

  useEffect(() => {
    loadReferenceData();
    loadStats();
  }, [loadReferenceData, loadStats]);

  const filteredLeads = useMemo(() => {
    if (!sourceFilter) return leads;

    return leads.filter(
      (lead) => (lead.source?.id || lead.sourceId || "") === sourceFilter
    );
  }, [leads, sourceFilter]);

  const conversionRate = stats.total
    ? Math.round((stats.ENROLLED / stats.total) * 100)
    : 0;

  const refreshAll = async () => {
    await Promise.all([
      loadLeads(false),
      loadReferenceData(),
      loadStats(),
    ]);
  };

  const closeLeadModal = () => {
    setModalOpen(false);
    setEditingLead(null);
  };

  const saveLead = async (form) => {
    const payload = {
      name: form.name.trim(),
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      interestedIn: form.interestedIn.trim() || null,
      sourceId: form.sourceId || null,
      nextFollowUpAt: form.nextFollowUpAt
        ? new Date(`${form.nextFollowUpAt}T00:00:00.000Z`).toISOString()
        : null,
      notes: form.notes.trim() || null,
    };

    try {
      if (editingLead) {
        await crmService.updateLead(instituteId, editingLead.id, payload);

        if (
          form.ownerId &&
          form.ownerId !== editingLead.ownerId
        ) {
          await crmService.assignLead(
            instituteId,
            editingLead.id,
            form.ownerId
          );
        }

        if (form.status !== editingLead.status) {
          await crmService.updateLeadStatus(
            instituteId,
            editingLead.id,
            form.status
          );
        }

        toast.success("Lead updated successfully.");
      } else {
        const response = await crmService.createLead(instituteId, {
          ...payload,
          ownerId: form.ownerId || null,
        });

        const createdLead = response.data;

        if (createdLead?.id && form.status !== "NEW") {
          await crmService.updateLeadStatus(
            instituteId,
            createdLead.id,
            form.status
          );
        }

        toast.success("Lead created successfully.");
      }

      closeLeadModal();
      setPage(1);
      setListRefreshKey((value) => value + 1);
      await Promise.all([loadStats(), loadReferenceData()]);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const changeLeadStatus = async (lead, newStatus) => {
    if (newStatus === lead.status) return;

    setSavingStatusId(lead.id);

    try {
      await crmService.updateLeadStatus(
        instituteId,
        lead.id,
        newStatus
      );

      toast.success("Lead status updated.");

      setListRefreshKey((value) => value + 1);
      await loadStats();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSavingStatusId(null);
    }
  };

  const openLeadDetails = async (lead) => {
    setSelectedLead(lead);
    setDetailsLoading(true);

    try {
      const response = await crmService.getLeadById(
        instituteId,
        lead.id
      );

      setSelectedLead(response.data || lead);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setDetailsLoading(false);
    }
  };

  const completeFollowUp = async (followUpId) => {
    setCompletingFollowUpId(followUpId);

    try {
      await crmService.completeFollowUp(instituteId, followUpId);

      toast.success("Follow-up marked as completed.");

      await Promise.all([loadReferenceData(), loadStats()]);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setCompletingFollowUpId(null);
    }
  };

  const exportCSV = async () => {
    try {
      const blob = await crmService.exportLeads(instituteId);

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = "equilx-crm-leads.csv";

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);

      toast.success("Leads exported successfully.");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const inputClass =
    "h-11 rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#10265F] outline-none transition focus:border-pink-300 dark:border-[#3B3441] dark:bg-[#19171E] dark:text-slate-200 dark:[color-scheme:dark]";

  return {
    instituteId,
    currentUserId,
    isTrainer,
    leads,
    sources,
    assignableUsers,
    followUps,
    stats,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    sourceFilter,
    setSourceFilter,
    page,
    setPage,
    pagination,
    loading,
    refreshing,
    modalOpen,
    setModalOpen,
    editingLead,
    setEditingLead,
    selectedLead,
    setSelectedLead,
    detailsLoading,
    savingStatusId,
    completingFollowUpId,
    filteredLeads,
    conversionRate,
    refreshAll,
    closeLeadModal,
    saveLead,
    changeLeadStatus,
    openLeadDetails,
    completeFollowUp,
    exportCSV,
    inputClass
  };
}
