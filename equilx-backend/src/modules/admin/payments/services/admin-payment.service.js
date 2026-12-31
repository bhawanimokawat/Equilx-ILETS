const {
  prisma,
} = require("../../../../config/database");

// ============================================
// SAFE PAYMENT FIELD SELECTION
// ============================================

const paymentSelect = {
  id: true,

  subscriptionId: true,

  provider: true,

  status: true,

  amountInclGst: true,

  currency: true,

  providerOrderId: true,

  providerPaymentId: true,

  failureCode: true,

  paidAt: true,

  expiresAt: true,

  createdAt: true,

  updatedAt: true,

  subscription: {
    select: {
      id: true,

      userId: true,

      instituteId: true,

      planId: true,

      planVersionId: true,

      status: true,

      priceInclGst: true,

      currency: true,

      durationMonths: true,

      startsAt: true,

      endsAt: true,

      plan: {
        select: {
          id: true,

          code: true,

          name: true,

          ownerType: true,
        },
      },

      user: {
        select: {
          id: true,

          email: true,

          isActive: true,
        },
      },

      institute: {
        select: {
          id: true,

          name: true,

          email: true,

          status: true,
        },
      },
    },
  },

  _count: {
    select: {
      refunds: true,

      invoices: true,
    },
  },
};

// ============================================
// ERROR HELPER
// ============================================

function createError(
  message,
  statusCode,
  code
) {
  const error = new Error(message);

  error.statusCode = statusCode;

  error.code = code;

  error.isAdminPaymentError = true;

  return error;
}

// ============================================
// UUID CHECK
// ============================================

function isUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );
}

// ============================================
// BUILD DATABASE FILTERS
// ============================================

function buildWhere(filters = {}) {
  const conditions = [];

  // Payment status.

  if (filters.status) {
    conditions.push({
      status: filters.status,
    });
  }

  // Currency.

  if (filters.currency) {
    conditions.push({
      currency: filters.currency,
    });
  }

  // Subscription owner.

  if (filters.ownerType) {
    conditions.push({
      subscription: {
        plan: {
          ownerType: filters.ownerType,
        },
      },
    });
  }

  // Student / individual user.

  if (filters.userId) {
    conditions.push({
      subscription: {
        userId: filters.userId,
      },
    });
  }

  // Institute.

  if (filters.instituteId) {
    conditions.push({
      subscription: {
        instituteId: filters.instituteId,
      },
    });
  }

  // Plan.

  if (filters.planId) {
    conditions.push({
      subscription: {
        planId: filters.planId,
      },
    });
  }

  // Payment creation date.

  if (filters.from || filters.to) {
    const createdAt = {};

    if (filters.from) {
      createdAt.gte = new Date(
        filters.from
      );
    }

    if (filters.to) {
      createdAt.lte = new Date(
        filters.to
      );
    }

    conditions.push({
      createdAt,
    });
  }

  // ==========================================
  // SEARCH
  // ==========================================

  if (filters.search) {
    const search = filters.search.trim();

    const textFilter = {
      contains: search,

      mode: "insensitive",
    };

    const searchConditions = [
      {
        providerOrderId: textFilter,
      },

      {
        providerPaymentId: textFilter,
      },

      {
        subscription: {
          user: {
            is: {
              email: textFilter,
            },
          },
        },
      },

      {
        subscription: {
          institute: {
            is: {
              name: textFilter,
            },
          },
        },
      },

      {
        subscription: {
          institute: {
            is: {
              email: textFilter,
            },
          },
        },
      },

      {
        subscription: {
          plan: {
            name: textFilter,
          },
        },
      },
    ];

    // UUID fields require exact match.

    if (isUuid(search)) {
      searchConditions.push(
        {
          id: search,
        },

        {
          subscriptionId: search,
        },

        {
          subscription: {
            userId: search,
          },
        },

        {
          subscription: {
            instituteId: search,
          },
        }
      );
    }

    conditions.push({
      OR: searchConditions,
    });
  }

  return conditions.length > 0
    ? {
        AND: conditions,
      }
    : {};
}

// ============================================
// FORMAT PAYMENT RESPONSE
// ============================================

