import { useCallback, useEffect, useMemo, useState } from "react";
import cmsService from "../../../../../../services/super-admin/cmsService";
import { EMPTY_BOOK, EMPTY_TEST } from "./constants.js";
import { unwrap, getArray, getError } from "./utils.js";

export function useBooksTests() {
  const [books, setBooks] = useState([]);
  const [tests, setTests] = useState([]);
  const [versions, setVersions] = useState([]);

  const [selectedBook, setSelectedBook] = useState(null);
  const [selectedTest, setSelectedTest] = useState(null);

  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");


  const [modal, setModal] = useState(null);

  const [duplicate, setDuplicate] = useState(null);

  const [duplicateError, setDuplicateError] = useState("");

  async function saveDuplicate(event) {

    event.preventDefault();

    if (saving) return;

    setSaving(true);

    setDuplicateError("");

    try {

      const result = await cmsService.duplicateTestVersion(
        duplicate.id,
        {
          title: duplicate.title.trim(),
          testNumber: Number(duplicate.testNumber)
        }
      );

      const data = unwrap(result);

      setDuplicate(null);

      setTests(previous => [...previous, data.test]);

      setSuccess("Duplicate test created as Draft.");

      await openTest(data.test);

    } catch (error) {

      setDuplicateError(getError(error));

    } finally {

      setSaving(false);
    }
  }

  const [bookForm, setBookForm] = useState(EMPTY_BOOK);
  const [testForm, setTestForm] = useState(EMPTY_TEST);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadBooks = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await cmsService.getBooks();
      setBooks(getArray(response, ["books", "items", "results"]));
    } catch (err) {
      setError(getError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBooks();
  }, [loadBooks]);

  const filteredBooks = useMemo(() => {
    const query = search.trim().toLowerCase();

    return books.filter((book) => {
      const matchesSearch =
        !query ||
        [
          book.title,
          book.publisher,
          book.bookNumber,
          book.category,
        ].some((value) => String(value || "").toLowerCase().includes(query));

      const matchesCategory =
        categoryFilter === "ALL" || book.category === categoryFilter;

      return matchesSearch && matchesCategory;
    });
  }, [books, search, categoryFilter]);

  const openBook = async (book) => {
    setSelectedBook(book);
    setSelectedTest(null);
    setVersions([]);
    setTests([]);
    setDetailLoading(true);
    setError("");

    try {
      const [bookResponse, testResponse] = await Promise.all([
        cmsService.getBookById(book.id),
        cmsService.getTests(book.id),
      ]);

      const bookData = unwrap(bookResponse);
      setSelectedBook(bookData?.book || bookData);

      setTests(getArray(testResponse, ["tests", "items", "results"]));
    } catch (err) {
      setError(getError(err));
    } finally {
      setDetailLoading(false);
    }
  };

  const openTest = async (test) => {
    setSelectedTest(test);
    setVersions([]);
    setDetailLoading(true);
    setError("");

    try {
      const response = await cmsService.getTestById(test.id);
      const data = unwrap(response);
      const testData = data?.test || data;

      setSelectedTest(testData);

      // Versions may be included in the test detail response.
      const versionList = getArray(testData, [
        "versions",
        "testVersions",
        "items",
      ]);

      setVersions(versionList);
    } catch (err) {
      setError(getError(err));
    } finally {
      setDetailLoading(false);
    }
  };

  const saveBook = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const payload = {
        ...bookForm,
        bookNumber: Number(bookForm.bookNumber),
      };

      await cmsService.createBook(payload);

      setModal(null);
      setBookForm(EMPTY_BOOK);
      setSuccess("Book created successfully.");

      await loadBooks();
    } catch (err) {
      setError(getError(err));
    } finally {
      setSaving(false);
    }
  };

  const saveTest = async (event) => {
    event.preventDefault();

    if (!selectedBook?.id) return;

    setSaving(true);
    setError("");

    try {
      const payload = {
        ...testForm,
        testNumber: Number(testForm.testNumber),
      };

      await cmsService.createTest(selectedBook.id, payload);

      setModal(null);
      setTestForm(EMPTY_TEST);
      setSuccess("Test created successfully.");

      const response = await cmsService.getTests(selectedBook.id);
      setTests(getArray(response, ["tests", "items", "results"]));
    } catch (err) {
      setError(getError(err));
    } finally {
      setSaving(false);
    }
  };

  const createVersion = async () => {
    if (!selectedTest?.id) return;

    setSaving(true);
    setError("");

    try {
      const response = await cmsService.createTestVersion(selectedTest.id);
      const data = unwrap(response);
      const newVersion = data?.version || data;

      setSuccess("Test version created successfully.");

      if (newVersion?.id) {
        setVersions((previous) => [...previous, newVersion]);
      } else {
        await openTest(selectedTest);
      }
    } catch (err) {
      setError(getError(err));
    } finally {
      setSaving(false);
    }
  };

  const archiveSelectedTest = async () => {
    if (!selectedTest?.id) return;

    const confirmed = window.confirm(
      "Are you sure you want to archive this test?"
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");

    try {
      await cmsService.archiveTest(selectedTest.id);
      setSuccess("Test archived successfully.");
      setSelectedTest(null);

      const response = await cmsService.getTests(selectedBook.id);
      setTests(getArray(response, ["tests", "items", "results"]));
    } catch (err) {
      setError(getError(err));
    } finally {
      setSaving(false);
    }
  };

  const clearMessages = () => {
    setError("");
    setSuccess("");
  };

  const goBack = () => {
    if (selectedTest) {
      setSelectedTest(null);
      setVersions([]);
    } else if (selectedBook) {
      setSelectedBook(null);
      setTests([]);
    }

    clearMessages();
  };

  const openVersion = (version) => {
    // The parent CMS controller will connect the Test Builder next.
    window.dispatchEvent(
      new CustomEvent("cms-open-version", {
        detail: {
          version,
          book: selectedBook,
          test: selectedTest,
        },
      })
    );
  };

  return {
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
  };
}
