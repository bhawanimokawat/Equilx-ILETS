import React from "react";
import { normalizeStatus } from "./utils.js";

export function StatusBadge({ status }) {
  const normalized = normalizeStatus(status);

  const styles = {
    Active: "bg-emerald-50 text-emerald-700",
    Inactive: "bg-slate-100 text-slate-600",
    Pending: "bg-amber-50 text-amber-700",
    Suspended: "bg-red-50 text-red-700",
    Revoked: "bg-red-50 text-red-700",
    Unknown: "bg-slate-100 text-slate-600",
  };

  const dotStyles = {
    Active: "bg-emerald-500",
    Inactive: "bg-slate-400",
    Pending: "bg-amber-500",
    Suspended: "bg-red-500",
    Revoked: "bg-red-500",
    Unknown: "bg-slate-400",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold ${
        styles[normalized] || styles.Unknown
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          dotStyles[normalized] || dotStyles.Unknown
        }`}
      />
      {normalized}
    </span>
  );
}
