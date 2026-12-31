import React from "react";
import { Users, Building2, Download } from "lucide-react";

export function ManagementTabs({ activeTab, setActiveTab, resetFilters, users, institutes, exportCSV, loading }) {
  return (
            <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:px-6">
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => {
                    setActiveTab("Users");
                    resetFilters();
                  }}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                    activeTab === "Users"
                      ? "bg-[#10265F] text-white"
                      : "text-slate-500 hover:bg-slate-100"
                  }`}
                >
                  <Users size={17} />
                  Users
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      activeTab === "Users"
                        ? "bg-white/15 text-white"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {users.length}
                  </span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab("Institutes");
                    resetFilters();
                  }}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                    activeTab === "Institutes"
                      ? "bg-[#10265F] text-white"
                      : "text-slate-500 hover:bg-slate-100"
                  }`}
                >
                  <Building2 size={17} />
                  Institutes
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      activeTab === "Institutes"
                        ? "bg-white/15 text-white"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {institutes.length}
                  </span>
                </button>
              </div>

              <button
                onClick={exportCSV}
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              >
                <Download size={16} />
                Export CSV
              </button>
            </div>
  );
}
