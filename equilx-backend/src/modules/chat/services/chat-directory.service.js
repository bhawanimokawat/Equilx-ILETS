const { prisma } = require("../../../config/database");

const CHAT_STAFF_ROLES = ["INSTITUTE_ADMIN", "TRAINER"];
const CHAT_ROLES = [...CHAT_STAFF_ROLES, "INSTITUTE_STUDENT"];
const ACTIVE_ACCOUNT = {
  isActive: true,
  emailVerifiedAt: { not: null },
};

async function findChatContacts({ userId, instituteId, type, role, page, limit, search }) {
  const instituteScope = {
    instituteId,
    status: "ACTIVE",
    institute: { status: "ACTIVE" },
  };
  const membership = await prisma.instituteMembership.findFirst({
    where: {
      ...instituteScope,
      userId,
      role: { in: CHAT_STAFF_ROLES },
      user: ACTIVE_ACCOUNT,
    },
    select: { role: true },
  });

  if (!membership) {
    const error = new Error("You do not have permission to start conversations in this institute.");
    error.statusCode = 403;
    error.code = "INSTITUTE_ACCESS_DENIED";
    throw error;
  }

  const where = {
    ...instituteScope,
    userId: { not: userId },
    role: { in: role ? CHAT_ROLES.filter((chatRole) => chatRole === role) : CHAT_ROLES },
    user: {
      ...ACTIVE_ACCOUNT,
      ...(search && {
        OR: [
          { email: { contains: search, mode: "insensitive" } },
          { profile: { is: { name: { contains: search, mode: "insensitive" } } } },
        ],
      }),
    },
  };

  if (membership.role === "TRAINER" && type === "direct") {
    where.OR = [
      { role: { in: CHAT_STAFF_ROLES } },
      {
        role: "INSTITUTE_STUDENT",
        user: {
          studentAssignments: {
            some: { instituteId, trainerUserId: userId, status: "ACTIVE", revokedAt: null },
          },
        },
      },
    ];
  }

  const [items, total] = await prisma.$transaction([
    prisma.instituteMembership.findMany({
      where,
      select: {
        userId: true,
        role: true,
        status: true,
        user: {
          select: {
            email: true,
            profile: { select: { name: true } },
          },
        },
      },
      orderBy: [{ user: { profile: { name: "asc" } } }, { userId: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.instituteMembership.count({ where }),
  ]);

  return {
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

module.exports = { CHAT_ROLES, findChatContacts };
