import React, {
  useEffect,
  useState,
} from "react";

import {
  GraduationCap,
  Search,
  RefreshCw,
  LoaderCircle,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  FileText,
  BookOpen,
  Building2,
  Users,
  Eye,
  Activity,
  CheckCircle2,
} from "lucide-react";

import Sidebar from "./Sidebar";
import Navbar from "./Navbar";

import studentReportsService from "../../services/super-admin/studentReports.service";

const card =
  "rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm transition-all duration-300 hover:shadow-[0_8px_30px_rgba(255,36,84,0.09)] dark:border-[#3B3441] dark:bg-[#211E27]";

const input =
  "w-full rounded-xl border border-[#DCE1EA] bg-white px-4 py-3 text-sm text-[#172033] outline-none focus:border-[#2454A6] dark:border-[#3B3441] dark:bg-[#19171E] dark:text-white dark:focus:border-[#FF2454]";

const button =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#DCE1EA] px-4 py-2.5 text-sm font-semibold text-[#344054] transition hover:border-[#FF2454]/40 hover:text-[#FF2454] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#3B3441] dark:text-gray-200";

const primary =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#10265F] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#19377F] dark:bg-[#FF2454] dark:hover:bg-[#E51E49]";

const heading =
  "text-lg font-bold text-[#172033] dark:text-white";

const muted =
  "text-sm text-gray-500 dark:text-gray-400";

const bandNames = [
  ["overall", "Overall"],
  ["listening", "Listening"],
  ["reading", "Reading"],
  ["writing", "Writing"],
  ["speaking", "Speaking"],
];

function number(value) {
  return value == null
    ? "?"
    : Number(value).toLocaleString("en-IN");
}

function band(value) {
  return value == null
    ? "?"
    : Number(value).toFixed(2);
}

function date(value) {
  if (!value) return "?";

  const parsed = new Date(value);

  return Number.isNaN(parsed.getTime())
    ? "?"
    : parsed.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

function label(value) {
  return value
    ? String(value).replaceAll("_", " ")
    : "?";
}

function Status({ value }) {
  const positive = [
    "ACTIVE",
    "SUBMITTED",
    "AUTO_SUBMITTED",
    "AVAILABLE",
  ].includes(value);

  return (
    <span className={
      "inline-flex rounded-full px-3 py-1 text-xs font-semibold " +
      (positive
        ? "bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-400"
        : "bg-gray-100 text-gray-600 dark:bg-[#302B36] dark:text-gray-300")
    }>
      {label(value)}
    </span>
  );
}

function Loading() {
  return (
    <div className={card + " flex min-h-64 flex-col items-center justify-center gap-3"}>
      <LoaderCircle
        size={30}
        className="animate-spin text-[#10265F] dark:text-[#FF2454]"
      />
      <p className={muted}>Loading student reports...</p>
    </div>
  );
}

function Empty({ message }) {
  return (
    <div className="flex min-h-40 flex-col items-center justify-center gap-3 p-6 text-center">
      <FileText size={30} className="text-gray-400" />
      <p className={muted}>{message}</p>
    </div>
  );
}

function ErrorMessage({ message, onRetry }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-900/10 dark:text-red-400">
      <AlertCircle size={20} />
      <span className="flex-1">{message}</span>

      <button
        type="button"
        onClick={onRetry}
        className={button}
      >
        Retry
      </button>
    </div>
  );
}

function Metric({ title, value, icon: Icon }) {
  return (
    <div className={card}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className={muted}>{title}</p>

        {Icon && (
          <Icon
            size={21}
            className="text-[#10265F] dark:text-[#FF2454]"
          />
        )}
      </div>

      <p className="text-2xl font-bold text-[#172033] dark:text-white">
        {value}
      </p>
    </div>
  );
}

function StudentIdentity({ student }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      {student.avatarUrl ? (
        <img
          src={student.avatarUrl}
          alt=""
          className="h-11 w-11 shrink-0 rounded-full object-cover"
        />
      ) : (
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#10265F]/10 font-bold text-[#10265F] dark:bg-[#FF2454]/10 dark:text-[#FF2454]">
          {(student.name || student.email || "?")
            .charAt(0)
            .toUpperCase()}
        </div>
      )}

      <div className="min-w-0">
        <p className="font-semibold text-[#172033] dark:text-white">
          {student.name || "Unnamed student"}
        </p>

        <p className="break-all text-xs text-gray-500 dark:text-gray-400">
          {student.email}
        </p>
      </div>
    </div>
  );
}

