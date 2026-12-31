
const subjects = Object.freeze({
  INSTITUTE_CREATED: "New institute registered",

  PAYMENT_SUCCEEDED: "Payment received",
  SUBSCRIPTION_RENEWED: "Subscription renewed",

  REFUND_PENDING: "Refund initiated",
  REFUND_COMPLETED: "Refund completed",
  REFUND_FAILED: "Refund failed",

  AI_DAILY_BUDGET_REACHED: "Daily AI budget reached",
  AI_MONTHLY_BUDGET_REACHED: "Monthly AI budget reached",
  AI_MODEL_ROUTE_UNAVAILABLE: "AI model route unavailable",
  AI_MODEL_ROUTING_FAILURES: "Repeated AI routing failures",
  AI_QUEUE_BACKLOG_HIGH: "AI queue backlog high",
  AI_JOB_RETRIES_EXHAUSTED: "AI job retries exhausted",
  AI_QUEUE_ENQUEUE_FAILED: "AI queue registration failed",

  SYSTEM_REDIS_UNAVAILABLE: "Redis unavailable",
  SYSTEM_QUEUE_REDIS_UNAVAILABLE: "AI queue Redis unavailable",
  SYSTEM_STORAGE_UNAVAILABLE: "File storage unavailable",
  SYSTEM_AI_CONFIGURATION_ERROR: "AI configuration error",
  SYSTEM_CPU_USAGE_HIGH: "High system CPU usage",
  SYSTEM_MEMORY_USAGE_HIGH: "High system memory usage",

  SECURITY_EVENT: "Security alert",

  DELETION_REQUEST_CREATED: "Data deletion requested",
  DELETION_REQUEST_COMPLETED: "Data deletion completed",
  DELETION_REQUEST_FAILED: "Data deletion failed",

  RETENTION_JOB_FAILED: "Retention job failed",
  CAMBRIDGE_IMPORT_FAILED: "Cambridge import failed",

  SUPPORT_MESSAGE_RECEIVED: "New support message",
  SUPER_ADMIN_DAILY_SUMMARY: "Daily platform summary"
});

function applyAdminEmailPolicy(input) {
  const kind = input.resourceType;

  const sendEmail =
    input.sendEmail === true ||
    (
      kind !== "SECURITY_EVENT" &&
      Object.hasOwn(subjects, kind)
    );

  const stableEvents = [
    "INSTITUTE_CREATED",
    "PAYMENT_SUCCEEDED",
    "SUBSCRIPTION_RENEWED",
    "REFUND_PENDING",
    "REFUND_COMPLETED",
    "REFUND_FAILED"
  ];

  const result = {
    ...input,
    sendEmail
  };

  if (
    !input.deduplication &&
    input.resourceId &&
    stableEvents.includes(kind)
  ) {
    result.deduplication = {
      eventType: kind,
      eventId: input.resourceId
    };
  }

  return result;
}

function adminAlertDeliveries(admin, now, getEmailEligibility) {
  const deliveries = [];

  if (admin.notificationPreference?.inAppEnabled !== false) {
    deliveries.push({
      channel: "IN_APP",
      status: "SENT",
      sentAt: now
    });
  }

  if (
    getEmailEligibility({
      type: "SYSTEM",
      user: admin
    }).eligible
  ) {
    deliveries.push({
      channel: "EMAIL",
      status: "PENDING",
      nextAttemptAt: now
    });
  }

  return deliveries;
}

function buildAdminEmail(notification) {
  if (
    notification.user?.platformRole !== "SUPER_ADMIN" ||
    !Object.hasOwn(subjects, notification.resourceType)
  ) {
    return null;
  }

  let text =
    "An important platform event requires your attention: " +
    subjects[notification.resourceType] + ".";

  if (notification.resourceType === "SUPER_ADMIN_DAILY_SUMMARY") {
    const body = notification.body || "";

    const safe = /^Date \(IST\): \d{4}-\d{2}-\d{2}\nNew user accounts: \d+\nNew institutes: \d+\nPayments received: \d+\nPaid subscription starts: \d+\nMock tests submitted: \d+\nAI evaluations completed: \d+\nCoupons applied: \d+\nGross captured payments: (?:None|[A-Z]{3} \d+\.\d{2}(?:, [A-Z]{3} \d+\.\d{2})*)$/;

    if (safe.test(body)) {
      text = body;
    }
  }

  return {
    to: notification.user.email,

    subject:
      "Equilx | " + subjects[notification.resourceType],

    text: [
      "Hello,",
      text,
      "Sign in to Equilx Super Admin to review details.",
      "Regards,\nEquilx Team"
    ].join("\n\n")
  };
}

module.exports = {
  applyAdminEmailPolicy,
  adminAlertDeliveries,
  buildAdminEmail
};
