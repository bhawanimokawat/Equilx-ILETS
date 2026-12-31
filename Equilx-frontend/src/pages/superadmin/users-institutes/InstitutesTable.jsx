import React from "react";
import { Building2, Users, Eye, Pencil } from "lucide-react";
import { StatusBadge } from "./StatusBadge.jsx";

export function InstitutesTable({ filteredInstitutes, handleViewInstitute, openEditInstitute }) {
  return (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-left">
                      <thead className="bg-white text-xs uppercase tracking-wide text-slate-400">
                        <tr>
                          <th className="px-5 py-4 font-semibold">Institute</th>
                          <th className="px-5 py-4 font-semibold">Memberships</th>
                          <th className="px-5 py-4 font-semibold">Created</th>
                          <th className="px-5 py-4 font-semibold">Status</th>
                          <th className="px-5 py-4 text-right font-semibold">
                            Actions
                          </th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-slate-100">
                        {filteredInstitutes.map((institute) => (
                          <tr
                            key={institute.id}
                            className="transition hover:bg-slate-50/70"
                          >
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-3">
                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#10265F]">
                                  <Building2 size={20} />
                                </div>
                                <div>
                                  <p className="text-sm font-semibold text-[#10265F]">
                                    {institute.name}
                                  </p>
                                  <p className="mt-1 text-xs text-slate-400">
                                    {institute.code}
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td className="px-5 py-4">
                              <span className="inline-flex items-center gap-2 text-sm text-slate-600">
                                <Users size={15} className="text-slate-400" />
                                {institute.users}
                              </span>
                            </td>

                            <td className="px-5 py-4 text-sm text-slate-500">
                              {institute.joined}
                            </td>

                            <td className="px-5 py-4">
                              <StatusBadge status={institute.status} />
                            </td>

                            <td className="px-5 py-4">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  title="View details and members"
                                  onClick={() =>
                                    handleViewInstitute(institute)
                                  }
                                  className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-700"
                                >
                                  <Eye size={17} />
                                </button>

                                <button
                                  title="Edit institute"
                                  onClick={() =>
                                    openEditInstitute(institute)
                                  }
                                  className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-[#10265F]"
                                >
                                  <Pencil size={16} />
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
