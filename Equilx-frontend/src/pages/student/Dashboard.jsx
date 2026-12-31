
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Headphones,
  BookOpen,
  PenLine,
  Mic,
  Crown,
  ArrowRight,
  CheckCircle2,
  Target,
  Sparkles,
  ChevronRight,
  Play,
  GraduationCap,
  RefreshCw,
  Clock3,
  ClipboardList,
  Activity,
  LoaderCircle,
  AlertCircle,
  CalendarDays,
  BarChart3,
  CircleCheck,
  BookMarked,
  Trophy,
  Building2,
  UserRound,
  ShieldCheck,
} from "lucide-react";

import StudentLayout from "./StudentLayout";
import studentService from "../../services/student/studentService";

// =====================================================
// CONSTANTS
// =====================================================

const skills = [
  {
    name: "Listening",
    icon: Headphones,
    color: "#FF456C",
    bg: "#FFF0F3",
    path: "/practice",
    key: "listeningBand",
  },
  {
    name: "Reading",
    icon: BookOpen,
    color: "#9333EA",
    bg: "#F4EAFE",
    path: "/practice",
    key: "readingBand",
  },
  {
    name: "Writing",
    icon: PenLine,
    color: "#2784FF",
    bg: "#EAF3FF",
    path: "/practice",
    key: "writingBand",
  },
  {
    name: "Speaking",
    icon: Mic,
    color: "#00A879",
    bg: "#E5F9F1",
    path: "/practice",
    key: "speakingBand",
  },
];

const practiceCards = [
  {
    title: "Listening",
    description: "Improve listening accuracy and understanding.",
    icon: Headphones,
    color: "#FF456C",
    bg: "#FFF0F3",
    path: "/practice",
    number: "01",
  },
  {
    title: "Reading",
    description: "Build comprehension and reading speed.",
    icon: BookOpen,
    color: "#9333EA",
    bg: "#F4EAFE",
    path: "/practice",
    number: "02",
  },
  {
    title: "Writing",
    description: "Practise essays and improve your writing.",
    icon: PenLine,
    color: "#2784FF",
    bg: "#EAF3FF",
    path: "/practice",
    number: "03",
  },
  {
    title: "Speaking",
    description: "Build confidence, fluency and pronunciation.",
    icon: Mic,
    color: "#00A879",
    bg: "#E5F9F1",
    path: "/practice",
    number: "04",
  },
];

const resources = [
  {
    title: "Grammar essentials",
    subtitle: "Strengthen sentence structure",
    icon: BookOpen,
    color: "#FF456C",
    bg: "#FFF0F3",
  },
  {
    title: "Vocabulary builder",
    subtitle: "Learn useful words in context",
    icon: GraduationCap,
    color: "#00A879",
    bg: "#E5F9F1",
  },
  {
    title: "Exam strategies",
    subtitle: "Tips for each section",
    icon: Target,
    color: "#9333EA",
    bg: "#F4EAFE",
  },
  {
    title: "Sample essays",
    subtitle: "High-band score examples",
    icon: BookMarked,
    color: "#2784FF",
    bg: "#EAF3FF",
  },
];

// =====================================================
// HELPERS
// =====================================================

const unwrap = (response) => response?.data ?? response ?? {};

const getArray = (response, keys = []) => {
  const data = unwrap(response);

  if (Array.isArray(data)) return data;

  for (const key of keys) {
    if (Array.isArray(data?.[key])) return data[key];
  }

  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.data)) return data.data;

  return [];
};

const getProfileName = (profile) =>
  profile?.name ||
  profile?.fullName ||
  profile?.profile?.name ||
  profile?.email?.split("@")[0] ||
  "Student";

