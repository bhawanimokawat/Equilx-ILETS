import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bookmark, Download } from "lucide-react";
import materialService from "../../../services/student/materialService";
import { PAGE_LIMIT } from "./constants.js";
import { getResponseData, getResourceList, getPagination, getResourceId, getResourceTitle, getResourceDescription, getResourceCategory, getResourceType, getResourceUrl, hasPdf, getErrorMessage } from "./utils.js";

export function useStudyResources() {
  const navigate = useNavigate();

  const [activeCategory, setActiveCategory] =
    useState("All Resources");

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] =
    useState("");

  const [resources, setResources] = useState([]);
  const [savedResources, setSavedResources] = useState([]);
  const [savedIds, setSavedIds] = useState([]);

  const [selectedResource, setSelectedResource] =
    useState(null);

  const [showSavedOnly, setShowSavedOnly] = useState(false);

  const [loading, setLoading] = useState(true);
  const [bookmarksLoading, setBookmarksLoading] =
    useState(true);
  const [detailLoading, setDetailLoading] = useState(false);

  const [error, setError] = useState("");
  const [bookmarkError, setBookmarkError] = useState("");
  const [detailError, setDetailError] = useState("");
  const [pdfError, setPdfError] = useState("");

  const [bookmarkBusyIds, setBookmarkBusyIds] = useState([]);
  const [pdfBusy, setPdfBusy] = useState("");

  const bookmarkBusyRef = useRef(new Set());
  const resourceRequestRef = useRef(0);
  const detailRequestRef = useRef(0);

  const [page, setPage] = useState(1);

  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 1,
    total: 0,
  });

  // ===================================================
  // SEARCH DEBOUNCE
  // ===================================================

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 400);

    return () => clearTimeout(timer);
  }, [search]);

  // ===================================================
  // FETCH BOOKMARKS
  // ===================================================

  const fetchBookmarks = useCallback(async () => {
    try {
      setBookmarksLoading(true);
      setBookmarkError("");

      const response = await materialService.getBookmarks();
      const list = getResourceList(response);

      setSavedResources(list);
      setSavedIds(
        list.map(getResourceId).filter(Boolean).map(String)
      );

      return list;
    } catch (err) {
      console.error("Bookmarks API error:", err);

      setBookmarkError(
        getErrorMessage(err, "Unable to load saved resources.")
      );

      return null;
    } finally {
      setBookmarksLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBookmarks();
  }, [fetchBookmarks]);

  // ===================================================
  // FETCH MATERIALS
  // ===================================================

  const fetchResources = useCallback(async () => {
    const requestId = ++resourceRequestRef.current;

    try {
      setLoading(true);
      setError("");

      const filters = {
        search: debouncedSearch,
        category:
          activeCategory === "All Resources"
            ? ""
            : activeCategory,
        sort: "newest",
      };

      const response = await materialService.getMaterials(
        page,
        PAGE_LIMIT,
        filters
      );

      if (requestId !== resourceRequestRef.current) return;

      setResources(getResourceList(response));
      setPagination(getPagination(response, page));
    } catch (err) {
      if (requestId !== resourceRequestRef.current) return;

      console.error("Study materials API error:", err);
      setResources([]);

      setError(
        getErrorMessage(
          err,
          "Something went wrong while loading study materials."
        )
      );
    } finally {
      if (requestId === resourceRequestRef.current) {
        setLoading(false);
      }
    }
  }, [page, debouncedSearch, activeCategory]);

  useEffect(() => {
    fetchResources();

    return () => {
      resourceRequestRef.current += 1;
    };
  }, [fetchResources]);

  // ===================================================
  // FILTERED RESOURCES
  // ===================================================

  const filteredResources = useMemo(() => {
    if (!showSavedOnly) return resources;

    const keyword = debouncedSearch.toLowerCase();

    return savedResources.filter((resource) => {
      const categoryMatches =
        activeCategory === "All Resources" ||
        getResourceCategory(resource).toLowerCase() ===
          activeCategory.toLowerCase();

      const searchableText = [
        getResourceTitle(resource),
        getResourceDescription(resource),
        getResourceCategory(resource),
        getResourceType(resource),
      ]
        .join(" ")
        .toLowerCase();

      return (
        categoryMatches &&
        (!keyword || searchableText.includes(keyword))
      );
    });
  }, [
    resources,
    savedResources,
    showSavedOnly,
    activeCategory,
    debouncedSearch,
  ]);

  const featuredResources = useMemo(
    () => resources.filter((resource) => resource?.featured === true),
    [resources]
  );

  const displayedLoading = showSavedOnly
    ? bookmarksLoading
    : loading;

  const displayedError = showSavedOnly
    ? bookmarkError
    : error;

  const hasFilters =
    activeCategory !== "All Resources" ||
    Boolean(debouncedSearch);

  // ===================================================
  // CATEGORY AND RESET
  // ===================================================

  const handleCategoryChange = (category) => {
    setActiveCategory(category);
    setPage(1);
  };

  const resetFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setActiveCategory("All Resources");
    setShowSavedOnly(false);
    setPage(1);
  };

  // ===================================================
  // BOOKMARK TOGGLE
  // ===================================================

  const toggleSaved = async (resource) => {
    const resourceId = getResourceId(resource);

    if (!resourceId) return;

    const id = String(resourceId);

    if (bookmarkBusyRef.current.has(id)) return;

    bookmarkBusyRef.current.add(id);

    setBookmarkBusyIds((previous) => [...previous, id]);
    setBookmarkError("");

    const wasSaved = savedIds.includes(id);

    try {
      if (wasSaved) {
        await materialService.removeBookmark(id);
      } else {
        await materialService.addBookmark(id);
      }

      setSavedIds((previous) =>
        wasSaved
          ? previous.filter((item) => item !== id)
          : previous.includes(id)
            ? previous
            : [...previous, id]
      );

      setSavedResources((previous) =>
        wasSaved
          ? previous.filter(
              (item) => String(getResourceId(item)) !== id
            )
          : previous.some(
                (item) => String(getResourceId(item)) === id
              )
            ? previous
            : [...previous, resource]
      );

      await fetchBookmarks();
    } catch (err) {
      console.error("Bookmark update error:", err);

      setBookmarkError(
        getErrorMessage(err, "Unable to update bookmark.")
      );

      await fetchBookmarks();
    } finally {
      bookmarkBusyRef.current.delete(id);

      setBookmarkBusyIds((previous) =>
        previous.filter((item) => item !== id)
      );
    }
  };

  // ===================================================
  // RESOURCE DETAILS
  // ===================================================

  const closeResource = () => {
    detailRequestRef.current += 1;
    setSelectedResource(null);
    setDetailError("");
    setPdfError("");
    setDetailLoading(false);
  };

  const openResource = async (resource) => {
    const resourceId = getResourceId(resource);

    setSelectedResource(resource);
    setDetailError("");
    setPdfError("");

    if (!resourceId) {
      setDetailError("Material ID is missing.");
      return;
    }

    const requestId = ++detailRequestRef.current;

    try {
      setDetailLoading(true);

      const response =
        await materialService.getMaterialById(resourceId);

      if (requestId !== detailRequestRef.current) return;

      const data = getResponseData(response);
      const material = data?.material;

      if (material && typeof material === "object") {
        setSelectedResource((previous) => ({
          ...previous,
          ...material,
        }));
      }
    } catch (err) {
      if (requestId !== detailRequestRef.current) return;

      console.error("Material detail API error:", err);

      setDetailError(
        getErrorMessage(
          err,
          "Unable to load complete material details."
        )
      );
    } finally {
      if (requestId === detailRequestRef.current) {
        setDetailLoading(false);
      }
    }
  };

  // ===================================================
  // OPEN EXTERNAL RESOURCE
  // ===================================================

  const handleStartLearning = (resource) => {
    const resourceUrl = getResourceUrl(resource);

    if (resourceUrl) {
      try {
        const parsedUrl = new URL(resourceUrl);

        if (
          parsedUrl.protocol === "https:" ||
          parsedUrl.protocol === "http:"
        ) {
          window.open(
            parsedUrl.href,
            "_blank",
            "noopener,noreferrer"
          );
          return;
        }
      } catch {
        setDetailError("This resource has an invalid URL.");
        return;
      }
    }

    if (resource?.content) {
      document
        .getElementById("resource-inline-content")
        ?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      return;
    }

    if (hasPdf(resource)) {
      setDetailError(
        "Use the Preview PDF or Download PDF option below."
      );
      return;
    }

    setDetailError(
      "This material does not have a resource URL, PDF, or text content."
    );
  };

  // ===================================================
  // PDF PREVIEW
  // ===================================================

  const handlePreviewPdf = async (resource) => {
    const materialId = getResourceId(resource);

    if (!materialId) return;

    let previewWindow = null;

    try {
      setPdfError("");
      setPdfBusy("preview");

      // Open a window synchronously to reduce popup blocking.
      previewWindow = window.open("", "_blank");

      const response = await materialService.previewPdf(materialId);

      const pdfBlob = new Blob([response.data], {
        type: "application/pdf",
      });

      const objectUrl = URL.createObjectURL(pdfBlob);

      if (previewWindow) {
        previewWindow.location.href = objectUrl;
      } else {
        const link = document.createElement("a");
        link.href = objectUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.click();
      }

      // Keep the URL alive while the browser PDF viewer is using it.
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
    } catch (err) {
      if (previewWindow && !previewWindow.closed) {
        previewWindow.close();
      }

      console.error("PDF preview error:", err);

      setPdfError(
        getErrorMessage(
          err,
          "Unable to preview this PDF."
        )
      );
    } finally {
      setPdfBusy("");
    }
  };

  // ===================================================
  // PDF DOWNLOAD
  // ===================================================

  const handleDownloadPdf = async (resource) => {
    const materialId = getResourceId(resource);

    if (!materialId) return;

    try {
      setPdfError("");
      setPdfBusy("download");

      const response = await materialService.downloadPdf(materialId);

      const blob = new Blob([response.data], {
        type: "application/pdf",
      });

      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = objectUrl;
      link.download =
        resource?.fileName ||
        `${getResourceTitle(resource)}.pdf`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(objectUrl);
    } catch (err) {
      console.error("PDF download error:", err);

      setPdfError(
        getErrorMessage(
          err,
          "Unable to download this PDF. Download may not be allowed for this material."
        )
      );
    } finally {
      setPdfBusy("");
    }
  };

  // ===================================================
  // RENDER
  // ===================================================

  return {
    navigate,
    activeCategory,
    search,
    setSearch,
    debouncedSearch,
    resources,
    savedIds,
    selectedResource,
    showSavedOnly,
    setShowSavedOnly,
    loading,
    bookmarksLoading,
    detailLoading,
    bookmarkError,
    detailError,
    pdfError,
    bookmarkBusyIds,
    pdfBusy,
    page,
    setPage,
    pagination,
    fetchBookmarks,
    fetchResources,
    filteredResources,
    featuredResources,
    displayedLoading,
    displayedError,
    hasFilters,
    handleCategoryChange,
    resetFilters,
    toggleSaved,
    closeResource,
    openResource,
    handleStartLearning,
    handlePreviewPdf,
    handleDownloadPdf
  };
}
