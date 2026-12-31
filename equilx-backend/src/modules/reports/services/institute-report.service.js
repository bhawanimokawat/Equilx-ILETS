const { prisma } = require("../../../config/database");

const PERIOD_DAYS = {
  "Last 30 Days": 30,
  "Last 3 Months": 90,
  "Last 6 Months": 180,
  "This Year": null,
};

function createServiceError(message, statusCode, code) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

function average(values) {
  return values.length
    ? values.reduce((total, value) => total + value, 0) / values.length
    : null;
}

function round(value, digits = 1) {
  return value == null ? null : Number(value.toFixed(digits));
}

function getPeriodStart(period) {
  if (!Object.hasOwn(PERIOD_DAYS, period)) {
    throw createServiceError("Invalid report period.", 400, "INVALID_REPORT_PERIOD");
  }
  if (period === "This Year") return new Date(new Date().getFullYear(), 0, 1);
  const start = new Date();
  start.setDate(start.getDate() - PERIOD_DAYS[period]);
  return start;
}

async function getAnalytics({ instituteId, userId, period = "Last 6 Months" }) {
  if (!instituteId) {
    throw createServiceError("Institute ID is required.", 400, "INSTITUTE_ID_REQUIRED");
  }

  const membership = await prisma.instituteMembership.findFirst({
    where: {
      instituteId,
      userId,
      role: "INSTITUTE_ADMIN",
      status: "ACTIVE",
      institute: { status: "ACTIVE" },
    },
    select: { id: true },
  });
  if (!membership) {
    throw createServiceError("You do not have permission to access this institute.", 403, "INSTITUTE_ACCESS_DENIED");
  }

  const startDate = getPeriodStart(period);
  const studentWhere = {
    instituteId,
    role: "INSTITUTE_STUDENT",
    status: "ACTIVE",
    user: { isActive: true, emailVerifiedAt: { not: null } },
  };

  const [studentMemberships, batches, trainers, scoreHistory] = await Promise.all([
    prisma.instituteMembership.findMany({
      where: studentWhere,
      select: {
        userId: true,
        user: {
          select: {
            profile: { select: { name: true } },
            attempts: {
              where: {
                status: { in: ["SUBMITTED", "AUTO_SUBMITTED"] },
                usageType: "FULL_MOCK",
                submittedAt: { gte: startDate },
                mockScore: { isNot: null },
              },
              orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
              select: { submittedAt: true, mockScore: { select: { overallBand: true } } },
            },
            assignmentTargets: {
              where: { assignment: { instituteId, status: "PUBLISHED", publishedAt: { gte: startDate } } },
              select: { status: true },
            },
            batchMemberships: {
              where: { batch: { instituteId } },
              select: {
                batch: {
                  select: {
                    id: true,
                    name: true,
                    trainerId: true,
                  },
                },
              },
            },
          },
        },
      },
    }),
    prisma.batch.findMany({
      where: { instituteId },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        trainerId: true,
        members: {
          where: { user: { isActive: true, emailVerifiedAt: { not: null }, memberships: { some: studentWhere } } },
          select: { userId: true, user: { select: { attempts: { where: { status: { in: ["SUBMITTED", "AUTO_SUBMITTED"] }, usageType: "FULL_MOCK", submittedAt: { gte: startDate }, mockScore: { isNot: null } }, orderBy: [{ submittedAt: "desc" }, { id: "desc" }], select: { mockScore: { select: { overallBand: true } } } } } } },
        },
        assignmentTargets: {
          where: { assignment: { status: "PUBLISHED", publishedAt: { gte: startDate }, instituteId } },
          select: { assignment: { select: { targets: { select: { status: true } } } } },
        },
      },
    }),
    prisma.instituteMembership.findMany({
      where: { instituteId, role: "TRAINER", status: "ACTIVE", user: { isActive: true, emailVerifiedAt: { not: null } } },
      select: { userId: true, user: { select: { profile: { select: { name: true } } } } },
    }),
    prisma.mockScore.findMany({
      where: { completedAt: { gte: startDate }, overallBand: { not: null }, user: { memberships: { some: studentWhere } } },
      orderBy: { completedAt: "asc" },
      select: { overallBand: true, completedAt: true },
    }),
  ]);

  const students = studentMemberships.map(({ userId, user }) => {
    const latestScore = user.attempts.find((attempt) => attempt.mockScore?.overallBand != null)?.mockScore?.overallBand;
    const targets = user.assignmentTargets;
    const assignmentCompletion = targets.length ? Math.round((targets.filter(({ status }) => ["COMPLETED", "EXCUSED"].includes(status)).length / targets.length) * 100) : 0;
    return {
      id: userId,
      name: user.profile?.name || "Unnamed student",
      batch: user.batchMemberships[0]?.batch.name || "Unassigned",
      band: latestScore == null ? null : Number(latestScore),
      attendance: null,
      assignments: assignmentCompletion,
      status: assignmentCompletion < 50 && targets.length > 0 ? "Needs Attention" : latestScore >= 7.5 ? "Excellent" : "On Track",
    };
  });

  const batchData = batches.map((batch) => {
    const bands = batch.members.flatMap(({ user }) => user.attempts.map(({ mockScore }) => Number(mockScore.overallBand)));
    const targets = batch.assignmentTargets.flatMap(({ assignment }) => assignment.targets);
    const completion = targets.length ? Math.round((targets.filter(({ status }) => ["COMPLETED", "EXCUSED"].includes(status)).length / targets.length) * 100) : 0;
    return {
      id: batch.id,
      name: batch.name,
      students: batch.members.length,
      band: round(average(bands)),
      completion,
      attendance: null,
    };
  });

  const trainerData = trainers.map((trainer) => {
    const trainerBatches = batches.filter(({ trainerId }) => trainerId === trainer.userId);
    const trainerStudents = studentMemberships.filter(({ user }) => user.batchMemberships.some(({ batch }) => batch.trainerId === trainer.userId));
    const trainerBatchIds = new Set(trainerBatches.map(({ id }) => id));
    const trainerTargets = batches
      .filter(({ id }) => trainerBatchIds.has(id))
      .flatMap(({ assignmentTargets: targets }) => targets.flatMap(({ assignment }) => assignment.targets));
    const completionTotal = trainerTargets.length;
    const completed = trainerTargets.filter(({ status }) => ["COMPLETED", "EXCUSED"].includes(status)).length;
    const bands = trainerStudents.flatMap(({ user }) => user.attempts.map(({ mockScore }) => Number(mockScore.overallBand)));
    const name = trainer.user.profile?.name || "Unnamed trainer";
    return {
      id: trainer.userId,
      name,
      initials: name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase(),
      students: trainerBatches.reduce((sum, batch) => sum + batch.members.length, 0),
      band: round(average(bands)),
      completion: completionTotal ? Math.round((completed / completionTotal) * 100) : 0,
      rating: null,
    };
  });

  const scoresByMonth = new Map();
  for (const score of scoreHistory) {
    const monthKey = `${score.completedAt.getFullYear()}-${String(score.completedAt.getMonth() + 1).padStart(2, "0")}`;
    const current = scoresByMonth.get(monthKey) || { month: score.completedAt.toLocaleString("en", { month: "short" }), scores: [] };
    current.scores.push(Number(score.overallBand));
    scoresByMonth.set(monthKey, current);
  }
  const monthlyData = [...scoresByMonth.values()].map(({ month, scores }) => ({ month, score: round(average(scores)), completion: 0 }));
  const studentBands = students.map(({ band }) => band).filter((band) => band != null);
  const allAssignmentTargets = studentMemberships.flatMap(({ user }) => user.assignmentTargets);
  const completionTotal = allAssignmentTargets.length;
  const completionDone = allAssignmentTargets.filter(({ status }) => ["COMPLETED", "EXCUSED"].includes(status)).length;
  const bestBatch = [...batchData].sort((a, b) => b.completion - a.completion)[0] || null;
  const bestTrainer = [...trainerData].sort((a, b) => b.completion - a.completion)[0] || null;

  return {
    period,
    metrics: {
      totalStudents: studentMemberships.length,
      averageBand: round(average(studentBands)),
      assignmentCompletion: completionTotal ? Math.round((completionDone / completionTotal) * 100) : 0,
      attendance: null,
      currentAverage: monthlyData.at(-1)?.score ?? round(average(studentBands)),
      scoreImprovement: monthlyData.length > 1 ? round(monthlyData.at(-1).score - monthlyData[0].score) : null,
      targetBand: 8,
    },
    students,
    batches: batchData,
    trainers: trainerData,
    monthly: monthlyData,
    highlights: {
      topBatch: bestBatch ? { name: bestBatch.name, completion: bestBatch.completion } : null,
      topTrainer: bestTrainer ? { name: bestTrainer.name, completion: bestTrainer.completion } : null,
      needsAttention: students.filter(({ status }) => status === "Needs Attention").length,
    },
  };
}

