

export const unwrap = (response) => response?.data ?? response ?? {};

export const getArray = (response, keys = []) => {
  const data = unwrap(response);

  if (Array.isArray(data)) return data;

  for (const key of keys) {
    if (Array.isArray(data?.[key])) return data[key];
  }

  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.data)) return data.data;

  return [];
};

export const getProfileName = (profile) =>
  profile?.profile?.name ||
  profile?.name ||
  profile?.fullName ||
  profile?.email?.split("@")[0] ||
  "Student";

export const getGreeting = () => {
  const hour = new Date().getHours();

  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

export const getBand = (value) => {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) && number >= 0 && number <= 9
    ? number
    : null;
};

export const formatDate = (value) => {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export const getResult = (item) =>
  item?.result ||
  item?.mockScore ||
  item?.practiceResult ||
  item?.scoreSnapshot ||
  {};

export const getTestName = (item) => {
  const test = item?.test || item?.testVersion?.test;

  if (test?.title) {
    return test?.book?.title
      ? `${test.book.title} - ${test.title}`
      : test.title;
  }

  return item?.title || item?.name || "IELTS Test";
};

export const getUsageType = (item) =>
  item?.usageType ||
  (item?.mockScore || item?.mockResult ? "FULL_MOCK" : "PRACTICE");

export const getTestScore = (item) => {
  const result = getResult(item);
  const band = result?.overallBand ?? result?.bandScore;

  if (band !== undefined && band !== null) {
    return `Band ${band}`;
  }

  if (item?.status === "IN_PROGRESS") return "In progress";

  return item?.status || "Completed";
};

export const getTestDate = (item) =>
  item?.submittedAt ||
  item?.completedAt ||
  getResult(item)?.completedAt ||
  item?.createdAt ||
  item?.startedAt;

export const buildRecentTests = (results, practice, mock) => {
  const map = new Map();

  const add = (item, type) => {
    if (!item) return;

    const id = item?.attemptId || item?.id;

    if (!id || map.has(id)) return;

    map.set(id, {
      id,
      name: getTestName(item),
      type,
      score: getTestScore(item),
      date: getTestDate(item),
      status: item?.status,
    });
  };

  results.forEach((item) => {
    add(
      item,
      getUsageType(item) === "FULL_MOCK" ? "Mock test" : "Practice"
    );
  });

  mock.forEach((item) => add(item, "Mock test"));
  practice.forEach((item) => add(item, "Practice"));

  return Array.from(map.values())
    .sort(
      (a, b) =>
        new Date(b.date || 0).getTime() -
        new Date(a.date || 0).getTime()
    )
    .slice(0, 5);
};

// ======================================================
// COMMON PANEL
// ======================================================

