const { prisma } = require("../../../../config/database");

// ==================================================
// CONFIGURATION
// ==================================================

const SUBMITTED_STATUSES = [
  "SUBMITTED",
  "AUTO_SUBMITTED",
];

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const studentSelect = {
  id: true,
  email: true,
  isActive: true,
  createdAt: true,

  profile: {
    select: {
      name: true,
      avatarUrl: true,
    },
  },
};

// ==================================================
// ERROR HELPER
// ==================================================

function createError(message, statusCode, code) {
  return Object.assign(new Error(message), {
    statusCode,
    code,
  });
}

// ==================================================
// STUDENT REPORT ELIGIBILITY
// ==================================================

function buildStudentFilter({
  search,
  status = "ALL",
} = {}) {
  const where = {
    platformRole: "USER",

    AND: [
      {
        OR: [
          {
            attempts: {
              some: {},
            },
          },

          {
            memberships: {
              some: {
                role: "INSTITUTE_STUDENT",
              },
            },
          },

          {
            subscriptions: {
              some: {
                instituteId: null,

                plan: {
                  is: {
                    ownerType: "INDIVIDUAL",

                    code: {
                      in: [
                        "FREE",
                        "STUDENT_PRO",
                      ],
                    },
                  },
                },
              },
            },
          },
        ],
      },
    ],
  };

  if (status === "ACTIVE") {
    where.isActive = true;
  }

  if (status === "INACTIVE") {
    where.isActive = false;
  }

  if (search) {
    const text = {
      contains: search.replace(
        /[\\%_]/g,
        "\\$&"
      ),

      mode: "insensitive",
    };

    const conditions = [
      {
        email: text,
      },

      {
        profile: {
          is: {
            name: text,
          },
        },
      },
    ];

    if (UUID_PATTERN.test(search)) {
      conditions.push({
        id: search,
      });
    }

    where.AND.push({
      OR: conditions,
    });
  }

  return where;
}

// ==================================================
// EMPTY PERFORMANCE SUMMARY
// ==================================================

function createEmptySummary() {
  return {
    totalAttempts: 0,

    fullMockAttempts: 0,

    practiceAttempts: 0,

    submittedAttempts: 0,

    inProgressAttempts: 0,

    abandonedAttempts: 0,

    expiredAttempts: 0,

    mockResultCount: 0,

    overallBandSampleCount: 0,

    practiceResultCount: 0,

    averageBands: {
      overall: null,

      listening: null,

      reading: null,

      writing: null,

      speaking: null,
    },
  };
}

// ==================================================
// DECIMAL SERIALIZATION
// ==================================================

function serializeBand(value) {
  if (value === null || value === undefined) {
    return null;
  }

  return Number(
    Number(value).toFixed(2)
  );
}

// ==================================================
// LOAD STUDENT PERFORMANCE STATISTICS
// ==================================================

