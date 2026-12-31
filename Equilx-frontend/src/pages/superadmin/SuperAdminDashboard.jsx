import { Users, Building2, Clock, RefreshCw } from "lucide-react";
import Sidebar from "./Sidebar.jsx";
import Navbar from "./Navbar.jsx";
import { headingClass, mutedClass } from "./dashboard/styles.js";
import { formatNumber, formatDateTime } from "./dashboard/formatters.js";
import { StatusLabel, DataStatus, Panel } from "./dashboard/SharedUI.jsx";
import { StatCard, OverviewCard } from "./dashboard/MetricCards.jsx";
import { GrowthChart } from "./dashboard/GrowthChart.jsx";
import { RevenueDistribution } from "./dashboard/RevenueDistribution.jsx";
import { AIUsagePanel } from "./dashboard/AIUsagePanel.jsx";
import { SystemHealthPanel } from "./dashboard/SystemHealthPanel.jsx";
import { ActivityPanel } from "./dashboard/ActivityPanel.jsx";
import { ResourceMonitoringPanel } from "./dashboard/ResourceMonitoringPanel.jsx";
import { BackgroundJobsPanel } from "./dashboard/BackgroundJobsPanel.jsx";
import { SecurityEventsPanel } from "./dashboard/SecurityEventsPanel.jsx";
import { PendingReviewsPanel } from "./dashboard/PendingReviewsPanel.jsx";
import { CambridgeStatisticsPanel } from "./dashboard/CambridgeStatisticsPanel.jsx";
import { RetentionSummaryPanel } from "./dashboard/RetentionSummaryPanel.jsx";
import { CouponSummaryPanel } from "./dashboard/CouponSummaryPanel.jsx";
import { DashboardErrors } from "./dashboard/DashboardErrors.jsx";
import { useDashboardData } from "./dashboard/useDashboardData.js";

// ==================================================
// SUPER ADMIN DASHBOARD
// ==================================================

