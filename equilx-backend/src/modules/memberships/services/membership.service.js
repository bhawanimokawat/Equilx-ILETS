const { prisma } = require("../../../config/database");


const {
  publishAccountNotification,
} = require(
  "../../notifications/services/account-notification.service"
);

const MEMBERSHIP_SELECT = {
  id: true,
  instituteId: true,
  userId: true,
  role: true,
  status: true,
  joinedAt: true,
  createdAt: true,
  updatedAt: true,
};

async function createMembership({
  instituteId,
  userId,
  role,
}) {
  const membership =
    await prisma.instituteMembership.create({
      data: {
        instituteId,
        userId,
        role,
      },

      select: MEMBERSHIP_SELECT,
    });

  if (membership.status === "PENDING_APPROVAL") {
    await publishAccountNotification({
      event: "MEMBERSHIP_PENDING_APPROVAL",

      resourceId: membership.id,

      description:
        `Membership role: ${membership.role}.`,
    });
  }

  return membership;
}

async function listMemberships({
  instituteId,
  page = 1,
  limit = 20,
  role,
  status,
}) {
  if (!instituteId) {
    throw new Error("An institute scope is required.");
  }

  const where = {
    instituteId,
    ...(role ? { role } : {}),
    ...(status ? { status } : {}),
  };

  const [memberships, total] = await prisma.$transaction([
    prisma.instituteMembership.findMany({
      where,
      select: {
        ...MEMBERSHIP_SELECT,
        user: {
          select: {
            id: true,
            email: true,
            isActive: true,
            profile: {
              select: {
                name: true,
                avatarUrl: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.instituteMembership.count({ where }),
  ]);

  return {
    data: memberships,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

async function getMembershipById(id, instituteId) {
  if (!instituteId) {
    throw new Error("An institute scope is required.");
  }

  return prisma.instituteMembership.findFirst({
    where: {
      id,
      instituteId,
    },
    select: {
      ...MEMBERSHIP_SELECT,
      user: {
        select: {
          id: true,
          email: true,
          isActive: true,
          profile: {
            select: {
              name: true,
              avatarUrl: true,
            },
          },
        },
      },
    },
  });
}

async function updateMembership(
  id,
  instituteId,
  data
) {
  if (!instituteId) {
    throw new Error(
      "An institute scope is required."
    );
  }

  const result = await prisma.$transaction(
    async (tx) => {
      const existingMembership =
        await tx.instituteMembership.findFirst({
          where: {
            id,
            instituteId,
          },

          select: {
            id: true,
            status: true,
          },
        });

      if (!existingMembership) {
        return null;
      }

      const updated =
        await tx.instituteMembership.updateMany({
          where: {
            id,
            instituteId,
          },

          data,
        });

      if (updated.count === 0) {
        return null;
      }

      return {
        activated:
          existingMembership.status !== "ACTIVE" &&
          data.status === "ACTIVE",
      };
    }
  );

  if (!result) {
    return null;
  }

  const membership = await getMembershipById(
    id,
    instituteId
  );

  if (
    result.activated &&
    membership?.status === "ACTIVE"
  ) {
    await publishAccountNotification({
      event: "MEMBERSHIP_ACTIVATED",

      resourceId: membership.id,

      description:
        `Membership role: ${membership.role}.`,
    });
  }

  return membership;
}

module.exports = {
  createMembership,
  listMemberships,
  getMembershipById,
  updateMembership,
};
