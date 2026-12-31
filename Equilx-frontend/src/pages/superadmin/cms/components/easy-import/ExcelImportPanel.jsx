
import React, { useState } from "react";
import WorkbookEditor from "./WorkbookEditor";

import {
  downloadTemplate,
  openEditableWorkbook,
  readExcel
} from "./excelWorkbook.js";

import {
  FileSpreadsheet,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle
} from "lucide-react";

const button =
  "flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200 px-4 py-3 text-sm font-semibold hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:hover:bg-gray-800";

const primary =
  "flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF2454] px-4 py-3 text-sm font-semibold text-white hover:bg-[#E51F4A] disabled:opacity-50";

export default function ExcelImportPanel({
  section,
  groups,
  onApply,
  disabled
}) {
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const [file, setFile] = useState(null);
  const [workbook,setWorkbook]=useState(null);

  const [result, setResult] = useState(null);

  const [applied, setApplied] = useState(false);

  async function download() {
    setError("");
    setBusy(true);

    try {
      await downloadTemplate(section);
    } catch (e) {
      setError(e.message || "Template download failed.");
    } finally {
      setBusy(false);
    }
  }

  async function openPreview(){

    if(!file||workbook)return;

    setBusy(true);
    setError("");
    setResult(null);
    setApplied(false);

    try{

      setWorkbook(
        await openEditableWorkbook(file,section)
      );

    }catch(e){

      setError(e.message||"Preview failed.");

    }finally{

      setBusy(false);

    }
  }

  async function validate() {
    if (!file) return;

    setBusy(true);
    setError("");
    setResult(null);
    setApplied(false);

    try {
      const data = await readExcel(file, section,workbook);

      setResult(data);
    } catch (e) {
      setError(e.message || "Excel validation failed.");
    } finally {
      setBusy(false);
    }
  }

  function apply() {
    if (!result) return;

    if (
      groups.some(
        group =>
          group.questions ||
          group.answers ||
          group.passage
      ) &&
      !window.confirm(
        "Replace current unsaved question groups with the Excel content?"
      )
    ) {
      return;
    }

    onApply(result.groups);

    setApplied(true);
  }

  return (
    <div className="mb-6 space-y-4 rounded-2xl border border-gray-200 p-4 dark:border-gray-700">

      <div className="flex items-center gap-3">

        <div className="rounded-xl bg-green-50 p-3 text-green-600 dark:bg-green-950">
          <FileSpreadsheet size={24} />
        </div>

        <div>
          <h2 className="font-bold">
            Excel Smart Import
          </h2>

          <p className="text-xs opacity-70">
            {section} question template
          </p>
        </div>

      </div>

      <div className="space-y-2">

        <p className="text-sm font-semibold">
          1. Download Excel template
        </p>

        <button
          type="button"
          className={button}
          disabled={busy || disabled}
          onClick={download}
        >
          <Download size={18} />
          Download {section} Template
        </button>

      </div>

      <div className="space-y-2">

        <p className="text-sm font-semibold">
          2. Upload completed template
        </p>

        <input
          type="file"
          accept=".xlsx"
          className="w-full rounded-xl border border-gray-200 p-3 text-sm dark:border-gray-700"
          disabled={busy || disabled}
          onChange={event => {
            setFile(event.target.files?.[0] || null);
            setWorkbook(null);
            setResult(null);
            setError("");
            setApplied(false);
          }}
        />

        <button
          type="button"
          className={button}
          disabled={busy||disabled||!file||Boolean(workbook)}
          onClick={openPreview}
        >

          {workbook
            ?"Editable preview open"
            :"Open editable preview"
          }

        </button>

        <button
          type="button"
          className={primary}
          disabled={busy || disabled || !file}
          onClick={validate}
        >
          <Upload size={18} />

          {busy ? "Processing..." : "Validate Excel"}
        </button>

      </div>

      {workbook&&

        <WorkbookEditor
          workbook={workbook}
          section={section}
          disabled={busy||disabled}
          error={error}
          onEdit={()=>{
            setResult(null);
            setError("");
            setApplied(false);
          }}
        />

      }

      {error && !workbook && (
        <div role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">

          <AlertCircle size={18} />

          <div>
            <p className="font-semibold">
              Validation failed
            </p>

            <p>{error}</p>
          </div>

        </div>
      )}

      {result && (
        <div className="space-y-3 rounded-xl border border-green-200 bg-green-50 p-3 dark:border-green-800 dark:bg-green-950">

          <div className="flex items-center gap-2 text-green-700 dark:text-green-200">

            <CheckCircle2 size={20} />

            <p className="font-semibold">
              Workbook validated
            </p>

          </div>

          <div className="grid grid-cols-2 gap-2 text-sm">

            <div>
              <p className="opacity-70">
                Question rows
              </p>

              <p className="text-xl font-bold">
                {result.rowCount}
              </p>
            </div>

            <div>
              <p className="opacity-70">
                Groups
              </p>

              <p className="text-xl font-bold">
                {result.groups.length}
              </p>
            </div>

          </div>

          <button
            type="button"
            className={primary}
            disabled={busy || disabled}
            onClick={apply}
          >
            Apply Excel Questions
          </button>

        </div>
      )}

      {applied && (
        <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-700 dark:bg-green-950 dark:text-green-200">
          Questions loaded into the draft editor.
          Click Preview Import and verify before saving.
        </p>
      )}

    </div>
  );
}
