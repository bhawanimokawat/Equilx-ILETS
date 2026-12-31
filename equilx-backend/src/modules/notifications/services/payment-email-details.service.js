
function clean(value) {
  return String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .trim()
    .slice(0, 250) || "Not available";
}

function first(...values) {
  return values.find(
    value =>
      typeof value === "string" &&
      value.trim()
  ) || null;
}

async function buildPaymentReceivedEmail({
  database,
  notification
}) {

  // Only Super Admin receives payment details.

  if (
    notification?.user?.platformRole !== "SUPER_ADMIN" ||
    notification.resourceType !== "PAYMENT_SUCCEEDED"
  ) {
    return null;
  }

  const id = notification.resourceId;

  if (
    typeof id !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  ) {
    return null;
  }

  let payment;

  try {
    payment = await database.payment.findUnique({

      where: { id },

      select: {
        id: true,
        amountInclGst: true,
        currency: true,
        paidAt: true,
        status: true,
        provider: true,
        providerPaymentId: true,

        invoices: {
          select: {
            invoiceNumber: true,
            buyerName: true,
            buyerEmail: true
          },
          take: 1
        },

        subscription: {
          select: {
            id: true,
            status: true,
            startsAt: true,
            endsAt: true,

            plan: {
              select: {
                name: true
              }
            },

            user: {
              select: {
                email: true,

                profile: {
                  select: {
                    name: true,
                    billingName: true,
                    billingEmail: true
                  }
                }
              }
            },

            institute: {
              select: {
                name: true,
                email: true,
                billingLegalName: true,
                billingEmail: true
              }
            }
          }
        }
      }
    });

  } catch (error) {

    console.error(
      "[PAYMENT EMAIL DETAILS] Lookup failed",
      error?.code || "LOOKUP_FAILED"
    );

    return null;
  }

  if (
    !payment?.paidAt ||
    ![
      "SUCCEEDED",
      "PARTIALLY_REFUNDED",
      "REFUNDED"
    ].includes(payment.status)
  ) {
    return null;
  }

  const sub = payment.subscription;
  const invoice = payment.invoices[0];
  const profile = sub.user?.profile;

  const name = first(
    invoice?.buyerName,
    profile?.billingName,
    profile?.name,
    sub.institute?.billingLegalName,
    sub.institute?.name
  );

  const email = first(
    invoice?.buyerEmail,
    profile?.billingEmail,
    sub.user?.email,
    sub.institute?.billingEmail,
    sub.institute?.email
  );

  const formatDate = date => date

    ? new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true
      }).format(new Date(date)) + " IST"

    : "Not available";

  return {

    to: notification.user.email,

    subject: "Equilx | Payment received",

    text: [

      "Hello,",

      "A subscription payment was successfully recorded.",

      "",

      "Amount received (incl. GST): " +
        clean(payment.currency) + " " +
        payment.amountInclGst.toFixed(2),

      "Customer type: " +
        (sub.institute ? "Institute" : "Individual"),

      "Billing name: " + clean(name),

      "Billing email: " + clean(email),

      "Account name: " +
        clean(first(
          profile?.name,
          sub.institute?.name
        )),

      "Account email: " +
        clean(first(
          sub.user?.email,
          sub.institute?.email
        )),

      "Plan: " + clean(sub.plan.name),

      "Payment date and time: " +
        formatDate(payment.paidAt),

      "Current payment status: " +
        clean(payment.status),

      "Current subscription status: " +
        clean(sub.status),

      "Subscription starts: " +
        formatDate(sub.startsAt),

      "Subscription ends: " +
        (
          sub.endsAt
            ? formatDate(sub.endsAt)
            : "No end date recorded"
        ),

      "Payment provider: " +
        clean(payment.provider),

      "Provider payment ID: " +
        clean(payment.providerPaymentId),

      "Payment ID: " +
        clean(payment.id),

      "Invoice number: " +
        clean(invoice?.invoiceNumber),

      "",

      "Sign in to Equilx Super Admin for the complete payment and invoice.",

      "Regards,",

      "Equilx Team"

    ].join("\n")
  };
}

module.exports = {
  buildPaymentReceivedEmail
};
