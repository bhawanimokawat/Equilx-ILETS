

export const getData = (response) =>
  response?.data?.data ?? response?.data ?? response ?? {};

export const getTestTitle = (test) => {
  if (!test) return "IELTS Mock Test";

  if (typeof test.title === "string" && test.title.trim()) {
    return test.title.trim();
  }

  if (test.book?.title && test.testNumber) {
    return `${test.book.title} - Test ${test.testNumber}`;
  }

  return test.book?.title || "IELTS Mock Test";
};

export const getDuration = (modules = []) => {
  const seconds = modules.reduce(
    (total, module) => total + (module.durationSeconds || 0),
    0
  );

  if (!seconds) return "Duration not specified";

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.round((seconds % 3600) / 60);

  if (hours && minutes) return `${hours} hours ${minutes} mins`;
  if (hours) return `${hours} hours`;
  return `${minutes} mins`;
};

export const formatDate = (date) => {
  if (!date) return "Date unavailable";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return "Date unavailable";

  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export const getStatus = (status) => {
  const statuses = {
    IN_PROGRESS: "In progress",
    SUBMITTED: "Submitted",
    AUTO_SUBMITTED: "Submitted",
    EVALUATED: "Completed",
    COMPLETED: "Completed",
    EXPIRED: "Expired",
  };

  return statuses[status] || status || "Unknown";
};

// =====================================================
// COMMON PANEL
// =====================================================

