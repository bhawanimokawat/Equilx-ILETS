import React from "react";
import { Eye, Ban, CheckCircle2 } from "lucide-react";
import { StatusBadge } from "./StatusBadge.jsx";

export function UsersTable({ filteredUsers, handleViewUser, actionLoading, handleToggleUserStatus }) {
  return (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[850px] text-left">
                      <thead className="bg-white text-xs uppercase tracking-wide text-slate-400">
                        <tr>
                          <th className="px-5 py-4 font-semibold">User</th>
                          <th className="px-5 py-4 font-semibold">Platform Role</th>
                          <th className="px-5 py-4 font-semibold">Joined</th>
                          <th className="px-5 py-4 font-semibold">Status</th>
                          <th className="px-5 py-4 text-right font-semibold">
                            Actions
                          </th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-slate-100">
                        {filteredUsers.map((user) => (
                          <tr
                            key={user.id}
                            className="transition hover:bg-slate-50/70"
                          >
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-[#10265F]">
                                  {user.name
                                    .split(" ")
                                    .map((part) => part[0])
                                    .slice(0, 2)
                                    .join("")
                                    .toUpperCase()}
                                </div>
                                <div>
                                  <p className="text-sm font-semibold text-[#10265F]">
                                    {user.name}
                                  </p>
                                  <p className="mt-1 text-xs text-slate-400">
                                    {user.email}
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td className="px-5 py-4">
                              <span className="rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700">
                                {user.role}
                              </span>
                            </td>

                            <td className="px-5 py-4 text-sm text-slate-500">
                              {user.joined}
                            </td>

                            <td className="px-5 py-4">
                              <StatusBadge status={user.status} />
                            </td>

                            <td className="px-5 py-4">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  title="View details"
                                  onClick={() => handleViewUser(user)}
                                  className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-700"
                                >
                                  <Eye size={17} />
                                </button>

                                <button
                                  title={
                                    user.status === "Active"
                                      ? "Deactivate account"
                                      : "Activate account"
                                  }
                                  disabled={actionLoading}
                                  onClick={() =>
                                    handleToggleUserStatus(user)
                                  }
                                  className={`rounded-lg p-2 disabled:opacity-50 ${
                                    user.status === "Active"
                                      ? "text-slate-400 hover:bg-red-50 hover:text-red-600"
                                      : "text-emerald-600 hover:bg-emerald-50"
                                  }`}
                                >
                                  {user.status === "Active" ? (
                                    <Ban size={16} />
                                  ) : (
                                    <CheckCircle2 size={16} />
                                  )}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
  );
}
