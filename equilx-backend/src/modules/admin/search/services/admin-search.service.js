const { prisma } = require("../../../../config/database");

// ==================================================
// SUPPORTED SEARCH CATEGORIES
// ==================================================

const SEARCH_TYPES = [
  "USERS",
  "INSTITUTES",
  "BOOKS",
  "TESTS",
  "PAYMENTS",
  "SUBSCRIPTIONS",
  "COUPONS",
  "PLANS",
];

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ==================================================
// SEARCH HELPERS
// ==================================================

function escapeSearchValue(value) {
  return value.replace(/[\\%_]/g, "\\$&");
}

function buildTextFilter(value) {
  return {
    contains: escapeSearchValue(value),

    mode: "insensitive",
  };
}

function buildSearchConditions(query, conditions) {
  const filters = [...conditions];

  if (UUID_PATTERN.test(query)) {
    filters.unshift({
      id: query,
    });
  }

  return {
    OR: filters,
  };
}

function createSearchResult({
  id,
  type,
  title,
  subtitle = null,
  status = null,
  createdAt,
}) {
  return {
    id,

    type,

    title,

    subtitle,

    status,

    createdAt,
  };
}

async function searchGroup({
  model,
  type,
  where,
  select,
  limit,
  serialize,
}) {
  const records = await model.findMany({
    where,

    select,

    orderBy: [
      {
        createdAt: "desc",
      },

      {
        id: "asc",
      },
    ],

    take: limit + 1,
  });

  return {
    type,

    hasMore: records.length > limit,

    items: records
      .slice(0, limit)
      .map(serialize),
  };
}

// ==================================================
// SEARCH USERS
// ==================================================

async function searchUsers(database, query, limit) {
  const text = buildTextFilter(query);

  return searchGroup({
    model: database.user,

    type: "USERS",

    where: buildSearchConditions(query, [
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
    ]),

    select: {
      id: true,

      email: true,

      platformRole: true,

      isActive: true,

      createdAt: true,

      profile: {
        select: {
          name: true,
        },
      },
    },

    limit,

    serialize: (user) =>
      createSearchResult({
        id: user.id,

        type: "USERS",

        title:
          user.profile?.name ||
          user.email,

        subtitle: user.email,

        status: user.isActive
          ? "ACTIVE"
          : "INACTIVE",

        createdAt: user.createdAt,
      }),
  });
}

// ==================================================
// SEARCH INSTITUTES
// ==================================================

async function searchInstitutes(
  database,
  query,
  limit
) {
  const text = buildTextFilter(query);

  return searchGroup({
    model: database.institute,

    type: "INSTITUTES",

    where: buildSearchConditions(query, [
      {
        name: text,
      },

      {
        slug: text,
      },

      {
        code: text,
      },
    ]),

    select: {
      id: true,

      name: true,

      slug: true,

      code: true,

      status: true,

      createdAt: true,
    },

    limit,

    serialize: (institute) =>
      createSearchResult({
        id: institute.id,

        type: "INSTITUTES",

        title: institute.name,

        subtitle:
          institute.code ||
          institute.slug,

        status: institute.status,

        createdAt: institute.createdAt,
      }),
  });
}

// ==================================================
// SEARCH CAMBRIDGE BOOKS
// ==================================================

async function searchBooks(
  database,
  query,
  limit
) {
  const text = buildTextFilter(query);

  return searchGroup({
    model: database.book,

    type: "BOOKS",

    where: buildSearchConditions(query, [
      {
        title: text,
      },

      {
        publisher: text,
      },
    ]),

    select: {
      id: true,

      title: true,

      publisher: true,

      bookNumber: true,

      category: true,

      isActive: true,

      createdAt: true,
    },

    limit,

    serialize: (book) =>
      createSearchResult({
        id: book.id,

        type: "BOOKS",

        title: book.title,

        subtitle:
          [
            book.publisher,
            book.category,
          ]
            .filter(Boolean)
            .join(" | ") || null,

        status: book.isActive
          ? "ACTIVE"
          : "INACTIVE",

        createdAt: book.createdAt,
      }),
  });
}

// ==================================================
// SEARCH CAMBRIDGE TESTS
// ==================================================

async function searchTests(
  database,
  query,
  limit
) {
  const text = buildTextFilter(query);

  return searchGroup({
    model: database.test,

    type: "TESTS",

    where: buildSearchConditions(query, [
      {
        title: text,
      },

      {
        book: {
          is: {
            title: text,
          },
        },
      },
    ]),

    select: {
      id: true,

      title: true,

      category: true,

      testNumber: true,

      testType: true,

      status: true,

      createdAt: true,

      book: {
        select: {
          title: true,
        },
      },
    },

    limit,

    serialize: (test) =>
      createSearchResult({
        id: test.id,

        type: "TESTS",

        title: test.title,

        subtitle: [
          test.book?.title,
          `Test ${test.testNumber}`,
          test.category,
        ]
          .filter(Boolean)
          .join(" | "),

        status: test.status,

        createdAt: test.createdAt,
      }),
  });
}

// ==================================================
// SEARCH PAYMENTS
// ==================================================

async function searchPayments(
  database,
  query,
  limit
) {
  const text = buildTextFilter(query);

  return searchGroup({
    model: database.payment,

    type: "PAYMENTS",

    where: buildSearchConditions(query, [
      {
        providerOrderId: text,
      },

      {
        providerPaymentId: text,
      },
    ]),

    select: {
      id: true,

      providerOrderId: true,

      providerPaymentId: true,

      amountInclGst: true,

      currency: true,

      status: true,

      createdAt: true,
    },

    limit,

    serialize: (payment) =>
      createSearchResult({
        id: payment.id,

        type: "PAYMENTS",

        title:
          payment.providerPaymentId ||
          payment.providerOrderId ||
          payment.id,

        subtitle:
          `${payment.currency} ` +
          payment.amountInclGst.toString(),

        status: payment.status,

        createdAt: payment.createdAt,
      }),
  });
}