function formatPayment(payment) {
  const subscription =
    payment.subscription;

  const ownerType =
    subscription.plan.ownerType;

  return {
    id: payment.id,

    paymentId: payment.id,

    subscriptionId:
      payment.subscriptionId,

    provider: payment.provider,

    status: payment.status,

    paymentStatus: payment.status,

    amount:
      payment.amountInclGst.toString(),

    amountInclGst:
      payment.amountInclGst.toString(),

    currency: payment.currency,

    orderId:
      payment.providerOrderId,

    providerOrderId:
      payment.providerOrderId,

    providerPaymentId:
      payment.providerPaymentId,

    failureCode:
      payment.failureCode,

    paidAt: payment.paidAt,

    expiresAt: payment.expiresAt,

    createdAt: payment.createdAt,

    updatedAt: payment.updatedAt,

    ownerType,

    owner: {
      type: ownerType,

      userId: subscription.userId,

      instituteId:
        subscription.instituteId,

      name:
        subscription.institute?.name ??
        subscription.user?.email ??
        null,

      email:
        subscription.institute?.email ??
        subscription.user?.email ??
        null,
    },

    user:
      subscription.user ?? null,

    institute:
      subscription.institute ?? null,

    plan: subscription.plan,

    subscription: {
      id: subscription.id,

      status: subscription.status,

      planId: subscription.planId,

      planVersionId:
        subscription.planVersionId,

      plan: subscription.plan,

      priceInclGst:
        subscription.priceInclGst.toString(),

      currency: subscription.currency,

      durationMonths:
        subscription.durationMonths,

      startsAt: subscription.startsAt,

      endsAt: subscription.endsAt,
    },

    refundCount:
      payment._count.refunds,

    invoiceCount:
      payment._count.invoices,
  };
}


// ============================================
// SAFE REFUND FIELD SELECTION
// ============================================

const refundSelect = {
  id: true,

  paymentId: true,

  providerRefundId: true,

  amount: true,

  currency: true,

  reason: true,

  status: true,

  refundedAt: true,

  createdAt: true,

  updatedAt: true,

  payment: {
    select: paymentSelect,
  },
};

// ============================================
// BUILD REFUND FILTERS
// ============================================

function buildRefundWhere(filters = {}) {
  const conditions = [];

  if (filters.status) {
    conditions.push({
      status: filters.status,
    });
  }

  if (filters.paymentId) {
    conditions.push({
      paymentId: filters.paymentId,
    });
  }

  if (filters.currency) {
    conditions.push({
      currency: filters.currency,
    });
  }

  if (filters.ownerType) {
    conditions.push({
      payment: {
        subscription: {
          plan: {
            ownerType: filters.ownerType,
          },
        },
      },
    });
  }

  if (filters.userId) {
    conditions.push({
      payment: {
        subscription: {
          userId: filters.userId,
        },
      },
    });
  }

  if (filters.instituteId) {
    conditions.push({
      payment: {
        subscription: {
          instituteId: filters.instituteId,
        },
      },
    });
  }

  // ==========================================
  // DATE RANGE
  // ==========================================

  if (filters.from || filters.to) {
    const createdAt = {};

    if (filters.from) {
      createdAt.gte = new Date(filters.from);
    }

    if (filters.to) {
      createdAt.lte = new Date(filters.to);
    }

    conditions.push({
      createdAt,
    });
  }

  // ==========================================
  // SEARCH
  // ==========================================

  if (filters.search) {
    const search = filters.search.trim();

    const textFilter = {
      contains: search,

      mode: "insensitive",
    };

    const searchConditions = [
      {
        providerRefundId: textFilter,
      },

      {
        reason: textFilter,
      },

      {
        payment: {
          providerOrderId: textFilter,
        },
      },

      {
        payment: {
          providerPaymentId: textFilter,
        },
      },

      {
        payment: {
          subscription: {
            user: {
              is: {
                email: textFilter,
              },
            },
          },
        },
      },

      {
        payment: {
          subscription: {
            institute: {
              is: {
                name: textFilter,
              },
            },
          },
        },
      },

      {
        payment: {
          subscription: {
            plan: {
              name: textFilter,
            },
          },
        },
      },
    ];

    if (isUuid(search)) {
      searchConditions.push(
        {
          id: search,
        },

        {
          paymentId: search,
        },

        {
          payment: {
            subscriptionId: search,
          },
        }
      );
    }

    conditions.push({
      OR: searchConditions,
    });
  }

  return conditions.length > 0
    ? {
        AND: conditions,
      }
    : {};
}

// ============================================
// FORMAT REFUND RESPONSE
// ============================================

