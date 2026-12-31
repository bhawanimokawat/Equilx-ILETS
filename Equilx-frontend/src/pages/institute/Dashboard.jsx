import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  CircleCheck,
  ClipboardList,
  RefreshCw,
  UserRound,
  Users,
} from "lucide-react";
import useAuth from "../../context/useAuth";
import dashboardService from "../../services/insitute/dashboardService";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";

const numberFormat = new Intl.NumberFormat();
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

const iconStyles = {
  rose: "bg-rose-50 text-rose-500 dark:bg-rose-500/15 dark:text-rose-400",
  purple: "bg-purple-50 text-purple-600 dark:bg-purple-500/15 dark:text-purple-400",
  blue: "bg-blue-50 text-blue-500 dark:bg-blue-500/15 dark:text-blue-400",
  green: "bg-emerald-50 text-emerald-500 dark:bg-emerald-500/15 dark:text-emerald-400",
};

const tableHeading = "px-2 py-2 font-medium";
const tableCell = "px-2 py-3 text-slate-600 dark:text-[#B0A5BD]";
const tableRow = "border-b border-slate-100 last:border-0 dark:border-[#3B3441]";

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateFormat.format(date);
}

function studentName(student) {
  return student.user?.profile?.name || student.user?.email || "Student";
}

/* ---------- Skeleton helpers ---------- */

function Skeleton({ className = "" }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-md bg-slate-200 motion-safe:animate-pulse dark:bg-[#3B3441] ${className}`}
    />
  );
}

