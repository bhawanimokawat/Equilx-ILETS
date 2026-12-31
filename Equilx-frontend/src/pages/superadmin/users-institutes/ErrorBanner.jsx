import React from "react";

export function ErrorBanner({ error, loadData }) {
  return (
            <div className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
              <span>{error}</span>
              <button
                onClick={() => loadData(true)}
                className="font-semibold underline"
              >
                Try again
              </button>
            </div>
  );
}
