const { prisma } = require("../../../config/database");
const meetingProvider = require("./meeting-provider.service");

const ACTIVE_USER = { isActive: true, emailVerifiedAt: { not: null } };
const OPEN_STATUSES = ["SCHEDULED", "IN_PROGRESS"];

function serviceError(message, statusCode = 400, code = "SPEAKING_SESSION_ERROR") {
  return Object.assign(new Error(message), { statusCode, code });
}

async function assertTrainer({ instituteId, trainerUserId }) {
  const membership = await prisma.instituteMembership.findFirst({
    where: { instituteId, userId: trainerUserId, role: "TRAINER", status: "ACTIVE", institute: { status: "ACTIVE" }, user: ACTIVE_USER },
    select: { id: true },
  });
  if (!membership) throw serviceError("You do not have trainer access to this institute.", 403, "INSTITUTE_ACCESS_DENIED");
}

function mapSession(row) {
  return {
    id: row.id,
    instituteId: row.instituteId,
    trainerUserId: row.trainerUserId,
    studentId: row.studentUserId,
    student: row.student?.profile?.name || row.student?.email || "Unnamed Student",
    email: row.student?.email || "",
    batchId: row.batchId || "",
    batch: row.batch?.name || "—",
    scheduledAt: row.scheduledStart,
    scheduledEnd: row.scheduledEnd,
    duration: Math.round((row.scheduledEnd - row.scheduledStart) / 60000),
    type: row.type,
    provider: row.provider,
    providerMeetingId: row.providerMeetingId,
    meetingLink: row.meetingLink,
    status: row.status === "SCHEDULED" ? "Upcoming" : row.status === "IN_PROGRESS" ? "In Progress" : row.status === "COMPLETED" ? "Completed" : row.status === "CANCELLED" ? "Cancelled" : "No Show",
    notes: row.notes || "",
    scores: {
      fluency: row.fluencyBand == null ? null : Number(row.fluencyBand),
      vocabulary: row.vocabularyBand == null ? null : Number(row.vocabularyBand),
      grammar: row.grammarBand == null ? null : Number(row.grammarBand),
      pronunciation: row.pronunciationBand == null ? null : Number(row.pronunciationBand),
    },
    overallBand: row.overallBand == null ? null : Number(row.overallBand),
    feedback: row.feedback || "",
    createdAt: row.createdAt,
  };
}

const sessionInclude = {
  student: { select: { email: true, profile: { select: { name: true } } } },
  batch: { select: { id: true, name: true } },
};

