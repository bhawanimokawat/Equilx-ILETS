import React from "react";
import { RefreshCw, Plus } from "lucide-react";

export function ManagementHeader({ loadData, refreshing, loading, activeTab, openAddInstitute }) {
  return (
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="mb-2 flex items-center gap-2 text-xs font-medium text-slate-500">
                <span>Super Admin</span>
                <span>/</span>
                <span className="text-[#FF2454]">Management</span>
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-[#10265F] sm:text-3xl">
                Users & Institutes
              </h1>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                Manage platform accounts, organizations and account access.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => loadData(true)}
                disabled={refreshing || loading}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw
                  size={17}
                  className={refreshing ? "animate-spin" : ""}
                />
                Refresh
              </button>

              {activeTab === "Institutes" && (
                <button
                  onClick={openAddInstitute}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF2454] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#e91d49]"
                >
                  <Plus size={18} />
                  Add Institute
                </button>
              )}
            </div>
          </div>
  );
}
