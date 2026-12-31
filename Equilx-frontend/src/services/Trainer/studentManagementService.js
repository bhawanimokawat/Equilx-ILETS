import api from "../../api/axiosInstance";

function batchMembersPath(instituteId, batchId) {
  return `/${encodeURIComponent(instituteId)}/batches/${encodeURIComponent(batchId)}/members`;
}

const studentManagementService = {
  async listStudents(instituteId, params, { signal } = {}) {
    const { data: response } = await api.get(
      `/institutes/${encodeURIComponent(instituteId)}/trainer/students`,
      { params, signal }
    );
    return response.data;
  },

  async addExistingStudent(instituteId, batchId, userId) {
    const { data: response } = await api.post(batchMembersPath(instituteId, batchId), {
      userIds: [userId],
    });
    return response.data;
  },

  async removeStudentFromBatch(instituteId, batchId, userId) {
    const { data: response } = await api.delete(
      `${batchMembersPath(instituteId, batchId)}/${encodeURIComponent(userId)}`
    );
    return response.data;
  },
};

export default studentManagementService;
