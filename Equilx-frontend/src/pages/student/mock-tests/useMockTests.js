import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import mockService from "../../../services/student/mockService";
import { cardImages } from "./constants.js";
import { getData, getTestTitle } from "./utils.js";

export function useMockTests() {
  const navigate = useNavigate();

  // API states
  const [tests, setTests] = useState([]);
  const [recentTests, setRecentTests] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [error, setError] = useState("");
  const [historyError, setHistoryError] = useState("");

  // Filter states
  const [activeSkill, setActiveSkill] = useState("All Tests");
  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("Latest");
  const [page, setPage] = useState(1);
  const [showAllRecent, setShowAllRecent] = useState(false);

  // Modal states
  const [selectedTest, setSelectedTest] = useState(null);
  const [testDetails, setTestDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState("");
  const [startedAttempt, setStartedAttempt] = useState(null);

  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [resultAttemptId,setResultAttemptId]=useState(null);

  // =====================================================
  // API: FETCH MOCK TESTS
  // =====================================================

  const fetchTests = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await mockService.getTests(page, 10);
      const data = getData(response);

      setTests(Array.isArray(data.items) ? data.items : []);

      setPagination(
        data.pagination || {
          page,
          limit: 10,
          total: 0,
          totalPages: 0,
        }
      );
    } catch (err) {
      setError(err.message || "Unable to load mock tests.");
      setTests([]);
    } finally {
      setLoading(false);
    }
  }, [page]);

  // =====================================================
  // API: FETCH MOCK HISTORY
  // =====================================================

  const fetchHistory = useCallback(async () => {
    try {
      setHistoryLoading(true);
      setHistoryError("");

      const response = await mockService.getHistory(1, 50);
      const data = getData(response);

      setRecentTests(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      setHistoryError(err.message || "Unable to load mock history.");
      setRecentTests([]);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTests();
  }, [fetchTests]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  // =====================================================
  // MAP BACKEND DATA TO EXISTING CARD DESIGN
  // =====================================================

  const mappedTests = useMemo(() => {
    return tests.map((test, index) => {
      const categoryName =
        test.category === "ACADEMIC"
          ? "Academic IELTS"
          : test.category === "GENERAL_TRAINING"
            ? "General Training"
            : "IELTS Mock Test";

      return {
        ...test,
        title: getTestTitle(test),
        subtitle: `Complete IELTS ${categoryName} mock test with all four sections.`,
        category: categoryName,
        type: "Published",
        duration: "Full-length mock test",
        sections: 4,
        skill: "All Tests",
        image: cardImages[index % cardImages.length],
        popular: false,
      };
    });
  }, [tests]);

  // =====================================================
  // FILTER AND SORT
  // =====================================================

  const filteredTests = useMemo(() => {
    let result = [...mappedTests];

    if (search.trim()) {
      const term = search.toLowerCase();

      result = result.filter((test) =>
        [
          test.title,
          test.subtitle,
          test.category,
          test.book?.title,
        ]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(term))
      );
    }

    if (activeCategory === "Cambridge IELTS") {
      result = result.filter((test) => Boolean(test.book?.title));
    }

    if (activeCategory === "Academic IELTS") {
      result = result.filter(
        (test) => test.category === "Academic IELTS"
      );
    }

    if (activeCategory === "General Training") {
      result = result.filter(
        (test) => test.category === "General Training"
      );
    }

    if (activeCategory === "Recent Tests") {
      const recentIds = new Set(
        recentTests.map((item) => item.testVersion?.test?.id)
      );

      result = result.filter((test) => recentIds.has(test.id));
    }

    // The mock list endpoint returns full tests, not separate skill tests.
    // All four skills are included in each full mock test.
   
    if (sortBy === "A-Z") {
      result.sort((a, b) => a.title.localeCompare(b.title));
    }

    if (sortBy === "Latest") {
      result.sort((a, b) => {
        const dateA = new Date(
          a.publishedVersion?.publishedAt || 0
        ).getTime();

        const dateB = new Date(
          b.publishedVersion?.publishedAt || 0
        ).getTime();

        return dateB - dateA;
      });
    }

    return result;
  }, [
    mappedTests,
    search,
    activeCategory,
    activeSkill,
    sortBy,
    recentTests,
  ]);

  // =====================================================
  // API: OPEN TEST DETAILS
  // =====================================================

  const openTestDetails = async (test) => {
    setSelectedTest(test);
    setTestDetails(null);
    setDetailsError("");
    setStartError("");
    setStartedAttempt(null);

    try {
      setDetailsLoading(true);

      const response = await mockService.getTestDetails(test.id);
      const data = getData(response);

      setTestDetails(data);
    } catch (err) {
      setDetailsError(err.message || "Unable to load test details.");
    } finally {
      setDetailsLoading(false);
    }
  };

  // =====================================================
  // API: START MOCK TEST
  // =====================================================

  
const continueTest = async () => {
  console.log("[START 1] Button clicked");

  if (!testDetails || starting) {
    console.log("[START BLOCKED]", {
      testDetails,
      starting,
    });
    return;
  }

  const versionId = testDetails.publishedVersion?.id;

  console.log("[START 2] Version ID:", versionId);

  if (!versionId) {
    setStartError("Published test version is not available.");
    return;
  }

  try {
    setStarting(true);
    setStartError("");

    console.log("[START 3] Calling startTest API");

    const response = await mockService.startTest(versionId, {
      usageType: "FULL_MOCK",
    });

    console.log("[START 4] API response:", response);

    const data = getData(response);
    const attempt = data?.attempt ?? data;

    console.log("[START 5] Attempt:", attempt);

    if (!attempt?.id) {
      throw new Error("Attempt ID was not returned.");
    }

    navigate(
      `/student/mock-test/attempt/${encodeURIComponent(attempt.id)}`,
      {
        state: {
          attemptId: attempt.id,
          testId: testDetails.id,
          testTitle: getTestTitle(testDetails),
          versionId,
        },
      }
    );
  } catch (err) {
    console.error("[START ERROR]", err);

    setStartError(
      err.response?.data?.message ||
      err.message ||
      "Unable to start mock test."
    );
  } finally {
    console.log("[START 6] Finally executed");
    setStarting(false);
  }
};


  const closeTestModal = () => {
    if (starting) return;

    setSelectedTest(null);
    setTestDetails(null);
    setDetailsError("");
    setStartError("");
    setStartedAttempt(null);
  };

  // =====================================================
  // PROGRESS FROM ACTUAL HISTORY
  // =====================================================

  const completedTests = recentTests.filter((test) =>
    ["SUBMITTED", "AUTO_SUBMITTED", "EVALUATED", "COMPLETED"].includes(test.status)
  );

  const inProgressTests = recentTests.filter(
    (test) => test.status === "IN_PROGRESS"
  );

  const latestScore = recentTests.find(
    (test) => test.mockScore?.overallBand != null
  );

  const latestBand = latestScore?.mockScore?.overallBand;

  const completedCount = completedTests.length;
  const inProgressCount = inProgressTests.length;
  const totalAttempts = recentTests.length;

  const visibleRecentTests = showAllRecent
    ? recentTests
    : recentTests.slice(0, 3);

  // =====================================================
  // RENDER
  // =====================================================

  return {
    navigate,
    tests,
    recentTests,
    pagination,
    loading,
    historyLoading,
    error,
    historyError,
    activeCategory,
    setActiveCategory,
    search,
    setSearch,
    sortBy,
    setSortBy,
    page,
    setPage,
    showAllRecent,
    setShowAllRecent,
    selectedTest,
    testDetails,
    detailsLoading,
    detailsError,
    starting,
    startError,
    startedAttempt,
    showUpgradeModal,
    setShowUpgradeModal,
    resultAttemptId,
    setResultAttemptId,
    fetchTests,
    mappedTests,
    filteredTests,
    openTestDetails,
    closeTestModal,
    latestScore,
    latestBand,
    completedCount,
    inProgressCount,
    visibleRecentTests,
    continueTest
  };
}
