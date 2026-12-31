const { prisma } = require("../../../config/database");

const ACTIVE_USER = { isActive: true, emailVerifiedAt: { not: null } };
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function trainerAccessDenied() {
  return Object.assign(new Error("You do not have trainer access to this institute."), {
    statusCode: 403,
    code: "INSTITUTE_ACCESS_DENIED",
  });
}

function searchStudents(search) {
  const contains = { contains: search, mode: "insensitive" };
  return [
    { email: contains },
    { profile: { is: { OR: [{ name: contains }, { phone: contains }] } } },
    ...(UUID.test(search) ? [{ id: search }] : []),
  ];
}

async function listTrainerStudents({ instituteId, userId, page = 1, limit = 20, search, batchId }) {
  if (!instituteId || !userId) throw trainerAccessDenied();

  return prisma.$transaction(async (tx) => {
    const trainer = await tx.instituteMembership.findFirst({
      where: {
        instituteId,
        userId,
        role: "TRAINER",
        status: "ACTIVE",
        institute: { status: "ACTIVE" },
        user: ACTIVE_USER,
      },
      select: { id: true },
    });

    if (!trainer) throw trainerAccessDenied();

    const ownedBatch = { instituteId, trainerId: userId };
    const activeStudent = { instituteId, role: "INSTITUTE_STUDENT", status: "ACTIVE" };
    const rosterWhere = {
      ...activeStudent,
      user: ACTIVE_USER,
      OR: [
        { user: { batchMemberships: { some: { batch: ownedBatch } } } },
        {
          user: {
            studentAssignments: {
              some: { instituteId, trainerUserId: userId, status: "ACTIVE", revokedAt: null },
            },
          },
        },
      ],
    };

    const filtered = Boolean(search || batchId);
    const where = filtered ? {
      ...rosterWhere,
      user: {
        ...ACTIVE_USER,
        ...(search && { OR: searchStudents(search) }),
        ...(batchId && { batchMemberships: { some: { batch: { ...ownedBatch, id: batchId } } } }),
      },
    } : rosterWhere;

    const [memberships, batches, total, totalStudents] = await Promise.all([
      tx.instituteMembership.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ user: { profile: { name: "asc" } } }, { userId: "asc" }],
        select: {
          userId: true,
          status: true,
          joinedAt: true,
          user: {
            select: {
              email: true,
              profile: { select: { name: true, phone: true } },
              batchMemberships: {
                where: { batch: ownedBatch },
                orderBy: { batch: { name: "asc" } },
                select: { batch: { select: { id: true, name: true } } },
              },
            },
          },
        },
      }),
      tx.batch.findMany({
        where: ownedBatch,
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          _count: {
            select: {
              members: {
                where: { user: { ...ACTIVE_USER, memberships: { some: activeStudent } } },
              },
            },
          },
        },
      }),
      tx.instituteMembership.count({ where }),
      filtered ? tx.instituteMembership.count({ where: rosterWhere }) : null,
    ]);

    return {
      students: memberships.map(({ userId, status, joinedAt, user }) => ({
        id: userId,
        name: user.profile?.name || user.email,
        email: user.email,
        phone: user.profile?.phone ?? null,
        status,
        joinedAt,
        batches: user.batchMemberships.map(({ batch }) => batch),
      })),
      batches: batches.map(({ id, name, _count }) => ({ id, name, studentCount: _count.members })),
      summary: { totalStudents: totalStudents ?? total },
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }, { isolationLevel: "RepeatableRead" });
}

module.exports = { listTrainerStudents };