const getGreeting = () => {
  const hour = new Date().getHours();

  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

const getBand = (value) => {
  if (value === undefined || value === null || value === "") return null;

  const number = Number(value);

  return Number.isFinite(number) && number >= 0 && number <= 9
    ? number
    : null;
};

const formatDate = (value) => {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getResult = (item) =>
  item?.result ||
  item?.mockScore ||
  item?.practiceResult ||
  item?.scoreSnapshot ||
  {};

const getTestName = (item) => {
  const test = item?.test || item?.testVersion?.test;

  if (test?.title) {
    return test?.book?.title
      ? `${test.book.title} - ${test.title}`
      : test.title;
  }

  return item?.title || item?.name || "IELTS Test";
};

const getUsageType = (item) =>
  item?.usageType ||
  (item?.mockScore || item?.mockResult ? "FULL_MOCK" : "PRACTICE");

const getTestScore = (item) => {
  const result = getResult(item);
  const band = result?.overallBand ?? result?.bandScore;

  if (band !== undefined && band !== null) return `Band ${band}`;
  if (item?.status === "IN_PROGRESS") return "In progress";

  return item?.status || "Completed";
};

const getTestDate = (item) =>
  item?.submittedAt ||
  item?.completedAt ||
  getResult(item)?.completedAt ||
  item?.createdAt ||
  item?.startedAt;

const buildRecentTests = (results, practice, mock) => {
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

// Finds an active institute membership without assuming one exact API shape.
const getInstituteMembership = (profile) => {
  const memberships =
    profile?.memberships ||
    profile?.user?.memberships ||
    profile?.profile?.memberships ||
    [];

  if (Array.isArray(memberships)) {
    const activeMembership = memberships.find(
      (membership) =>
        membership?.status === "ACTIVE" &&
        membership?.institute
    );

    if (activeMembership) return activeMembership;
  }

  if (profile?.activeMembership?.institute) {
    return profile.activeMembership;
  }

  if (profile?.institute) {
    return {
      institute: profile.institute,
      role: profile?.membershipRole || profile?.role,
      status: "ACTIVE",
    };
  }

  return null;
};

// =====================================================
// COMMON COMPONENTS
// =====================================================

function Panel({ children, className = "" }) {
  return (
    <section
      className={`min-w-0 rounded-2xl border border-[#E8EAF0] bg-white shadow-[0_4px_22px_rgba(20,20,40,0.035)] dark:border-[#393440] dark:bg-[#211e27] ${className}`}
    >
      {children}
    </section>
  );
}

function PanelHeader({ icon: Icon, title, subtitle, action, onClick }) {
  return (
    <div className="mb-5 flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        {Icon && (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF0F3] text-[#FF456C] dark:bg-[#38202B]">
            <Icon size={20} />
          </div>
        )}

        <div className="min-w-0">
          <h2 className="truncate text-sm font-extrabold text-[#292331] dark:text-white sm:text-base">
            {title}
          </h2>

          {subtitle && (
            <p className="mt-1 text-[11px] text-[#898394] dark:text-[#AAA5B4]">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {action && (
        <button
          type="button"
          onClick={onClick}
          className="flex shrink-0 items-center gap-1 text-xs font-bold text-[#FF456C]"
        >
          {action}
          <ArrowRight size={15} />
        </button>
      )}
    </div>
  );
}

function EmptyState({ icon: Icon = ClipboardList, title, description }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E5E2EA] bg-[#FAF9FB] px-4 py-8 text-center dark:border-[#403B46] dark:bg-[#292530]">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#FFF0F3] text-[#FF456C] dark:bg-[#38202B]">
        <Icon size={22} />
      </div>

      <p className="text-sm font-bold text-[#292331] dark:text-white">
        {title}
      </p>

      <p className="mt-1 max-w-xs text-xs leading-5 text-[#898394] dark:text-[#AAA5B4]">
        {description}
      </p>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="animate-pulse space-y-5">
      <div className="h-48 rounded-2xl bg-[#F1EDF2] dark:bg-[#302B36]" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-28 rounded-2xl bg-[#F1EDF2] dark:bg-[#302B36]"
          />
        ))}
      </div>

      <div className="h-64 rounded-2xl bg-[#F1EDF2] dark:bg-[#302B36]" />
    </div>
  );
}

// =====================================================
// HERO
// =====================================================