function formatRefund(refund) {
  const payment = formatPayment(
    refund.payment
  );

  return {
    id: refund.id,

    refundId: refund.id,

    paymentId: refund.paymentId,

    provider: payment.provider,

    providerRefundId:
      refund.providerRefundId,

    amount: refund.amount.toString(),

    refundAmount: refund.amount.toString(),

    currency: refund.currency,

    reason: refund.reason,

    status: refund.status,

    refundStatus: refund.status,

    refundedAt: refund.refundedAt,

    createdAt: refund.createdAt,

    updatedAt: refund.updatedAt,

    ownerType: payment.ownerType,

    owner: payment.owner,

    user: payment.user,

    institute: payment.institute,

    plan: payment.plan,

    paymentStatus: payment.status,

    originalPaymentAmount:
      payment.amountInclGst,

    payment,
  };
}
// ============================================
// SAFE INVOICE FIELD SELECTION
// ============================================

const invoiceSelect = {
  id: true,

  subscriptionId: true,

  paymentId: true,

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

  buyerAddress: true,

  buyerCity: true,

  buyerState: true,

  buyerStateCode: true,

  buyerPostalCode: true,

  buyerCountry: true,

  sellerLegalName: true,

  sellerGstin: true,

  sellerAddress: true,

  sellerState: true,

  sellerStateCode: true,

  sellerCountry: true,

  documentType: true,

  sacCode: true,

  description: true,

  issuedAt: true,

  createdAt: true,

  subscription: {
    select: {
      id: true,

      userId: true,

      instituteId: true,

      planId: true,

      planVersionId: true,

      status: true,

      startsAt: true,

      endsAt: true,

      durationMonths: true,

      currency: true,

      priceInclGst: true,

      plan: {
        select: {
          id: true,

          code: true,

          name: true,

          ownerType: true,
        },
      },

      user: {
        select: {
          id: true,

          email: true,

          isActive: true,
        },
      },

      institute: {
        select: {
          id: true,

          name: true,

          email: true,

          status: true,
        },
      },
    },
  },

  payment: {
    select: {
      id: true,

      status: true,

      provider: true,

      providerOrderId: true,

      providerPaymentId: true,

      amountInclGst: true,

      currency: true,

      paidAt: true,
    },
  },
};

// ============================================
// BUILD INVOICE FILTERS
// ============================================

function buildInvoiceWhere(filters = {}) {
  const conditions = [];

  if (filters.status) {
    conditions.push({
      status: filters.status,
    });
  }

  if (filters.currency) {
    conditions.push({
      currency: filters.currency,
    });
  }

  if (filters.documentType) {
    conditions.push({
      documentType: filters.documentType,
    });
  }

  if (filters.paymentId) {
    conditions.push({
      paymentId: filters.paymentId,
    });
  }

  if (filters.subscriptionId) {
    conditions.push({
      subscriptionId:
        filters.subscriptionId,
    });
  }

  // ==========================================
  // OWNER TYPE
  // ==========================================

  if (filters.ownerType) {
    conditions.push({
      subscription: {
        plan: {
          ownerType: filters.ownerType,
        },
      },
    });
  }

  if (filters.userId) {
    conditions.push({
      subscription: {
        userId: filters.userId,
      },
    });
  }

  if (filters.instituteId) {
    conditions.push({
      subscription: {
        instituteId: filters.instituteId,
      },
    });
  }

  // ==========================================
  // DATE RANGE
  // ==========================================

  if (filters.from || filters.to) {
    const issuedAt = {};

    if (filters.from) {
      issuedAt.gte = new Date(
        filters.from
      );
    }

    if (filters.to) {
      issuedAt.lte = new Date(
        filters.to
      );
    }

    conditions.push({
      issuedAt,
    });
  }

  // ==========================================
  // SEARCH
  // ==========================================

  if (filters.search) {
    const search = filters.search.trim();

    const textFilter = {
      contains: search,

      mode: "insensitive",
    };

    const searchConditions = [
      {
        invoiceNumber: textFilter,
      },

      {
        buyerName: textFilter,
      },

      {
        buyerEmail: textFilter,
      },

      {
        buyerGstin: textFilter,
      },

      {
        sellerLegalName: textFilter,
      },

      {
        subscription: {
          plan: {
            name: textFilter,
          },
        },
      },

      {
        subscription: {
          user: {
            is: {
              email: textFilter,
            },
          },
        },
      },

      {
        subscription: {
          institute: {
            is: {
              name: textFilter,
            },
          },
        },
      },

      {
        payment: {
          is: {
            providerOrderId: textFilter,
          },
        },
      },

      {
        payment: {
          is: {
            providerPaymentId: textFilter,
          },
        },
      },
    ];

    // UUID searches.

    if (isUuid(search)) {
      searchConditions.push(
        {
          id: search,
        },

        {
          paymentId: search,
        },

        {
          subscriptionId: search,
        },

        {
          subscription: {
            userId: search,
          },
        },

        {
          subscription: {
            instituteId: search,
          },
        }
      );
    }

    conditions.push({
      OR: searchConditions,
    });
  }

  return conditions.length > 0
    ? {
        AND: conditions,
      }
    : {};
}