function StudentDetail({ report }) {
  const student = report.student;
  const performance = student.performance;

  const metrics = [
    ["Total Attempts", performance.totalAttempts, Activity],
    ["Full Mock Tests", performance.fullMockAttempts, FileText],
    ["Practice Tests", performance.practiceAttempts, BookOpen],
    ["Submitted", performance.submittedAttempts, CheckCircle2],
    ["In Progress", performance.inProgressAttempts],
    ["Abandoned", performance.abandonedAttempts],
    ["Expired", performance.expiredAttempts],
    ["Practice Results", performance.practiceResultCount],
  ];

  return (
    <div className="space-y-6">

      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <StudentIdentity student={student} />

          <Status value={student.status} />
        </div>

        <div className="mt-5 grid gap-3 border-t border-gray-100 pt-4 dark:border-[#3B3441] sm:grid-cols-2">
          <p className={muted}>
            Registered: {date(student.createdAt)}
          </p>

          <p className={muted}>
            Reporting period: All time
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(([title, value, Icon]) => (
          <Metric
            key={title}
            title={title}
            value={number(value)}
            icon={Icon}
          />
        ))}
      </div>

      <div className={card}>
        <h2 className={heading}>
          Average IELTS Mock Test Bands
        </h2>

        <p className={muted + " mt-2"}>
          Recorded mock results: {number(performance.mockResultCount)}
          {" ? "}
          Overall band samples: {number(performance.overallBandSampleCount)}
        </p>

        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
          {bandNames.map(([key, title]) => (
            <div
              key={key}
              className="rounded-xl border border-gray-100 bg-[#F5F7FF] p-4 text-center transition hover:shadow-md dark:border-[#3B3441] dark:bg-[#19171E]"
            >
              <p className={muted}>{title}</p>

              <p className="mt-2 text-2xl font-bold text-[#10265F] dark:text-[#FF2454]">
                {band(performance.averageBands?.[key])}
              </p>
            </div>
          ))}
        </div>

        <p className="mt-4 text-xs text-gray-500 dark:text-gray-400">
          A dash means no band score has been recorded.
          Practice results are not included in mock band averages.
        </p>
      </div>

      <div className={card}>
        <div className="mb-4 flex items-center gap-2">
          <Building2 size={21} className="text-[#FF2454]" />
          <h2 className={heading}>Institute Memberships</h2>
        </div>

        {!report.memberships.length ? (
          <Empty message="No institute student memberships found." />
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-[#3B3441]">
            {report.memberships.map((membership) => (
              <div
                key={membership.id}
                className="flex flex-wrap items-center justify-between gap-3 py-4"
              >
                <div>
                  <p className="font-semibold text-[#172033] dark:text-white">
                    {membership.institute.name}
                  </p>

                  <p className={muted}>
                    Joined: {date(membership.joinedAt)}
                  </p>

                  <p className={muted}>
                    Institute: {label(membership.institute.status)}
                  </p>
                </div>

                <Status value={membership.status} />
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={card}>
        <h2 className={heading}>Recent Attempts</h2>

        <p className={muted + " mt-1"}>
          Latest {report.recentAttemptsLimit} attempts
        </p>

        {!report.recentAttempts.length ? (
          <Empty message="No test attempts recorded." />
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[950px] text-left text-sm">
              <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500 dark:border-[#3B3441] dark:bg-[#19171E]">
                <tr>
                  {[
                    "Test",
                    "Type",
                    "Status",
                    "Started",
                    "Submitted",
                    "Result",
                    "Bands",
                  ].map((title) => (
                    <th key={title} className="p-3">
                      {title}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100 dark:divide-[#3B3441]">
                {report.recentAttempts.map((attempt) => (
                  <tr
                    key={attempt.id}
                    className="transition hover:bg-rose-50/50 dark:hover:bg-[#302B36]"
                  >
                    <td className="p-3">
                      <p className="font-semibold text-[#172033] dark:text-white">
                        {attempt.test?.title || "Test unavailable"}
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        {attempt.test?.book?.title || "?"}
                        {" ? "}
                        {label(attempt.test?.category)}
                        {" ? v"}
                        {attempt.testVersion}
                      </p>
                    </td>

                    <td className={"p-3 " + muted}>
                      {label(attempt.usageType)}
                      <p className="mt-1 text-xs">
                        {label(attempt.source)}
                      </p>
                    </td>

                    <td className="p-3">
                      <Status value={attempt.status} />
                    </td>

                    <td className={"p-3 " + muted}>
                      {date(attempt.startedAt)}
                    </td>

                    <td className={"p-3 " + muted}>
                      {date(attempt.submittedAt)}
                    </td>

                    <td className="p-3">
                      <Status value={attempt.resultStatus} />
                      <p className="mt-1 text-xs text-gray-500">
                        {date(attempt.resultCompletedAt)}
                      </p>
                    </td>

                    <td className={"p-3 " + muted}>
                      {attempt.bands ? (
                        <div className="space-y-1">
                          {bandNames.map(([key, title]) => (
                            <p key={key} className="whitespace-nowrap text-xs">
                              {title}: {band(attempt.bands[key])}
                            </p>
                          ))}
                        </div>
                      ) : "?"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}

export default function SuperAdminStudentReports() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [list, setList] = useState(null);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [listRefresh, setListRefresh] = useState(0);

  const [selectedId, setSelectedId] = useState(null);
  const [report, setReport] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [detailRefresh, setDetailRefresh] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);

    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();

    setListLoading(true);
    setListError("");
    setList(null);

    studentReportsService
      .getReports({
        page,
        limit,
        search,
        status,
        signal: controller.signal,
      })
      .then((data) => {
        if (!controller.signal.aborted) {
          setList(data);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setListError(
            error.message || "Unable to load student reports."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setListLoading(false);
        }
      });

    return () => controller.abort();
  }, [page, limit, search, status, listRefresh]);

  useEffect(() => {
    if (!selectedId) return;

    const controller = new AbortController();

    setDetailLoading(true);
    setDetailError("");
    setReport(null);

    studentReportsService
      .getReportDetails(selectedId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setReport(data);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setDetailError(
            error.message || "Unable to load student details."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setDetailLoading(false);
        }
      });

    return () => controller.abort();
  }, [selectedId, detailRefresh]);

  function openReport(id) {
    setReport(null);
    setDetailError("");
    setDetailLoading(true);
    setSelectedId(id);
  }

  const pagination = list?.pagination;

  return (
    <div className="min-h-screen bg-[#F5F7FF] dark:bg-[#17151B]">
      <Sidebar />

      <div className="min-h-screen lg:ml-[260px]">
        <Navbar />

        <main className="p-4 sm:p-6 lg:p-8">

          <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="flex items-center gap-3 text-2xl font-bold text-[#172033] dark:text-white sm:text-3xl">
                <GraduationCap
                  size={29}
                  className="text-[#FF2454]"
                />
                Student Reports
              </h1>

              <p className={muted + " mt-2"}>
                View platform-wide student performance and test history.
              </p>
            </div>

            {selectedId ? (
              <button
                type="button"
                className={button}
                onClick={() => setSelectedId(null)}
              >
                <ArrowLeft size={17} />
                Back to Reports
              </button>
            ) : (
              <button
                type="button"
                className={button}
                disabled={listLoading}
                onClick={() => setListRefresh((value) => value + 1)}
              >
                <RefreshCw size={17} />
                Refresh
              </button>
            )}
          </div>

          {selectedId ? (

            detailLoading ? (
              <Loading />
            ) : detailError ? (
              <ErrorMessage
                message={detailError}
                onRetry={() => setDetailRefresh((value) => value + 1)}
              />
            ) : report ? (
              <StudentDetail report={report} />
            ) : null

          ) : (

            <div className="space-y-5">

              <div className={card}>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className={muted}>
                      Matching Student Accounts
                    </p>

                    <p className="mt-2 text-3xl font-bold text-[#172033] dark:text-white">
                      {number(pagination?.total)}
                    </p>
                  </div>

                  <Users
                    size={35}
                    className="text-[#FF2454]"
                  />
                </div>
              </div>

              <div className={card}>
                <div className="grid gap-4 md:grid-cols-[1fr_200px_150px]">

                  <div className="relative">
                    <Search
                      size={18}
                      className="absolute left-4 top-3.5 text-gray-400"
                    />

                    <input
                      aria-label="Search students"
                      value={searchInput}
                      maxLength={100}
                      onChange={(event) => setSearchInput(event.target.value)}
                      placeholder="Search by name, email or student ID"
                      className={input + " pl-11"}
                    />
                  </div>

                  <select
                    aria-label="Account status"
                    value={status}
                    onChange={(event) => {
                      setStatus(event.target.value);
                      setPage(1);
                    }}
                    className={input}
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>

                  <select
                    aria-label="Results per page"
                    value={limit}
                    onChange={(event) => {
                      setLimit(Number(event.target.value));
                      setPage(1);
                    }}
                    className={input}
                  >
                    <option value={10}>10 per page</option>
                    <option value={20}>20 per page</option>
                    <option value={50}>50 per page</option>
                  </select>

                </div>
              </div>

              {listLoading ? (

                <Loading />

              ) : listError ? (

                <ErrorMessage
                  message={listError}
                  onRetry={() => setListRefresh((value) => value + 1)}
                />

              ) : list && (

                <div className={card}>

                  {!list.items.length ? (

                    <Empty message="No students match the selected search and filters." />

                  ) : (

                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[1000px] text-left text-sm">
                        <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500 dark:border-[#3B3441] dark:bg-[#19171E]">
                          <tr>
                            {[
                              "Student",
                              "Status",
                              "Attempts",
                              "Mock",
                              "Practice",
                              "Submitted",
                              "Avg. Band",
                              "Action",
                            ].map((title) => (
                              <th key={title} className="p-4">
                                {title}
                              </th>
                            ))}
                          </tr>
                        </thead>

                        <tbody className="divide-y divide-gray-100 dark:divide-[#3B3441]">
                          {list.items.map((student) => {
                            const performance = student.performance;

                            return (
                              <tr
                                key={student.id}
                                className="transition hover:bg-rose-50/50 dark:hover:bg-[#302B36]"
                              >
                                <td className="p-4">
                                  <StudentIdentity student={student} />
                                </td>

                                <td className="p-4">
                                  <Status value={student.status} />
                                </td>

                                {[
                                  performance.totalAttempts,
                                  performance.fullMockAttempts,
                                  performance.practiceAttempts,
                                  performance.submittedAttempts,
                                ].map((value, index) => (
                                  <td
                                    key={index}
                                    className={"p-4 " + muted}
                                  >
                                    {number(value)}
                                  </td>
                                ))}

                                <td className="p-4 font-bold text-[#10265F] dark:text-[#FF2454]">
                                  {band(performance.averageBands?.overall)}
                                </td>

                                <td className="p-4">
                                  <button
                                    type="button"
                                    onClick={() => openReport(student.id)}
                                    className={primary}
                                  >
                                    <Eye size={16} />
                                    View Report
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                  )}

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-gray-100 pt-5 dark:border-[#3B3441]">
                    <div>
                      <p className={muted}>
                        Page {pagination.totalPages ? pagination.page : 0}
                        {" of "}
                        {pagination.totalPages}
                        {" ? "}
                        {pagination.total} students
                      </p>

                      <p className="mt-1 text-xs text-gray-400">
                        Generated: {date(list.generatedAt)}
                      </p>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        className={button}
                        disabled={page <= 1}
                        onClick={() => setPage((value) => value - 1)}
                      >
                        <ChevronLeft size={17} />
                        Previous
                      </button>

                      <button
                        type="button"
                        className={button}
                        disabled={page >= pagination.totalPages || page >= 10000}
                        onClick={() => setPage((value) => value + 1)}
                      >
                        Next
                        <ChevronRight size={17} />
                      </button>
                    </div>
                  </div>

                </div>
              )}

            </div>
          )}

        </main>
      </div>
    </div>
  );
}
