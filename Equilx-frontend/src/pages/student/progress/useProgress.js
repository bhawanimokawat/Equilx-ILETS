import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Target } from "lucide-react";
import progressService from "../../../services/student/resultService";
import { BRAND, SKILLS, unwrap, getRows, getTime, normalizeResult, isDone, getErrorMessage } from ".././ResultPageModal";
import { DEFAULT_TARGET, TARGET_STORAGE_KEY, PAGE_SIZE, PERIODS } from "./constants.js";

export function useProgress() {
  const navigate = useNavigate();

  const [period, setPeriod] = useState("All time");
  const [metric, setMetric] = useState("Overall");
  const [historyTab, setHistoryTab] = useState("Mock tests");
  const [sortBy, setSortBy] = useState("Newest first");
  const [target, setTarget] = useState(DEFAULT_TARGET);

  const [mockHistory, setMockHistory] = useState([]);
  const [practiceHistory, setPracticeHistory] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  // The result modal loads and polls its own data.
  const [selectedTest, setSelectedTest] = useState(null);

  const handleViewTest = useCallback((test) => {
    if (test?.id) setSelectedTest(test);
  }, []);

  const closeDetails = useCallback(() => setSelectedTest(null), []);

  // ---------------------------------------------------
  // Target band
  // ---------------------------------------------------

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(TARGET_STORAGE_KEY));

      if (Number.isFinite(saved) && saved >= 4 && saved <= 9) {
        setTarget(saved);
      }
    } catch {
      // Keep default target.
    }
  }, []);

  const changeTarget = (delta) => {
    setTarget((current) => {
      const next = Math.min(9, Math.max(4, current + delta));

      try {
        localStorage.setItem(TARGET_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors.
      }

      return next;
    });
  };

  // ---------------------------------------------------
  // Progress loading
  // ---------------------------------------------------

  const loadProgress = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const response = await progressService.getResults(1, PAGE_SIZE);
      const payload = unwrap(response);

      const rows = getRows(payload, ["results", "items"]).filter(
        (item) => item?.attemptId || item?.id
      );

      setMockHistory(rows.filter((item) => item?.usageType === "FULL_MOCK"));
      setPracticeHistory(rows.filter((item) => item?.usageType === "PRACTICE"));
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load progress."));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadProgress();
  }, [loadProgress]);

  // ---------------------------------------------------
  // Derived progress data
  // ---------------------------------------------------

  const mockRows = useMemo(
    () => mockHistory.map(normalizeResult).filter((row) => row.id),
    [mockHistory]
  );

  const practiceRows = useMemo(
    () => practiceHistory.map(normalizeResult).filter((row) => row.id),
    [practiceHistory]
  );

  const periodDays = PERIODS.find((item) => item.label === period)?.days ?? null;

  const inPeriod = useCallback(
    (row) => {
      if (!periodDays) return true;

      const time = getTime(row.date);

      return time > 0 && time >= Date.now() - periodDays * 86400000;
    },
    [periodDays]
  );

  const periodMock = useMemo(() => mockRows.filter(inPeriod), [mockRows, inPeriod]);

  const periodPractice = useMemo(
    () => practiceRows.filter(inPeriod),
    [practiceRows, inPeriod]
  );

  const scoredMock = useMemo(
    () =>
      periodMock
        .filter((row) => row.band > 0)
        .sort((a, b) => getTime(a.date) - getTime(b.date)),
    [periodMock]
  );

  const latestTest = scoredMock[scoredMock.length - 1] || null;
  const overallScore = latestTest?.band || 0;
  const gap = Math.max(target - overallScore, 0);

  const skills = useMemo(
    () =>
      SKILLS.map((skill) => {
        const key = skill.name.toLowerCase();

        const series = scoredMock.map((row) => row[key]).filter((value) => value > 0);

        return {
          ...skill,
          score: series[series.length - 1] || 0,
          previous: series.length > 1 ? series[series.length - 2] : 0,
        };
      }),
    [scoredMock]
  );

  const chartPoints = useMemo(() => {
    const key = metric.toLowerCase();

    return scoredMock
      .map((row) => ({
        id: row.id,
        name: row.name,
        date: row.date,
        value: metric === "Overall" ? row.band : row[key],
        test: row,
      }))
      .filter((point) => point.value > 0);
  }, [scoredMock, metric]);

  const chartColor = SKILLS.find((skill) => skill.name === metric)?.color || BRAND;

  const completedMocks = periodMock.filter((row) => isDone(row.status));
  const completedPractice = periodPractice.filter((row) => isDone(row.status));

  const averageBand = scoredMock.length
    ? (scoredMock.reduce((sum, row) => sum + row.band, 0) / scoredMock.length).toFixed(1)
    : "—";

  const bestBand = scoredMock.length
    ? Math.max(...scoredMock.map((row) => row.band)).toFixed(1)
    : "—";

  const scoredSkills = skills.filter((skill) => skill.score > 0);

  const strongest = scoredSkills.length
    ? scoredSkills.reduce((a, b) => (b.score > a.score ? b : a))
    : null;

  const weakest = scoredSkills.length
    ? scoredSkills.reduce((a, b) => (b.score < a.score ? b : a))
    : null;

  const hasSpread =
    strongest &&
    weakest &&
    strongest.name !== weakest.name &&
    strongest.score !== weakest.score;

  const nextSteps = useMemo(() => {
    const steps = [];

    if (hasSpread) {
      steps.push({
        text: `Practise ${weakest.name} — your lowest skill at ${weakest.score.toFixed(1)}`,
        path: "/practice",
      });

      if (["Writing", "Speaking"].includes(weakest.name)) {
        steps.push({
          text: `Get AI feedback on your ${weakest.name}`,
          path: "/ai-feedback",
        });
      }
    } else {
      steps.push({
        text: "Practise a skill to find what to improve",
        path: "/practice",
      });
    }

    steps.push({ text: "Take another full mock test", path: "/mock-tests" });
    steps.push({ text: "Browse study resources", path: "/study-resources" });

    return steps.slice(0, 3);
  }, [hasSpread, weakest]);

  const historyRows = useMemo(() => {
    const rows = [...(historyTab === "Mock tests" ? periodMock : periodPractice)];

    if (sortBy === "Highest score") {
      rows.sort((a, b) => b.band - a.band);
    } else if (sortBy === "Oldest first") {
      rows.sort((a, b) => getTime(a.date) - getTime(b.date));
    } else {
      rows.sort((a, b) => getTime(b.date) - getTime(a.date));
    }

    return rows;
  }, [historyTab, periodMock, periodPractice, sortBy]);

  // ---------------------------------------------------
  // Render
  // ---------------------------------------------------

  return {
    navigate,
    period,
    setPeriod,
    metric,
    setMetric,
    historyTab,
    setHistoryTab,
    sortBy,
    setSortBy,
    target,
    loading,
    refreshing,
    error,
    selectedTest,
    handleViewTest,
    closeDetails,
    changeTarget,
    loadProgress,
    periodMock,
    periodPractice,
    latestTest,
    overallScore,
    gap,
    skills,
    chartPoints,
    chartColor,
    completedMocks,
    completedPractice,
    averageBand,
    bestBand,
    strongest,
    weakest,
    hasSpread,
    nextSteps,
    historyRows
  };
}
