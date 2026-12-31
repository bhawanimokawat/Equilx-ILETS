
const offset = 330 * 60000;
const dayMs = 86400000;

let completedDay = null;

function getSummaryWindow(now) {
  const shifted = new Date(now.getTime() + offset);

  if (shifted.getUTCHours() < 9) {
    return null;
  }

  const midnight = Date.UTC(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    shifted.getUTCDate()
  ) - offset;

  const start = new Date(midnight - dayMs);

  return {
    date: new Date(start.getTime() + offset)
      .toISOString().slice(0, 10),

    start,
    end: new Date(midnight)
  };
}

async function publishDailySummary({
  now = new Date(),
  database,
  notify
} = {}) {
  const window = getSummaryWindow(now);

  if (!window || completedDay === window.date) {
    return null;
  }

  database ??= require("../../../config/database").prisma;

  notify ??=
    require("./notification-publisher.service").notifySuperAdmins;

  const range = {
    gte: window.start,
    lt: window.end
  };

  const paid = {
    paidAt: range
  };

  const ai = {
    source: "AI",
    status: "COMPLETED",
    evaluatedAt: range
  };

  const [
    users,
    institutes,
    payments,
    subscriptions,
    mocks,
    writing,
    speaking,
    coupons,
    gross
  ] = await Promise.all([

    database.user.count({
      where: {
        platformRole: "USER",
        createdAt: range
      }
    }),

    database.institute.count({
      where: {
        createdAt: range
      }
    }),

    database.payment.count({
      where: paid
    }),

    database.subscription.count({
      where: {
        startsAt: range,
        payments: {
          some: {
            paidAt: { not: null }
          }
        }
      }
    }),

    database.attempt.count({
      where: {
        usageType: "FULL_MOCK",
        submittedAt: range
      }
    }),

    database.writingEvaluation.count({
      where: ai
    }),

    database.speakingEvaluation.count({
      where: ai
    }),

    database.couponRedemption.count({
      where: {
        appliedAt: range
      }
    }),

    database.payment.groupBy({
      by: ["currency"],
      where: paid,
      _sum: {
        amountInclGst: true
      }
    })
  ]);

  const currencies = gross.map(row => {
    if (!/^[A-Z]{3}$/.test(row.currency)) {
      throw Error("INVALID_SUMMARY_CURRENCY");
    }

    return row.currency + " " +
      row._sum.amountInclGst.toFixed(2);

  }).join(", ") || "None";

  const body = [
    "Date (IST): " + window.date,
    "New user accounts: " + users,
    "New institutes: " + institutes,
    "Payments received: " + payments,
    "Paid subscription starts: " + subscriptions,
    "Mock tests submitted: " + mocks,
    "AI evaluations completed: " + (writing + speaking),
    "Coupons applied: " + coupons,
    "Gross captured payments: " + currencies
  ].join("\n");

  const result = await notify({
    type: "SYSTEM",
    title: "Daily platform summary",
    body,

    resourceType: "SUPER_ADMIN_DAILY_SUMMARY",
    resourceId: window.date,

    sendEmail: true,

    deduplication: {
      eventType: "SUPER_ADMIN_DAILY_SUMMARY",
      eventId: window.date
    }
  });

  if (result.failedCount === 0) {
    completedDay = window.date;
  }

  return result;
}

module.exports = {
  getSummaryWindow,
  publishDailySummary
};
