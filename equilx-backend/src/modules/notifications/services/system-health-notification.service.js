const os = require("node:os");

const { createHash } = require("node:crypto");

const {
  getSystemHealth,
  getResourceMetrics,
} = require(
  "../../admin/dashboard/services/system-health.service"
);

const {
  notifySuperAdmins,
} = require("./notification-publisher.service");

// ==================================================
// MONITOR CONFIGURATION
// ==================================================

const MONITOR_INTERVAL_MS = 60 * 1000;

const ALERT_COOLDOWN_MS = 60 * 60 * 1000;

const CPU_THRESHOLD = 95;

const MEMORY_THRESHOLD = 95;

const HOST_KEY = createHash("sha256")
  .update(os.hostname())
  .digest("hex")
  .slice(0, 24);

let monitorInterval = null;

let activeMonitorCheck = null;

// ==================================================
// RESOURCE VALIDATION
// ==================================================

function isValidPercentage(value) {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
  );
}

// ==================================================
// BUILD SYSTEM HEALTH ALERT CANDIDATES
// ==================================================

function buildSystemHealthCandidates({
  health,
  resources = null,
  hostKey = HOST_KEY,
}) {
  const candidates = [];

  const services = Array.isArray(health?.services)
    ? health.services
    : [];

  const serviceMap = new Map(
    services.map(service => [
      service.key,
      service,
    ])
  );

  // ================================================
  // 1. SOCKET.IO REDIS
  // ================================================

  const redis = serviceMap.get("redis");

  if (redis?.status === "UNAVAILABLE") {
    candidates.push({
      resourceType: "SYSTEM_REDIS_UNAVAILABLE",

      resourceId: "socket-redis",

      title: "Redis Service Unavailable",

      body: [
        "Socket.IO Redis health check failed.",
        "Real-time communication may be affected.",
        "Review System Health and Redis connectivity.",
      ].join(" "),
    });
  }

  // ================================================
  // 2. AI QUEUE REDIS
  // ================================================

  const queueRedis =
    serviceMap.get("queueRedis");

  if (queueRedis?.status === "UNAVAILABLE") {
    candidates.push({
      resourceType:
        "SYSTEM_QUEUE_REDIS_UNAVAILABLE",

      resourceId: "ai-queue-redis",

      title: "AI Queue Redis Unavailable",

      body: [
        "AI queue Redis health check failed.",
        "Background AI job processing may be affected.",
        "Review Redis and AI worker connectivity.",
      ].join(" "),
    });
  }

  // ================================================
  // 3. STORAGE LOCATIONS
  // ================================================

  const storage =
    serviceMap.get("storage");

  const locations =
    Array.isArray(storage?.locations)
      ? storage.locations
      : [];

  for (const location of locations) {

    // Missing directories that have not been
    // initialized are not confirmed storage failures.

    if (location.status !== "UNAVAILABLE") {
      continue;
    }

    candidates.push({
      resourceType:
        "SYSTEM_STORAGE_UNAVAILABLE",

      resourceId:
        `${hostKey}:${location.key}`,

      title:
        "File Storage Unavailable",

      body: [
        `Storage location: ${location.name}.`,
        "The directory access health check failed.",
        "Review storage configuration and permissions.",
      ].join(" "),
    });
  }

  // ================================================
  // 4. AI PROVIDER CONFIGURATION
  // ================================================

  const ai = serviceMap.get("ai");

  if (
    ai?.status === "UNAVAILABLE" &&
    (
      ai.configured === false ||
      ai.supported === false
    )
  ) {
    candidates.push({
      resourceType:
        "SYSTEM_AI_CONFIGURATION_ERROR",

      resourceId:
        `${hostKey}:ai-configuration`,

      title:
        "AI Provider Configuration Error",

      body: [
        "AI provider configuration is missing or unsupported.",
        "External provider availability has not been tested.",
        "Review AI Settings and server configuration.",
      ].join(" "),
    });
  }

  // ================================================
  // 5. HOST CPU USAGE
  // ================================================

  const cpuUsage =
    resources?.cpu?.hostUsagePercent;

  if (
    isValidPercentage(cpuUsage) &&
    cpuUsage >= CPU_THRESHOLD
  ) {
    candidates.push({
      resourceType:
        "SYSTEM_CPU_USAGE_HIGH",

      resourceId:
        `${hostKey}:cpu`,

      title:
        "High Host CPU Usage",

      body: [
        `Sampled CPU utilization: ${cpuUsage.toFixed(2)}%.`,
        `Alert threshold: ${CPU_THRESHOLD}%.`,
        "Review backend resource utilization.",
      ].join(" "),
    });
  }

  // ================================================
  // 6. HOST MEMORY USAGE
  // ================================================

  const memoryUsage =
    resources?.memory?.host?.usagePercent;

  if (
    isValidPercentage(memoryUsage) &&
    memoryUsage >= MEMORY_THRESHOLD
  ) {
    candidates.push({
      resourceType:
        "SYSTEM_MEMORY_USAGE_HIGH",

      resourceId:
        `${hostKey}:memory`,

      title:
        "High Host Memory Usage",

      body: [
        `Sampled memory utilization: ${memoryUsage.toFixed(2)}%.`,
        `Alert threshold: ${MEMORY_THRESHOLD}%.`,
        "Review backend memory consumption.",
      ].join(" "),
    });
  }

  return candidates;
}

// ==================================================
// EXECUTE SYSTEM HEALTH MONITORING
// ==================================================

