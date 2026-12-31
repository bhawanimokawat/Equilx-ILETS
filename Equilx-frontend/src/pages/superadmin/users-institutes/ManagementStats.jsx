import React from "react";
import { Users, UserCheck, Building2, ShieldCheck } from "lucide-react";

export function ManagementStats({ users, activeUsers, institutes, activeInstitutes, inactiveUsers }) {
  return (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="rounded-xl bg-blue-50 p-3 text-blue-700">
                  <Users size={21} />
                </div>
                <span className="text-xs text-slate-400">All accounts</span>
              </div>
              <p className="mt-5 text-sm text-slate-500">Total Users</p>
              <h2 className="mt-1 text-3xl font-bold text-[#10265F]">
                {users.length}
              </h2>
              <p className="mt-2 text-xs text-slate-400">
                Loaded platform accounts
              </p>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
                  <UserCheck size={21} />
                </div>
                <span className="text-xs font-medium text-emerald-600">
                  Active
                </span>
              </div>
              <p className="mt-5 text-sm text-slate-500">Active Users</p>
              <h2 className="mt-1 text-3xl font-bold text-[#10265F]">
                {activeUsers}
              </h2>
              <p className="mt-2 text-xs text-slate-400">
                Accounts currently enabled
              </p>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="rounded-xl bg-pink-50 p-3 text-[#FF2454]">
                  <Building2 size={21} />
                </div>
                <span className="text-xs text-slate-400">Organizations</span>
              </div>
              <p className="mt-5 text-sm text-slate-500">Total Institutes</p>
              <h2 className="mt-1 text-3xl font-bold text-[#10265F]">
                {institutes.length}
              </h2>
              <p className="mt-2 text-xs text-slate-400">
                {activeInstitutes} active institutes
              </p>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="rounded-xl bg-amber-50 p-3 text-amber-600">
                  <ShieldCheck size={21} />
                </div>
                <span className="text-xs font-medium text-amber-600">
                  Account review
                </span>
              </div>
              <p className="mt-5 text-sm text-slate-500">Inactive Users</p>
              <h2 className="mt-1 text-3xl font-bold text-[#10265F]">
                {inactiveUsers}
              </h2>
              <p className="mt-2 text-xs text-slate-400">
                Accounts currently disabled
              </p>
            </div>
          </div>
  );
}
