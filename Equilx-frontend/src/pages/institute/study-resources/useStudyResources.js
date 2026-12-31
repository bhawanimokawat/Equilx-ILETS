import { useMemo, useRef, useState } from "react";
import { Video } from "lucide-react";
import { initialResources } from "./data.js";

export function useStudyResources() {
  const [resources, setResources] = useState(initialResources);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All Categories");
  const [typeFilter, setTypeFilter] = useState("All Types");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [activeTab, setActiveTab] = useState("All Resources");
  const [showModal, setShowModal] = useState(false);
  const [editingResource, setEditingResource] = useState(null);
  const [activeMenu, setActiveMenu] = useState(null);
  const [notice, setNotice] = useState("");
  const [page, setPage] = useState(1);
  const fileInputRef = useRef(null);

  const filteredResources = useMemo(() => {
    const query = search.trim().toLowerCase();

    return resources.filter((resource) => {
      const matchesSearch =
        !query ||
        [resource.title, resource.description, resource.category, resource.author]
          .some((value) => value.toLowerCase().includes(query));

      return (
        matchesSearch &&
        (categoryFilter === "All Categories" || resource.category === categoryFilter) &&
        (typeFilter === "All Types" || resource.type === typeFilter) &&
        (statusFilter === "All Status" || resource.status === statusFilter) &&
        (activeTab === "All Resources" || resource.status === activeTab)
      );
    });
  }, [resources, search, categoryFilter, typeFilter, statusFilter, activeTab]);

  const publishedCount = resources.filter((item) => item.status === "Published").length;
  const draftCount = resources.filter((item) => item.status === "Draft").length;
  const downloadCount = resources.reduce((sum, item) => sum + item.downloads, 0);

  const pageSize = 6;
  const totalPages = Math.max(1, Math.ceil(filteredResources.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visibleResources = filteredResources.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const saveResource = (form) => {
    if (form.id) {
      setResources((previous) =>
        previous.map((item) =>
          item.id === form.id
            ? { ...item, ...form, date: item.date }
            : item
        )
      );
      setNotice("Resource updated in the demo list.");
    } else {
      setResources((previous) => [
        {
          ...form,
          id: Date.now(),
          size: "—",
          author: "Institute Admin",
          date: new Date().toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }),
          downloads: 0,
        },
        ...previous,
      ]);
      setNotice("Resource added to the demo list.");
    }
    setPage(1);
  };

  const togglePublish = (id) => {
    setResources((previous) =>
      previous.map((item) =>
        item.id === id
          ? {
              ...item,
              status: item.status === "Published" ? "Draft" : "Published",
            }
          : item
      )
    );
    setActiveMenu(null);
    setNotice("Resource publication status updated.");
  };

  const deleteResource = (id) => {
    const resource = resources.find((item) => item.id === id);
    if (!resource) return;

    if (!window.confirm(`Delete "${resource.title}" from this demo list?`)) {
      setActiveMenu(null);
      return;
    }

    setResources((previous) => previous.filter((item) => item.id !== id));
    setActiveMenu(null);
    setNotice("Resource removed from the demo list.");
  };

  const exportCSV = () => {
    const headers = ["Title", "Category", "Type", "Author", "Audience", "Status", "Downloads"];
    const rows = filteredResources.map((item) => [
      item.title,
      item.category,
      item.type,
      item.author,
      item.audience,
      item.status,
      item.downloads,
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\r\n");

    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" })
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "institute-study-resources.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleFileSelection = (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;

    const newResources = files.map((file) => {
      const extension = file.name.split(".").pop().toLowerCase();
      const type =
        extension === "pdf"
          ? "PDF"
          : ["mp4", "mov", "webm"].includes(extension)
          ? "Video"
          : ["mp3", "wav", "m4a"].includes(extension)
          ? "Audio"
          : "Document";

      return {
        id: Date.now() + Math.random(),
        title: file.name.replace(/\.[^/.]+$/, ""),
        description: "Uploaded from this browser session.",
        category: "General",
        type,
        size:
          file.size >= 1024 * 1024
            ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
            : `${Math.max(1, Math.round(file.size / 1024))} KB`,
        author: "Institute Admin",
        date: new Date().toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
        status: "Draft",
        downloads: 0,
        audience: "All Students",
      };
    });

    setResources((previous) => [...newResources, ...previous]);
    setNotice(`${files.length} file(s) added to the local demo list as drafts.`);
    event.target.value = "";
  };

  const resetFilters = () => {
    setSearch("");
    setCategoryFilter("All Categories");
    setTypeFilter("All Types");
    setStatusFilter("All Status");
    setActiveTab("All Resources");
    setPage(1);
  };

  return {
    resources,
    search,
    setSearch,
    categoryFilter,
    setCategoryFilter,
    typeFilter,
    setTypeFilter,
    statusFilter,
    setStatusFilter,
    activeTab,
    setActiveTab,
    showModal,
    setShowModal,
    editingResource,
    setEditingResource,
    activeMenu,
    setActiveMenu,
    notice,
    setNotice,
    page,
    setPage,
    fileInputRef,
    filteredResources,
    publishedCount,
    draftCount,
    downloadCount,
    pageSize,
    totalPages,
    currentPage,
    visibleResources,
    saveResource,
    togglePublish,
    deleteResource,
    exportCSV,
    handleFileSelection,
    resetFilters
  };
}
