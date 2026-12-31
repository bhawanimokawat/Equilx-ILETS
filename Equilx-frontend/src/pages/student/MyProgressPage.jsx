import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useNavigate } from "react-router-dom";

import {
  ArrowRight,
  TrendingUp,
  TrendingDown,
  Target,
  CheckCircle2,
  AlertCircle,
  CalendarDays,
  BarChart3,
  Trophy,
  Activity,
  RefreshCw,
  BookOpen,
  Minus,
  Plus,
  Lightbulb,
  ChevronDown,
} from "lucide-react";

import StudentLayout from "./StudentLayout";
import progressService from "../../services/student/resultService";
import mockService from "../../services/student/mockService";

import ResultPageModal, {
  BRAND,
  SKILLS,
  TEXT_MAIN,
  TEXT_MUTED,
  TEXT_SOFT,
  BORDER,
  SURFACE,
  unwrap,
  getRows,
  getTime,
  getDate,
  getShortDate,
  normalizeResult,
  isDone,
  getErrorMessage,
  Panel,
  SectionTitle,
  BandRing,
  BandBadge,
  StatusBadge,
  EmptyState,
  MetricCard,
} from "./ResultPageModal";

// =====================================================
// CONSTANTS
// =====================================================

const DEFAULT_TARGET = 7.5;
const TARGET_STORAGE_KEY = "ielts_target_band";

// Results are loaded in pages so every attempt in the database is included.
const FETCH_SIZE = 50;
const MAX_PAGES = 20;

const HISTORY_STEP = 6;

const PERIODS = [
  { label: "All time", days: null },
  { label: "7 days", days: 7 },
  { label: "30 days", days: 30 },
  { label: "3 months", days: 90 },
];

const ROW_KEY = (item) => item?.attemptId || item?.id;

const hasStoredBand = (row, skill) => {
  const result =
    row?.raw?.result ||
    row?.raw?.mockScore ||
    row?.raw?.practiceResult ||
    row?.raw?.score ||
    {};
  const snapshot = result?.scoreSnapshot || {};
  const key = skill.toLowerCase();
  const value =
    skill === "Overall"
      ? result?.overallBand ?? result?.overall?.band ?? snapshot?.overallBand ?? snapshot?.overall?.band
      : result?.[`${key}Band`] ?? result?.[key]?.band ?? snapshot?.[`${key}Band`] ?? snapshot?.[key]?.band;
  return value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));
};

const getPartialBand = (row) => {
  const available = SKILLS
    .filter((skill) => ["Listening", "Reading"].includes(skill.name) && hasStoredBand(row, skill.name))
    .map((skill) => row[skill.name.toLowerCase()]);
  if (!available.length) return null;
  return Math.round((available.reduce((sum, value) => sum + value, 0) / available.length) * 2) / 2;
};

// =====================================================
// SKELETONS
// =====================================================

function Skeleton({ className = "" }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-[#EEEDF2] dark:bg-[#393440] ${className}`}
    />
  );
}

function PageSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Loading your progress">
      <Skeleton className="h-16 w-full rounded-2xl" />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        <Panel>
          <Skeleton className="h-4 w-32" />
          <div className="mt-5 flex items-center gap-5">
            <Skeleton className="h-28 w-28 shrink-0 rounded-full" />
            <div className="flex-1 space-y-3">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-8 w-28" />
              <Skeleton className="h-2 w-full" />
            </div>
          </div>
        </Panel>

        <Panel>
          <Skeleton className="h-4 w-40" />
          <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
            {[0, 1, 2, 3].map((item) => (
              <Skeleton key={item} className="h-36 rounded-xl" />
            ))}
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-24 rounded-2xl" />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
        <Panel>
          <Skeleton className="h-4 w-36" />
          <Skeleton className="mt-5 h-56 w-full rounded-xl" />
        </Panel>

        <Panel>
          <Skeleton className="h-4 w-28" />
          <div className="mt-5 space-y-3">
            <Skeleton className="h-12 w-full rounded-xl" />
            <Skeleton className="h-12 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
          </div>
        </Panel>
      </div>

      <Panel>
        <Skeleton className="h-4 w-32" />
        <div className="mt-5 space-y-2">
          {[0, 1, 2].map((item) => (
            <Skeleton key={item} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      </Panel>
    </div>
  );
}

// =====================================================
// TREND CHART
// =====================================================

function TrendChart({ points, color, target, showTarget, onOpen }) {
  const [hover, setHover] = useState(null);

  if (!points?.length) return null;

  const W = 640;
  const H = 240;
  const L = 34;
  const R = 18;
  const T = 22;
  const B = 30;

  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values, showTarget ? target : 0);

  let hi = Math.min(9, Math.ceil(max) + 1);
  let lo = Math.max(0, Math.floor(min) - 1);

  if (hi - lo < 3) lo = Math.max(0, hi - 3);

  const n = points.length;
  const plotWidth = W - L - R;
  const plotHeight = H - T - B;

  const x = (index) =>
    n === 1 ? L + plotWidth / 2 : L + (index * plotWidth) / (n - 1);

  const y = (value) => T + ((hi - value) / (hi - lo)) * plotHeight;

  const ticks = [];
  for (let tick = lo; tick <= hi; tick += 1) ticks.push(tick);

  const line = points
    .map((point, index) => `${index ? "L" : "M"}${x(index)} ${y(point.value)}`)
    .join(" ");

  const area = `${line} L${x(n - 1)} ${y(lo)} L${x(0)} ${y(lo)} Z`;
  const activeIndex = hover ?? n - 1;
  const active = points[activeIndex];

  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label="Band score trend chart"
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={L}
              x2={W - R}
              y1={y(tick)}
              y2={y(tick)}
              stroke="#E8EAF0"
              strokeWidth="1"
              className="dark:stroke-[#393440]"
            />
            <text
              x={L - 8}
              y={y(tick) + 4}
              textAnchor="end"
              fontSize="11"
              fill="#898394"
            >
              {tick}
            </text>
          </g>
        ))}

        {showTarget && target >= lo && target <= hi && (
          <g>
            <line
              x1={L}
              x2={W - R}
              y1={y(target)}
              y2={y(target)}
              stroke={BRAND}
              strokeWidth="1.5"
              strokeDasharray="5 5"
              opacity="0.7"
            />
            <text
              x={W - R}
              y={y(target) - 6}
              textAnchor="end"
              fontSize="11"
              fontWeight="700"
              fill={BRAND}
            >
              Target {target.toFixed(1)}
            </text>
          </g>
        )}

        {n > 1 && <path d={area} fill={color} opacity="0.08" />}

        {n > 1 && (
          <path
            d={line}
            fill="none"
            stroke={color}
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {points.map((point, index) => {
          const isActive = index === activeIndex;

          return (
            <g key={point.id}>
              {(n <= 6 || isActive) && (
                <text
                  x={x(index)}
                  y={y(point.value) - 12}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="800"
                  fill={color}
                >
                  {point.value.toFixed(1)}
                </text>
              )}

              <circle
                cx={x(index)}
                cy={y(point.value)}
                r={isActive ? 7 : 5}
                fill={isActive ? color : "#FFFFFF"}
                stroke={color}
                strokeWidth="2.5"
              />

              {(n <= 6 || isActive || index === 0 || index === n - 1) && (
                <text
                  x={x(index)}
                  y={H - 8}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#898394"
                >
                  {getShortDate(point.date)}
                </text>
              )}

              <circle
                cx={x(index)}
                cy={y(point.value)}
                r="16"
                fill="transparent"
                className="cursor-pointer"
                tabIndex={0}
                role="button"
                aria-label={`${point.name}, band ${point.value.toFixed(1)}`}
                onMouseEnter={() => setHover(index)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(index)}
                onBlur={() => setHover(null)}
                onClick={() => onOpen(point.test)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onOpen(point.test);
                  }
                }}
              />
            </g>
          );
        })}
      </svg>

      {active && (
        <div
          className={`mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2.5 ${SURFACE}`}
        >
          <p className={`min-w-0 truncate text-xs ${TEXT_SOFT}`}>
            <span className={`font-extrabold ${TEXT_MAIN}`}>{active.name}</span>
            {" · "}
            {getDate(active.date)}
            {" · "}
            <span className="font-extrabold" style={{ color }}>
              Band {active.value.toFixed(1)}
            </span>
          </p>

          <button
            type="button"
            onClick={() => onOpen(active.test)}
            className="text-xs font-bold text-[#FF456C] hover:underline"
          >
            View details
          </button>
        </div>
      )}
    </div>
  );
}