async function loadPerformanceSummaries(
  database,
  studentIds
) {
  const summaries = new Map(
    studentIds.map(id => [
      id,
      createEmptySummary(),
    ])
  );

  if (studentIds.length === 0) {
    return summaries;
  }

  const [
    attemptGroups,
    mockGroups,
    practiceGroups,
  ] = await Promise.all([
    // Count actual attempts by type and status.

    database.attempt.groupBy({
      by: [
        "userId",
        "usageType",
        "status",
      ],

      where: {
        userId: {
          in: studentIds,
        },
      },

      _count: {
        _all: true,
      },
    }),

    // Average only persisted mock band scores.
    // PostgreSQL ignores null values in averages.

    database.mockScore.groupBy({
      by: ["userId"],

      where: {
        userId: {
          in: studentIds,
        },

        attempt: {
          is: {
            usageType: "FULL_MOCK",

            status: {
              in: SUBMITTED_STATUSES,
            },
          },
        },
      },

      _count: {
        _all: true,
        overallBand: true,
      },

      _avg: {
        overallBand: true,
        listeningBand: true,
        readingBand: true,
        writingBand: true,
        speakingBand: true,
      },
    }),

    // Count persisted practice results.

    database.practiceResult.groupBy({
      by: ["userId"],

      where: {
        userId: {
          in: studentIds,
        },

        attempt: {
          is: {
            usageType: "PRACTICE",

            status: {
              in: SUBMITTED_STATUSES,
            },
          },
        },
      },

      _count: {
        _all: true,
      },
    }),
  ]);

  // ================================================
  // ATTEMPT STATISTICS
  // ================================================

  for (const row of attemptGroups) {
    const summary = summaries.get(row.userId);

    const count = row._count._all;

    summary.totalAttempts += count;

    if (row.usageType === "FULL_MOCK") {
      summary.fullMockAttempts += count;
    }

    if (row.usageType === "PRACTICE") {
      summary.practiceAttempts += count;
    }

    if (
      SUBMITTED_STATUSES.includes(row.status)
    ) {
      summary.submittedAttempts += count;
    }

    if (row.status === "IN_PROGRESS") {
      summary.inProgressAttempts += count;
    }

    if (row.status === "ABANDONED") {
      summary.abandonedAttempts += count;
    }

    if (row.status === "EXPIRED") {
      summary.expiredAttempts += count;
    }
  }

  // ================================================
  // MOCK BAND STATISTICS
  // ================================================

  for (const row of mockGroups) {
    const summary = summaries.get(row.userId);

    summary.mockResultCount =
      row._count._all;

    summary.overallBandSampleCount =
      row._count.overallBand;

    summary.averageBands = {
      overall: serializeBand(
        row._avg.overallBand
      ),

      listening: serializeBand(
        row._avg.listeningBand
      ),

      reading: serializeBand(
        row._avg.readingBand
      ),

      writing: serializeBand(
        row._avg.writingBand
      ),

      speaking: serializeBand(
        row._avg.speakingBand
      ),
    };
  }

  // ================================================
  // PRACTICE STATISTICS
  // ================================================

  for (const row of practiceGroups) {
    summaries.get(
      row.userId
    ).practiceResultCount = row._count._all;
  }

  return summaries;
}

// ==================================================
// STUDENT REPORT SERIALIZER
// ==================================================

function serializeStudent(student, performance) {
  return {
    id: student.id,

    name: student.profile?.name || null,

    email: student.email,

    avatarUrl:
      student.profile?.avatarUrl || null,

    status: student.isActive
      ? "ACTIVE"
      : "INACTIVE",

    createdAt: student.createdAt,

    performance,
  };
}

// ==================================================
// LIST STUDENT REPORTS
// ==================================================

