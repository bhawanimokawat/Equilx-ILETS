import { useEffect, useState } from "react";

import {
  BookOpen,
  FileText,
  Layers3,
  CircleHelp,
  Headphones,
  Upload,
  BarChart3,
  ArrowRight,
  ClipboardCheck,
  Mic,
  PenTool,
  BookMarked,
  RefreshCw,
  AlertCircle,
  LoaderCircle,
} from "lucide-react";

import cmsService from "../../../../../services/super-admin/cmsService";

// ==========================================
// STATISTICS
// ==========================================

const defaultStats = [
  {
    key: "totalBooks",
    label: "Total Books",
    icon: BookOpen,
    color: "blue",
    description: "Available content books",
  },
  {
    key: "totalTests",
    label: "Total Tests",
    icon: FileText,
    color: "purple",
    description: "Practice and mock tests",
  },
  {
    key: "totalVersions",
    label: "Test Versions",
    icon: Layers3,
    color: "orange",
    description: "All created versions",
  },
  {
    key: "totalQuestions",
    label: "Total Questions",
    icon: CircleHelp,
    color: "pink",
    description: "Across all test modules",
  },
];

// ==========================================
// IELTS MODULES
// ==========================================

const moduleItems = [
  {
    name: "Listening",
    description: "Audio-based questions and recordings",
    icon: Headphones,
    color: "purple",
  },
  {
    name: "Reading",
    description: "Passages, groups and questions",
    icon: BookMarked,
    color: "blue",
  },
  {
    name: "Writing",
    description: "Writing tasks and answer evaluation",
    icon: PenTool,
    color: "orange",
  },
  {
    name: "Speaking",
    description: "Speaking parts and response questions",
    icon: Mic,
    color: "pink",
  },
];

// ==========================================
// QUICK ACTIONS
// ==========================================

const quickActions = [
  {
    title: "Manage Books & Tests",
    description: "Create books, tests and versions.",
    icon: BookOpen,
    action: "books-tests",
  },
  {
    title: "Test Builder",
    description: "Organise modules and test parts.",
    icon: Layers3,
    action: "test-builder",
  },
  {
    title: "Question Manager",
    description: "Create questions and answer keys.",
    icon: CircleHelp,
    action: "question-manager",
  },
  {
    title: "Bulk Import",
    description: "Import structured question content.",
    icon: Upload,
    action: "bulk-import",
  },
  {
    title: "Audio Library",
    description: "Manage listening test recordings.",
    icon: Headphones,
    action: "audio-library",
  },
  {
    title: "Band Conversions",
    description: "Manage IELTS scoring conversions.",
    icon: BarChart3,
    action: "band-conversions",
  },
];

// ==========================================
// COLORS AND SHARED STYLES
// ==========================================

const colorClasses = {
  blue: {
    icon: "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300",
  },
  purple: {
    icon: "bg-purple-50 text-purple-600 dark:bg-purple-500/15 dark:text-purple-300",
  },
  orange: {
    icon: "bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300",
  },
  pink: {
    icon: "bg-rose-50 text-[#FF2454] dark:bg-rose-500/15 dark:text-rose-300",
  },
};

const cardClass =
  "min-w-0 rounded-2xl border border-[#E9EEFA] bg-white p-5 shadow-sm transition-all duration-300 dark:border-[#3B3441] dark:bg-[#211E27]";

const headingClass =
  "font-bold text-[#10265F] dark:text-white";

const mutedClass =
  "text-[#7183A7] dark:text-[#B0A5BD]";

// ==========================================
// HELPERS
// ==========================================

const isValidCount = (value) =>
  Number.isSafeInteger(value) && value >= 0;

const formatCount = (value) =>
  isValidCount(value)
    ? value.toLocaleString("en-IN")
    : "—";

const getErrorMessage = (error) =>
  error?.response?.data?.error?.message ||
  error?.response?.data?.message ||
  error?.message ||
  "Unable to load content overview.";

// ==========================================
// SECTION HEADING
// ==========================================

