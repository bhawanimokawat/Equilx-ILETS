import api from "../../api/axiosInstance";

let activeInstituteId = "";

const enc = (value) => encodeURIComponent(String(value));

function setInstituteId(id) {
  activeInstituteId = id || "";
}

function institutePath(suffix = "") {
  if (!activeInstituteId) throw new Error("Active trainer institute is missing.");
  return `/institutes/${enc(activeInstituteId)}/speaking-sessions${suffix}`;
}

async function request(method, path, body) {
  const response = await api.request({ method, url: path, data: body });
  const json = response.data;
  if (json?.success === false) {
    throw new Error(json.message || json.error?.message || "Request failed.");
  }
  return json?.data ?? json;
}

function normalizeSession(item) {
  const scores = item.scores || {};
  return {
    ...item,
    id: String(item.id),
    studentId: String(item.studentId || item.studentUserId || ""),
    date: item.scheduledAt || item.scheduledStart || item.date || "",
    time: item.scheduledAt || item.scheduledStart
      ? new Date(item.scheduledAt || item.scheduledStart).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
      : item.time || "",
    duration: item.duration ?? item.durationMinutes ?? 15,
    status: item.status || "Upcoming",
    provider: item.provider || "",
    meetingLink: item.meetingLink || "",
    notes: item.notes || "",
    scores: {
      fluency: scores.fluency ?? null,
      vocabulary: scores.vocabulary ?? null,
      grammar: scores.grammar ?? null,
      pronunciation: scores.pronunciation ?? null,
    },
    overallBand: item.overallBand ?? null,
    feedback: item.feedback || "",
  };
}

async function getPaged(path, key) {
  const records = [];
  let page = 1;
  let totalPages = 1;
  let firstPage = null;
  do {
    const data = await request("GET", `${path}${path.includes("?") ? "&" : "?"}page=${page}&limit=100`);
    if (page === 1) firstPage = data;
    records.push(...(Array.isArray(data) ? data : data?.[key] || []));
    totalPages = Number(data?.pagination?.totalPages) || 1;
    page += 1;
  } while (page <= totalPages && page <= 100);
  return { records, firstPage, complete: page > totalPages };
}

const service = {
  setInstituteId,

  connected() {
    return true;
  },

  async listSessions() {
    const result = await getPaged(institutePath(), "sessions");
    return { sessions: result.records.map(normalizeSession), connected: true, complete: result.complete };
  },

  async getStudentsAndBatches() {
    const path = `/institutes/${enc(activeInstituteId)}/trainer/students`;
    if (!activeInstituteId) throw new Error("Active trainer institute is missing.");
    const result = await getPaged(path, "students");
    return {
      students: result.records.map((student) => ({ ...student, batches: Array.isArray(student.batches) ? student.batches : [] })),
      batches: Array.isArray(result.firstPage?.batches) ? result.firstPage.batches : [],
      errors: [],
      complete: result.complete,
    };
  },

  async listConnections() {
    return request("GET", `${institutePath()}/connections`);
  },

  async connect(provider) {
    const data = await request("POST", `${institutePath()}/connections/${enc(provider)}/authorize`, {});
    return data.authorizationUrl;
  },

  async disconnect(provider) {
    return request("DELETE", `${institutePath()}/connections/${enc(provider)}`);
  },

  async getSession(id) {
    const { sessions } = await this.listSessions();
    return sessions.find((session) => session.id === String(id)) || null;
  },

  async scheduleSession(payload) {
    return normalizeSession(await request("POST", institutePath(), payload));
  },

  async updateSession(id, payload) {
    return normalizeSession(await request("PATCH", `${institutePath()}/${enc(id)}`, payload));
  },

  async saveScore(id, payload) {
    return normalizeSession(await request("PATCH", `${institutePath()}/${enc(id)}/score`, payload));
  },

  async deleteSession(id) {
    return normalizeSession(await request("DELETE", `${institutePath()}/${enc(id)}`));
  },
};

export default service;