async function listSessions({ instituteId, trainerUserId, page = 1, limit = 100 }) {
  await assertTrainer({ instituteId, trainerUserId });
  const where = { instituteId, trainerUserId };
  const [items, total] = await prisma.$transaction([
    prisma.speakingSession.findMany({ where, skip: (page - 1) * limit, take: limit, orderBy: [{ scheduledStart: "asc" }, { id: "asc" }], include: sessionInclude }),
    prisma.speakingSession.count({ where }),
  ]);
  return { sessions: items.map(mapSession), pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

async function listConnections({ instituteId, trainerUserId }) {
  await assertTrainer({ instituteId, trainerUserId });
  const rows = await prisma.trainerMeetingConnection.findMany({
    where: { instituteId, trainerUserId },
    select: { provider: true, providerEmail: true, updatedAt: true },
  });
  const byProvider = new Map(rows.map((row) => [row.provider, row]));
  return ["GOOGLE_MEET", "ZOOM"].map((provider) => {
    let configured = true;
    try { meetingProvider.providerConfig(provider); } catch (error) {
      if (error.code === "MEETING_PROVIDER_NOT_CONFIGURED") configured = false;
      else throw error;
    }
    const row = byProvider.get(provider);
    return { provider, configured, connected: Boolean(row), email: row?.providerEmail || null, connectedAt: row?.updatedAt || null };
  });
}

async function getStudentForTrainer({ instituteId, trainerUserId, studentId, batchId }) {
  const student = await prisma.instituteMembership.findFirst({
    where: {
      instituteId,
      userId: studentId,
      role: "INSTITUTE_STUDENT",
      status: "ACTIVE",
      user: {
        ...ACTIVE_USER,
        OR: [
          { batchMemberships: { some: { batch: { instituteId, trainerId: trainerUserId, ...(batchId ? { id: batchId } : {}) } } } },
          { studentAssignments: { some: { instituteId, trainerUserId, status: "ACTIVE", revokedAt: null } } },
        ],
      },
    },
    select: {
      userId: true,
      user: { select: { email: true, profile: { select: { name: true } }, batchMemberships: { where: { batch: { instituteId, trainerId: trainerUserId, ...(batchId ? { id: batchId } : {}) } }, select: { batch: { select: { id: true, name: true } } } } } },
    },
  });
  if (!student) throw serviceError("Choose a student assigned to you in this institute.", 403, "STUDENT_NOT_ASSIGNED_TO_TRAINER");
  if (!student.user.email) throw serviceError("The student needs a verified email to receive a meeting invitation.", 400, "STUDENT_EMAIL_REQUIRED");
  if (batchId && !student.user.batchMemberships.length) throw serviceError("That student is not a member of the selected batch.", 400, "STUDENT_NOT_IN_BATCH");
  return student;
}

async function assertNoScheduleConflict({ instituteId, trainerUserId, studentUserId, start, end, excludeId }) {
  const conflict = await prisma.speakingSession.findFirst({
    where: {
      instituteId,
      status: { in: OPEN_STATUSES },
      ...(excludeId ? { id: { not: excludeId } } : {}),
      scheduledStart: { lt: end },
      scheduledEnd: { gt: start },
      OR: [{ trainerUserId }, { studentUserId }],
    },
    select: { id: true },
  });
  if (conflict) throw serviceError("This time overlaps another scheduled session for you or the student.", 409, "SPEAKING_SESSION_TIME_CONFLICT");
}

function makeDates({ scheduledAt, duration }) {
  const start = new Date(scheduledAt);
  if (Number.isNaN(start.getTime()) || start <= new Date()) throw serviceError("Choose a future session date and time.", 400, "INVALID_SESSION_START");
  if (!Number.isInteger(duration) || duration < 5 || duration > 180) throw serviceError("Session duration must be between 5 and 180 minutes.", 400, "INVALID_SESSION_DURATION");
  return { start, end: new Date(start.getTime() + duration * 60000) };
}

async function createSession({ instituteId, trainerUserId, data }) {
  await assertTrainer({ instituteId, trainerUserId });
  const provider = meetingProvider.providerName(data.provider);
  const student = await getStudentForTrainer({ instituteId, trainerUserId, studentId: data.studentId, batchId: data.batchId });
  const { start, end } = makeDates(data);
  await assertNoScheduleConflict({ instituteId, trainerUserId, studentUserId: data.studentId, start, end });
  const connection = await meetingProvider.getConnection({ instituteId, trainerUserId, provider });
  const draft = { provider, scheduledStart: start, scheduledEnd: end, notes: data.notes || "" };
  const meeting = await meetingProvider.createMeeting({ connection, session: draft, studentEmail: student.user.email, studentName: student.user.profile?.name || student.user.email });
  try {
    const row = await prisma.speakingSession.create({
      data: {
        instituteId,
        trainerUserId,
        studentUserId: data.studentId,
        batchId: student.user.batchMemberships[0]?.batch.id || null,
        provider,
        providerMeetingId: meeting.providerMeetingId,
        meetingLink: meeting.meetingLink,
        type: data.type,
        scheduledStart: start,
        scheduledEnd: end,
        notes: data.notes || null,
      },
      include: sessionInclude,
    });
    return mapSession(row);
  } catch (error) {
    try { await meetingProvider.deleteMeeting(connection, { ...draft, ...meeting }); } catch { /* preserve the original database error */ }
    throw error;
  }
}

async function updateSession({ instituteId, trainerUserId, sessionId, data }) {
  await assertTrainer({ instituteId, trainerUserId });
  const existing = await prisma.speakingSession.findFirst({ where: { id: sessionId, instituteId, trainerUserId }, include: sessionInclude });
  if (!existing) throw serviceError("Speaking session not found.", 404, "SPEAKING_SESSION_NOT_FOUND");
  if (existing.status !== "SCHEDULED") throw serviceError("Only upcoming sessions can be rescheduled.", 409, "SESSION_NOT_RESCHEDULABLE");
  if (data.provider !== existing.provider) throw serviceError("Change the provider by cancelling this booking and creating a new one.", 409, "SESSION_PROVIDER_IMMUTABLE");
  const student = await getStudentForTrainer({ instituteId, trainerUserId, studentId: data.studentId, batchId: data.batchId });
  const { start, end } = makeDates(data);
  await assertNoScheduleConflict({ instituteId, trainerUserId, studentUserId: data.studentId, start, end, excludeId: sessionId });
  const connection = await meetingProvider.getConnection({ instituteId, trainerUserId, provider: existing.provider });
  const update = { ...existing, scheduledStart: start, scheduledEnd: end, notes: data.notes || "" };
  await meetingProvider.updateMeeting({ connection, session: update, studentName: student.user.profile?.name || student.user.email });
  const row = await prisma.speakingSession.update({ where: { id: sessionId }, data: { studentUserId: data.studentId, batchId: student.user.batchMemberships[0]?.batch.id || null, scheduledStart: start, scheduledEnd: end, type: data.type, notes: data.notes || null }, include: sessionInclude });
  return mapSession(row);
}

async function cancelSession({ instituteId, trainerUserId, sessionId }) {
  await assertTrainer({ instituteId, trainerUserId });
  const existing = await prisma.speakingSession.findFirst({ where: { id: sessionId, instituteId, trainerUserId }, include: sessionInclude });
  if (!existing) throw serviceError("Speaking session not found.", 404, "SPEAKING_SESSION_NOT_FOUND");
  if (existing.status === "COMPLETED") throw serviceError("Completed sessions cannot be cancelled.", 409, "SESSION_ALREADY_COMPLETED");
  if (existing.status === "CANCELLED") return mapSession(existing);
  if (existing.provider) {
    const connection = await meetingProvider.getConnection({ instituteId, trainerUserId, provider: existing.provider });
    await meetingProvider.deleteMeeting(connection, existing);
  }
  const row = await prisma.speakingSession.update({ where: { id: sessionId }, data: { status: "CANCELLED" }, include: sessionInclude });
  return mapSession(row);
}

async function saveScore({ instituteId, trainerUserId, sessionId, data }) {
  await assertTrainer({ instituteId, trainerUserId });
  const existing = await prisma.speakingSession.findFirst({ where: { id: sessionId, instituteId, trainerUserId }, select: { id: true, status: true } });
  if (!existing) throw serviceError("Speaking session not found.", 404, "SPEAKING_SESSION_NOT_FOUND");
  if (existing.status === "CANCELLED") throw serviceError("Cancelled sessions cannot be graded.", 409, "SESSION_CANCELLED");
  const scores = data.scores;
  for (const score of Object.values(scores)) {
    if (!Number.isFinite(score) || score < 0 || score > 9 || score * 2 % 1 !== 0) throw serviceError("Speaking bands must be valid half-band scores between 0 and 9.", 400, "INVALID_SPEAKING_BAND");
  }
  const overallBand = Math.round((Object.values(scores).reduce((sum, value) => sum + value, 0) / 4) * 2) / 2;
  const row = await prisma.speakingSession.update({
    where: { id: sessionId },
    data: { fluencyBand: scores.fluency, vocabularyBand: scores.vocabulary, grammarBand: scores.grammar, pronunciationBand: scores.pronunciation, overallBand, feedback: data.feedback || null, status: "COMPLETED", endedAt: new Date() },
    include: sessionInclude,
  });
  return mapSession(row);
}

async function disconnectProvider({ instituteId, trainerUserId, provider }) {
  await assertTrainer({ instituteId, trainerUserId });
  const normalizedProvider = meetingProvider.providerName(provider);
  const upcoming = await prisma.speakingSession.count({
    where: { instituteId, trainerUserId, provider: normalizedProvider, status: { in: OPEN_STATUSES } },
  });
  if (upcoming) throw serviceError("Cancel or complete your upcoming sessions before disconnecting this account.", 409, "PROVIDER_HAS_UPCOMING_SESSIONS");
  await prisma.trainerMeetingConnection.deleteMany({ where: { instituteId, trainerUserId, provider: normalizedProvider } });
}

module.exports = {
  assertTrainer,
  listSessions,
  listConnections,
  getStudentForTrainer,
  createSession,
  updateSession,
  cancelSession,
  saveScore,
  disconnectProvider,
  serviceError,
};