// ============================================
// FORMAT INVOICE RESPONSE
// ============================================

function formatInvoice(invoice) {
  const subscription =
    invoice.subscription;

  const ownerType =
    subscription.plan.ownerType;

  return {
    ...invoice,

    invoiceId: invoice.id,

    subtotal:
      invoice.subtotal.toString(),

    gstRate:
      invoice.gstRate.toString(),

    cgstAmount:
      invoice.cgstAmount.toString(),

    sgstAmount:
      invoice.sgstAmount.toString(),

    igstAmount:
      invoice.igstAmount.toString(),

    totalAmount:
      invoice.totalAmount.toString(),

    amount:
      invoice.totalAmount.toString(),

    ownerType,

    owner: {
      type: ownerType,

      userId:
        subscription.userId,

      instituteId:
        subscription.instituteId,

      name:
        invoice.buyerName,

      email:
        invoice.buyerEmail,
    },

    user:
      subscription.user ?? null,

    institute:
      subscription.institute ?? null,

    plan: subscription.plan,

    subscription: {
      ...subscription,

      priceInclGst:
        subscription.priceInclGst.toString(),
    },

    payment: invoice.payment
      ? {
          ...invoice.payment,

          amountInclGst:
            invoice.payment.amountInclGst.toString(),
        }
      : null,

    paymentStatus:
      invoice.payment?.status ?? null,
  };
}

// ============================================
// INVOICE LIST RESPONSE
// ============================================

function formatInvoiceListItem(invoice) {
  const formatted = formatInvoice(invoice);

  return {
    id: formatted.id,

    invoiceId: formatted.invoiceId,

    invoiceNumber:
      formatted.invoiceNumber,

    subscriptionId:
      formatted.subscriptionId,

    paymentId:
      formatted.paymentId,

    status: formatted.status,

    documentType:
      formatted.documentType,

    currency: formatted.currency,

    subtotal: formatted.subtotal,

    gstRate: formatted.gstRate,

    cgstAmount: formatted.cgstAmount,

    sgstAmount: formatted.sgstAmount,

    igstAmount: formatted.igstAmount,

    totalAmount: formatted.totalAmount,

    amount: formatted.amount,

    buyerName: formatted.buyerName,

    buyerEmail: formatted.buyerEmail,

    issuedAt: formatted.issuedAt,

    createdAt: formatted.createdAt,

    ownerType: formatted.ownerType,

    owner: formatted.owner,

    plan: formatted.plan,

    paymentStatus:
      formatted.paymentStatus,
  };
}


// ============================================
// ADMIN PAYMENT SERVICE
// ============================================

class AdminPaymentService {


  // ==========================================
  // PLATFORM-WIDE PAYMENT HISTORY
  // ==========================================
  // ==========================================
  // PLATFORM-WIDE REFUND HISTORY
  // ==========================================

    // ==========================================
  // PLATFORM-WIDE INVOICE LIST
  // ==========================================