function HeroBanner({ name, email, navigate }) {
  return (
    <section className="relative overflow-hidden rounded-2xl border border-[#F1DDE2] bg-gradient-to-br from-[#FFF1F4] via-white to-[#F5F0FF] p-6 dark:border-[#44313B] dark:from-[#30232D] dark:via-[#211e27] dark:to-[#292436] sm:p-8">
      <div className="pointer-events-none absolute -right-10 -top-16 h-64 w-64 rounded-full border-[35px] border-white/50 dark:border-white/[0.03]" />
      <div className="pointer-events-none absolute -right-2 bottom-[-80px] h-52 w-52 rounded-full bg-[#FF456C]/10 blur-2xl" />

      <div className="relative z-10 max-w-2xl">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#FFD5DF] bg-white/80 px-3 py-1.5 text-[11px] font-semibold text-[#E83E65] dark:border-[#63404C] dark:bg-[#211e27] dark:text-[#FF829B]">
          <Sparkles size={14} />
          Your IELTS learning space
        </div>

        <p className="text-sm text-[#777184] dark:text-[#B9B2C2]">
          {getGreeting()},
        </p>

        <h1 className="mt-1 break-words text-3xl font-black tracking-tight text-[#292331] dark:text-white sm:text-4xl">
          {name}
          <span className="text-[#FF456C]">!</span>
        </h1>

        {email && (
          <p className="mt-1 truncate text-xs text-[#898394] dark:text-[#AAA5B4]">
            {email}
          </p>
        )}

        <p className="mt-3 max-w-lg text-sm leading-6 text-[#716A7B] dark:text-[#B9B2C2]">
          Every practice session brings you one step closer to your target
          band score. Let's make today's learning count.
        </p>

        <button
          type="button"
          onClick={() => navigate("/practice")}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#FF456C] px-5 py-3 text-sm font-bold text-white shadow-md shadow-rose-200/40 transition hover:-translate-y-0.5 hover:bg-[#E92E59] dark:shadow-none"
        >
          Continue learning
          <ArrowRight size={16} />
        </button>
      </div>
    </section>
  );
}

// =====================================================
// STUDENT AFFILIATION
// =====================================================

