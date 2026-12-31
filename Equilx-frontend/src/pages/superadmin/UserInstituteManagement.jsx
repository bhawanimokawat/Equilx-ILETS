import React from "react";
import { Loader2, Users, Building2 } from "lucide-react";
import Sidebar from "./Sidebar.jsx";
import Navbar from "./Navbar.jsx";
import { useUserInstituteManagement } from "./users-institutes/useUserInstituteManagement.js";
import { PageStyles } from "./users-institutes/PageStyles.jsx";
import { ManagementHeader } from "./users-institutes/ManagementHeader.jsx";
import { ErrorBanner } from "./users-institutes/ErrorBanner.jsx";
import { ManagementStats } from "./users-institutes/ManagementStats.jsx";
import { ManagementTabs } from "./users-institutes/ManagementTabs.jsx";
import { ManagementFilters } from "./users-institutes/ManagementFilters.jsx";
import { UsersTable } from "./users-institutes/UsersTable.jsx";
import { InstitutesTable } from "./users-institutes/InstitutesTable.jsx";
import { InstituteFormModal } from "./users-institutes/InstituteFormModal.jsx";
import { EntityDetailsModal } from "./users-institutes/EntityDetailsModal.jsx";
import { ManagementToast } from "./users-institutes/ManagementToast.jsx";

export default function UserInstituteManagement() {
  const {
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
  } = useUserInstituteManagement();

  return (
    <div className="user-institute-management min-h-screen bg-[#F5F7FF] text-[#172554]">
      <PageStyles />

      <Sidebar />

      <div className="min-h-screen md:ml-[260px]">
        <Navbar />

        <main className="mx-auto max-w-[1600px] space-y-6 p-4 sm:p-6 lg:p-8">
          {/* Heading */}
          <ManagementHeader
            loadData={loadData}
            refreshing={refreshing}
            loading={loading}
            activeTab={activeTab}
            openAddInstitute={openAddInstitute}
          />

          {/* Error */}
          {error && (
            <ErrorBanner
              error={error}
              loadData={loadData}
            />
          )}

          {/* Stats */}
          <ManagementStats
            users={users}
            activeUsers={activeUsers}
            institutes={institutes}
            activeInstitutes={activeInstitutes}
            inactiveUsers={inactiveUsers}
          />

          {/* Main section */}
          <section className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
            {/* Tabs */}
            <ManagementTabs
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              resetFilters={resetFilters}
              users={users}
              institutes={institutes}
              exportCSV={exportCSV}
              loading={loading}
            />

            {/* Filters */}
            <ManagementFilters
              search={search}
              setSearch={setSearch}
              activeTab={activeTab}
              roleFilter={roleFilter}
              setRoleFilter={setRoleFilter}
              statusFilter={statusFilter}
              setStatusFilter={setStatusFilter}
            />

            {/* Loading */}
            {loading ? (
              <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 text-slate-500">
                <Loader2 size={30} className="animate-spin text-[#FF2454]" />
                <p className="text-sm">Loading management data...</p>
              </div>
            ) : (
              <>
                {/* Users table */}
                {activeTab === "Users" && (
                  <UsersTable
                    filteredUsers={filteredUsers}
                    handleViewUser={handleViewUser}
                    actionLoading={actionLoading}
                    handleToggleUserStatus={handleToggleUserStatus}
                  />
                )}

                {/* Institutes table */}
                {activeTab === "Institutes" && (
                  <InstitutesTable
                    filteredInstitutes={filteredInstitutes}
                    handleViewInstitute={handleViewInstitute}
                    openEditInstitute={openEditInstitute}
                  />
                )}

                {/* Empty state */}
                {((activeTab === "Users" &&
                  filteredUsers.length === 0) ||
                  (activeTab === "Institutes" &&
                    filteredInstitutes.length === 0)) && (
                  <div className="px-6 py-16 text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                      {activeTab === "Users" ? (
                        <Users size={24} />
                      ) : (
                        <Building2 size={24} />
                      )}
                    </div>

                    <h3 className="mt-4 font-semibold text-[#10265F]">
                      No {activeTab.toLowerCase()} found
                    </h3>

                    <p className="mt-1 text-sm text-slate-500">
                      Try changing your search or filters.
                    </p>

                    <button
                      onClick={resetFilters}
                      className="mt-4 text-sm font-semibold text-[#FF2454] hover:underline"
                    >
                      Clear filters
                    </button>
                  </div>
                )}
              </>
            )}

            <div className="flex flex-col gap-2 border-t border-slate-100 px-5 py-4 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
              <span>
                Showing{" "}
                {activeTab === "Users"
                  ? filteredUsers.length
                  : filteredInstitutes.length}{" "}
                records
              </span>
              <span>Super Admin · Account Management</span>
            </div>
          </section>
        </main>
      </div>

      {/* Add / edit institute modal */}
      {showModal && (
        <InstituteFormModal
          editingId={editingId}
          setShowModal={setShowModal}
          handleSaveInstitute={handleSaveInstitute}
          instituteForm={instituteForm}
          setInstituteForm={setInstituteForm}
          actionLoading={actionLoading}
        />
      )}

      {/* Details modal */}
      {showDetails && (
        <EntityDetailsModal
          showDetails={showDetails}
          setShowDetails={setShowDetails}
        />
      )}

      {/* Toast */}
      {notice && (
        <ManagementToast
          notice={notice}
          setNotice={setNotice}
        />
      )}
    </div>
  );
}
