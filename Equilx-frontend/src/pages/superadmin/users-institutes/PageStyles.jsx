import React from "react";

export function PageStyles() {
  return (
      <style>{`
        html.dark .user-institute-management {
          background: #17151B !important;
          color: #FFFFFF !important;
        }

        html.dark .user-institute-management [class~="bg-white"] {
          background-color: #211E27 !important;
        }

        html.dark .user-institute-management [class~="bg-slate-50"],
        html.dark .user-institute-management [class~="bg-slate-50/60"] {
          background-color: #19171E !important;
        }

        html.dark .user-institute-management [class~="bg-slate-100"] {
          background-color: #302A35 !important;
        }

        html.dark .user-institute-management [class~="border-slate-100"],
        html.dark .user-institute-management [class~="border-slate-200"] {
          border-color: #3B3441 !important;
        }

        html.dark .user-institute-management [class~="divide-slate-100"] > * + * {
          border-color: #3B3441 !important;
        }

        html.dark .user-institute-management [class~="text-[#10265F]"],
        html.dark .user-institute-management [class~="text-[#172554]"] {
          color: #FFFFFF !important;
        }

        html.dark .user-institute-management [class~="text-slate-700"],
        html.dark .user-institute-management [class~="text-slate-600"] {
          color: #D4CCDA !important;
        }

        html.dark .user-institute-management [class~="text-slate-500"],
        html.dark .user-institute-management [class~="text-slate-400"] {
          color: #B0A5BD !important;
        }

        html.dark .user-institute-management input,
        html.dark .user-institute-management select {
          background-color: #211E27 !important;
          color: #FFFFFF !important;
          border-color: #3B3441 !important;
          color-scheme: dark;
        }

        html.dark .user-institute-management input::placeholder {
          color: #8F8498 !important;
        }

        html.dark .user-institute-management option {
          background: #211E27;
          color: #FFFFFF;
        }

        html.dark .user-institute-management [class~="hover:bg-slate-50"]:hover,
        html.dark .user-institute-management [class~="hover:bg-slate-50/70"]:hover,
        html.dark .user-institute-management [class~="hover:bg-slate-100"]:hover {
          background-color: #302A35 !important;
        }

        html.dark .user-institute-management [class~="hover:bg-blue-50"]:hover,
        html.dark .user-institute-management [class~="bg-blue-50"] {
          background-color: #26334B !important;
        }

        html.dark .user-institute-management [class~="text-blue-700"] {
          color: #A9C7FF !important;
        }

        html.dark .user-institute-management [class~="bg-pink-50"] {
          background-color: #3A202B !important;
        }

        html.dark .user-institute-management table thead {
          background-color: #211E27 !important;
        }

        html.dark .user-institute-management tr:hover {
          background-color: #29242F !important;
        }
      `}</style>
  );
}
