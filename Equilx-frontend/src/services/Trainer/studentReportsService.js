
import api from "../../api/axiosInstance";

async function request(path) {
  const { data: json } = await api.get(path);
  if (json?.success === false) {
    throw new Error(json.message || json.error?.message || "Request failed.");
  }
  return json?.data ?? json;
}

function getRows(data, key) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.[key])) return data[key];
  return [];
}

export function emptyStudentReport(studentId) {
  return {
    studentId,
    overall: null,
    listening: null,
    reading: null,
    writing: null,
    speaking: null,
    progress: null,
    active: null,
    history: [],
    attempts: [],
    writingFeedback: [],
    speakingFeedback: [],
    loaded: {
      scores: false,
      history: false,
      attempts: false,
      writingFeedback: false,
      speakingFeedback: false,
    },
  };
}

const service = {
  async getStudents(instituteId) {
    const id = instituteId;
    if (!id) throw new Error("Institute ID is missing.");
    const allStudents = [];
    const allBatches = new Map();
    let page = 1;
    let totalPages = 1;
    do {
      const data = await request(
        `/institutes/${encodeURIComponent(id)}/trainer/students?page=${page}&limit=100`
      );
      const students = getRows(data, "students");
      const batches = getRows(data, "batches");
      allStudents.push(...students.map((student) => ({
        ...student,
        name: student.name || student.email || "Unnamed Student",
        phone: student.phone || "",
        batches: Array.isArray(student.batches) ? student.batches : [],
      })));
      batches.forEach((batch) => allBatches.set(batch.id, batch));
      totalPages = Number(data?.pagination?.totalPages) || 1;
      page += 1;
    } while (page <= totalPages && page <= 100);

    return { students: allStudents, batches: [...allBatches.values()], complete: page > totalPages, errors: [] };
  },

  async getStudentReport(instituteId, studentId) {
    const id = instituteId;
    if (!id) throw new Error("Institute ID is missing.");
    const data = await request(
      `/institutes/${encodeURIComponent(id)}/reports/students/${encodeURIComponent(studentId)}`
    );
    return { ...emptyStudentReport(studentId), ...data, errors: [] };
  },
};

export default service;