// =====================================================
// MAIN PAGE
// =====================================================

export default function MyProgressPage() {
  const navigate = useNavigate();

  const [period, setPeriod] = useState("All time");
  const [metric, setMetric] = useState("Overall");
  const [historyTab, setHistoryTab] = useState("Mock tests");
  const [sortBy, setSortBy] = useState("Newest first");
  const [visibleCount, setVisibleCount] = useState(HISTORY_STEP);
  const [target, setTarget] = useState(DEFAULT_TARGET);

  const [mockHistory, setMockHistory] = useState([]);
  const [practiceHistory, setPracticeHistory] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  // The result modal loads and polls its own data.
  const [selectedTest, setSelectedTest] = useState(null);

  const chartRef = useRef(null);
  const mountedRef = useRef(true);
  const autoSkillMetricRef = useRef(false);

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
  // Progress loading (all pages)
  // ---------------------------------------------------

  const loadProgress = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const collected = new Map();

      for (let page = 1; page <= MAX_PAGES; page += 1) {
        let payload;

        try {
          payload = unwrap(await progressService.getResults(page, FETCH_SIZE));
        } catch (pageError) {
          // The first page must work; later pages just stop the loop.
          if (page === 1) throw pageError;
          break;
        }

        const rows = getRows(payload, ["results", "items"]).filter(ROW_KEY);

        const before = collected.size;
        rows.forEach((item) => collected.set(ROW_KEY(item), item));

        const totalPages = Number(
          payload?.pagination?.totalPages ?? payload?.totalPages
        );

        const noNewRows = collected.size === before;
        const lastPage = Number.isFinite(totalPages) && page >= totalPages;

        if (rows.length === 0 || noNewRows || lastPage) break;
      }

      // The mock history endpoint includes every mock attempt, even if a
      // submitted attempt has not produced a result row yet. Merge it with
      // scored result rows so older attempts remain visible in progress.
      for (let page = 1; page <= MAX_PAGES; page += 1) {
        let payload;

        try {
          payload = unwrap(await mockService.getHistory(page, FETCH_SIZE));
        } catch (historyError) {
          if (page === 1 && collected.size === 0) throw historyError;
          break;
        }

        const rows = getRows(payload, ["items", "attempts"]).filter(ROW_KEY);
        rows.forEach((item) => {
          const id = ROW_KEY(item);
          const existing = collected.get(id);
          const score = existing?.result || existing?.mockScore || item?.mockScore || null;

          collected.set(id, {
            ...item,
            ...existing,
            id,
            attemptId: id,
            usageType: "FULL_MOCK",
            mockScore: score,
          });
        });

        const totalPages = Number(
          payload?.pagination?.totalPages ?? payload?.totalPages
        );
        const lastPage = Number.isFinite(totalPages) && page >= totalPages;

        if (rows.length === 0 || lastPage) break;
      }

      if (!mountedRef.current) return;

      const all = Array.from(collected.values());

      setMockHistory(all.filter((item) => item?.usageType === "FULL_MOCK"));
      setPracticeHistory(all.filter((item) => item?.usageType === "PRACTICE"));
    } catch (err) {
      if (mountedRef.current) {
        setError(getErrorMessage(err, "Unable to load progress."));
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    loadProgress();

    return () => {
      mountedRef.current = false;
    };
  }, [loadProgress]);

  // Show the first few rows again whenever the list changes.
  useEffect(() => {
    setVisibleCount(HISTORY_STEP);
  }, [historyTab, sortBy, period]);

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
        .filter((row) => hasStoredBand(row, "Overall") || SKILLS.some((skill) => hasStoredBand(row, skill.name)))
        .sort((a, b) => getTime(a.date) - getTime(b.date)),
    [periodMock]
  );

  const overallRows = useMemo(
    () => scoredMock.filter((row) => row.band > 0 && hasStoredBand(row, "Overall")),
    [scoredMock]
  );

  const latestTest = overallRows[overallRows.length - 1] || null;
  const latestScoredMock = scoredMock[scoredMock.length - 1] || null;
  const latestPartialBand = latestScoredMock ? getPartialBand(latestScoredMock) : null;
  const latestPartialSkills = latestScoredMock
    ? ["Listening", "Reading"].filter((skill) => hasStoredBand(latestScoredMock, skill))
    : [];
  const displayedBand = latestTest?.band ?? latestPartialBand ?? 0;
  const showingPartialBand = !latestTest && latestPartialBand !== null;
  const previousTest =
    overallRows.length > 1 ? overallRows[overallRows.length - 2] : null;

  const overallScore = displayedBand;
  const overallChange =
    latestTest && previousTest ? latestTest.band - previousTest.band : null;
  const gap = Math.max(target - overallScore, 0);

  const skills = useMemo(
    () =>
      SKILLS.map((skill) => {
        const key = skill.name.toLowerCase();

        const series = scoredMock
          .filter((row) => hasStoredBand(row, skill.name))
          .map((row) => row[key]);

        return {
          ...skill,
          score: series[series.length - 1] || 0,
          previous: series.length > 1 ? series[series.length - 2] : 0,
        };
      }),
    [scoredMock]
  );

  useEffect(() => {
    if (overallRows.length > 0) {
      if (autoSkillMetricRef.current) {
        autoSkillMetricRef.current = false;
        setMetric("Overall");
      }
      return;
    }
    if (metric !== "Overall" || autoSkillMetricRef.current) return;

    const firstAvailableSkill = SKILLS.find((skill) =>
      scoredMock.some((row) => hasStoredBand(row, skill.name))
    );

    if (firstAvailableSkill) {
      autoSkillMetricRef.current = true;
      setMetric(firstAvailableSkill.name);
    }
  }, [metric, overallRows.length, scoredMock]);

  const chartPoints = useMemo(() => {
    const key = metric.toLowerCase();

    return scoredMock
      .map((row) => ({
        id: row.id,
        name: row.name,
        date: row.date,
        value: metric === "Overall" ? (row.band > 0 ? row.band : getPartialBand(row)) : row[key],
        test: row,
      }))
      .filter((point) => point.value !== null && point.value !== undefined && Number.isFinite(point.value));
  }, [scoredMock, metric]);

  const chartColor = SKILLS.find((skill) => skill.name === metric)?.color || BRAND;

  const completedMocks = periodMock.filter((row) => isDone(row.status));
  const completedPractice = periodPractice.filter((row) => isDone(row.status));

  const averageBand = overallRows.length
    ? (overallRows.reduce((sum, row) => sum + row.band, 0) / overallRows.length).toFixed(1)
    : "—";

  const bestBand = overallRows.length
    ? Math.max(...overallRows.map((row) => row.band)).toFixed(1)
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

  // One plain-language summary line built from the real data.
  const summary = useMemo(() => {
    if (showingPartialBand && latestScoredMock) {
      return `Your current partial band is ${overallScore.toFixed(1)} from ${latestPartialSkills.join(" and ")}. Writing and Speaking are not included yet.`;
    }

    if (!latestTest && latestScoredMock) {
      return "Your skill scores are available. Your overall band will appear when overall evaluation is complete.";
    }

    if (!latestTest) {
      return "Complete a mock test and your band score, trends and focus areas will appear here.";
    }

    const parts = [`Your latest overall band is ${overallScore.toFixed(1)}.`];

    if (gap > 0) {
      parts.push(`You are ${gap.toFixed(1)} band below your target of ${target.toFixed(1)}.`);
    } else {
      parts.push(`You have reached your target of ${target.toFixed(1)}.`);
    }

    if (hasSpread && gap > 0) {
      parts.push(`${weakest.name} is the best place to improve next.`);
    }

    return parts.join(" ");
  }, [latestTest, latestScoredMock, overallScore, latestPartialSkills, showingPartialBand, gap, target, hasSpread, weakest]);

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

  const visibleRows = historyRows.slice(0, visibleCount);

  const selectMetric = (name) => {
    setMetric(name);

    window.requestAnimationFrame(() => {
      chartRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  };

  // ---------------------------------------------------
  // Render
  // ---------------------------------------------------

  return (
    <StudentLayout>
      <main className={`mx-auto w-full max-w-5xl space-y-5 px-3 pb-8 sm:px-5 ${TEXT_MAIN}`}>
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black tracking-tight">My progress</h1>
            <p className={`mt-1 text-sm ${TEXT_MUTED}`}>Your latest overall band and test results.</p>
          </div>
          <button type="button" onClick={() => loadProgress(true)} disabled={loading || refreshing} className={`inline-flex items-center gap-2 rounded-xl border bg-white px-3 py-2 text-xs font-bold transition hover:border-[#FFB3C2] hover:text-[#FF456C] disabled:opacity-50 dark:bg-[#211e27] ${BORDER}`}>
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} /> Refresh
          </button>
        </header>

        {error && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FFC7D2] bg-[#FFF0F3] px-4 py-3 text-sm text-[#C12B4C] dark:border-[#71404D] dark:bg-[#38202B] dark:text-[#FF9BAF]">
            <span className="flex items-center gap-2"><AlertCircle size={17} />{error}</span>
            <button type="button" onClick={() => loadProgress(true)} className="font-bold underline">Try again</button>
          </div>
        )}

        {loading ? (
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
            <Panel><Skeleton className="h-48 w-full" /></Panel>
            <Panel><Skeleton className="h-48 w-full" /></Panel>
          </div>
        ) : (
          <>
            <section className={`grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] ${refreshing ? "opacity-60" : ""}`}>
              <Panel>
                <SectionTitle title="Overall band score" subtitle={latestTest ? `Latest mock test · ${latestTest.name}` : "Your latest full mock test score"} />
                <div className="mt-4 flex flex-wrap items-center gap-5">
                  <BandRing score={displayedBand} label={showingPartialBand ? "Partial" : "Overall"} />
                  <div className="min-w-0 flex-1">
                    <p className="text-4xl font-black">{displayedBand > 0 ? displayedBand.toFixed(1) : "—"}</p>
                    <p className={`mt-1 text-xs ${TEXT_MUTED}`}>
                      {showingPartialBand
                        ? `Partial score from ${latestPartialSkills.join(" and ")}; Writing and Speaking are not included yet.`
                        : latestTest
                          ? `${getDate(latestTest.date)} · Target ${target.toFixed(1)}`
                          : "Your overall band appears after all four modules are scored."}
                    </p>
                    {latestScoredMock ? (
                      <button type="button" onClick={() => handleViewTest(latestScoredMock)} className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#FF456C] px-3 py-2 text-xs font-bold text-white hover:bg-[#E92E59]">
                        View answers &amp; feedback <ArrowRight size={14} />
                      </button>
                    ) : (
                      <button type="button" onClick={() => navigate("/mock-tests")} className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#FF456C] px-3 py-2 text-xs font-bold text-white hover:bg-[#E92E59]">
                        Take a mock test <ArrowRight size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </Panel>

              <Panel>
                <SectionTitle title="Module bands" subtitle="Scores from your latest mock test" />
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {SKILLS.map((skill) => {
                    const Icon = skill.icon;
                    const value = latestScoredMock?.[skill.name.toLowerCase()] || 0;
                    return (
                      <div key={skill.name} className={`rounded-xl p-3 ${skill.bg}`}>
                        <Icon size={17} style={{ color: skill.color }} />
                        <p className={`mt-2 text-xs font-semibold ${TEXT_MUTED}`}>{skill.name}</p>
                        <p className="mt-0.5 text-2xl font-black">{value > 0 ? value.toFixed(1) : "—"}</p>
                      </div>
                    );
                  })}
                </div>
              </Panel>
            </section>

            <Panel>
              <SectionTitle title="Test history" subtitle="Open a test to see your answers, correct answers and feedback." />
              <div className="mb-4 flex gap-2">
                {["Mock tests", "Practice"].map((tab) => (
                  <button key={tab} type="button" onClick={() => setHistoryTab(tab)} className={`rounded-lg px-3 py-2 text-xs font-bold ${historyTab === tab ? "bg-[#FF456C] text-white" : `border ${BORDER} ${TEXT_SOFT}`}`}>
                    {tab} <span className="ml-1 opacity-70">{tab === "Mock tests" ? periodMock.length : periodPractice.length}</span>
                  </button>
                ))}
              </div>

              {historyRows.length === 0 ? (
                <EmptyState title={`No ${historyTab.toLowerCase()} yet`} description="Completed tests will appear here." />
              ) : (
                <div className="space-y-2">
                  {visibleRows.map((row) => {
                    const moduleScores = SKILLS.filter((skill) => row[skill.name.toLowerCase()] > 0)
                      .map((skill) => `${skill.name} ${row[skill.name.toLowerCase()].toFixed(1)}`);
                    const scoreLabel = row.band > 0
                      ? `Overall band ${row.band.toFixed(1)}`
                      : moduleScores.join(" · ") || "Score pending";
                    return (
                      <button key={row.id} type="button" onClick={() => handleViewTest(row)} className={`flex w-full flex-wrap items-center gap-3 rounded-xl border p-3 text-left transition hover:border-[#FFB3C2] ${BORDER}`}>
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF0F3] text-[#FF456C] dark:bg-[#38202B]">
                          {historyTab === "Mock tests" ? <Trophy size={18} /> : <BookOpen size={18} />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-extrabold">{row.name}</span>
                          <span className={`mt-1 block text-[11px] ${TEXT_MUTED}`}>{getDate(row.date)} · {scoreLabel}</span>
                        </span>
                        <StatusBadge status={row.status} />
                        <span className="inline-flex items-center gap-1 rounded-lg border border-[#FFB3C2] px-3 py-2 text-[11px] font-bold text-[#FF456C]">View <ArrowRight size={13} /></span>
                      </button>
                    );
                  })}
                  {historyRows.length > visibleCount && (
                    <button type="button" onClick={() => setVisibleCount((count) => count + HISTORY_STEP)} className={`mx-auto mt-2 flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-bold ${BORDER} ${TEXT_SOFT}`}>
                      Show more <ChevronDown size={14} />
                    </button>
                  )}
                </div>
              )}
            </Panel>
          </>
        )}

        <p className={`text-center text-[11px] ${TEXT_MUTED}`}>Equilx IELTS · Your progress, one step at a time.</p>
      </main>

      {selectedTest && (
        <ResultPageModal key={selectedTest.id} attemptId={selectedTest.id} initialTest={selectedTest} target={target} onClose={closeDetails} />
      )}
    </StudentLayout>
  );
}
