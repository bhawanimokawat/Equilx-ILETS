
const { prisma } = require("../../../config/database");
const paymentService = require("../../payments/services/payment.service");

const PAGE_SIZE = 20;

function createServiceError(statusCode, code, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

function validateInstituteId(instituteId) {
  if (!instituteId) {
    throw createServiceError(
      400,
      "INSTITUTE_ID_REQUIRED",
      "Institute ID is required."
    );
  }
}

function validatePagination(page, limit = 10) {
  const currentPage = Number(page);
  const currentLimit = Number(limit);

  if (
    !Number.isInteger(currentPage) ||
    currentPage < 1 ||
    !Number.isInteger(currentLimit) ||
    currentLimit < 1 ||
    currentLimit > 50
  ) {
    throw createServiceError(
      400,
      "INVALID_PAGINATION",
      "Invalid pagination parameters."
    );
  }

  return {
    page: currentPage,
    limit: currentLimit,
    skip: (currentPage - 1) * currentLimit,
  };
}

// =====================================================
// GET CURRENT INSTITUTE SUBSCRIPTION
// =====================================================

async function getCurrentSubscription({ instituteId, userId } = {}) {
  validateInstituteId(instituteId);

  const now = new Date();

  return prisma.subscription.findFirst({
    where: {
      instituteId,
      ...(userId ? { institute: { memberships: { some: { userId, role: "INSTITUTE_ADMIN", status: "ACTIVE" } } } } : {}),
      userId: null,
      status: "ACTIVE",
      startsAt: {
        lte: now,
      },
      endsAt: {
        gt: now,
      },
    },
    include: {
      plan: true,
      planVersion: true,
    },
    orderBy: {
      endsAt: "desc",
    },
  });
}

// =====================================================
// GET INSTITUTE SUBSCRIPTION HISTORY
// =====================================================

async function getSubscriptionHistory({
  instituteId,
  page = 1,
  limit = 10,
} = {}) {
  validateInstituteId(instituteId);

  const pagination = validatePagination(page, limit);

  const where = {
    instituteId,
    userId: null,
  };

  const [subscriptions, total] = await prisma.$transaction([
    prisma.subscription.findMany({
      where,
      include: {
        plan: true,
        planVersion: true,
        payments: {
          orderBy: {
            createdAt: "desc",
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      skip: pagination.skip,
      take: pagination.limit,
    }),

    prisma.subscription.count({ where }),
  ]);

  return {
    subscriptions,
    pagination: {
      currentPage: pagination.page,
      pageSize: pagination.limit,
      total,
      totalPages: Math.ceil(total / pagination.limit),
    },
  };
}

// =====================================================
// CREATE INSTITUTE PAYMENT ORDER
// =====================================================

async function createPaymentOrder({
  userId,
  buyerName,
  planVersionId,
  idempotencyKey,
} = {}) {
  if (!userId) {
    throw createServiceError(401, "AUTHENTICATION_REQUIRED", "Please log in before purchasing an institute plan.");
  }

  if (!planVersionId) {
    throw createServiceError(
      400,
      "PLAN_VERSION_REQUIRED",
      "Plan version ID is required."
    );
  }

  const normalizedKey =
    typeof idempotencyKey === "string"
      ? idempotencyKey.trim()
      : "";

  if (normalizedKey.length < 16 || normalizedKey.length > 128) {
    throw createServiceError(
      400,
      "INVALID_IDEMPOTENCY_KEY",
      "Idempotency key must be between 16 and 128 characters."
    );
  }

  const planVersion = await prisma.planVersion.findUnique({
    where: { id: planVersionId },
    include: { plan: true },
  });
  if (!planVersion || planVersion.plan.ownerType !== "INSTITUTE" || !planVersion.plan.isActive) {
    throw createServiceError(404, "PLAN_NOT_AVAILABLE", "Selected institute plan is unavailable.");
  }

  const slugBase = String(buyerName || "Institute")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 45) || "institute";
  const normalizedName = String(buyerName || "").trim() || "My";
  const adminMembership = await prisma.instituteMembership.findFirst({
    where: { userId, role: "INSTITUTE_ADMIN", status: "ACTIVE", institute: { status: "ACTIVE" } },
    select: { instituteId: true },
  });
  const pendingMembership = await prisma.instituteMembership.findFirst({
    where: { userId, role: "INSTITUTE_ADMIN", status: "PENDING_APPROVAL", institute: { status: "ACTIVE" } },
    select: { instituteId: true },
  });

  let instituteId = pendingMembership?.instituteId || adminMembership?.instituteId || null;
  let createdInstitute = false;
  if (!instituteId) {
    const slug = `${slugBase}-${require("crypto").randomUUID().slice(0, 8)}`;
    const institute = await prisma.$transaction(async (tx) => {
      const created = await tx.institute.create({
        data: { name: `${normalizedName} Institute`, slug, createdById: userId },
        select: { id: true },
      });
      await tx.instituteMembership.create({
        data: {
          instituteId: created.id,
          userId,
          role: "INSTITUTE_ADMIN",
          status: "PENDING_APPROVAL",
        },
      });
      return created;
    });
    instituteId = institute.id;
    createdInstitute = true;
  }

  try {
    const order = await paymentService.createOrder({
      planVersionId,
      instituteId,
      idempotencyKey: normalizedKey,
    });
    return { ...order, instituteId, alreadyAdmin: Boolean(adminMembership) };
  } catch (error) {
    if (createdInstitute) {
      await prisma.instituteMembership.deleteMany({ where: { instituteId, userId, role: "INSTITUTE_ADMIN", status: "PENDING_APPROVAL" } });
      await prisma.institute.deleteMany({ where: { id: instituteId } });
    }
    throw error;
  }
}

// =====================================================
// GET INSTITUTE INVOICES
// =====================================================

async function getInvoices({
  instituteId,
  page = 1,
} = {}) {
  validateInstituteId(instituteId);

  const pagination = validatePagination(page, PAGE_SIZE);

  const where = {
    subscription: {
      is: {
        instituteId,
        userId: null,
      },
    },
  };

  const [invoices, total] = await prisma.$transaction([
    prisma.invoice.findMany({
      where,
      orderBy: {
        issuedAt: "desc",
      },
      skip: pagination.skip,
      take: pagination.limit,
      select: {
        id: true,
        invoiceNumber: true,
        status: true,
        currency: true,
        subtotal: true,
        gstRate: true,
        cgstAmount: true,
        sgstAmount: true,
        igstAmount: true,
        totalAmount: true,
        issuedAt: true,
        buyerName: true,
        buyerEmail: true,
      },
    }),

    prisma.invoice.count({ where }),
  ]);

  return {
    invoices,
    pagination: {
      currentPage: pagination.page,
      pageSize: pagination.limit,
      total,
      totalPages: Math.ceil(total / pagination.limit),
    },
  };
}

// =====================================================
// GET INSTITUTE INVOICE BY ID
// =====================================================

async function getInvoiceById({
  instituteId,
  invoiceId,
} = {}) {
  validateInstituteId(instituteId);

  if (!invoiceId) {
    throw createServiceError(
      400,
      "INVOICE_ID_REQUIRED",
      "Invoice ID is required."
    );
  }

  return prisma.invoice.findFirst({
    where: {
      id: invoiceId,
      subscription: {
        is: {
          instituteId,
          userId: null,
        },
      },
    },
    select: {
      id: true,
      invoiceNumber: true,
      status: true,
      currency: true,
      subtotal: true,
      gstRate: true,
      cgstAmount: true,
      sgstAmount: true,
      igstAmount: true,
      totalAmount: true,
      buyerName: true,
      buyerEmail: true,
      buyerGstin: true,
      placeOfSupply: true,
      issuedAt: true,
      createdAt: true,

      subscription: {
        select: {
          id: true,
          status: true,
          startsAt: true,
          endsAt: true,
          plan: {
            select: {
              code: true,
              name: true,
            },
          },
        },
      },

      payment: {
        select: {
          id: true,
          status: true,
          provider: true,
          providerPaymentId: true,
          paidAt: true,
        },
      },
    },
  });
}

module.exports = {
  getCurrentSubscription,
  getSubscriptionHistory,
  createPaymentOrder,
  getInvoices,
  getInvoiceById,
};
