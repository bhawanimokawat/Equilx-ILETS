import ExcelImportPanel from "./ExcelImportPanel.jsx";
import FullMockImportPanel from "./FullMockImportPanel.jsx";
import { sections, blankGroup } from "./easyImport.js";
import { card, input, primary, secondary } from "./internal/styles.js";
import { Select, Field } from "./internal/Fields.jsx";
import { useEasyImport } from "./internal/useEasyImport.js";

export default function EasyImport() {
  const {
    book,
    setBook,
    test,
    setTest,
    version,
    setVersion,
    section,
    groups,
    setGroups,
    pdf,
    setPdf,
    url,
    error,
    setError,
    success,
    setSuccess,
    preview,
    setPreview,
    busy,
    setBusy,
    setRefresh,
    books,
    tests,
    versions,
    modules,
    objective,
    types,
    update,
    changeSection,
    targetChanged,
    makePreview,
    save,
    count,
    blocked
  } = useEasyImport();

  return (

    <div className="space-y-5">

      {/* SELECT TEST */}

      <div className={card}>

        <h2 className="text-lg font-bold">
          Choose a draft test
        </h2>

        <p className="mt-1 text-sm opacity-75">
          Create a book, test and draft in Books & Tests
          if needed. Existing modules remain unchanged.
        </p>

        <div className="mt-4 grid gap-3 md:grid-cols-3">

          <Select
            label="Book"
            items={books.items}
            value={book}
            loading={books.loading}
            disabled={busy}
            onChange={value => {
              setBook(value);
              setTest("");
              setVersion("");
              targetChanged();
            }}
          />

          <Select
            label="Test"
            items={tests.items}
            value={test}
            loading={tests.loading}
            disabled={busy || !book}
            onChange={value => {
              setTest(value);
              setVersion("");
              targetChanged();
            }}
          />

          <Select
            label="Draft version"
            items={versions.items}
            value={version}
            loading={versions.loading}
            disabled={busy || !test}
            onChange={value => {
              setVersion(value);
              targetChanged();
            }}
          />

        </div>

        {[books, tests, versions, modules]
          .filter(item => item.error)
          .map((item, index) => (
            <p
              key={index}
              className="mt-2 text-sm text-red-600"
            >
              {item.error}
            </p>
          ))}

        {version &&
          !modules.loading &&
          !modules.error && (

            <p className="mt-3 text-sm">
              Existing modules:{" "}
              {modules.items
                .map(module => module.section)
                .join(", ") || "None"}
            </p>

          )}

        <div className="mt-4 flex flex-wrap gap-2">

          {sections.map(item => (

            <button
              type="button"
              key={item}
              disabled={busy}
              className={
                item === section ? primary : secondary
              }
              onClick={() =>
                item !== section && changeSection(item)
              }
            >
              {item}
            </button>

          ))}

        </div>

        {blocked && (

          <p className="mt-2 text-amber-600">
            This module already exists. Edit it in Test
            Builder instead of importing again.
          </p>

        )}

      </div>


      <FullMockImportPanel

        key={version || "no-draft"}

        version={version}

        disabled={
          busy ||
          modules.loading ||
          Boolean(modules.error)
        }

        existing={modules.items.length > 0}

        setBusy={setBusy}

        onImported={() => {

          setPreview(null);

          setGroups([blankGroup(section)]);

          setRefresh(n => n + 1);

          setSuccess(
            "All four modules imported. Attach media and validate in Test Builder."
          );
        }}

      />

      {/* PDF AND EDITOR WORKSPACE */}


      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">

        {/* LOCAL PDF */}

        <section className={card}>

          
  <ExcelImportPanel
    key={section}
    section={section}
    groups={groups}
    disabled={busy}
    onApply={excelGroups => {
      setGroups(excelGroups);
      setPreview(null);
      setError("");
      setSuccess("");
    }}
  />

  <h2 className="font-bold">
            Source PDF (local preview)
          </h2>
  

          <p className="my-2 text-sm opacity-75">Open a source PDF for reference while preparing your Excel template.</p>

          <input
            type="file"
            accept="application/pdf,.pdf"
            className={input}
            disabled={busy}
            onChange={event => {

              const file = event.target.files?.[0];

              if (!file) return;

              if (
                !file.name.toLowerCase().endsWith(".pdf") ||
                file.size > 20 * 1024 * 1024
              ) {
                setError("Select a PDF up to 20 MB.");
                return;
              }

              setPdf(file);
            }}
          />

          {url && (

            <>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="my-2 block text-sm text-[#FF2454]"
              >
                Open PDF in new tab
              </a>

              <iframe
                title="Local source PDF"
                src={url}
                className="h-[560px] w-full rounded-xl border dark:border-[#3B3441]"
              />
            </>

          )}

          {!url && (

            <div className="mt-4 rounded-xl border border-dashed p-10 text-center text-sm opacity-70">
              PDF preview will appear here.
            </div>

          )}

        
</section>

        {/* QUESTION GROUPS */}

        <section className="space-y-4">

          <fieldset
            disabled={busy}
            className="space-y-4"
          >

            {groups.map((group, index) => (

              <div key={group.id} className={card}>

                <div className="mb-3 flex justify-between">

                  <h3 className="font-bold">
                    Question group {index + 1}
                  </h3>

                  {groups.length > 1 && (

                    <button
                      type="button"
                      className="text-sm text-red-600"
                      onClick={() => {

                        setGroups(previous =>
                          previous.filter(
                            item => item.id !== group.id
                          )
                        );

                        setPreview(null);
                      }}
                    >
                      Remove
                    </button>

                  )}

                </div>

                <div className="grid grid-cols-2 gap-3">

                  <label className="text-sm font-semibold">

                    Part / task number

                    <input
                      className={input}
                      type="number"
                      min="1"
                      value={group.part}
                      onChange={event =>
                        update(group.id, {
                          part: event.target.value
                        })
                      }
                    />

                  </label>

                  <label className="text-sm font-semibold">

                    Question type

                    <select
                      className={input}
                      value={group.type}
                      onChange={event =>
                        update(group.id, {
                          type: event.target.value
                        })
                      }
                    >

                      <option value="">Select verified question type</option>{types.map(type => (
                        <option key={type}>
                          {type}
                        </option>
                      ))}

                    </select>

                  </label>

                </div>

                <label className="my-3 block text-sm font-semibold">

                  Group title (optional)

                  <input
                    className={input}
                    value={group.title}
                    onChange={event =>
                      update(group.id, {
                        title: event.target.value
                      })
                    }
                  />

                </label>

                <div className="space-y-3">

                  <Field
                    label="Instructions (optional)"
                    value={group.instructions}
                    onChange={value =>
                      update(group.id, {
                        instructions: value
                      })
                    }
                    rows={2}
                  />

                  {section === "READING" && (

                    <Field
                      label="Reading passage (first group of each part)"
                      value={group.passage}
                      onChange={value =>
                        update(group.id, {
                          passage: value
                        })
                      }
                      rows={5}
                    />

                  )}

                  <Field
                    label="Numbered questions"
                    rows={6}
                    value={group.questions}
                    onChange={value =>
                      update(group.id, {
                        questions: value
                      })
                    }

                    placeholder={
                      ["MULTIPLE_CHOICE","MULTIPLE_SELECT","MATCHING","MATCHING_HEADINGS","MATCHING_INFORMATION","MATCHING_FEATURES"].includes(group.type)

                        ? "1. Question\nA. Option one\nB. Option two\n2. Next question"

                        : "1. First question\n2. Second question"
                    }
                  />

                  {objective && (

                    <Field
                      label={group.type==="MULTIPLE_SELECT" ? "Correct selections — use A|C or A|C|D" : "Answer keys — use | for alternate text answers"}
                      rows={4}
                      value={group.answers}
                      onChange={value =>
                        update(group.id, {
                          answers: value
                        })
                      }
                      placeholder="1. Answer&#10;2. Answer | Alternative"
                    />

                  )}

                </div>

              </div>

            ))}

            <button
              type="button"
              className={secondary}
              onClick={() => {

                setGroups(previous => [
                  ...previous,
                  blankGroup(section)
                ]);

                setPreview(null);
              }}
            >
              + Add question group
            </button>

          </fieldset>

          <button
            type="button"
            className={primary}
            disabled={
              busy ||
              blocked ||
              !version ||
              modules.loading ||
              !!modules.error
            }
            onClick={makePreview}
          >
            Preview import
          </button>

        </section>

      </div>

      {/* RESPONSE */}

      {error && (

        <div
          role="alert"
          className="rounded-xl bg-rose-50 p-4 text-sm text-red-700 dark:bg-red-950 dark:text-red-200"
        >
          {error}
        </div>

      )}

      {success && (

        <div
          role="status"
          className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200"
        >
          {success}
        </div>

      )}

      {/* IMPORT PREVIEW */}

      {preview && (

        <div className={card}>

          <h2 className="font-bold">
            Review {section}: {count} questions
          </h2>

          <p className="my-2 text-sm opacity-75">
            Verify all questions and answers.
            Media and final publication validation
            remain in Test Builder.
          </p>

          <div className="max-h-96 overflow-y-auto divide-y dark:divide-[#3B3441]">

            {preview.parts.flatMap(part =>
              part.groups.flatMap(group =>
                group.questions.map(question => (

                  <div
                    key={question.questionNumber}
                    className="py-3 text-sm"
                  >

                    <p className="whitespace-pre-wrap">

                      <b>Q{question.questionNumber}{question.questionType==="MULTIPLE_SELECT"?"-"+(question.questionNumber+question.marks-1):""}. </b>

                      {question.content.prompt}

                    </p>

                    {question.content.options?.map(option => (

                      <p key={option.value}>
                        {option.value}: {option.label}
                      </p>

                    ))}

                    {question.answerKey && (

                      <p className="text-emerald-600">

                        Answer:{" "}

                        {question.answerKey
                          .acceptedAnswers.join(" / ")}

                      </p>

                    )}

                  </div>

                ))
              )
            )}

          </div>

          <button
            type="button"
            className={primary + " mt-4"}
            disabled={busy}
            onClick={save}
          >

            {busy ? "Importing..." : "Import into draft"}

          </button>

        </div>

      )}

    </div>
  );
}clearInterval