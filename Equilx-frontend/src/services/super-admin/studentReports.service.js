import api from "../../api/axiosInstance";

const studentReportsService = {
  async getReports({
    page = 1,
    limit = 20,
    search = "",
    status = "ALL",
    signal,
  } = {}) {
    const response = await api.get(
      "/admin/student-reports",
      {
        params: {
          page,
          limit,
          status,
          ...(search.trim()
            ? { search: search.trim() }
            : {}),
        },
        signal,
      }
    );

    return response.data.data;
  },

  async getReportDetails(studentId, signal) {
    const response = await api.get(
      "/admin/student-reports/" +
        encodeURIComponent(studentId),
      { signal }
    );

    return response.data.data;
  },
};

export default studentReportsService;