async function listStudentReports({
  page = 1,

  limit = 20,

  search,

  status = "ALL",

  database = prisma,
} = {}) {
  if (
    !Number.isInteger(page) ||
    page < 1 ||
    page > 10000 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 50
  ) {
    throw createError(
      "Invalid pagination.",
      400,
      "INVALID_REPORT_PAGINATION"
    );
  }

  if (
    !["ALL", "ACTIVE", "INACTIVE"].includes(
      status
    )
  ) {
    throw createError(
      "Invalid account status.",
      400,
      "INVALID_REPORT_STATUS"
    );
  }

  if (
    search !== undefined &&
    (
      typeof search !== "string" ||
      search.trim().length > 100
    )
  ) {
    throw createError(
      "Invalid search query.",
      400,
      "INVALID_REPORT_SEARCH"
    );
  }

  const where = buildStudentFilter({
    search: search?.trim(),
    status,
  });

  return database.$transaction(
    async tx => {
      const [
        students,
        total,
      ] = await Promise.all([
        tx.user.findMany({
          where,

          select: studentSelect,

          orderBy: [
            {
              createdAt: "desc",
            },

            {
              id: "asc",
            },
          ],

          skip: (page - 1) * limit,

          take: limit,
        }),

        tx.user.count({
          where,
        }),
      ]);

      const summaries =
        await loadPerformanceSummaries(
          tx,

          students.map(
            student => student.id
          )
        );

      return {
        items: students.map(
          student =>
            serializeStudent(
              student,
              summaries.get(student.id)
            )
        ),

        pagination: {
          page,

          limit,

          total,

          totalPages: Math.ceil(
            total / limit
          ),
        },

        reportScope: "ALL_TIME",

        generatedAt: new Date().toISOString(),
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==================================================
// INDIVIDUAL STUDENT REPORT
// ==================================================

async function getStudentReport({
  studentId,

  database = prisma,
}) {
  if (
    typeof studentId !== "string" ||
    !UUID_PATTERN.test(studentId)
  ) {
    throw createError(
      "Invalid student ID.",
      400,
      "INVALID_STUDENT_ID"
    );
  }

  return database.$transaction(
    async tx => {
      const student = await tx.user.findFirst({
        where: {
          ...buildStudentFilter(),

          id: studentId,
        },

        select: studentSelect,
      });

      if (!student) {
        throw createError(
          "Student report not found.",
          404,
          "STUDENT_REPORT_NOT_FOUND"
        );
      }

      const [
        summaries,
        attempts,
        memberships,
      ] = await Promise.all([
        loadPerformanceSummaries(
          tx,
          [studentId]
        ),

        tx.attempt.findMany({
          where: {
            userId: studentId,
          },

          orderBy: [
            {
              createdAt: "desc",
            },

            {
              id: "asc",
            },
          ],

          take: 20,

          select: {
            id: true,

            usageType: true,

            source: true,

            status: true,

            startedAt: true,

            submittedAt: true,

            createdAt: true,

            testVersion: {
              select: {
                version: true,

                test: {
                  select: {
                    id: true,

                    title: true,

                    category: true,

                    book: {
                      select: {
                        title: true,
                      },
                    },
                  },
                },
              },
            },

            mockScore: {
              select: {
                overallBand: true,

                listeningBand: true,

                readingBand: true,

                writingBand: true,

                speakingBand: true,

                completedAt: true,
              },
            },

            practiceResult: {
              select: {
                completedAt: true,
              },
            },
          },
        }),

        tx.instituteMembership.findMany({
          where: {
            userId: studentId,

            role: "INSTITUTE_STUDENT",
          },

          select: {
            id: true,

            status: true,

            joinedAt: true,

            institute: {
              select: {
                id: true,

                name: true,

                status: true,
              },
            },
          },

          orderBy: {
            createdAt: "desc",
          },
        }),
      ]);

      return {
        student: serializeStudent(
          student,
          summaries.get(studentId)
        ),

        memberships,

        recentAttempts: attempts.map(
          attempt => ({
            id: attempt.id,

            usageType: attempt.usageType,

            source: attempt.source,

            status: attempt.status,

            startedAt: attempt.startedAt,

            submittedAt: attempt.submittedAt,

            createdAt: attempt.createdAt,

            test: attempt.testVersion.test,

            testVersion:
              attempt.testVersion.version,

            resultStatus:
              attempt.usageType === "FULL_MOCK"
                ? (
                    attempt.mockScore
                      ? "AVAILABLE"
                      : "NOT_AVAILABLE"
                  )
                : (
                    attempt.practiceResult
                      ? "AVAILABLE"
                      : "NOT_AVAILABLE"
                  ),

            bands: attempt.mockScore
              ? {
                  overall: serializeBand(
                    attempt.mockScore.overallBand
                  ),

                  listening: serializeBand(
                    attempt.mockScore.listeningBand
                  ),

                  reading: serializeBand(
                    attempt.mockScore.readingBand
                  ),

                  writing: serializeBand(
                    attempt.mockScore.writingBand
                  ),

                  speaking: serializeBand(
                    attempt.mockScore.speakingBand
                  ),
                }
              : null,

            resultCompletedAt:
              attempt.usageType === "FULL_MOCK"
                ? (
                    attempt.mockScore
                      ?.completedAt || null
                  )
                : (
                    attempt.practiceResult
                      ?.completedAt || null
                  ),
          })
        ),

        recentAttemptsLimit: 20,

        reportScope: "ALL_TIME",

        generatedAt: new Date().toISOString(),
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==================================================
// EXPORTS
// ==================================================

module.exports = {
  buildStudentFilter,

  listStudentReports,

  getStudentReport,
};