export default function SuperAdminDashboard() {
  const {
    days,
    setDays,
    loading,
    data,
    errors,
    handleRefresh,
    platformStats,
    additionalStats,
    dashboardStatus,
    dashboardStatusLabel
  } = useDashboardData();

  // ==================================================
  // RENDER DASHBOARD
  // ==================================================

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F5F7FF] dark:bg-[#17151B]">
      {/* ========================================= */}
      {/* SIDEBAR */}
      {/* ========================================= */}

      <Sidebar />

      {/* ========================================= */}
      {/* MAIN LAYOUT */}
      {/* ========================================= */}

      <div className="flex min-h-screen min-w-0 flex-col lg:ml-[260px]">
        <Navbar />

        <main
          aria-busy={loading}
          className="min-w-0 flex-1 space-y-5 overflow-x-hidden p-4 sm:p-5 lg:p-6"
        >
          {/* ========================================= */}
          {/* PAGE HEADING */}
          {/* ========================================= */}

          <section className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div
                className={`mb-2 flex items-center gap-2 text-xs ${mutedClass}`}
              >
                <span>Super Admin</span>

                <span>›</span>

                <span className={headingClass}>
                  Dashboard
                </span>
              </div>

              <h1
                className={`text-2xl font-extrabold tracking-tight sm:text-3xl ${headingClass}`}
              >
                Platform{" "}
                <span className="text-[#FF2454]">
                  Overview
                </span>
              </h1>

              <p
                className={`mt-2 text-sm leading-6 ${mutedClass}`}
              >
                Complete overview of your Equilx
                IELTS platform.
              </p>
            </div>

            {/* DATE FILTER AND REFRESH */}

            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
              <label className="flex max-w-full flex-1 items-center gap-2 rounded-xl border border-[#E4EAF8] bg-white px-3 py-2.5 text-xs font-semibold text-[#506995] shadow-sm transition-all duration-300 hover:border-rose-200 hover:shadow-[0_4px_16px_rgba(255,36,84,0.10)] dark:border-[#3B3441] dark:bg-[#211E27] dark:text-[#B0A5BD] sm:flex-none">
                <Clock size={15} />

                <select
                  value={days}
                  onChange={(event) =>
                    setDays(
                      Number(event.target.value)
                    )
                  }
                  aria-label="AI analytics date range"
                  title="AI analytics date range"
                  className="min-w-0 max-w-[145px] bg-transparent outline-none dark:text-white"
                >
                  <option
                    value={7}
                    className="dark:bg-[#211E27]"
                  >
                    Last 7 days
                  </option>

                  <option
                    value={30}
                    className="dark:bg-[#211E27]"
                  >
                    Last 30 days
                  </option>

                  <option
                    value={90}
                    className="dark:bg-[#211E27]"
                  >
                    Last 90 days
                  </option>

                  <option
                    value={365}
                    className="dark:bg-[#211E27]"
                  >
                    Last 12 months
                  </option>
                </select>
              </label>

              <button
                type="button"
                onClick={handleRefresh}
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF2454] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#E51C49] hover:shadow-[0_6px_20px_rgba(255,36,84,0.25)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <RefreshCw
                  size={15}
                  className={
                    loading
                      ? "animate-spin"
                      : ""
                  }
                />

                <span>
                  {loading
                    ? "Loading..."
                    : "Refresh"}
                </span>
              </button>
            </div>
          </section>

          {/* ========================================= */}
          {/* DASHBOARD STATUS */}
          {/* ========================================= */}

          <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E9EEFA] bg-white px-4 py-3 dark:border-[#3B3441] dark:bg-[#211E27]">
            <div className="flex flex-wrap items-center gap-3">
              <StatusLabel
                status={dashboardStatus}
              >
                {dashboardStatusLabel}
              </StatusLabel>

              <span
                className={`text-[11px] ${mutedClass}`}
              >
                Connected to real backend APIs.
              </span>
            </div>

            <span
              className={`flex items-center gap-1.5 text-[10px] sm:text-xs ${mutedClass}`}
            >
              <Clock size={12} />

              {data?.fetchedAt
                ? `Fetched: ${formatDateTime(
                    data.fetchedAt
                  )}`
                : "Waiting for response"}
            </span>
          </section>

          {/* ========================================= */}
          {/* REQUEST ERRORS */}
          {/* ========================================= */}

          {!loading && (
            <DashboardErrors
              errors={errors}
              onRetry={handleRefresh}
            />
          )}

          {/* ========================================= */}
          {/* MAIN PLATFORM STATS */}
          {/* ========================================= */}

          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
            {platformStats.map((item) => (
              <StatCard
                key={item.title}
                item={item}
                loading={loading}
              />
            ))}
          </section>

          {/* ========================================= */}
          {/* SUBSCRIPTION BREAKDOWN */}
          {/* ========================================= */}

          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <OverviewCard
              title="Individual Subscriptions"
              value={formatNumber(
                data?.subscriptionBreakdown
                  ?.individual
              )}
              subtitle="Active individual subscriptions"
              icon={Users}
              color="blue"
              loading={loading}
            />

            <OverviewCard
              title="Institute Subscriptions"
              value={formatNumber(
                data?.subscriptionBreakdown
                  ?.institute
              )}
              subtitle="Active institute subscriptions"
              icon={Building2}
              color="purple"
              loading={loading}
            />
          </section>

          {/* ========================================= */}
          {/* PLATFORM GROWTH AND REVENUE */}
          {/* ========================================= */}

          <section className="grid grid-cols-1 gap-5 2xl:grid-cols-5">
            <Panel
              title="User & Institute Growth"
              subtitle="Historical platform growth trend"
              action={
                <DataStatus
                  loading={loading}
                  error={errors.growth}
                  available={Array.isArray(
                    data?.platformGrowth
                  )}
                />
              }
              className="2xl:col-span-3"
            >
              <GrowthChart
                growth={data?.platformGrowth}
                summary={data?.growthSummary}
                period={data?.growthPeriod}
                loading={loading}
                error={errors.growth}
              />
            </Panel>

            <Panel
              title="Revenue & Plan Distribution"
              subtitle="Subscription mix by plan"
              action={
                <DataStatus
                  loading={loading}
                  error={errors.revenue}
                  available={Boolean(
                    data?.revenueDistribution
                  )}
                />
              }
              className="2xl:col-span-2"
            >
              <RevenueDistribution
                revenue={data?.revenueDistribution}
                loading={loading}
                error={errors.revenue}
              />
            </Panel>
          </section>

          {/* ========================================= */}
          {/* AI USAGE, HEALTH & RECENT ACTIVITIES */}
          {/* ========================================= */}

          <section className="grid grid-cols-1 gap-5 xl:grid-cols-2 2xl:grid-cols-3">
            <AIUsagePanel
              data={data}
              days={days}
              loading={loading}
              errors={errors}
            />

            <SystemHealthPanel
              health={data?.systemHealth}
              loading={loading}
              error={errors.systemHealth}
            />

            <ActivityPanel
              activities={data?.recentActivities}
              loading={loading}
              error={errors.activities}
            />
          </section>

          {/* ========================================= */}
          {/* ADDITIONAL OVERVIEW CARDS */}
          {/* ========================================= */}

          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {additionalStats.map((item) => (
              <OverviewCard
                key={item.title}
                {...item}
                loading={loading}
              />
            ))}
          </section>

          {/* ========================================= */}
          {/* RESOURCE MONITORING & BACKGROUND JOBS */}
          {/* ========================================= */}

          <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <ResourceMonitoringPanel
              metrics={data?.resourceMetrics}
              loading={loading}
              error={errors.resourceMetrics}
            />

            <BackgroundJobsPanel
              jobs={data?.backgroundJobs}
              loading={loading}
              error={errors.backgroundJobs}
            />
          </section>

          {/* ========================================= */}
          {/* SECURITY EVENTS & PENDING REVIEWS */}
          {/* ========================================= */}

          <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <SecurityEventsPanel
              security={data?.securityEvents}
              loading={loading}
              error={errors.security}
            />

            <PendingReviewsPanel
              reviews={data?.pendingReviews}
              loading={loading}
              error={errors.reviews}
            />
          </section>

          {/* ========================================= */}
          {/* CAMBRIDGE CONTENT STATISTICS */}
          {/* ========================================= */}

          <section className="grid grid-cols-1 gap-5">
            <CambridgeStatisticsPanel
              statistics={data?.cambridgeStatistics}
              loading={loading}
              error={errors.cambridgeStatistics}
            />
          </section>

          {/* ========================================= */}
          {/* RETENTION & COUPONS */}
          {/* ========================================= */}

          <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <RetentionSummaryPanel
              retention={data?.retentionSummary}
              loading={loading}
              error={errors.retentionSummary}
            />

            <CouponSummaryPanel
              coupons={data?.couponSummary}
              loading={loading}
              error={errors.couponSummary}
            />
          </section>

          {/* ========================================= */}
          {/* FOOTER */}
          {/* ========================================= */}

          <footer
            className={`pb-2 pt-1 text-center text-xs ${mutedClass}`}
          >
            Equilx IELTS · Super Admin Portal
          </footer>
        </main>
      </div>
    </div>
  );
}