async function runSystemHealthAlerts({
  readHealth = getSystemHealth,
  readResources = getResourceMetrics,
  notify = notifySuperAdmins,
  dryRun = false,
} = {}) {
  try {
    const health = await readHealth();

    const services =
      Array.isArray(health?.services)
        ? health.services
        : [];

    const databaseHealth =
      services.find(
        service => service.key === "database"
      );

    // Database-backed notifications cannot
    // reliably be written during a database outage.

    if (
      databaseHealth?.status !== "OPERATIONAL"
    ) {
      console.error(
        "[SYSTEM HEALTH MONITOR] Database health could not be confirmed.",
        {
          status:
            databaseHealth?.status || "UNKNOWN",
        }
      );

      return {
        skipped: true,

        dryRun,

        reason:
          "DATABASE_HEALTH_NOT_CONFIRMED",

        databaseStatus:
          databaseHealth?.status || "UNKNOWN",

        createdCount: 0,
      };
    }

    // Resource monitoring failure should not
    // prevent service connectivity alerts.

    let resources = null;

    try {
      resources = await readResources();

    } catch {
      console.error(
        "[SYSTEM HEALTH MONITOR] Resource metrics unavailable."
      );
    }

    const candidates =
      buildSystemHealthCandidates({
        health,
        resources,
      });

    const unknownServices =
      services
        .filter(
          service =>
            service.status === "UNKNOWN"
        )
        .map(
          service => service.key
        );

    if (unknownServices.length) {
      console.warn(
        "[SYSTEM HEALTH MONITOR] Unverified health checks.",
        unknownServices
      );
    }

    const result = {
      dryRun,

      checkedAt:
        new Date().toISOString(),

      overallStatus:
        health.overallStatus,

      cpuUsage:
        resources?.cpu?.hostUsagePercent ??
        null,

      memoryUsage:
        resources?.memory?.host?.usagePercent ??
        null,

      alertCandidates:
        candidates,

      unknownServices,

      createdCount: 0,

      skippedCount: 0,

      failedCount: 0,

      notificationIds: [],
    };

    if (dryRun) {
      return {
        ...result,
        skipped: true,
      };
    }

    // ==============================================
    // PUBLISH CONFIRMED ALERTS
    // ==============================================

    for (const candidate of candidates) {

      try {
        const published = await notify({
          type: "SYSTEM",

          title: candidate.title,

          body: candidate.body,

          resourceType:
            candidate.resourceType,

          resourceId:
            candidate.resourceId,

          sendEmail: false,

          deduplication: {
            eventType:
              candidate.resourceType,

            eventId:
              candidate.resourceId,

            expiresAt: new Date(
              Date.now() +
              ALERT_COOLDOWN_MS
            ),
          },
        });

        result.createdCount +=
          published.createdCount || 0;

        result.skippedCount +=
          published.skippedCount || 0;

        result.failedCount +=
          published.failedCount || 0;

        result.notificationIds.push(
          ...(published.notificationIds || [])
        );

      } catch (error) {

        result.failedCount += 1;

        console.error(
          "[SYSTEM HEALTH MONITOR] Notification failed.",
          {
            event:
              candidate.resourceType,

            code:
              error?.code || "UNKNOWN",
          }
        );
      }
    }

    return {
      ...result,

      skipped:
        result.createdCount === 0,
    };

  } catch (error) {

    console.error(
      "[SYSTEM HEALTH MONITOR] Health monitoring failed.",
      {
        code:
          error?.code || "UNKNOWN",
      }
    );

    return {
      skipped: true,

      reason:
        "SYSTEM_HEALTH_MONITOR_FAILED",

      createdCount: 0,
    };
  }
}

// ==================================================
// SCHEDULER TICK
// ==================================================

function runMonitorTick() {

  // Prevent overlapping checks in this process.

  if (activeMonitorCheck) {
    return activeMonitorCheck;
  }

  activeMonitorCheck =
    runSystemHealthAlerts()
      .then(result => {

        console.log(
          "[SYSTEM HEALTH MONITOR] Check completed.",
          {
            status:
              result.overallStatus ||
              "UNKNOWN",

            candidates:
              result.alertCandidates?.length ||
              0,

            created:
              result.createdCount || 0,

            skipped:
              result.skippedCount || 0,

            failed:
              result.failedCount || 0,

            reason:
              result.reason || null,
          }
        );

      })
      .catch(error => {

        console.error(
          "[SYSTEM HEALTH MONITOR] Scheduler failed.",
          error?.code || "UNKNOWN"
        );

      })
      .finally(() => {
        activeMonitorCheck = null;
      });

  return activeMonitorCheck;
}

// ==================================================
// START MONITOR
// ==================================================

function startSystemHealthMonitor() {

  if (monitorInterval) {
    return;
  }

  monitorInterval = setInterval(
    runMonitorTick,
    MONITOR_INTERVAL_MS
  );

  monitorInterval.unref();

  console.log(
    "[SYSTEM HEALTH MONITOR] Started successfully."
  );

  void runMonitorTick();
}

// ==================================================
// STOP MONITOR
// ==================================================

async function stopSystemHealthMonitor() {

  if (monitorInterval) {

    clearInterval(monitorInterval);

    monitorInterval = null;
  }

  if (activeMonitorCheck) {
    await activeMonitorCheck;
  }

  console.log(
    "[SYSTEM HEALTH MONITOR] Stopped."
  );
}

// ==================================================
// EXPORTS
// ==================================================

module.exports = {
  CPU_THRESHOLD,

  MEMORY_THRESHOLD,

  ALERT_COOLDOWN_MS,

  buildSystemHealthCandidates,

  runSystemHealthAlerts,

  startSystemHealthMonitor,

  stopSystemHealthMonitor,
};