
import React, { useState } from "react";
import WorkbookEditor from "./WorkbookEditor";

import cmsService from "../../../../../services/super-admin/cmsService";

import {
  downloadFullMockTemplate,
  openEditableWorkbook,
  readFullMockExcel
} from "./excelWorkbook.js";

export default function FullMockImportPanel({
  version,
  disabled,
  existing,
  setBusy,
  onImported,
  testType = "MOCK"
}) {

  const title =
    testType === "PRACTICE"
      ? "Full Practice"
      : "Full Mock";

  const [file, setFile] = useState(null);
  const [workbook,setWorkbook]=useState(null);
  const [modules, setModules] = useState(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  const button =
    "rounded-xl border px-4 py-3 text-sm font-semibold disabled:opacity-50";

  const blocked = disabled || working;

  async function run(action) {

    setWorking(true);
    setBusy(true);
    setError("");

    try {
      await action();

    } catch (error) {

      setError(
        error.response?.data?.message ||
        error.message ||
        "Operation failed."
      );

    } finally {

      setBusy(false);
      setWorking(false);
    }
  }

  async function save() {

    if (!version || !modules || blocked) return;

    if (!window.confirm(
      "Import all four modules into this empty draft? Attach media and band conversions before publishing."
    )) return;

    await run(async () => {

      const response =
        await cmsService.getModulesByVersion(version);

      const data = response.data;

      const current = Array.isArray(data)
        ? data
        : data?.items || data?.modules;

      if (
        !Array.isArray(current) ||
        current.length
      ) {
        throw Error("Select a verified empty draft.");
      }

      await cmsService.bulkImportTest({
        testVersionId: version,
        modules
      });

      setModules(null);

      onImported();
    });
  }

  return (

    <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-[#211E27]">

      <h2 className="text-lg font-bold">
        {title} Excel Import
      </h2>

      <p className="text-sm opacity-80">
        Import Listening, Reading, Writing and Speaking
        using one Excel workbook.
        Select an empty draft before importing.
      </p>

      <div className="flex flex-wrap gap-3">

        <button
          type="button"
          className={button}
          disabled={blocked}
          onClick={() => run(() => downloadFullMockTemplate(testType))}
        >
          Download {title} Template
        </button>

        <input
          type="file"
          accept=".xlsx"
          className={button}
          disabled={blocked}

          onChange={event => {

            setFile(
              event.target.files?.[0] || null
            );

            setModules(null);
            setWorkbook(null);
            setError("");
          }}
        />

        <button
          type="button"
          className={button}
          disabled={blocked||!file||Boolean(workbook)}
          onClick={()=>run(async()=>{

            setModules(null);

            setWorkbook(
              await openEditableWorkbook(file,"FULL_MOCK")
            );

          })}
        >

          {workbook
            ?"Editable preview open"
            :"Open editable preview"
          }

        </button>

        <button
          type="button"
          className={button}
          disabled={blocked || !file}

          onClick={() => run(async () => {

            setModules(null);

            setModules(
              await readFullMockExcel(file,workbook)
            );
          })}
        >
          {working ? "Processing..." : "Validate " + title}
        </button>

      </div>

      {workbook&&

        <WorkbookEditor
          workbook={workbook}
          section="FULL_MOCK"
          disabled={blocked}
          error={error}
          onEdit={()=>{
            setModules(null);
            setError("");
          }}
        />

      }

      {error && !workbook && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">
          {error}
        </p>
      )}

      {modules && (

        <div className="space-y-3">

          <h3 className="font-bold text-green-600">
            All four modules validated
          </h3>

          {modules.map(module => (

            <details
              key={module.section}
              className="rounded-xl border p-3"
            >

              <summary className="cursor-pointer font-semibold">

                {module.section}

                {" - "}

                {module.parts.length} parts

                {" / "}

                {module.parts.reduce(
                  (n, part) => n + part.groups.reduce(
                    (sum, group) => sum + group.questions.length,
                    0
                  ),
                  0
                )}

                {" question records"}

              </summary>

              {module.parts.map(part => (

                <div
                  key={part.position}
                  className="mt-3 text-sm"
                >

                  <strong>{part.title}</strong>

                  {part.groups.map(group => (

                    <div key={group.position}>

                      {group.questions.map(question => (

                        <pre
                          key={question.questionNumber}
                          className="my-2 whitespace-pre-wrap break-words rounded-lg bg-gray-50 p-3 dark:bg-gray-800"
                        >
                          {JSON.stringify({
                            number: question.questionNumber,
                            type: question.questionType,
                            content: question.content,
                            answer: question.answerKey
                          }, null, 2)}
                        </pre>

                      ))}

                    </div>

                  ))}

                </div>

              ))}

            </details>

          ))}

          <button
            type="button"
            className={button + " bg-[#FF2454] text-white"}
            disabled={blocked || !version || existing}
            onClick={save}
          >
            Import All 4 Modules into Draft
          </button>

          {(!version || existing) && (

            <p className="text-sm text-amber-600">
              Select an empty draft first.
            </p>

          )}

          <p className="text-xs opacity-70">
            Attach audio, type-required images and band
            conversions in Test Builder.
          </p>

        </div>

      )}

    </section>
  );
}