  async listInvoices(filters = {}) {
    const page = filters.page ?? 1;

    const limit = filters.limit ?? 20;

    const skip = (page - 1) * limit;

    const where = buildInvoiceWhere(filters);

    const [
      invoices,
      total,
      statusGroups,
      documentGroups,
      amountGroups,
    ] = await prisma.$transaction(
      [
        // Filtered invoice records.

        prisma.invoice.findMany({
          where,

          skip,

          take: limit,

          orderBy: [
            {
              issuedAt: "desc",
            },

            {
              id: "desc",
            },
          ],

          select: invoiceSelect,
        }),

        // Filtered record count.

        prisma.invoice.count({
          where,
        }),

        // Platform-wide status counts.

        prisma.invoice.groupBy({
          by: ["status"],

          _count: {
            _all: true,
          },
        }),

        // Document type counts.

        prisma.invoice.groupBy({
          by: ["documentType"],

          _count: {
            _all: true,
          },
        }),

        // Amounts grouped by
        // invoice status and currency.

        prisma.invoice.groupBy({
          by: ["currency", "status"],

          _sum: {
            subtotal: true,

            cgstAmount: true,

            sgstAmount: true,

            igstAmount: true,

            totalAmount: true,
          },

          _count: {
            _all: true,
          },
        }),
      ],

      {
        isolationLevel: "RepeatableRead",
      }
    );

    // ========================================
    // STATUS SUMMARY
    // ========================================

    const statusCounts = {
      ISSUED: 0,

      VOID: 0,
    };

    for (const group of statusGroups) {
      statusCounts[group.status] =
        group._count._all;
    }

    const totalInvoices =
      Object.values(statusCounts).reduce(
        (sum, count) => sum + count,

        0
      );

    // ========================================
    // DOCUMENT SUMMARY
    // ========================================

    const documentCounts = {
      COMMERCIAL: 0,

      GST_TAX_INVOICE: 0,
    };

    for (const group of documentGroups) {
      documentCounts[group.documentType] =
        group._count._all;
    }

    // ========================================
    // AMOUNT SUMMARY
    // ========================================

    const amountsByCurrencyAndStatus =
      amountGroups.map((group) => ({
        currency: group.currency,

        status: group.status,

        count: group._count._all,

        subtotal:
          group._sum.subtotal?.toString() ??
          "0",

        cgstAmount:
          group._sum.cgstAmount?.toString() ??
          "0",

        sgstAmount:
          group._sum.sgstAmount?.toString() ??
          "0",

        igstAmount:
          group._sum.igstAmount?.toString() ??
          "0",

        totalAmount:
          group._sum.totalAmount?.toString() ??
          "0",
      }));

    // ========================================
    // PAGINATION
    // ========================================

    const totalPages = Math.ceil(
      total / limit
    );

    return {
      items: invoices.map(
        formatInvoiceListItem
      ),

      summary: {
        totalInvoices,

        issuedInvoices:
          statusCounts.ISSUED,

        voidInvoices:
          statusCounts.VOID,

        commercialInvoices:
          documentCounts.COMMERCIAL,

        gstInvoices:
          documentCounts.GST_TAX_INVOICE,

        byStatus: statusCounts,

        byDocumentType: documentCounts,

        amountsByCurrencyAndStatus,
      },

      pagination: {
        page,

        limit,

        total,

        totalPages,

        hasNextPage:
          page < totalPages,

        hasPreviousPage:
          page > 1,
      },
    };
  }

  // ==========================================
  // PLATFORM INVOICE DETAILS
  // ==========================================

  async getInvoiceDetails(invoiceId) {
    const invoice =
      await prisma.invoice.findUnique({
        where: {
          id: invoiceId,
        },

        select: invoiceSelect,
      });

    if (!invoice) {
      throw createError(
        "Invoice not found.",

        404,

        "INVOICE_NOT_FOUND"
      );
    }

    return formatInvoice(invoice);
  }

  async listRefunds(filters = {}) {
    const page = filters.page ?? 1;

    const limit = filters.limit ?? 20;

    const skip = (page - 1) * limit;

    const where = buildRefundWhere(filters);

    const [
      refunds,
      total,
      statusGroups,
      amountGroups,
    ] = await prisma.$transaction(
      [
        // Refund records.

        prisma.paymentRefund.findMany({
          where,

          skip,

          take: limit,

          orderBy: [
            {
              createdAt: "desc",
            },
            {
              id: "desc",
            },
          ],

          select: refundSelect,
        }),

        // Filtered refund count.

        prisma.paymentRefund.count({
          where,
        }),

        // Platform-wide status counts.

        prisma.paymentRefund.groupBy({
          by: ["status"],

          _count: {
            _all: true,
          },
        }),

        // Amount totals grouped by
        // currency and refund status.

        prisma.paymentRefund.groupBy({
          by: ["currency", "status"],

          _sum: {
            amount: true,
          },

          _count: {
            _all: true,
          },
        }),
      ],

      {
        isolationLevel: "RepeatableRead",
      }
    );

    // ========================================
    // SUMMARY
    // ========================================

    const statusCounts = {
      CREATED: 0,

      PENDING: 0,

      SUCCEEDED: 0,

      FAILED: 0,

      PARTIALLY_REFUNDED: 0,

      REFUNDED: 0,

      EXPIRED: 0,
    };

    for (const group of statusGroups) {
      statusCounts[group.status] =
        group._count._all;
    }

    const totalRefunds = Object.values(
      statusCounts
    ).reduce(
      (sum, count) => sum + count,
      0
    );

    const amountsByCurrencyAndStatus =
      amountGroups.map((group) => ({
        currency: group.currency,

        status: group.status,

        amount:
          group._sum.amount?.toString() ??
          "0",

        count: group._count._all,
      }));

    const totalPages = Math.ceil(
      total / limit
    );

    return {
      items: refunds.map(formatRefund),

      summary: {
        totalRefunds,

        createdRefunds:
          statusCounts.CREATED,

        pendingRefunds:
          statusCounts.PENDING,

        succeededRefunds:
          statusCounts.SUCCEEDED,

        failedRefunds:
          statusCounts.FAILED,

        refundedRecords:
          statusCounts.REFUNDED,

        partiallyRefundedRecords:
          statusCounts.PARTIALLY_REFUNDED,

        expiredRefunds:
          statusCounts.EXPIRED,

        byStatus: statusCounts,

        amountsByCurrencyAndStatus,
      },

      pagination: {
        page,

        limit,

        total,

        totalPages,

        hasNextPage:
          page < totalPages,

        hasPreviousPage:
          page > 1,
      },
    };
  }