function TableSkeleton({ rows = 5, columns = 3 }) {
  return (
    <div role="status" aria-label="Loading" className="space-y-3">
      <Skeleton className="h-8 w-full" />
      {Array.from({ length: rows }).map((_, row) => (
        <div key={row} className="flex items-center gap-3">
          {Array.from({ length: columns }).map((__, col) => (
            <Skeleton key={col} className="h-4 flex-1" />
          ))}
        </div>
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  );
}

function ProgressSkeleton({ rows = 4 }) {
  return (
    <div role="status" aria-label="Loading" className="space-y-5">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="space-y-2">
          <div className="flex justify-between gap-3">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-20" />
          </div>
          <Skeleton className="h-3 w-1/2" />
          <Skeleton className="h-2 w-full rounded-full" />
        </div>
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  );
}

function ListSkeleton({ rows = 5 }) {
  return (
    <div role="status" aria-label="Loading" className="space-y-3">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-start gap-2.5">
          <Skeleton className="h-8 w-8 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-3 w-2/3" />
          </div>
          <Skeleton className="h-3 w-16" />
        </div>
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-11 w-28 rounded-xl" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <StatCard key={i} loading />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel title="Assignment Progress" className="xl:col-span-2">
          <ProgressSkeleton />
        </Panel>
        <Panel title="Recent Activity">
          <ListSkeleton />
        </Panel>
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel title="Recent Students">
          <TableSkeleton />
        </Panel>
        <Panel title="Recent Batches">
          <TableSkeleton />
        </Panel>
      </div>
    </div>
  );
}

/* ---------- Components ---------- */

function StatCard({ title, value, description, icon: Icon, color, loading = false }) {
  return (
    <section
      aria-busy={loading}
      className="min-w-0 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm dark:border-[#3B3441] dark:bg-[#211E27]"
    >
      <div className="flex items-start gap-3">
        {loading ? (
          <Skeleton className="h-12 w-12 shrink-0 rounded-2xl" />
        ) : (
          <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${iconStyles[color]}`}>
            <Icon size={24} aria-hidden="true" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-8 w-20" />
              <Skeleton className="h-3 w-36" />
            </div>
          ) : (
            <>
              <h2 className="text-sm font-semibold text-[#10265F] dark:text-white">{title}</h2>
              <p className="mt-1 text-3xl font-extrabold tracking-tight text-[#10265F] dark:text-white">
                {typeof value === "number" ? numberFormat.format(value) : value ?? "—"}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-[#B0A5BD]">{description}</p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function Panel({ title, to, children, className = "" }) {
  return (
    <section className={`min-w-0 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm dark:border-[#3B3441] dark:bg-[#211E27] ${className}`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-base font-bold text-[#10265F] dark:text-white">{title}</h2>
        {to && (
          <Link
            to={to}
            aria-label={`View all ${title.toLowerCase()}`}
            className="flex shrink-0 items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
          >
            View all <ArrowRight size={14} aria-hidden="true" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

function PanelContent({ section, emptyMessage, skeleton, children }) {
  if (!section) {
    return skeleton ?? (
      <p role="status" className="text-sm text-slate-500 dark:text-[#B0A5BD]">Loading…</p>
    );
  }

  if (section.error) {
    return <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{section.error}</p>;
  }

  if (section.data.recent.length === 0) {
    return <p className="text-sm text-slate-500 dark:text-[#B0A5BD]">{emptyMessage}</p>;
  }

  return children;
}

function RecentStudents({ section }) {
  return (
    <Panel title="Recent Students" to="/institute/students">
      <PanelContent
        section={section}
        emptyMessage="No student memberships yet."
        skeleton={<TableSkeleton />}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[300px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 dark:bg-[#19171E] dark:text-[#B0A5BD]">
              <tr>
                <th scope="col" className={tableHeading}>Name</th>
                <th scope="col" className={tableHeading}>Added</th>
                <th scope="col" className={tableHeading}>Status</th>
              </tr>
            </thead>
            <tbody>
              {section?.data?.recent.map((student) => {
                const active = student.status === "ACTIVE" && student.user?.isActive !== false;
                const status = student.status === "ACTIVE" && !active
                  ? "Inactive account"
                  : student.status.toLowerCase().replaceAll("_", " ");

                return (
                  <tr key={student.id} className={tableRow}>
                    <th scope="row" className="px-2 py-3 font-medium text-[#10265F] dark:text-white">
                      {studentName(student)}
                    </th>
                    <td className={`${tableCell} whitespace-nowrap`}>
                      {formatDate(student.joinedAt ?? student.createdAt)}
                    </td>
                    <td className={tableCell}>
                      <span className={`inline-block rounded-full px-2 py-1 font-medium capitalize ${active
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                        : "bg-slate-100 text-slate-600 dark:bg-[#3B3441] dark:text-[#B0A5BD]"
                      }`}>
                        {status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </PanelContent>
    </Panel>
  );
}

function RecentBatches({ section }) {
  return (
    <Panel title="Recent Batches" to="/institute/batches">
      <PanelContent
        section={section}
        emptyMessage="No batches yet."
        skeleton={<TableSkeleton />}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[300px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 dark:bg-[#19171E] dark:text-[#B0A5BD]">
              <tr>
                <th scope="col" className={tableHeading}>Batch</th>
                <th scope="col" className={tableHeading}>Trainer</th>
                <th scope="col" className={`${tableHeading} text-right`}>Members</th>
              </tr>
            </thead>
            <tbody>
              {section?.data?.recent.map((batch) => (
                <tr key={batch.id} className={tableRow}>
                  <th scope="row" className="px-2 py-3 font-medium">
                    <Link
                      to={`/institute/batches/${batch.id}`}
                      className="text-blue-600 hover:underline dark:text-blue-400"
                    >
                      {batch.name}
                    </Link>
                  </th>
                  <td className={`${tableCell} break-all`}>{batch.trainer?.email || "Unassigned"}</td>
                  <td className={`${tableCell} text-right`}>{numberFormat.format(batch._count.members)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PanelContent>
    </Panel>
  );
}

function AssignmentProgress({ section }) {
  const overview = section?.data;

  return (
    <Panel title="Assignment Progress" to="/institute/assignments" className="xl:col-span-2">
      <PanelContent
        section={section}
        emptyMessage="No published assignments yet."
        skeleton={<ProgressSkeleton />}
      >
        {overview && (
          <p className="mb-3 text-xs text-slate-500 dark:text-[#B0A5BD]">
            Showing {numberFormat.format(overview.recent.length)} of {numberFormat.format(overview.total)} published assignments
          </p>
        )}
        <ul className="space-y-4">
          {overview?.recent.map((assignment) => {
            const { data, error } = assignment.progress;
            return (
              <li key={assignment.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs">
                  <h3 className="font-semibold text-[#10265F] dark:text-white">{assignment.title}</h3>
                  <span className="text-slate-500 dark:text-[#B0A5BD]">
                    {assignment.dueAt ? `Due ${formatDate(assignment.dueAt)}` : "No due date"}
                  </span>
                </div>
                {error ? (
                  <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">Progress unavailable.</p>
                ) : (
                  <div className="mt-1.5">
                    <p className="text-xs text-slate-500 dark:text-[#B0A5BD]">
                      {numberFormat.format(data.completedStudents)} of {numberFormat.format(data.totalStudents)} students completed
                    </p>
                    <div
                      role="progressbar"
                      aria-label={`${assignment.title} completion`}
                      aria-valuenow={data.completionRate}
                      className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-[#3B3441]"
                    >
                      <div className="h-full rounded-full bg-emerald-500" style={{ width: `${data.completionRate}%` }} />
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </PanelContent>
    </Panel>
  );
}

function RecentActivity({ overview }) {
  const students = overview?.students.data?.recent ?? [];
  const batches = overview?.batches.data?.recent ?? [];
  const assignments = overview?.assignments.data?.recent ?? [];
  const partial = ["students", "batches", "assignments"].some((name) => overview?.[name].error);
  const activity = [
    ...students.map((student) => ({
      id: `student-${student.id}`,
      label: student.joinedAt ? "Student joined" : "Student membership added",
      detail: studentName(student),
      date: student.joinedAt ?? student.createdAt,
      icon: Users,
      color: "rose",
    })),
    ...batches.map((batch) => ({
      id: `batch-${batch.id}`,
      label: "Batch created",
      detail: batch.name,
      date: batch.createdAt,
      icon: BookOpen,
      color: "purple",
    })),
    ...assignments.map((assignment) => ({
      id: `assignment-${assignment.id}`,
      label: "Assignment published",
      detail: assignment.title,
      date: assignment.publishedAt,
      icon: ClipboardList,
      color: "green",
    })),
  ]
    .filter((item) => item.date)
    .sort((first, second) => Date.parse(second.date) - Date.parse(first.date))
    .slice(0, 5);

  const section = overview && (activity.length === 0 && partial
    ? { error: "Recent activity could not be loaded." }
    : { data: { recent: activity } });

  return (
    <Panel title="Recent Activity">
      <PanelContent
        section={section}
        emptyMessage="No recent activity yet."
        skeleton={<ListSkeleton />}
      >
        <ul className="space-y-3">
          {activity.map(({ id, label, detail, date, icon: Icon, color }) => (
            <li key={id} className="flex items-start gap-2.5">
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${iconStyles[color]}`}>
                <Icon size={16} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#10265F] dark:text-white">{label}</p>
                <p className="mt-0.5 break-words text-xs text-slate-500 dark:text-[#B0A5BD]">{detail}</p>
              </div>
              <time dateTime={date} className="shrink-0 text-[11px] text-slate-500 dark:text-[#B0A5BD]">
                {formatDate(date)}
              </time>
            </li>
          ))}
        </ul>
        {partial && <p className="mt-3 text-xs text-slate-500 dark:text-[#B0A5BD]">Some activity could not be loaded.</p>}
      </PanelContent>
    </Panel>
  );
}

function DashboardOverview({ instituteId }) {
  const [overview, setOverview] = useState(null);
  const [refreshCount, setRefreshCount] = useState(0);

  useEffect(() => {
    let ignore = false;

    dashboardService
      .getOverview(instituteId)
      .then((data) => {
        if (!ignore) setOverview(data);
      })
      .catch(() => {
        // Without this, a rejected request leaves the dashboard stuck on loading.
        if (ignore) return;
        const error = "Could not load dashboard data. Please click Refresh.";
        setOverview({
          students: { error },
          trainers: { error },
          batches: { error },
          assignments: { error },
        });
      });

    return () => {
      ignore = true;
    };
  }, [instituteId, refreshCount]);

  const loading = overview === null;
  const { students, trainers, batches, assignments } = overview ?? {};
  const completion = assignments?.data;
  const metricDescription = (section, description) =>
    section?.error || (loading ? "Loading…" : description);
  let completionDescription = "Across the published assignments shown below.";
  if (completion?.hasProgressError) {
    completionDescription = "Some assignment progress could not be loaded.";
  } else if (completion?.completionRate == null && completion?.recent.length) {
    completionDescription = "No students assigned to the assignments shown below.";
  } else if (completion?.recent.length === 0) {
    completionDescription = "No published assignments yet.";
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#10265F] dark:text-white">
            Institute <span className="text-[#FF2454]">Dashboard</span>
          </h1>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() => {
            setOverview(null);
            setRefreshCount((count) => count + 1);
          }}
          className="flex items-center gap-2 rounded-xl border border-slate-100 bg-white px-4 py-3 text-sm font-medium text-[#10265F] shadow-sm transition hover:border-pink-200 disabled:opacity-60 dark:border-[#3B3441] dark:bg-[#211E27] dark:text-white dark:hover:border-[#FF2454]"
        >
          <RefreshCw size={16} aria-hidden="true" className={loading ? "motion-safe:animate-spin" : ""} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        <StatCard
          loading={loading}
          title="Total Students"
          value={students?.data?.total}
          description={metricDescription(students, "Student memberships")}
          icon={Users}
          color="rose"
        />
        <StatCard
          loading={loading}
          title="Active Trainers"
          value={trainers?.data?.total}
          description={metricDescription(trainers, "Active trainer memberships")}
          icon={UserRound}
          color="blue"
        />
        <StatCard
          loading={loading}
          title="Total Batches"
          value={batches?.data?.total}
          description={metricDescription(batches, "Institute batches")}
          icon={BookOpen}
          color="purple"
        />
        <StatCard
          loading={loading}
          title="Recent Assignment Completion"
          value={completion?.completionRate == null ? null : `${completion.completionRate}%`}
          description={metricDescription(assignments, completionDescription)}
          icon={CircleCheck}
          color="green"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <AssignmentProgress section={assignments} />
        <RecentActivity overview={overview} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <RecentStudents section={students} />
        <RecentBatches section={batches} />
      </div>
    </>
  );
}

export default function Dashboard() {
  // `loading` is used if your auth context exposes it; it is simply undefined otherwise.
  const { user, loading: authLoading } = useAuth();
  const instituteId = user?.memberships?.find(
    ({ role, status }) => role === "INSTITUTE_ADMIN" && status === "ACTIVE"
  )?.instituteId;

  let content;
  if (instituteId) {
    content = <DashboardOverview key={`${user.id}:${instituteId}`} instituteId={instituteId} />;
  } else if (authLoading) {
    content = <DashboardSkeleton />;
  } else {
    content = (
      <Panel title="Institute Dashboard">
        <p role="alert" className="text-sm text-slate-600 dark:text-[#B0A5BD]">
          An active Institute Admin membership is required to view this dashboard.
        </p>
      </Panel>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F7FF] transition-colors duration-300 dark:bg-[#17151B]">
      <Sidebar />
      <div className="flex min-h-screen min-w-0 flex-col lg:ml-[260px]">
        <Navbar />
        <main className="min-w-0 flex-1 space-y-5 p-4 md:p-6">{content}</main>
      </div>
    </div>
  );
}