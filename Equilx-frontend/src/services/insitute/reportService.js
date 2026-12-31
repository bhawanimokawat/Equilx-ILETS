import api from "../../api/axiosInstance";

const reportService = {
  async getAnalytics(instituteId, period = "Last 6 Months") {
    const { data } = await api.get(`/institutes/${instituteId}/reports/analytics`, {
      params: { period },
    });
    return data.data;
  },
};

export default reportService;