  // ==========================================
  // REFUND DETAILS
  // ==========================================

  async getRefundDetails(refundId) {
    const refund =
      await prisma.paymentRefund.findUnique({
        where: {
          id: refundId,
        },

        select: refundSelect,
      });

    if (!refund) {
      throw createError(
        "Refund not found.",

        404,

        "REFUND_NOT_FOUND"
      );
    }

    return formatRefund(refund);
  }

  async listPayments(filters = {}) {
    const page = filters.page ?? 1;

    const limit = filters.limit ?? 20;

    const skip = (page - 1) * limit;

    const where = buildWhere(filters);

    const [
      payments,
      total,
      statusGroups,
    ] = await prisma.$transaction(
      [
        // Payment list.

        prisma.payment.findMany({
          where,

          skip,

          take: limit,

          orderBy: [
            {
              createdAt: "desc",
            },
            {
              id: "desc",
            },
          ],

          select: paymentSelect,
        }),

        // Filtered record count.

        prisma.payment.count({
          where,
        }),

        // Platform-wide payment status counts.

        prisma.payment.groupBy({
          by: ["status"],

          _count: {
            _all: true,
          },
        }),
      ],
      {
        isolationLevel: "RepeatableRead",
      }
    );

    // ========================================
    // SUMMARY
    // ========================================

    const statusCounts = {
      CREATED: 0,

      PENDING: 0,

      SUCCEEDED: 0,

      FAILED: 0,

      PARTIALLY_REFUNDED: 0,

      REFUNDED: 0,

      EXPIRED: 0,
    };

    for (const group of statusGroups) {
      statusCounts[group.status] =
        group._count._all;
    }

    const totalPayments = Object.values(
      statusCounts
    ).reduce(
      (sum, count) => sum + count,
      0
    );

    // ========================================
    // PAGINATION
    // ========================================

    const totalPages = Math.ceil(
      total / limit
    );

    return {
      items: payments.map(formatPayment),

      summary: {
        totalPayments,

        createdPayments:
          statusCounts.CREATED,

        pendingPayments:
          statusCounts.PENDING,

        successfulPayments:
          statusCounts.SUCCEEDED,

        failedPayments:
          statusCounts.FAILED,

        partiallyRefundedPayments:
          statusCounts.PARTIALLY_REFUNDED,

        refundedPayments:
          statusCounts.REFUNDED,

        expiredPayments:
          statusCounts.EXPIRED,

        byStatus: statusCounts,
      },

      pagination: {
        page,

        limit,

        total,

        totalPages,

        hasNextPage:
          page < totalPages,

        hasPreviousPage:
          page > 1,
      },
    };
  }

  // ==========================================
  // PLATFORM-WIDE PAYMENT DETAILS
  // ==========================================

  async getPaymentDetails(paymentId) {
    const payment =
      await prisma.payment.findUnique({
        where: {
          id: paymentId,
        },

        select: paymentSelect,
      });

    if (!payment) {
      throw createError(
        "Payment not found.",
        404,
        "PAYMENT_NOT_FOUND"
      );
    }

    return formatPayment(payment);
  }
}

// ============================================
// EXPORT
// ============================================

module.exports =
  new AdminPaymentService();