function StudentAffiliationCard({ profile, navigate }) {
  const membership = getInstituteMembership(profile);
  const institute = membership?.institute;

  if (institute) {
    const instituteName = institute?.name || "Your institute";
    const instituteCode = institute?.code;
    const role = membership?.role || membership?.membershipRole;
    const logoUrl =
      institute?.logoUrl ||
      institute?.logo?.url ||
      institute?.logo?.logoUrl;

    return (
      <Panel className="overflow-hidden">
        <div className="h-2 bg-gradient-to-r from-[#FF456C] via-[#FF8AA2] to-[#A78BFA]" />

        <div className="p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <Building2 size={17} className="text-[#FF456C]" />
            <p className="text-xs font-bold uppercase tracking-wider text-[#898394] dark:text-[#AAA5B4]">
              Your institute
            </p>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#ECECF1] bg-[#FAF8FA] dark:border-[#393440] dark:bg-[#292530]">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt={`${instituteName} logo`}
                  className="h-full w-full object-contain p-2"
                  onError={(event) => {
                    event.currentTarget.style.display = "none";
                  }}
                />
              ) : (
                <Building2 size={28} className="text-[#FF456C]" />
              )}
            </div>

            <div className="min-w-0">
              <h3 className="break-words text-base font-extrabold text-[#292331] dark:text-white">
                {instituteName}
              </h3>

              {instituteCode && (
                <p className="mt-1 text-xs text-[#898394] dark:text-[#AAA5B4]">
                  Institute code: {instituteCode}
                </p>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E9F8F1] px-3 py-1.5 text-[10px] font-bold text-[#00875A] dark:bg-[#17382F] dark:text-[#62D6A9]">
              <ShieldCheck size={13} />
              Active membership
            </span>

            {role && (
              <span className="rounded-full bg-[#F3F0F8] px-3 py-1.5 text-[10px] font-bold text-[#716A7B] dark:bg-[#302B36] dark:text-[#C1BBC8]">
                {String(role).replaceAll("_", " ")}
              </span>
            )}
          </div>
        </div>
      </Panel>
    );
  }

  return (
    <section className="relative overflow-hidden rounded-2xl border border-[#E5DDFB] bg-gradient-to-br from-[#F6F1FF] via-white to-[#FFF1F5] p-5 dark:border-[#40354F] dark:from-[#30283B] dark:via-[#211e27] dark:to-[#30232D]">
      <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-[#A78BFA]/15 blur-xl" />

      <div className="relative">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#8B5CF6] shadow-sm dark:bg-[#393044]">
          <UserRound size={23} />
        </div>

        <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.15em] text-[#8B5CF6]">
          Individual learner
        </p>

        <h3 className="mt-1 text-lg font-extrabold text-[#292331] dark:text-white">
          Your learning, your pace.
        </h3>

        <p className="mt-2 text-xs leading-5 text-[#777184] dark:text-[#B9B2C2]">
          Your IELTS preparation journey is all yours. Practise, track your
          progress and keep moving towards your target score.
        </p>

        <button
          type="button"
          onClick={() => navigate("/my-plan")}
          className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-[#8B5CF6] transition hover:gap-3"
        >
          Explore your plan
          <ArrowRight size={15} />
        </button>
      </div>
    </section>
  );
}

// =====================================================
// OVERVIEW
// =====================================================

function OverviewCards({ attempts, results }) {
  const inProgress = attempts.filter(
    (item) => item?.status === "IN_PROGRESS"
  ).length;

  const stats = [
    {
      title: "Total attempts",
      value: attempts.length,
      description: "All recorded attempts",
      icon: ClipboardList,
      color: "#FF456C",
      bg: "#FFF0F3",
    },
    {
      title: "Completed tests",
      value: results.length,
      description: "Available result records",
      icon: CircleCheck,
      color: "#00A879",
      bg: "#E5F9F1",
    },
    {
      title: "In progress",
      value: inProgress,
      description: "Currently active attempts",
      icon: Clock3,
      color: "#2784FF",
      bg: "#EAF3FF",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {stats.map((item) => {
        const Icon = item.icon;

        return (
          <Panel
            key={item.title}
            className="p-4 transition hover:-translate-y-1 hover:shadow-lg sm:p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#898394] dark:text-[#AAA5B4]">
                  {item.title}
                </p>

                <p className="mt-2 text-3xl font-black text-[#292331] dark:text-white">
                  {item.value}
                </p>

                <p className="mt-1 text-[10px] text-[#898394] dark:text-[#AAA5B4]">
                  {item.description}
                </p>
              </div>

              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: item.bg, color: item.color }}
              >
                <Icon size={22} />
              </div>
            </div>
          </Panel>
        );
      })}
    </div>
  );
}

// =====================================================
// PERFORMANCE
// =====================================================

function PerformancePanel({ results, navigate }) {
  const latestMock = results.find(
    (item) =>
      getUsageType(item) === "FULL_MOCK" &&
      getResult(item)?.overallBand != null
  );

  const result = latestMock ? getResult(latestMock) : {};
  const overallBand = getBand(result?.overallBand);

  const availableSkills = skills.map((skill) => ({
    ...skill,
    score: getBand(result?.[skill.key]),
  }));

  return (
    <Panel className="p-4 sm:p-5">
      <PanelHeader
        icon={BarChart3}
        title="Your performance"
        subtitle="Understand your IELTS skill scores"
        action="Full report"
        onClick={() => navigate("/progress")}
      />

      <div className="grid gap-5 md:grid-cols-[175px_minmax(0,1fr)]">
        <div className="flex flex-col items-center justify-center rounded-xl bg-[#FAF8FA] p-4 dark:bg-[#292530]">
          <p className="text-xs font-semibold text-[#898394] dark:text-[#AAA5B4]">
            Latest overall band
          </p>

          <div className="relative mt-3 flex h-32 w-32 items-center justify-center">
            <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
              <circle
                cx="60"
                cy="60"
                r="49"
                fill="none"
                stroke="#E9E9EF"
                strokeWidth="10"
                className="dark:stroke-[#403B46]"
              />

              {overallBand !== null && (
                <circle
                  cx="60"
                  cy="60"
                  r="49"
                  fill="none"
                  stroke="#FF456C"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={`${(overallBand / 9) * 308} 308`}
                />
              )}
            </svg>

            <div className="absolute text-center">
              <p className="text-3xl font-black">
                {overallBand ?? "--"}
              </p>
              <p className="text-[10px] text-[#898394] dark:text-[#AAA5B4]">
                Out of 9
              </p>
            </div>
          </div>

          <p className="mt-2 text-center text-[10px] text-[#898394] dark:text-[#AAA5B4]">
            {latestMock
              ? `Updated ${formatDate(getTestDate(latestMock))}`
              : "No completed mock score"}
          </p>
        </div>

        <div className="min-w-0">
          <div className="mb-4">
            <h3 className="text-sm font-extrabold">
              Skill-wise performance
            </h3>
            <p className="mt-1 text-[11px] text-[#898394] dark:text-[#AAA5B4]">
              Scores from your latest available mock result
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {availableSkills.map((skill) => {
              const Icon = skill.icon;

              return (
                <button
                  key={skill.name}
                  type="button"
                  onClick={() => navigate(skill.path)}
                  className="rounded-xl border border-[#ECECF1] bg-white p-3 text-left transition hover:border-[#FFB8C8] hover:bg-[#FFFAFB] dark:border-[#393440] dark:bg-[#211e27] dark:hover:bg-[#30232D]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="flex h-9 w-9 items-center justify-center rounded-lg"
                        style={{
                          color: skill.color,
                          backgroundColor: skill.bg,
                        }}
                      >
                        <Icon size={19} />
                      </span>

                      <span className="text-xs font-bold">
                        {skill.name}
                      </span>
                    </div>

                    <span className="text-lg font-black">
                      {skill.score ?? "--"}
                    </span>
                  </div>

                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#EEEAF0] dark:bg-[#403B46]">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width:
                          skill.score === null
                            ? "0%"
                            : `${(skill.score / 9) * 100}%`,
                        backgroundColor: skill.color,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Panel>
  );
}

// =====================================================
// PRACTICE
// =====================================================

function PracticeSection({ navigate }) {
  return (
    <section>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold sm:text-lg">
            Continue practising
          </h2>
          <p className="mt-1 text-xs text-[#898394] dark:text-[#AAA5B4]">
            Choose a skill and keep improving
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/practice")}
          className="flex items-center gap-1 text-xs font-bold text-[#FF456C]"
        >
          View all <ArrowRight size={15} />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {practiceCards.map((card) => {
          const Icon = card.icon;

          return (
            <article
              key={card.title}
              className="overflow-hidden rounded-2xl border border-[#E8EAF0] bg-white shadow-[0_4px_20px_rgba(20,20,40,0.035)] transition hover:-translate-y-1 hover:shadow-lg dark:border-[#393440] dark:bg-[#211e27]"
            >
              <div
                className="relative flex h-28 items-center justify-between overflow-hidden px-5"
                style={{ backgroundColor: card.bg }}
              >
                <div
                  className="absolute -right-5 -top-10 h-36 w-36 rounded-full border-[18px] opacity-40"
                  style={{ borderColor: card.color }}
                />

                <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-sm">
                  <Icon size={27} style={{ color: card.color }} />
                </div>

                <span
                  className="relative text-5xl font-black opacity-20"
                  style={{ color: card.color }}
                >
                  {card.number}
                </span>
              </div>

              <div className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold">
                    {card.title}
                  </h3>

                  <span
                    className="rounded-full px-2 py-1 text-[9px] font-bold"
                    style={{
                      backgroundColor: card.bg,
                      color: card.color,
                    }}
                  >
                    IELTS Skill
                  </span>
                </div>

                <p className="mt-2 min-h-[36px] text-xs leading-5 text-[#898394] dark:text-[#AAA5B4]">
                  {card.description}
                </p>

                <button
                  type="button"
                  onClick={() => navigate(card.path)}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#FFF0F3] py-3 text-xs font-bold text-[#FF456C] transition hover:bg-[#FF456C] hover:text-white dark:bg-[#38202B] dark:hover:bg-[#FF456C]"
                >
                  Start practising
                  <ArrowRight size={15} />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

// =====================================================
// RECENT ACTIVITY
// =====================================================

function RecentActivity({ tests, navigate }) {
  return (
    <Panel className="p-4 sm:p-5">
      <PanelHeader
        icon={CalendarDays}
        title="Recent activity"
        subtitle="Your latest test and practice records"
        action="View all"
        onClick={() => navigate("/progress")}
      />

      {tests.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No activity yet"
          description="Your test attempts and results will appear here once available."
        />
      ) : (
        <div className="space-y-2">
          {tests.map((test) => (
            <div
              key={test.id}
              className="flex flex-col gap-3 rounded-xl border border-[#ECECF1] bg-white p-3 transition hover:bg-[#FAF8FA] dark:border-[#393440] dark:bg-[#211e27] dark:hover:bg-[#292530] sm:flex-row sm:items-center"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF0F3] text-[#FF456C] dark:bg-[#38202B]">
                  {test.type === "Mock test" ? (
                    <Trophy size={19} />
                  ) : (
                    <BookOpen size={19} />
                  )}
                </div>

                <div className="min-w-0">
                  <p className="truncate text-xs font-bold">
                    {test.name}
                  </p>

                  <p className="mt-1 text-[10px] text-[#898394] dark:text-[#AAA5B4]">
                    {test.type} · {formatDate(test.date)}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <span className="rounded-lg bg-[#F5F3F7] px-3 py-2 text-[10px] font-bold text-[#555061] dark:bg-[#302B36] dark:text-[#D1CBD8]">
                  {test.score}
                </span>

                <button
                  type="button"
                  onClick={() => navigate("/progress")}
                  className="flex items-center gap-1 text-xs font-bold text-[#FF456C]"
                >
                  View <ChevronRight size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

// =====================================================
// LEARNING ACTIVITY
// =====================================================

function LearningActivity({ attempts, results }) {
  const inProgress = attempts.filter(
    (item) => item?.status === "IN_PROGRESS"
  ).length;

  const items = [
    {
      label: "Total attempts",
      value: attempts.length,
      icon: ClipboardList,
      color: "#FF456C",
    },
    {
      label: "Results available",
      value: results.length,
      icon: CheckCircle2,
      color: "#00A879",
    },
    {
      label: "In progress",
      value: inProgress,
      icon: Clock3,
      color: "#2784FF",
    },
  ];

  return (
    <Panel className="p-4 sm:p-5">
      <PanelHeader
        icon={Activity}
        title="Learning activity"
        subtitle="Your recorded learning summary"
      />

      <div className="space-y-3">
        {items.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="flex items-center justify-between rounded-xl bg-[#FAF8FA] p-3 dark:bg-[#292530]"
            >
              <div className="flex items-center gap-2">
                <Icon size={17} style={{ color: item.color }} />
                <span className="text-xs font-semibold">{item.label}</span>
              </div>

              <span className="text-sm font-black">{item.value}</span>
            </div>
          );
        })}
      </div>

      <p className="mt-4 text-[10px] leading-5 text-[#898394] dark:text-[#AAA5B4]">
        This summary uses records returned by your account APIs.
      </p>
    </Panel>
  );
}

// =====================================================
// PLAN CARD
// =====================================================

function PlanCard({ navigate }) {
  return (
    <Panel className="overflow-hidden border-[#F5DCE2] dark:border-[#49333D]">
      <div className="bg-gradient-to-br from-[#FFF3F5] to-white p-4 dark:from-[#30232D] dark:to-[#211e27] sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF0E2] text-[#E99A28] dark:bg-[#443329]">
            <Crown size={23} />
          </div>

          <span className="rounded-full bg-white px-3 py-1 text-[10px] font-bold text-[#E99A28] dark:bg-[#443329]">
            Membership
          </span>
        </div>

        <h3 className="mt-4 text-lg font-extrabold">Explore your plan</h3>

        <p className="mt-2 text-xs leading-5 text-[#777184] dark:text-[#C1BBC8]">
          Explore available subscription plans and their included features.
        </p>

        <button
          type="button"
          onClick={() => navigate("/my-plan")}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF456C] px-4 py-3 text-xs font-bold text-white transition hover:bg-[#E92E59]"
        >
          View subscription plans
          <ArrowRight size={15} />
        </button>
      </div>
    </Panel>
  );
}

// =====================================================
// STUDY RESOURCES
// =====================================================

function StudyResources({ navigate }) {
  return (
    <Panel className="p-4 sm:p-5">
      <PanelHeader
        icon={BookMarked}
        title="Study resources"
        subtitle="Explore learning material"
        action="View all"
        onClick={() => navigate("/study-resources")}
      />

      <div className="space-y-2">
        {resources.map((resource) => {
          const Icon = resource.icon;

          return (
            <button
              key={resource.title}
              type="button"
              onClick={() => navigate("/study-resources")}
              className="flex w-full items-center gap-3 rounded-xl border border-transparent p-2 text-left transition hover:border-[#ECECF1] hover:bg-[#FAF8FA] dark:hover:border-[#393440] dark:hover:bg-[#292530]"
            >
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: resource.bg,
                  color: resource.color,
                }}
              >
                <Icon size={19} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold">
                  {resource.title}
                </p>

                <p className="mt-1 truncate text-[10px] text-[#898394] dark:text-[#AAA5B4]">
                  {resource.subtitle}
                </p>
              </div>

              <ChevronRight size={16} className="shrink-0 text-[#96909F]" />
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => navigate("/study-resources")}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#F5F5F8] py-3 text-xs font-bold text-[#292331] transition hover:bg-[#ECECF1] dark:bg-[#292530] dark:text-white dark:hover:bg-[#393440]"
      >
        Explore all resources
        <ArrowRight size={15} />
      </button>
    </Panel>
  );
}

// =====================================================
// NEXT STEP
// =====================================================

function NextStep({ navigate }) {
  return (
    <section className="rounded-2xl border border-[#E8EAF0] bg-gradient-to-br from-white to-[#FFF4F6] p-4 dark:border-[#393440] dark:from-[#211e27] dark:to-[#30232D] sm:p-5">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF0F3] text-[#FF456C] dark:bg-[#38202B]">
          <Target size={21} />
        </div>

        <div>
          <h3 className="text-sm font-extrabold">Ready for a challenge?</h3>

          <p className="mt-1 text-xs leading-5 text-[#898394] dark:text-[#AAA5B4]">
            Explore mock tests and practise in an exam-style environment.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => navigate("/mock-tests")}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#292331] px-4 py-3 text-xs font-bold text-white transition hover:bg-[#413746] dark:bg-[#FF456C] dark:hover:bg-[#E92E59]"
      >
        <Play size={15} />
        Explore mock tests
      </button>
    </section>
  );
}

// =====================================================
// MAIN DASHBOARD
// =====================================================

export default function Dashboard() {
  const navigate = useNavigate();

  const [dashboardData, setDashboardData] = useState({
    profile: null,
    attempts: [],
    results: [],
    practiceHistory: [],
    mockHistory: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const responses = await Promise.allSettled([
        studentService.getProfile(),
        studentService.getAttempts(),
        studentService.getResults(1, 10),
        studentService.getPracticeHistory(1, 5),
        studentService.getMockHistory(1, 5),
      ]);

      const [
        profileResponse,
        attemptsResponse,
        resultsResponse,
        practiceResponse,
        mockResponse,
      ] = responses;

      if (profileResponse.status === "rejected") {
        throw profileResponse.reason;
      }

      const profileData = unwrap(profileResponse.value);

      console.log("STUDENT PROFILE API RESPONSE:", profileData);

      const attempts = getArray(
        attemptsResponse.status === "fulfilled"
          ? attemptsResponse.value
          : null,
        ["attempts"]
      );

      const results = getArray(
        resultsResponse.status === "fulfilled"
          ? resultsResponse.value
          : null,
        ["results"]
      );

      const practiceHistory = getArray(
        practiceResponse.status === "fulfilled"
          ? practiceResponse.value
          : null,
        ["items", "history", "attempts"]
      );

      const mockHistory = getArray(
        mockResponse.status === "fulfilled"
          ? mockResponse.value
          : null,
        ["items", "history", "attempts"]
      );

      setDashboardData({
        profile:
          profileData?.user ||
          profileData?.profile ||
          profileData,
        attempts,
        results,
        practiceHistory,
        mockHistory,
      });

      const failedModules = responses
        .slice(1)
        .filter((item) => item.status === "rejected");

      if (failedModules.length > 0) {
        console.warn(
          "Some dashboard APIs could not be loaded:",
          failedModules
        );
      }
    } catch (err) {
      console.error("Dashboard error:", err);

      setError(
        err?.message ||
          "Unable to load your dashboard. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const recentTests = useMemo(
    () =>
      buildRecentTests(
        dashboardData.results,
        dashboardData.practiceHistory,
        dashboardData.mockHistory
      ),
    [
      dashboardData.results,
      dashboardData.practiceHistory,
      dashboardData.mockHistory,
    ]
  );

  const studentName = getProfileName(dashboardData.profile);
  const studentEmail = dashboardData.profile?.email || "";

  if (loading) {
    return (
      <StudentLayout>
        <main className="mx-auto w-full max-w-[1800px]">
          <div className="mb-4 flex items-center gap-2 text-xs font-semibold text-[#898394]">
            <LoaderCircle size={16} className="animate-spin" />
            Loading your dashboard...
          </div>

          <DashboardSkeleton />
        </main>
      </StudentLayout>
    );
  }

  if (error && !dashboardData.profile) {
    return (
      <StudentLayout>
        <main className="mx-auto w-full max-w-[1800px]">
          <div className="flex min-h-[350px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#E8A5B5] bg-[#FFF7F8] p-6 text-center dark:border-[#61404B] dark:bg-[#30232D]">
            <AlertCircle size={32} className="text-[#FF456C]" />

            <h2 className="mt-4 text-lg font-extrabold">
              Unable to load dashboard
            </h2>

            <p className="mt-2 max-w-md text-sm text-[#777184] dark:text-[#B9B2C2]">
              {error}
            </p>

            <button
              type="button"
              onClick={loadDashboard}
              className="mt-5 flex items-center gap-2 rounded-xl bg-[#FF456C] px-5 py-3 text-sm font-bold text-white hover:bg-[#E92E59]"
            >
              <RefreshCw size={16} />
              Try again
            </button>
          </div>
        </main>
      </StudentLayout>
    );
  }

  return (
    <StudentLayout>
      <main className="mx-auto w-full max-w-[1800px] space-y-5 text-[#252333] dark:text-white">
        {/* PAGE HEADER */}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#898394] dark:text-[#AAA5B4]">
              Student portal
            </p>

            <h2 className="mt-1 text-xl font-extrabold">
              Dashboard overview
            </h2>
          </div>

          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E8EAF0] bg-white px-4 py-2.5 text-xs font-bold text-[#777184] transition hover:border-[#FF456C] hover:text-[#FF456C] dark:border-[#393440] dark:bg-[#211e27] dark:text-[#C1BBC8]"
          >
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>

        {/* WELCOME */}

        <HeroBanner
          name={studentName}
          email={studentEmail}
          navigate={navigate}
        />

        {/* OVERVIEW */}

        <OverviewCards
          attempts={dashboardData.attempts}
          results={dashboardData.results}
        />

        {error && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#F0C5CF] bg-[#FFF7F8] p-3 text-xs text-[#B83254] dark:border-[#61404B] dark:bg-[#30232D] dark:text-[#FF829B]">
            <span>{error}</span>

            <button
              type="button"
              onClick={loadDashboard}
              className="shrink-0 font-bold underline"
            >
              Retry
            </button>
          </div>
        )}

        {/* MAIN CONTENT */}

        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(290px,0.85fr)]">
          {/* LEFT COLUMN */}

          <div className="min-w-0 space-y-5">
            <PerformancePanel
              results={dashboardData.results}
              navigate={navigate}
            />

            <PracticeSection navigate={navigate} />

            <RecentActivity
              tests={recentTests}
              navigate={navigate}
            />
          </div>

          {/* RIGHT COLUMN */}

          <aside className="min-w-0 space-y-5">
            <StudentAffiliationCard
              profile={dashboardData.profile}
              navigate={navigate}
            />

            <LearningActivity
              attempts={dashboardData.attempts}
              results={dashboardData.results}
            />

            <PlanCard navigate={navigate} />

            <StudyResources navigate={navigate} />

            <NextStep navigate={navigate} />
          </aside>
        </div>

        {/* FOOTER */}

        <footer className="border-t border-[#ECECF1] pt-4 text-center text-[11px] text-[#AAA5B4] dark:border-[#393440]">
          Equilx IELTS · Prepare with purpose
        </footer>
      </main>
    </StudentLayout>
  );
}
