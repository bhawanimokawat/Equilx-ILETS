import React from "react";
import { X, Users, Building2, Mail, CalendarDays } from "lucide-react";
import { StatusBadge } from "./StatusBadge.jsx";
import { normalizeStatus } from "./utils.js";

export function EntityDetailsModal({ showDetails, setShowDetails }) {
  return (
        <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="my-auto max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="font-bold text-[#10265F]">
                {showDetails.entityType === "user"
                  ? "User Details"
                  : "Institute Details"}
              </h2>

              <button
                onClick={() => setShowDetails(null)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
                aria-label="Close details"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-[#10265F]">
                  {showDetails.entityType === "user" ? (
                    <Users size={25} />
                  ) : (
                    <Building2 size={25} />
                  )}
                </div>

                <div className="min-w-0">
                  <h3 className="break-words text-lg font-bold text-[#10265F]">
                    {showDetails.name}
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    {showDetails.role || showDetails.code}
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-3">
                {showDetails.email && (
                  <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3">
                    <Mail size={17} className="mt-0.5 shrink-0 text-slate-400" />
                    <div className="min-w-0">
                      <p className="text-xs text-slate-400">Email</p>
                      <p className="mt-1 break-all text-sm font-medium text-slate-700">
                        {showDetails.email}
                      </p>
                    </div>
                  </div>
                )}

                {showDetails.phone && (
                  <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3">
                    <div>
                      <p className="text-xs text-slate-400">Phone</p>
                      <p className="mt-1 text-sm font-medium text-slate-700">
                        {showDetails.phone}
                      </p>
                    </div>
                  </div>
                )}

                {showDetails.entityType === "institute" && (
                  <>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs text-slate-400">Institute slug</p>
                      <p className="mt-1 break-all text-sm font-medium text-slate-700">
                        {showDetails.code}
                      </p>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs text-slate-400">Membership count</p>
                      <p className="mt-1 text-sm font-medium text-slate-700">
                        {showDetails.memberCount ?? showDetails.users}
                      </p>
                    </div>

                    {showDetails.members?.length > 0 && (
                      <div className="rounded-xl border border-slate-100 p-3">
                        <h4 className="mb-3 text-sm font-semibold text-[#10265F]">
                          Institute Members
                        </h4>

                        <div className="max-h-48 space-y-3 overflow-y-auto">
                          {showDetails.members.map((membership) => (
                            <div
                              key={membership.id}
                              className="flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-slate-700">
                                  {membership.user?.profile?.name ||
                                    membership.user?.email ||
                                    "Member"}
                                </p>
                                <p className="truncate text-xs text-slate-400">
                                  {membership.user?.email}
                                </p>
                              </div>

                              <div className="shrink-0 text-right">
                                <p className="text-xs font-medium text-blue-700">
                                  {membership.role}
                                </p>
                                <p className="mt-1 text-xs text-slate-400">
                                  {normalizeStatus(membership.status)}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}

                <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3">
                  <CalendarDays
                    size={17}
                    className="mt-0.5 shrink-0 text-slate-400"
                  />
                  <div>
                    <p className="text-xs text-slate-400">Joined / Created</p>
                    <p className="mt-1 text-sm font-medium text-slate-700">
                      {showDetails.joined}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-slate-100 p-3">
                  <span className="text-sm font-medium text-slate-600">
                    {showDetails.entityType === "user"
                      ? "Account Status"
                      : "Institute Status"}
                  </span>
                  <StatusBadge status={showDetails.status} />
                </div>
              </div>

              <button
                onClick={() => setShowDetails(null)}
                className="mt-5 w-full rounded-xl bg-[#10265F] px-4 py-3 text-sm font-semibold text-white hover:bg-[#193778]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
  );
}