function SectionHeading({ title, description }) {
  return (
    <div className="min-w-0">
      <h2 className={`text-lg ${headingClass}`}>
        {title}
      </h2>

      <p className={`mt-1 text-sm ${mutedClass}`}>
        {description}
      </p>
    </div>
  );
}

// ==========================================
// STATISTICS CARD
// ==========================================

function StatCard({ item, loading, error }) {
  const Icon = item.icon;

  return (
    <div
      className={`${cardClass} group hover:-translate-y-1 hover:shadow-md`}
    >
      <div className="flex items-start justify-between gap-3">

        <div className="min-w-0 flex-1">
          <p className={`text-sm font-medium ${mutedClass}`}>
            {item.label}
          </p>

          {loading ? (
            <div className="mt-3 h-9 w-20 max-w-full animate-pulse rounded-lg bg-slate-100 dark:bg-[#34303D]" />
          ) : (
            <h3 className="mt-3 break-words text-3xl font-extrabold tabular-nums text-[#10265F] dark:text-white">
              {formatCount(item.value)}
            </h3>
          )}
        </div>

        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110 ${colorClasses[item.color].icon}`}
        >
          <Icon size={23} />
        </div>

      </div>

      <p className="mt-4 text-xs text-[#8A9ABB] dark:text-[#91899B]">
        {item.description}
      </p>

      {loading ? (
        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-blue-600 dark:text-blue-400">
          <LoaderCircle
            size={12}
            className="animate-spin"
          />
          Loading data
        </p>
      ) : error ? (
        <p className="mt-2 text-[11px] text-rose-500">
          Data unavailable
        </p>
      ) : (
        <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Live data
        </p>
      )}
    </div>
  );
}

// ==========================================
// CAMBRIDGE CONTENT DASHBOARD
// ==========================================

export default function Dashboard({
  onNavigate = () => {},
}) {
  const [snapshot, setSnapshot] = useState(null);

  const [activityState, setActivityState] = useState({
    items: [],
    loading: true,
    error: "",
  });

  const [refreshKey, setRefreshKey] = useState(0);

  const loading =
    snapshot?.requestKey !== refreshKey;

  const overview = loading
    ? null
    : snapshot?.data ?? null;

  const error = loading
    ? ""
    : snapshot?.error ?? "";

  // ========================================
  // FETCH REAL CMS DATA
  // ========================================

  useEffect(() => {
    let cancelled = false;

    async function loadOverview() {
      try {
        const result =
          await cmsService.getContentOverview();

        const valid = defaultStats.every(
          (item) => isValidCount(result?.[item.key])
        );

        if (!valid) {
          throw new Error(
            "Invalid content overview response."
          );
        }

        if (!cancelled) {
          setSnapshot({
            requestKey: refreshKey,
            data: result,
            error: "",
          });
        }
      } catch (err) {
        if (!cancelled) {
          setSnapshot({
            requestKey: refreshKey,
            data: null,
            error: getErrorMessage(err),
          });
        }
      }
    }

    loadOverview();

    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  // ========================================
  // REFRESH DATA
  // ========================================

  const handleRefresh = () => {
    setRefreshKey((previous) => previous + 1);
  };

  const resolvedStats = defaultStats.map((item) => ({
    ...item,
    value: overview?.[item.key] ?? null,
  }));

  useEffect(() => {
    const controller = new AbortController();

    setActivityState({
      items: [],
      loading: true,
      error: "",
    });

    cmsService.getRecentActivity(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;

        if (!Array.isArray(data?.items)) {
          throw new Error("Invalid activity response.");
        }

        const items = data.items.map((item) => ({
          ...item,
          time: new Date(item.createdAt).toLocaleString("en-IN"),
        }));

        setActivityState({
          items,
          loading: false,
          error: "",
        });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;

        setActivityState({
          items: [],
          loading: false,
          error: getErrorMessage(error),
        });
      });

    return () => controller.abort();
  }, [refreshKey]);

  const activities = activityState.items;

  return (
    <div className="min-w-0 space-y-8">

      {/* ====================================
          WELCOME SECTION
      ==================================== */}

      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#10265F] via-[#253D83] to-[#5942A5] p-6 text-white shadow-lg sm:p-8">

        <div className="relative z-10 max-w-2xl">

          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/90">
            <ClipboardCheck size={14} />
            Cambridge Content Workspace
          </span>

          <h2 className="mt-5 text-2xl font-extrabold sm:text-3xl">
            Manage your IELTS content
          </h2>

          <p className="mt-3 max-w-xl text-sm leading-6 text-white/75">
            Build structured IELTS tests, organise questions,
            manage audio recordings and publish high-quality
            learning content.
          </p>

          <button
            type="button"
            onClick={() => onNavigate("books-tests")}
            className="group mt-6 inline-flex items-center gap-2 rounded-xl bg-[#FF2454] px-5 py-3 text-sm font-bold text-white shadow-lg transition-all duration-300 hover:-translate-y-0.5 hover:bg-rose-600"
          >
            Explore Content

            <ArrowRight
              size={17}
              className="transition-transform group-hover:translate-x-1"
            />
          </button>

        </div>

        <div className="pointer-events-none absolute -right-10 -top-20 h-72 w-72 rounded-full border-[35px] border-white/5" />

        <div className="pointer-events-none absolute -bottom-32 right-36 h-64 w-64 rounded-full border-[30px] border-white/5" />

      </section>

      {/* ====================================
          CONTENT OVERVIEW
      ==================================== */}

      <section aria-busy={loading}>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">

          <SectionHeading
            title="Content Overview"
            description="Overview of your Cambridge content library."
          />

          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E9EEFA] bg-white px-4 py-2.5 text-xs font-semibold text-[#506995] shadow-sm transition-all duration-300 hover:border-[#FF2454]/30 hover:text-[#FF2454] hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#3B3441] dark:bg-[#211E27] dark:text-[#B0A5BD]"
          >

            <RefreshCw
              size={15}
              className={loading ? "animate-spin" : ""}
            />

            {loading ? "Loading..." : "Refresh"}

          </button>

        </div>

        {/* API ERROR */}

        {!loading && error && (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-900/50 dark:bg-rose-950/20"
          >

            <div className="flex min-w-0 items-start gap-3">

              <AlertCircle
                size={20}
                className="shrink-0 text-rose-500"
              />

              <div className="min-w-0">

                <h3 className="text-sm font-bold text-rose-700 dark:text-rose-400">
                  Unable to load content statistics
                </h3>

                <p className="mt-1 break-words text-xs text-rose-600 dark:text-rose-400">
                  {error}
                </p>

              </div>

            </div>

            <button
              type="button"
              onClick={handleRefresh}
              className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-rose-600 shadow-sm hover:bg-rose-100 dark:bg-[#211E27]"
            >
              Retry
            </button>

          </div>
        )}

        {/* STATISTICS CARDS */}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

          {resolvedStats.map((item) => (
            <StatCard
              key={item.key}
              item={item}
              loading={loading}
              error={error}
            />
          ))}

        </div>

        {/* LAST UPDATED */}

        {!loading && !error && overview?.fetchedAt && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">

            <span className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">

              <span className="h-2 w-2 rounded-full bg-emerald-500" />

              Connected to CMS APIs

            </span>

            <span className={`text-[11px] ${mutedClass}`}>
              Last updated:{" "}
              {new Date(overview.fetchedAt).toLocaleString("en-IN")}
            </span>

          </div>
        )}

      </section>

      {/* ====================================
          QUICK ACTIONS
      ==================================== */}

      <section>

        <div className="mb-4">

          <SectionHeading
            title="Quick Actions"
            description="Jump directly to the content management tools."
          />

        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">

          {quickActions.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.action}
                type="button"
                onClick={() => onNavigate(item.action)}
                className={`${cardClass} group flex items-center gap-3 text-left hover:-translate-y-1 hover:border-[#FF2454]/30 hover:shadow-md sm:gap-4`}
              >

                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110 ${colorClasses.pink.icon}`}
                >
                  <Icon size={23} />
                </div>

                <div className="min-w-0 flex-1">

                  <h3 className={`text-sm ${headingClass}`}>
                    {item.title}
                  </h3>

                  <p className={`mt-1 text-xs leading-5 ${mutedClass}`}>
                    {item.description}
                  </p>

                </div>

                <ArrowRight
                  size={18}
                  className="shrink-0 text-[#8A9ABB] transition-transform group-hover:translate-x-1 group-hover:text-[#FF2454] dark:text-[#91899B]"
                />

              </button>
            );
          })}

        </div>

      </section>

      {/* ====================================
          IELTS MODULES
      ==================================== */}

      <section>

        <div className="mb-4">

          <SectionHeading
            title="IELTS Modules"
            description="Four sections of the IELTS examination."
          />

        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

          {moduleItems.map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.name}
                className={`${cardClass} group hover:-translate-y-1 hover:shadow-md`}
              >

                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110 ${colorClasses[item.color].icon}`}
                >
                  <Icon size={22} />
                </div>

                <h3 className={`mt-4 text-base ${headingClass}`}>
                  {item.name}
                </h3>

                <p className={`mt-2 text-xs leading-5 ${mutedClass}`}>
                  {item.description}
                </p>

              </div>
            );
          })}

        </div>

      </section>

      {/* ====================================
          RECENT ACTIVITY
      ==================================== */}

      <section className={`${cardClass} sm:p-6`}>

        <div className="flex flex-wrap items-center justify-between gap-3">

          <SectionHeading
            title="Recent Activity"
            description="Latest recorded changes to Cambridge content."
          />

          <span className="rounded-lg bg-[#F5F7FF] px-3 py-2 text-xs font-semibold text-[#506995] dark:bg-[#302A36] dark:text-[#B0A5BD]">
            Activity Overview
          </span>

        </div>

        {activityState.loading ? (
          <div className="flex items-center justify-center gap-3 py-10 text-sm text-slate-500">
            <LoaderCircle
              size={22}
              className="animate-spin"
            />
            Loading recent activity...
          </div>
        ) : activityState.error ? (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600 dark:border-red-900/40 dark:bg-red-900/10">
            <p>{activityState.error}</p>

            <button
              type="button"
              onClick={handleRefresh}
              className="mt-3 rounded-lg border border-red-200 px-4 py-2 font-semibold transition hover:bg-red-100 dark:hover:bg-red-900/20"
            >
              Retry
            </button>
          </div>
        ) : activities.length > 0 ? (

          <div className="mt-5 divide-y divide-[#E9EEFA] dark:divide-[#3B3441]">

            {activities.map((activity, index) => (

              <div
                key={activity.id ?? index}
                className="flex flex-wrap items-start gap-3 py-4 sm:flex-nowrap"
              >

                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-[#FF2454] dark:bg-rose-500/15">
                  <FileText size={17} />
                </div>

                <div className="min-w-0 flex-1">

                  <p className={`break-words text-sm ${headingClass}`}>
                    {activity.title}
                  </p>

                  <p className={`mt-1 break-words text-xs ${mutedClass}`}>
                    {activity.description}
                  </p>

                </div>

                {activity.time && (
                  <span className={`shrink-0 text-xs ${mutedClass}`}>
                    {activity.time}
                  </span>
                )}

              </div>

            ))}

          </div>

        ) : (

          <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-dashed border-[#DCE4F5] px-5 py-10 text-center dark:border-[#514052]">

            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F5F7FF] text-[#7183A7] dark:bg-[#302A36] dark:text-[#B0A5BD]">
              <FileText size={23} />
            </div>

            <h3 className={`mt-4 text-sm ${headingClass}`}>
              No recent content changes
            </h3>

            <p className={`mt-2 text-xs ${mutedClass}`}>
              Recent changes will appear here when content records
              are created or updated.
            </p>

          </div>

        )}

      </section>

    </div>
  );
}