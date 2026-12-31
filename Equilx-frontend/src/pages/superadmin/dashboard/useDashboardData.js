import { useEffect, useState } from "react";
import { Users, Building2, CreditCard, IndianRupee, BrainCircuit, ShieldCheck, BookOpen, CircleDollarSign } from "lucide-react";
import dashboardService from "../../../services/super-admin/super-admin-dashboard";
import { formatNumber, formatCurrency } from "./formatters.js";
export function useDashboardData() {
  const [days, setDays] = useState(30);

  const [refreshVersion, setRefreshVersion] =
    useState(0);

  const [snapshot, setSnapshot] =
    useState(null);

  const requestKey = `${days}:${refreshVersion}`;

  const loading =
    snapshot?.requestKey !== requestKey;

  const data = loading
    ? null
    : snapshot?.data;

  const errors = loading
    ? {}
    : snapshot?.errors || {};

  // ==================================================
  // FETCH REAL DASHBOARD DATA
  // ==================================================

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      try {
        const result =
          await dashboardService.getDashboardData({
            days,
          });

        if (!cancelled) {
          setSnapshot({
            requestKey,
            data: result,
            errors: result?.errors || {},
          });
        }
      } catch (error) {
        if (!cancelled) {
          setSnapshot({
            requestKey,
            data: null,
            errors: {
              dashboard:
                error?.message ||
                "Unable to load dashboard data.",
            },
          });
        }
      }
    }

    loadDashboard();

    return () => {
      cancelled = true;
    };
  }, [days, requestKey]);

  // ==================================================
  // REFRESH DASHBOARD
  // ==================================================

  const handleRefresh = () => {
    setRefreshVersion(
      (previous) => previous + 1
    );
  };

  // ==================================================
  // MONTHLY REVENUE
  // ==================================================

  const monthlyRevenue = Array.isArray(
    data?.monthlyRevenue
  )
    ? data.monthlyRevenue
    : null;

  function formatMonthlyRevenue(values) {
    if (!Array.isArray(values)) return "—";

    if (values.length === 0) {
      return formatCurrency(0, "INR");
    }

    return values
      .map((item) =>
        formatCurrency(
          item.amount,
          item.currency
        )
      )
      .join(" / ");
  }

  // ==================================================
  // MAIN PLATFORM STATISTICS
  // ==================================================

  const platformStats = [
    {
      title: "Total Users",

      value: data?.totalUsers ?? null,

      subtitle: "All-time users",

      icon: Users,

      color: "blue",

      error:
        data?.totalUsers == null
          ? errors.totalUsers
          : null,
    },

    {
      title: "Total Institutes",

      value: data?.totalInstitutes ?? null,

      subtitle: "All-time institutes",

      icon: Building2,

      color: "purple",

      error:
        data?.totalInstitutes == null
          ? errors.totalInstitutes
          : null,
    },

    {
      title: "Active Subscriptions",

      value: data?.activeSubscriptions ?? null,

      subtitle: "Platform-wide count",

      icon: CreditCard,

      color: "pink",

      error: errors.summary,
    },

    {
      title: "Monthly Revenue",

      value: monthlyRevenue,

      subtitle: "Gross collections · Including GST",

      icon: IndianRupee,

      color: "green",

      format: formatMonthlyRevenue,

      error: errors.summary,
    },
  ];

  // ==================================================
  // ADDITIONAL OVERVIEW STATISTICS
  // ==================================================

  const additionalStats = [
    {
      title: "Cambridge Content",

      value:
        data?.totalBooks != null
          ? `${formatNumber(
              data.totalBooks
            )} Books`
          : "—",

      subtitle:
        errors.cambridgeStatistics &&
        data?.totalBooks == null
          ? "Request failed"
          : "Available CMS books",

      icon: BookOpen,

      color: "blue",
    },

    {
      title: "AI Evaluation",

      value: formatNumber(
        data?.aiSummary?.totalRequests
      ),

      subtitle: errors.aiSummary
        ? "Request failed"
        : "Recorded AI usage requests",

      icon: BrainCircuit,

      color: "purple",
    },

    {
      title: "Security Events",

      value: formatNumber(
        data?.securitySummary?.totalEvents
      ),

      subtitle: errors.security
        ? "Request failed"
        : "All-time security events",

      icon: ShieldCheck,

      color: "green",
    },

    {
      title: "Pending Reviews",

      value: formatNumber(
        data?.totalPendingReviews
      ),

      subtitle: errors.reviews
        ? "Request failed"
        : "Awaiting review",

      icon: CircleDollarSign,

      color: "pink",
    },
  ];

  // ==================================================
  // DASHBOARD STATUS
  // ==================================================

  const hasErrors =
    Object.keys(errors).length > 0;

  const dashboardStatus = loading
    ? "loading"
    : !data || data.allRequestsFailed
      ? "error"
      : hasErrors
        ? "warning"
        : "success";

  const dashboardStatusLabel = loading
    ? "Fetching data"
    : !data || data.allRequestsFailed
      ? "Requests failed"
      : hasErrors
        ? "Some API errors"
        : "Live API data";

  return {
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
  };
}