// ==================================================
// SEARCH SUBSCRIPTIONS
// ==================================================

async function searchSubscriptions(
  database,
  query,
  limit
) {
  const text = buildTextFilter(query);

  return searchGroup({
    model: database.subscription,

    type: "SUBSCRIPTIONS",

    where: buildSearchConditions(query, [
      {
        plan: {
          is: {
            name: text,
          },
        },
      },

      {
        user: {
          is: {
            OR: [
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
            ],
          },
        },
      },

      {
        institute: {
          is: {
            name: text,
          },
        },
      },
    ]),

    select: {
      id: true,

      status: true,

      createdAt: true,

      plan: {
        select: {
          name: true,
        },
      },

      user: {
        select: {
          email: true,

          profile: {
            select: {
              name: true,
            },
          },
        },
      },

      institute: {
        select: {
          name: true,
        },
      },
    },

    limit,

    serialize: (subscription) =>
      createSearchResult({
        id: subscription.id,

        type: "SUBSCRIPTIONS",

        title:
          subscription.plan?.name ||
          "Subscription",

        subtitle:
          subscription.institute?.name ||
          subscription.user?.profile?.name ||
          subscription.user?.email ||
          null,

        status: subscription.status,

        createdAt: subscription.createdAt,
      }),
  });
}

// ==================================================
// SEARCH COUPONS
// ==================================================

async function searchCoupons(
  database,
  query,
  limit
) {
  const text = buildTextFilter(query);

  return searchGroup({
    model: database.coupon,

    type: "COUPONS",

    where: buildSearchConditions(query, [
      {
        code: text,
      },

      {
        name: text,
      },
    ]),

    select: {
      id: true,

      code: true,

      name: true,

      isActive: true,

      startsAt: true,

      expiresAt: true,

      createdAt: true,
    },

    limit,

    serialize: (coupon) => {
      const now = new Date();

      let status = "ACTIVE";

      if (!coupon.isActive) {
        status = "INACTIVE";
      } else if (
        coupon.expiresAt &&
        coupon.expiresAt <= now
      ) {
        status = "EXPIRED";
      } else if (
        coupon.startsAt > now
      ) {
        status = "UPCOMING";
      }

      return createSearchResult({
        id: coupon.id,

        type: "COUPONS",

        title: coupon.code,

        subtitle: coupon.name,

        status,

        createdAt: coupon.createdAt,
      });
    },
  });
}

// ==================================================
// SEARCH SUBSCRIPTION PLANS
// ==================================================

async function searchPlans(
  database,
  query,
  limit
) {
  const text = buildTextFilter(query);

  return searchGroup({
    model: database.plan,

    type: "PLANS",

    where: buildSearchConditions(query, [
      {
        name: text,
      },
    ]),

    select: {
      id: true,

      code: true,

      name: true,

      ownerType: true,

      isActive: true,

      createdAt: true,
    },

    limit,

    serialize: (plan) =>
      createSearchResult({
        id: plan.id,

        type: "PLANS",

        title: plan.name,

        subtitle:
          `${plan.code} | ${plan.ownerType}`,

        status: plan.isActive
          ? "ACTIVE"
          : "INACTIVE",

        createdAt: plan.createdAt,
      }),
  });
}

// ==================================================
// SEARCH HANDLER REGISTRY
// ==================================================

const SEARCH_HANDLERS = {
  USERS: searchUsers,

  INSTITUTES: searchInstitutes,

  BOOKS: searchBooks,

  TESTS: searchTests,

  PAYMENTS: searchPayments,

  SUBSCRIPTIONS: searchSubscriptions,

  COUPONS: searchCoupons,

  PLANS: searchPlans,
};

// ==================================================
// GLOBAL PLATFORM SEARCH
// ==================================================

async function searchPlatform({
  q,

  type = "ALL",

  limit = 5,

  database = prisma,
}) {
  const query =
    typeof q === "string"
      ? q.trim()
      : "";

  if (
    query.length < 2 ||
    query.length > 100
  ) {
    throw Object.assign(
      new Error(
        "Search must contain between 2 and 100 characters."
      ),

      {
        statusCode: 400,

        code: "INVALID_SEARCH_QUERY",
      }
    );
  }

  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 20
  ) {
    throw Object.assign(
      new Error("Invalid search limit."),

      {
        statusCode: 400,

        code: "INVALID_SEARCH_LIMIT",
      }
    );
  }

  if (
    type !== "ALL" &&
    !SEARCH_TYPES.includes(type)
  ) {
    throw Object.assign(
      new Error("Invalid search category."),

      {
        statusCode: 400,

        code: "INVALID_SEARCH_TYPE",
      }
    );
  }

  const selectedTypes =
    type === "ALL"
      ? SEARCH_TYPES
      : [type];

  const groups = await Promise.all(
    selectedTypes.map(
      (selectedType) =>
        SEARCH_HANDLERS[selectedType](
          database,
          query,
          limit
        )
    )
  );

  const totalReturned = groups.reduce(
    (total, group) =>
      total + group.items.length,

    0
  );

  return {
    query,

    type,

    limitPerType: limit,

    totalReturned,

    hasMore: groups.some(
      (group) => group.hasMore
    ),

    groups,
  };
}

// ==================================================
// EXPORTS
// ==================================================

module.exports = {
  SEARCH_TYPES,

  escapeSearchValue,

  buildTextFilter,

  searchPlatform,
};