async function getTrainerStudentReport({ instituteId, trainerUserId, studentId }) {
  if (!instituteId || !trainerUserId || !studentId) {
    throw createServiceError("Institute, trainer and student IDs are required.", 400, "REPORT_SCOPE_REQUIRED");
  }

  const trainer = await prisma.instituteMembership.findFirst({
    where: { instituteId, userId: trainerUserId, role: "TRAINER", status: "ACTIVE", institute: { status: "ACTIVE" } },
    select: { id: true },
  });
  if (!trainer) throw createServiceError("You do not have trainer access to this institute.", 403, "INSTITUTE_ACCESS_DENIED");

  const student = await prisma.instituteMembership.findFirst({
    where: {
      instituteId,
      userId: studentId,
      role: "INSTITUTE_STUDENT",
      status: "ACTIVE",
      user: {
        isActive: true,
        emailVerifiedAt: { not: null },
        OR: [
          {
            batchMemberships: {
              some: { batch: { instituteId, trainerId: trainerUserId } },
            },
          },
          {
            studentAssignments: {
              some: {
                instituteId,
                trainerUserId,
                status: "ACTIVE",
                revokedAt: null,
              },
            },
          },
        ],
      },
    },
    select: {
      userId: true,
      user: {
        select: {
          email: true,
          profile: { select: { name: true, phone: true } },
          batchMemberships: {
            where: { batch: { instituteId, trainerId: trainerUserId } },
            select: { batch: { select: { id: true, name: true } } },
          },
          attempts: {
            where: { status: { in: ["SUBMITTED", "AUTO_SUBMITTED"] } },
            orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
            select: {
              id: true,
              usageType: true,
              status: true,
              submittedAt: true,
              createdAt: true,
              testVersion: { select: { test: { select: { title: true } } } },
              mockScore: {
                select: {
                  listeningBand: true,
                  readingBand: true,
                  writingBand: true,
                  speakingBand: true,
                  overallBand: true,
                },
              },
            },
          },
          writingSubmissions: {
            orderBy: { submittedAt: "desc" },
            select: {
              id: true,
              taskNumber: true,
              submittedAt: true,
              attempt: {
                select: {
                  testVersion: { select: { test: { select: { title: true } } } },
                },
              },
              evaluations: {
                where: { status: "COMPLETED" },
                orderBy: [
                  { isFinal: "desc" },
                  { evaluatedAt: "desc" },
                  { id: "desc" },
                ],
                take: 1,
                select: {
                  id: true,
                  source: true,
                  taskResponseBand: true,
                  coherenceBand: true,
                  lexicalBand: true,
                  grammarBand: true,
                  overallBand: true,
                  feedback: true,
                  evaluatedAt: true,
                  evaluator: {
                    select: {
                      profile: { select: { name: true } },
                      email: true,
                    },
                  },
                },
              },
            },
          },
          speakingSubmissions: {
            orderBy: { submittedAt: "desc" },
            select: {
              id: true,
              partNumber: true,
              submittedAt: true,
              attempt: {
                select: {
                  testVersion: { select: { test: { select: { title: true } } } },
                },
              },
              evaluations: {
                where: { status: "COMPLETED" },
                orderBy: [
                  { isFinal: "desc" },
                  { evaluatedAt: "desc" },
                  { id: "desc" },
                ],
                take: 1,
                select: {
                  id: true,
                  source: true,
                  fluencyBand: true,
                  lexicalBand: true,
                  grammarBand: true,
                  pronunciationBand: true,
                  overallBand: true,
                  feedback: true,
                  evaluatedAt: true,
                  evaluator: {
                    select: {
                      profile: { select: { name: true } },
                      email: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!student) throw createServiceError("Student was not found in your assigned institute roster.", 404, "STUDENT_NOT_FOUND");

  const attempts = student.user.attempts.map((attempt) => ({
    id: attempt.id,
    title: attempt.testVersion?.test?.title || (attempt.usageType === "FULL_MOCK" ? "IELTS Mock Test" : "Practice Test"),
    date: attempt.submittedAt || attempt.createdAt,
    listening: attempt.mockScore?.listeningBand == null ? null : Number(attempt.mockScore.listeningBand),
    reading: attempt.mockScore?.readingBand == null ? null : Number(attempt.mockScore.readingBand),
    writing: attempt.mockScore?.writingBand == null ? null : Number(attempt.mockScore.writingBand),
    speaking: attempt.mockScore?.speakingBand == null ? null : Number(attempt.mockScore.speakingBand),
    overall: attempt.mockScore?.overallBand == null ? null : Number(attempt.mockScore.overallBand),
    status: attempt.status === "AUTO_SUBMITTED" ? "Auto submitted" : "Submitted",
  }));
  const scored = attempts.filter((attempt) => attempt.overall != null);
  const latest = scored[0] || null;
  const previous = scored[1] || null;
  const progress = latest && previous ? Number((latest.overall - previous.overall).toFixed(1)) : null;
  const history = [...scored].reverse().map((attempt) => ({ id: attempt.id, date: attempt.date, score: attempt.overall }));
  const feedbackItems = (submissions, skill) => submissions.flatMap((submission) => {
    const evaluation = submission.evaluations[0];
    if (!evaluation) return [];
    const feedback = evaluation.feedback;
    const text = typeof feedback === "string" ? feedback : feedback && typeof feedback === "object" ? Object.values(feedback).filter((value) => typeof value === "string").join("\\n") : "";
    return [{ id: evaluation.id, skill, title: submission.attempt?.testVersion?.test?.title || `${skill} Task ${submission.taskNumber || submission.partNumber || ""}`.trim(), date: evaluation.evaluatedAt || submission.submittedAt, score: evaluation.overallBand == null ? null : Number(evaluation.overallBand), reviewer: evaluation.evaluator?.profile?.name || evaluation.evaluator?.email || (evaluation.source === "AI" ? "AI Evaluation" : "Trainer"), feedback: text }];
  });
  const writingFeedback = feedbackItems(student.user.writingSubmissions, "Writing");
  const speakingFeedback = feedbackItems(student.user.speakingSubmissions, "Speaking");

  return {
    studentId: student.userId,
    student: { id: student.userId, name: student.user.profile?.name || student.user.email, email: student.user.email, phone: student.user.profile?.phone, batches: student.user.batchMemberships.map(({ batch }) => batch) },
    overall: latest?.overall ?? null,
    listening: latest?.listening ?? null,
    reading: latest?.reading ?? null,
    writing: latest?.writing ?? null,
    speaking: latest?.speaking ?? null,
    progress,
    active: null,
    history,
    attempts,
    writingFeedback,
    speakingFeedback,
    loaded: { scores: true, history: true, attempts: true, writingFeedback: true, speakingFeedback: true },
  };
}

module.exports = { getAnalytics, getTrainerStudentReport };
