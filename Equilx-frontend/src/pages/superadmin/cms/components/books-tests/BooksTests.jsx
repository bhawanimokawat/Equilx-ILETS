import { BookOpen, Plus, Search, RefreshCw, ChevronRight, FileText, Layers3, Archive, X, Loader2, AlertCircle, ArrowLeft, Eye } from "lucide-react";
import { EMPTY_TEST } from "./internal/constants.js";
import { cn } from "./internal/utils.js";
import { Modal, Field, inputClass, Status, EmptyState } from "./internal/SharedUI.jsx";
import { useBooksTests } from "./internal/useBooksTests.js";

export default function BooksTests() {
  const {
    books,
    tests,
    setTests,
    versions,
    setVersions,
    selectedBook,
    setSelectedBook,
    selectedTest,
    setSelectedTest,
    loading,
    detailLoading,
    saving,
    search,
    setSearch,
    categoryFilter,
    setCategoryFilter,
    modal,
    setModal,
    duplicate,
    setDuplicate,
    duplicateError,
    setDuplicateError,
    saveDuplicate,
    bookForm,
    setBookForm,
    testForm,
    setTestForm,
    error,
    success,
    setSuccess,
    loadBooks,
    filteredBooks,
    openBook,
    openTest,
    saveBook,
    saveTest,
    createVersion,
    archiveSelectedTest,
    clearMessages,
    goBack,
    openVersion
  } = useBooksTests();

  return (
    <div className="space-y-6">

      {/* Alerts */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
          <AlertCircle size={19} className="mt-0.5 shrink-0" />
          <span className="flex-1">{error}</span>
          <button type="button" onClick={clearMessages}>
            <X size={17} />
          </button>
        </div>
      )}

      {success && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300">
          <span>{success}</span>
          <button type="button" onClick={() => setSuccess("")}>
            <X size={17} />
          </button>
        </div>
      )}

      {/* Breadcrumb */}
      {(selectedBook || selectedTest) && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <button
            type="button"
            onClick={() => {
              setSelectedBook(null);
              setSelectedTest(null);
              setTests([]);
              setVersions([]);
              clearMessages();
            }}
            className="font-semibold text-[#7183A7] hover:text-[#FF2454] dark:text-[#B0A5BD]"
          >
            Books
          </button>

          {selectedBook && (
            <>
              <ChevronRight size={15} className="text-[#8A9ABB]" />
              <button
                type="button"
                onClick={() => {
                  setSelectedTest(null);
                  setVersions([]);
                }}
                className="font-semibold text-[#7183A7] hover:text-[#FF2454] dark:text-[#B0A5BD]"
              >
                {selectedBook.title}
              </button>
            </>
          )}

          {selectedTest && (
            <>
              <ChevronRight size={15} className="text-[#8A9ABB]" />
              <span className="font-bold text-[#10265F] dark:text-white">
                {selectedTest.title}
              </span>
            </>
          )}
        </div>
      )}

      {/* Header Actions */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-[#10265F] dark:text-white">
            {selectedTest
              ? "Test Versions"
              : selectedBook
                ? "Book Tests"
                : "Books Library"}
          </h2>

          <p className="mt-1 text-sm text-[#7183A7] dark:text-[#B0A5BD]">
            {selectedTest
              ? `Manage versions of ${selectedTest.title}`
              : selectedBook
                ? `Manage tests inside ${selectedBook.title}`
                : "Create and organise Cambridge IELTS content."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(selectedBook || selectedTest) && (
            <button
              type="button"
              onClick={goBack}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E9EEFA] bg-white px-4 py-2.5 text-sm font-semibold text-[#506995] transition hover:bg-[#F5F7FF] dark:border-[#3B3441] dark:bg-[#211E27] dark:text-[#B0A5BD] dark:hover:bg-[#302A36]"
            >
              <ArrowLeft size={16} />
              Back
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              clearMessages();
              if (selectedTest) {
                createVersion();
              } else if (selectedBook) {
                setTestForm({
                  ...EMPTY_TEST,
                  category: selectedBook.category || "ACADEMIC",
                });
                setModal("test");
              } else {
                setModal("book");
              }
            }}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FF2454] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-rose-600 disabled:opacity-60"
          >
            <Plus size={17} />
            {selectedTest
              ? "Create Version"
              : selectedBook
                ? "Create Test"
                : "Create Book"}
          </button>

          <button
            type="button"
            onClick={() => {
              if (selectedBook) {
                openBook(selectedBook);
              } else {
                loadBooks();
              }
            }}
            disabled={loading || detailLoading}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E9EEFA] bg-white text-[#506995] transition hover:bg-[#F5F7FF] disabled:opacity-50 dark:border-[#3B3441] dark:bg-[#211E27] dark:text-[#B0A5BD] dark:hover:bg-[#302A36]"
            title="Refresh"
          >
            <RefreshCw
              size={17}
              className={cn((loading || detailLoading) && "animate-spin")}
            />
          </button>
        </div>
      </div>

      {/* Books Library */}
      {!selectedBook && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <div className="rounded-2xl border border-[#E9EEFA] bg-white p-5 dark:border-[#3B3441] dark:bg-[#211E27]">
              <p className="text-sm text-[#7183A7] dark:text-[#B0A5BD]">
                Total Books
              </p>
              <p className="mt-2 text-3xl font-extrabold text-[#10265F] dark:text-white">
                {books.length}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E9EEFA] bg-white p-5 dark:border-[#3B3441] dark:bg-[#211E27]">
              <p className="text-sm text-[#7183A7] dark:text-[#B0A5BD]">
                Academic Books
              </p>
              <p className="mt-2 text-3xl font-extrabold text-[#10265F] dark:text-white">
                {books.filter((book) => book.category === "ACADEMIC").length}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E9EEFA] bg-white p-5 dark:border-[#3B3441] dark:bg-[#211E27]">
              <p className="text-sm text-[#7183A7] dark:text-[#B0A5BD]">
                General Training
              </p>
              <p className="mt-2 text-3xl font-extrabold text-[#10265F] dark:text-white">
                {books.filter((book) => book.category === "GENERAL_TRAINING").length}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search
                size={18}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8A9ABB]"
              />

              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search books, publisher or book number..."
                className={`${inputClass} pl-10`}
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              className={`${inputClass} sm:w-52`}
            >
              <option value="ALL">All Categories</option>
              <option value="ACADEMIC">Academic</option>
              <option value="GENERAL_TRAINING">General Training</option>
            </select>
          </div>

          {loading ? (
            <div className="flex justify-center py-20">
              <Loader2 className="animate-spin text-[#FF2454]" size={30} />
            </div>
          ) : filteredBooks.length === 0 ? (
            <EmptyState
              title={search ? "No matching books" : "No books created yet"}
              description="Create your first Cambridge IELTS book to start building tests and content."
              action={
                !search && (
                  <button
                    type="button"
                    onClick={() => setModal("book")}
                    className="rounded-xl bg-[#FF2454] px-5 py-2.5 text-sm font-bold text-white"
                  >
                    Create First Book
                  </button>
                )
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {filteredBooks.map((book) => (
                <div
                  key={book.id}
                  className="group rounded-2xl border border-[#E9EEFA] bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-[#FF2454]/30 hover:shadow-md dark:border-[#3B3441] dark:bg-[#211E27]"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300">
                      <BookOpen size={24} />
                    </div>

                    <Status value={book.isActive ? "ACTIVE" : "ARCHIVED"} />
                  </div>

                  <h3 className="mt-5 text-base font-bold text-[#10265F] dark:text-white">
                    {book.title}
                  </h3>

                  <p className="mt-2 text-xs text-[#7183A7] dark:text-[#B0A5BD]">
                    Book #{book.bookNumber} · {book.category?.replaceAll("_", " ")}
                  </p>

                  <p className="mt-2 text-xs text-[#8A9ABB] dark:text-[#91899B]">
                    {book.publisher || "Publisher not specified"}
                  </p>

                  <div className="mt-5 flex items-center justify-between border-t border-[#E9EEFA] pt-4 dark:border-[#3B3441]">
                    <button
                      type="button"
                      onClick={() => openBook(book)}
                      className="inline-flex items-center gap-2 text-sm font-bold text-[#FF2454] transition hover:gap-3"
                    >
                      Open Book
                      <ChevronRight size={17} />
                    </button>

                    <span className="text-xs text-[#8A9ABB] dark:text-[#91899B]">
                      Cambridge Content
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Tests */}
      {selectedBook && !selectedTest && (
        detailLoading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="animate-spin text-[#FF2454]" size={30} />
          </div>
        ) : tests.length === 0 ? (
          <EmptyState
            title="No tests in this book"
            description="Create your first Practice or Mock test inside this book."
            action={
              <button
                type="button"
                onClick={() => setModal("test")}
                className="rounded-xl bg-[#FF2454] px-5 py-2.5 text-sm font-bold text-white"
              >
                Create Test
              </button>
            }
          />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[#E9EEFA] bg-white dark:border-[#3B3441] dark:bg-[#211E27]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-left">
                <thead className="bg-[#F5F7FF] dark:bg-[#302A36]">
                  <tr className="text-xs font-bold uppercase tracking-wide text-[#7183A7] dark:text-[#B0A5BD]">
                    <th className="px-5 py-4">Test</th>
                    <th className="px-5 py-4">Test Number</th>
                    <th className="px-5 py-4">Type</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4 text-right">Action</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#E9EEFA] dark:divide-[#3B3441]">
                  {tests.map((test) => (
                    <tr key={test.id} className="transition hover:bg-[#FBFCFF] dark:hover:bg-[#302A36]/50">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-500/15 dark:text-purple-300">
                            <FileText size={19} />
                          </div>

                          <div>
                            <p className="text-sm font-bold text-[#10265F] dark:text-white">
                              {test.title}
                            </p>
                            <p className="mt-1 text-xs text-[#8A9ABB]">
                              {test.category?.replaceAll("_", " ")}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-sm text-[#506995] dark:text-[#B0A5BD]">
                        {test.testNumber}
                      </td>

                      <td className="px-5 py-4">
                        <Status value={test.testType} />
                      </td>

                      <td className="px-5 py-4">
                        <Status value={test.status} />
                      </td>

                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => openTest(test)}
                          className="inline-flex items-center gap-2 rounded-lg bg-[#F5F7FF] px-3 py-2 text-xs font-bold text-[#506995] transition hover:bg-rose-50 hover:text-[#FF2454] dark:bg-[#302A36] dark:text-[#B0A5BD] dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                        >
                          <Eye size={15} />
                          Open
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {/* Versions */}
      {selectedTest && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E9EEFA] bg-white p-5 dark:border-[#3B3441] dark:bg-[#211E27]">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-500/15 dark:text-purple-300">
                <Layers3 size={23} />
              </div>

              <div>
                <h3 className="font-bold text-[#10265F] dark:text-white">
                  {selectedTest.title}
                </h3>
                <p className="mt-1 text-xs text-[#7183A7] dark:text-[#B0A5BD]">
                  {selectedTest.testType} · Test #{selectedTest.testNumber}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={archiveSelectedTest}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-200 px-3 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 dark:border-rose-500/20 dark:hover:bg-rose-500/10"
            >
              <Archive size={15} />
              Archive Test
            </button>
          </div>

          {detailLoading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="animate-spin text-[#FF2454]" size={30} />
            </div>
          ) : versions.length === 0 ? (
            <EmptyState
              title="No versions available"
              description="Create the first version of this test to start adding Listening, Reading, Writing and Speaking modules."
              action={
                <button
                  type="button"
                  onClick={createVersion}
                  disabled={saving}
                  className="rounded-xl bg-[#FF2454] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
                >
                  Create First Version
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {versions.map((version, index) => (
                <div
                  key={version.id}
                  className="rounded-2xl border border-[#E9EEFA] bg-white p-5 shadow-sm dark:border-[#3B3441] dark:bg-[#211E27]"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300">
                      <Layers3 size={22} />
                    </div>

                    <Status value={version.status} />
                  </div>

                  <h3 className="mt-4 font-bold text-[#10265F] dark:text-white">
                    Version {version.versionNumber ?? index + 1}
                  </h3>

                  <p className="mt-2 text-xs text-[#7183A7] dark:text-[#B0A5BD]">
                    {version.createdAt
                      ? new Date(version.createdAt).toLocaleDateString()
                      : "Version created"}
                  </p>

                  <button
                    type="button"
                    onClick={() => openVersion(version)}
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#F5F7FF] px-4 py-3 text-sm font-bold text-[#506995] transition hover:bg-rose-50 hover:text-[#FF2454] dark:bg-[#302A36] dark:text-[#B0A5BD] dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                  >
                    Open Test Builder

                    <ChevronRight size={17} />
                  </button>

                  <button

                    type="button"

                    disabled={saving}

                    className="mt-2 w-full rounded-xl border px-4 py-3 text-sm font-semibold transition hover:border-[#FF2454] hover:text-[#FF2454] disabled:opacity-50"

                    onClick={() => {

                      setDuplicateError("");

                      setDuplicate({
                        id: version.id,

                        title: (
                          selectedTest.title + " Copy"
                        ).slice(0, 200),

                        testNumber: ""
                      });
                    }}

                  >
                    Duplicate Test
                  </button>

                </div>
              ))}

            </div>
          )}
        </>
      )}


      {duplicate && (

        <Modal

          title="Duplicate Test"

          onClose={() => {
            if (!saving) setDuplicate(null);
          }}

        >

          <form
            className="space-y-4"
            onSubmit={saveDuplicate}
          >

            <p className="text-sm opacity-80">
              Copy this version into a new draft within
              the same book. Student attempts and
              results will not be copied.
            </p>

            <Field label="New test title">

              <input
                className={inputClass}
                required
                minLength={2}
                maxLength={200}
                disabled={saving}
                value={duplicate.title}

                onChange={event => setDuplicate({
                  ...duplicate,

                  title: event.target.value
                })}
              />

            </Field>

            <Field label="Unused test number">

              <input
                className={inputClass}
                required
                type="number"
                min={1}
                max={2147483647}
                step={1}
                disabled={saving}
                value={duplicate.testNumber}

                onChange={event => setDuplicate({
                  ...duplicate,

                  testNumber: event.target.value
                })}
              />

            </Field>

            {duplicateError && (

              <p role="alert" className="text-sm text-red-600">
                {duplicateError}
              </p>

            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-[#FF2454] p-3 font-bold text-white disabled:opacity-50"
              disabled={saving}
            >
              {saving
                ? "Duplicating..."
                : "Create Duplicate Draft"}
            </button>

          </form>

        </Modal>

      )}

      {/* Create Book Modal */}

      {modal === "book" && (
        <Modal
          title="Create Cambridge Book"
          onClose={() => setModal(null)}
        >
          <form onSubmit={saveBook} className="space-y-5">
            <Field label="Book Title">
              <input
                required
                value={bookForm.title}
                onChange={(event) =>
                  setBookForm({ ...bookForm, title: event.target.value })
                }
                placeholder="Cambridge IELTS 20"
                className={inputClass}
              />
            </Field>

            <Field label="Book Number">
              <input
                required
                type="number"
                min="1"
                value={bookForm.bookNumber}
                onChange={(event) =>
                  setBookForm({
                    ...bookForm,
                    bookNumber: event.target.value,
                  })
                }
                placeholder="20"
                className={inputClass}
              />
            </Field>

            <Field label="Publisher">
              <input
                value={bookForm.publisher}
                onChange={(event) =>
                  setBookForm({ ...bookForm, publisher: event.target.value })
                }
                placeholder="Cambridge University Press"
                className={inputClass}
              />
            </Field>

            <Field label="Category">
              <select
                value={bookForm.category}
                onChange={(event) =>
                  setBookForm({ ...bookForm, category: event.target.value })
                }
                className={inputClass}
              >
                <option value="ACADEMIC">Academic</option>
                <option value="GENERAL_TRAINING">General Training</option>
              </select>
            </Field>

            <div className="flex justify-end gap-3 border-t border-[#E9EEFA] pt-5 dark:border-[#3B3441]">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-xl border border-[#E9EEFA] px-4 py-2.5 text-sm font-semibold text-[#506995] dark:border-[#3B3441] dark:text-[#B0A5BD]"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#FF2454] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
              >
                {saving ? "Creating..." : "Create Book"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Create Test Modal */}
      {modal === "test" && (
        <Modal
          title="Create New Test"
          onClose={() => setModal(null)}
        >
          <form onSubmit={saveTest} className="space-y-5">
            <Field label="Test Title">
              <input
                required
                value={testForm.title}
                onChange={(event) =>
                  setTestForm({ ...testForm, title: event.target.value })
                }
                placeholder="Cambridge IELTS Test 1"
                className={inputClass}
              />
            </Field>

            <Field label="Test Number">
              <input
                required
                type="number"
                min="1"
                value={testForm.testNumber}
                onChange={(event) =>
                  setTestForm({
                    ...testForm,
                    testNumber: event.target.value,
                  })
                }
                placeholder="1"
                className={inputClass}
              />
            </Field>

            <Field label="Test Type">
              <select
                required
                value={testForm.testType}
                onChange={(event) =>
                  setTestForm({ ...testForm, testType: event.target.value })
                }
                className={inputClass}
              >
                <option value="PRACTICE">Practice Test</option>
                <option value="MOCK">Mock Test</option>
              </select>
            </Field>

            <Field label="Category">
              <select
                value={testForm.category}
                onChange={(event) =>
                  setTestForm({ ...testForm, category: event.target.value })
                }
                className={inputClass}
              >
                <option value="ACADEMIC">Academic</option>
                <option value="GENERAL_TRAINING">General Training</option>
              </select>
            </Field>

            <div className="flex justify-end gap-3 border-t border-[#E9EEFA] pt-5 dark:border-[#3B3441]">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-xl border border-[#E9EEFA] px-4 py-2.5 text-sm font-semibold text-[#506995] dark:border-[#3B3441] dark:text-[#B0A5BD]"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#FF2454] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
              >
                {saving ? "Creating..." : "Create Test"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
