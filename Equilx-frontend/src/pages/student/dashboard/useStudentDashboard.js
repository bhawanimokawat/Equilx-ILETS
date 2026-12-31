import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import studentService from "../../../services/student/studentService";
import { unwrap, getArray, getProfileName, buildRecentTests } from "./utils.js";

export function useStudentDashboard() {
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
        profile: profileData?.user || profileData?.profile || profileData,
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

  return {
    navigate,
    dashboardData,
    loading,
    error,
    loadDashboard,
    recentTests,
    studentName,
    studentEmail
  };
}
