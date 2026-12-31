import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import AuthContext from "../../../context/AuthContext";
import studentService from "../../../services/insitute/studentService";
import studentInvitationService from "../../../services/insitute/studentInvitationService";
import { PAGE_SIZE, FETCH_LIMIT } from "./constants.js";
import { getErrorMessage, getMembershipStatusLabel } from "./utils.js";

export function useStudents() {
  const { user } = useContext(AuthContext);

  const instituteId =
    user?.memberships?.find(
      (membership) =>
        membership.role === "INSTITUTE_ADMIN" &&
        membership.status === "ACTIVE"
    )?.instituteId || null;

  const [students, setStudents] = useState([]);
  const [invitations, setInvitations] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionId, setActionId] = useState(null);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All Status");
  const [invitationStatus, setInvitationStatus] = useState("All Status");

  const [page, setPage] = useState(1);
  const [invitationPage, setInvitationPage] = useState(1);

  const [activeTab, setActiveTab] = useState("students");
  const [showModal, setShowModal] = useState(false);
  const [activeMenu, setActiveMenu] = useState(null);
  const [selected, setSelected] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);

  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    if (!instituteId) {
      setStudents([]);
      setInvitations([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [studentResponse, invitationResponse] = await Promise.all([
        studentService.getStudents(instituteId, {
          page: 1,
          limit: FETCH_LIMIT,
        }),
        studentInvitationService.getInvitations(instituteId, {
          page: 1,
          limit: FETCH_LIMIT,
        }),
      ]);

      const membershipResult = studentResponse?.data;
      const invitationResult = invitationResponse?.data;

      setStudents(
        Array.isArray(membershipResult)
          ? membershipResult
          : []
      );

      setInvitations(
        Array.isArray(invitationResult?.invitations)
          ? invitationResult.invitations
          : []
      );
    } catch (requestError) {
      setError(
        getErrorMessage(requestError, "Unable to load student information.")
      );
    } finally {
      setLoading(false);
    }
  }, [instituteId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();

    return students.filter((membership) => {
      const name = membership.user?.profile?.name || "";
      const email = membership.user?.email || "";
      const membershipId = membership.id || "";
      const userId = membership.userId || "";

      const matchesSearch =
        !query ||
        [name, email, membershipId, userId].some((value) =>
          String(value).toLowerCase().includes(query)
        );

      const matchesStatus =
        status === "All Status" || membership.status === status;

      return matchesSearch && matchesStatus;
    });
  }, [students, search, status]);

  const filteredInvitations = useMemo(() => {
    const query = search.trim().toLowerCase();

    return invitations.filter((invitation) => {
      const matchesSearch =
        !query ||
        [
          invitation.inviteeName,
          invitation.inviteeEmail,
          invitation.inviteePhone,
          invitation.id,
          invitation.invitedBy?.profile?.name,
          invitation.invitedBy?.email,
        ].some((value) =>
          String(value || "").toLowerCase().includes(query)
        );

      const matchesStatus =
        invitationStatus === "All Status" ||
        invitation.status === invitationStatus;

      return matchesSearch && matchesStatus;
    });
  }, [invitations, search, invitationStatus]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredStudents.length / PAGE_SIZE)
  );

  const currentPage = Math.min(page, totalPages);

  const visibleStudents = filteredStudents.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const invitationTotalPages = Math.max(
    1,
    Math.ceil(filteredInvitations.length / PAGE_SIZE)
  );

  const currentInvitationPage = Math.min(
    invitationPage,
    invitationTotalPages
  );

  const visibleInvitations = filteredInvitations.slice(
    (currentInvitationPage - 1) * PAGE_SIZE,
    currentInvitationPage * PAGE_SIZE
  );

  const activeStudents = students.filter(
    (student) => student.status === "ACTIVE"
  ).length;

  const inactiveStudents = students.filter((student) =>
    ["SUSPENDED", "REVOKED"].includes(student.status)
  ).length;

  const newEnrollments = students.filter((student) => {
    const date = student.joinedAt || student.createdAt;

    if (!date) return false;

    const joinedDate = new Date(date);
    const thirtyDaysAgo = new Date();

    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    return (
      !Number.isNaN(joinedDate.getTime()) &&
      joinedDate >= thirtyDaysAgo
    );
  }).length;

  const pendingInvitations = invitations.filter((invitation) =>
    ["PENDING", "ACCEPTED_PENDING_APPROVAL"].includes(invitation.status)
  ).length;

  const sendInvitation = async (form) => {
    if (!instituteId) return false;

    setSaving(true);

    try {
      await studentInvitationService.createInvitation(instituteId, form);

      setNotice(`Invitation sent successfully to ${form.email}.`);
      setError("");
      await loadData();

      return true;
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Unable to send invitation."));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const updateStudentStatus = async (membership, nextStatus) => {
    if (!instituteId || !membership?.id) return;

    setActionId(membership.id);
    setActiveMenu(null);

    try {
      await studentService.updateStudentStatus(
        instituteId,
        membership.id,
        nextStatus
      );

      setNotice(
        `${membership.user?.profile?.name || "Student"} status updated to ${getMembershipStatusLabel(nextStatus)}.`
      );

      setSelected((previous) =>
        previous.filter((id) => id !== membership.id)
      );

      await loadData();
    } catch (requestError) {
      setError(
        getErrorMessage(requestError, "Unable to update student status.")
      );
    } finally {
      setActionId(null);
    }
  };

  const handleInvitationAction = async (invitation, action) => {
    if (!instituteId || !invitation?.id) return;

    const actionLabels = {
      resend: "resend",
      cancel: "cancel",
      approve: "approve",
      reject: "reject",
    };

    const confirmed = window.confirm(
      `Are you sure you want to ${actionLabels[action]} this invitation?`
    );

    if (!confirmed) return;

    setActionId(invitation.id);

    try {
      if (action === "resend") {
        await studentInvitationService.resendInvitation(
          instituteId,
          invitation.id
        );
      } else if (action === "cancel") {
        await studentInvitationService.cancelInvitation(
          instituteId,
          invitation.id
        );
      } else if (action === "approve") {
        await studentInvitationService.approveInvitation(
          instituteId,
          invitation.id
        );
      } else if (action === "reject") {
        await studentInvitationService.rejectInvitation(
          instituteId,
          invitation.id
        );
      }

      setNotice(`Invitation ${action} action completed successfully.`);
      setError("");

      await loadData();
    } catch (requestError) {
      setError(
        getErrorMessage(
          requestError,
          `Unable to ${action} this invitation.`
        )
      );
    } finally {
      setActionId(null);
    }
  };

  const toggleAll = (checked) => {
    setSelected(
      checked ? visibleStudents.map((student) => student.id) : []
    );
  };

  const toggleOne = (id, checked) => {
    setSelected((previous) =>
      checked
        ? [...previous, id]
        : previous.filter((item) => item !== id)
    );
  };

  const bulkSuspend = async () => {
    const selectedMemberships = students.filter(
      (student) =>
        selected.includes(student.id) && student.status === "ACTIVE"
    );

    if (!selectedMemberships.length) {
      setNotice("Select at least one active student to suspend.");
      return;
    }

    if (
      !window.confirm(
        `Suspend ${selectedMemberships.length} selected active student(s)?`
      )
    ) {
      return;
    }

    setSaving(true);

    try {
      const results = await Promise.allSettled(
        selectedMemberships.map((membership) =>
          studentService.updateStudentStatus(
            instituteId,
            membership.id,
            "SUSPENDED"
          )
        )
      );

      const succeeded = results.filter(
        (result) => result.status === "fulfilled"
      ).length;

      const failed = results.length - succeeded;

      setSelected([]);
      setNotice(
        `${succeeded} student(s) suspended.${failed ? ` ${failed} update(s) failed.` : ""}`
      );

      await loadData();
    } catch (requestError) {
      setError(
        getErrorMessage(requestError, "Unable to update selected students.")
      );
    } finally {
      setSaving(false);
    }
  };

  const exportStudents = () => {
    const headers = [
      "Membership ID",
      "User ID",
      "Name",
      "Email",
      "Membership Role",
      "Status",
      "Joined Date",
      "Created Date",
    ];

    const rows = filteredStudents.map((membership) => [
      membership.id,
      membership.userId,
      membership.user?.profile?.name || "",
      membership.user?.email || "",
      membership.role,
      membership.status,
      membership.joinedAt || "",
      membership.createdAt || "",
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "institute-students.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  const exportInvitations = () => {
    const headers = [
      "Invitation ID",
      "Student Name",
      "Email",
      "Phone",
      "Status",
      "Approval Required",
      "Invited By",
      "Created Date",
      "Expires At",
    ];

    const rows = filteredInvitations.map((invitation) => [
      invitation.id,
      invitation.inviteeName || "",
      invitation.inviteeEmail || "",
      invitation.inviteePhone || "",
      invitation.status,
      invitation.approvalRequired ? "Yes" : "No",
      invitation.invitedBy?.profile?.name ||
      invitation.invitedBy?.email ||
      "",
      invitation.createdAt || "",
      invitation.expiresAt || "",
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "student-invitations.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  const inputClass =
    "w-full min-w-0 bg-transparent text-xs text-[#10265F] outline-none placeholder:text-slate-400 dark:text-white dark:placeholder:text-[#91899B]";

  return {
    instituteId,
    students,
    invitations,
    loading,
    saving,
    actionId,
    search,
    setSearch,
    status,
    setStatus,
    invitationStatus,
    setInvitationStatus,
    page,
    setPage,
    setInvitationPage,
    activeTab,
    setActiveTab,
    showModal,
    setShowModal,
    activeMenu,
    setActiveMenu,
    selected,
    setSelected,
    selectedStudent,
    setSelectedStudent,
    notice,
    setNotice,
    error,
    setError,
    loadData,
    filteredStudents,
    filteredInvitations,
    totalPages,
    currentPage,
    visibleStudents,
    invitationTotalPages,
    currentInvitationPage,
    visibleInvitations,
    activeStudents,
    inactiveStudents,
    newEnrollments,
    pendingInvitations,
    sendInvitation,
    updateStudentStatus,
    handleInvitationAction,
    toggleAll,
    toggleOne,
    bulkSuspend,
    exportStudents,
    exportInvitations,
    inputClass,
    user
  };
}
