const fs = require("node:fs/promises");
const { constants } = require("node:fs");
const path = require("node:path");
const { performance } = require("node:perf_hooks");

const os = require("node:os");

const {
  setTimeout: delay,
} = require("node:timers/promises");

const {
  prisma,
} = require("../../../../config/database");

const {
  getRedisClients,
} = require("../../../../config/redis");

const {
  connection: aiQueueConnection,
} = require("../../../ai/queues/ai.queue");

const aiConfig = require("../../../ai/config/ai.config");

// ============================================
// HEALTH CHECK CONFIGURATION
// ============================================

const CHECK_TIMEOUT_MS = 3000;

const CACHE_DURATION_MS = 10000;

const pendingChecks = new Map();

let cachedHealth = null;

let cacheExpiresAt = 0;

let activeHealthRequest = null;

// ============================================
// HEALTH CHECK ERROR
// ============================================

function createHealthError(code) {
  const error = new Error(code);

  error.healthCode = code;

  return error;
}

// ============================================
// EXECUTE HEALTH CHECK WITH TIMEOUT
// ============================================

async function runHealthCheck({
  key,
  name,
  check,
}) {
  const startedAt = performance.now();

  let timer;

  try {
    // Reuse an unfinished check instead of
    // starting unlimited duplicate requests.

    let operation = pendingChecks.get(key);

    if (!operation) {
      operation = Promise.resolve().then(check);

      pendingChecks.set(key, operation);

      const clearPendingCheck = () => {
        if (pendingChecks.get(key) === operation) {
          pendingChecks.delete(key);
        }
      };

      operation.then(
        clearPendingCheck,
        clearPendingCheck
      );
    }

    const result = await Promise.race([
      operation,

      new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(
            createHealthError("CHECK_TIMEOUT")
          );
        }, CHECK_TIMEOUT_MS);
      }),
    ]);

    return {
      key,

      name,

      status: result?.status || "OPERATIONAL",

      responseTimeMs: Math.round(
        performance.now() - startedAt
      ),

      ...(result || {}),

      checkedAt: new Date().toISOString(),
    };
  } catch (error) {
    const code =
      error.healthCode || "CHECK_FAILED";

    return {
      key,

      name,

      status:
        code === "CHECK_TIMEOUT"
          ? "UNKNOWN"
          : "UNAVAILABLE",

      responseTimeMs: null,

      code,

      checkedAt: new Date().toISOString(),
    };
  } finally {
    clearTimeout(timer);
  }
}

// ============================================
// POSTGRESQL HEALTH
// ============================================

async function checkDatabase() {
  return runHealthCheck({
    key: "database",

    name: "PostgreSQL Database",

    check: async () => {
      await prisma.$queryRaw`SELECT 1`;

      return {
        message: "Database responded successfully.",

        checkType: "DATABASE_QUERY",
      };
    },
  });
}

// ============================================
// SOCKET.IO REDIS HEALTH
// ============================================

async function checkRedis() {
  return runHealthCheck({
    key: "redis",

    name: "Redis",

    check: async () => {
      const {
        pubClient,
        subClient,
      } = getRedisClients();

      if (
        !pubClient.isReady ||
        !subClient.isReady
      ) {
        throw createHealthError(
          "REDIS_NOT_READY"
        );
      }

      const response = await pubClient.ping();

      if (response !== "PONG") {
        throw createHealthError(
          "INVALID_REDIS_RESPONSE"
        );
      }

      return {
        message: "Redis publisher responded successfully.",

        checkType: "REDIS_PING",

        publisherReady: pubClient.isReady,

        subscriberReady: subClient.isReady,
      };
    },
  });
}

// ============================================
// AI QUEUE REDIS HEALTH
// ============================================

async function checkQueueRedis() {
  return runHealthCheck({
    key: "queueRedis",

    name: "AI Queue Redis",

    check: async () => {
      if (aiQueueConnection.status !== "ready") {
        throw createHealthError(
          "QUEUE_REDIS_NOT_READY"
        );
      }

      const response =
        await aiQueueConnection.ping();

      if (response !== "PONG") {
        throw createHealthError(
          "INVALID_QUEUE_REDIS_RESPONSE"
        );
      }

      return {
        message: "AI queue Redis responded successfully.",

        checkType: "REDIS_PING",
      };
    },
  });
}

// ============================================
// STORAGE CONFIGURATION
// ============================================

function getStorageLocations() {
  const privateStorage = path.join(
    process.cwd(),
    "private-storage"
  );

  return [
    {
      key: "cmsAudio",

      name: "CMS Audio",

      directory: path.join(
        path.resolve(
          process.env.CMS_AUDIO_STORAGE_DIR ||
            privateStorage
        ),
        "cms-audio"
      ),
    },

    {
      key: "speakingRecordings",

      name: "Speaking Recordings",

      directory: path.join(
        path.resolve(
          process.env.RECORDING_STORAGE_DIR ||
            path.join(
              privateStorage,
              "speaking-recordings"
            )
        ),
        "speaking"
      ),
    },

    {
      key: "studyMaterials",

      name: "Study Materials",

      directory: path.join(
        path.resolve(
          process.env.STUDY_MATERIAL_STORAGE_DIR ||
            path.join(
              privateStorage,
              "study-material-pdfs"
            )
        ),
        "materials"
      ),
    },

    {
      key: "instituteLogos",

      name: "Institute Logos",

      directory: path.join(
        path.resolve(
          process.env.INSTITUTE_LOGO_STORAGE_DIR ||
            path.join(
              privateStorage,
              "institute-logos"
            )
        ),
        "logos"
      ),
    },
  ];
}

// ============================================
// CHECK INDIVIDUAL STORAGE LOCATION
// ============================================

async function checkStorageLocation({
  key,
  name,
  directory,
}) {
  return runHealthCheck({
    key: `storage_${key}`,

    name,

    check: async () => {
      try {
        const stats = await fs.stat(directory);

        if (!stats.isDirectory()) {
          throw createHealthError(
            "INVALID_STORAGE_DIRECTORY"
          );
        }

        await fs.access(
          directory,

          constants.R_OK |
            constants.W_OK
        );

        return {
          message:
            "Storage directory exists and passed the access check.",

          checkType: "DIRECTORY_ACCESS",

          initialized: true,
        };
      } catch (error) {
        if (error.code === "ENOENT") {
          return {
            status: "NOT_INITIALIZED",

            initialized: false,

            message:
              "Storage directory does not exist yet.",
          };
        }

        throw error;
      }
    },
  });
}

// ============================================
// FILE STORAGE HEALTH
// ============================================

async function checkStorage() {
  const startedAt = performance.now();

  const locations = await Promise.all(
    getStorageLocations().map(
      checkStorageLocation
    )
  );

  const operationalLocations =
    locations.filter(
      (location) =>
        location.status === "OPERATIONAL"
    ).length;

  let status = "OPERATIONAL";

  if (
    locations.every(
      (location) =>
        location.status === "NOT_INITIALIZED"
    )
  ) {
    status = "NOT_INITIALIZED";
  } else if (
    operationalLocations === 0
  ) {
    status = locations.every(
      (location) =>
        location.status === "UNAVAILABLE"
    )
      ? "UNAVAILABLE"
      : "UNKNOWN";
  } else if (
    operationalLocations !== locations.length
  ) {
    status = "DEGRADED";
  }

  return {
    key: "storage",

    name: "File Storage",

    status,

    storageType: "LOCAL_FILESYSTEM",

    checkType: "DIRECTORY_ACCESS",

    responseTimeMs: Math.round(
      performance.now() - startedAt
    ),

    operationalLocations,

    totalLocations: locations.length,

    locations,

    checkedAt: new Date().toISOString(),
  };
}

// ============================================
// AI PROVIDER CONFIGURATION
// ============================================

function checkAIProvider() {
  const configured = Boolean(
    aiConfig.gemini?.apiKey?.trim()
  );

  const supported =
    aiConfig.provider === "gemini";

  let status = "NOT_VERIFIED";

  let message =
    "AI provider configured. External availability has not been tested.";

  if (!supported) {
    status = "UNAVAILABLE";

    message =
      "Configured AI provider is not implemented.";
  } else if (!configured) {
    status = "UNAVAILABLE";

    message =
      "AI provider configuration is missing.";
  }

  return {
    key: "ai",

    name: "AI Provider",

    status,

    provider: aiConfig.provider,

    configured,

    supported,

    externalAvailabilityVerified: false,

    checkType: "CONFIGURATION_ONLY",

    responseTimeMs: null,

    message,

    checkedAt: new Date().toISOString(),
  };
}

// ============================================
// COLLECT SYSTEM HEALTH
// ============================================

async function collectSystemHealth() {
  const startedAt = performance.now();

  const [
    database,
    redis,
    queueRedis,
    storage,
  ] = await Promise.all([
    checkDatabase(),

    checkRedis(),

    checkQueueRedis(),

    checkStorage(),
  ]);

  const api = {
    key: "api",

    name: "Backend API",

    status: "OPERATIONAL",

    checkType: "CURRENT_REQUEST",

    message:
      "Backend is processing the current request.",

    responseTimeMs: null,

    checkedAt: new Date().toISOString(),
  };

  const ai = checkAIProvider();

  const services = [
    api,

    database,

    redis,

    queueRedis,

    storage,

    ai,
  ];

  const summary = {
    totalServices: services.length,

    operational: 0,

    degraded: 0,

    unavailable: 0,

    unverified: 0,

    notInitialized: 0,

    unknown: 0,
  };

  for (const service of services) {
    switch (service.status) {
      case "OPERATIONAL":
        summary.operational++;
        break;

      case "DEGRADED":
        summary.degraded++;
        break;

      case "UNAVAILABLE":
        summary.unavailable++;
        break;

      case "NOT_VERIFIED":
        summary.unverified++;
        break;

      case "NOT_INITIALIZED":
        summary.notInitialized++;
        break;

      default:
        summary.unknown++;
    }
  }

  let overallStatus = "OPERATIONAL";

  if (database.status === "UNAVAILABLE") {
    overallStatus = "UNAVAILABLE";
  } else if (
    summary.unavailable > 0 ||
    summary.degraded > 0
  ) {
    overallStatus = "DEGRADED";
  } else if (
    summary.unknown > 0 ||
    summary.unverified > 0 ||
    summary.notInitialized > 0
  ) {
    overallStatus = "PARTIALLY_VERIFIED";
  }

  return {
    overallStatus,

    summary,

    services,

    historicalUptimeAvailable: false,

    healthCheckDurationMs: Math.round(
      performance.now() - startedAt
    ),

    generatedAt: new Date().toISOString(),
  };
}

// ============================================
// GET SYSTEM HEALTH WITH SHORT CACHE
// ============================================

async function getSystemHealth() {
  if (
    cachedHealth &&
    Date.now() < cacheExpiresAt
  ) {
    return {
      ...cachedHealth,

      cached: true,

      cacheDurationSeconds:
        CACHE_DURATION_MS / 1000,
    };
  }

  if (!activeHealthRequest) {
    activeHealthRequest = collectSystemHealth()
      .then((result) => {
        cachedHealth = result;

        cacheExpiresAt =
          Date.now() + CACHE_DURATION_MS;

        return result;
      })
      .finally(() => {
        activeHealthRequest = null;
      });
  }

  const result = await activeHealthRequest;

  return {
    ...result,

    cached: false,

    cacheDurationSeconds:
      CACHE_DURATION_MS / 1000,
  };
}

// ============================================
// EXPORTS
// ============================================

// ============================================
// RESOURCE MONITORING CONFIGURATION
// ============================================

const RESOURCE_SAMPLE_MS = 500;

const RESOURCE_CACHE_MS = 5000;

let cachedResources = null;

let resourceCacheExpiresAt = 0;

let activeResourceRequest = null;

// ============================================
// ROUND PERCENTAGE
// ============================================

function roundPercentage(value) {
  if (!Number.isFinite(value)) {
    return null;
  }

  return Number(
    value.toFixed(2)
  );
}

// ============================================
// CPU COUNTER SNAPSHOT
// ============================================

function getCpuSnapshot() {
  const cpus = os.cpus();

  let idle = 0;

  let total = 0;

  for (const cpu of cpus) {
    const times = cpu.times;

    idle += times.idle;

    total +=
      times.user +
      times.nice +
      times.sys +
      times.idle +
      times.irq;
  }

  return {
    idle,

    total,

    logicalCores: cpus.length,
  };
}

// ============================================
// CALCULATE HOST CPU USAGE
// ============================================

function calculateCpuUsage(
  previous,
  current
) {
  if (
    previous.logicalCores === 0 ||
    previous.logicalCores !==
      current.logicalCores
  ) {
    return null;
  }

  const idleDifference =
    current.idle - previous.idle;

  const totalDifference =
    current.total - previous.total;

  if (
    totalDifference <= 0 ||
    idleDifference < 0 ||
    idleDifference > totalDifference
  ) {
    return null;
  }

  const usage =
    (
      1 -
      idleDifference /
        totalDifference
    ) * 100;

  return roundPercentage(
    Math.max(
      0,
      Math.min(100, usage)
    )
  );
}

// ============================================
// MEMORY STATISTICS
// ============================================

function getMemoryStatistics() {
  const totalBytes = os.totalmem();

  const freeBytes = os.freemem();

  const usedBytes = Math.max(
    0,
    totalBytes - freeBytes
  );

  const processMemory =
    process.memoryUsage();

  return {
    host: {
      totalBytes,

      freeBytes,

      usedBytes,

      usagePercent:
        totalBytes > 0
          ? roundPercentage(
              (usedBytes / totalBytes) *
                100
            )
          : null,
    },

    backendProcess: {
      rssBytes:
        processMemory.rss,

      heapTotalBytes:
        processMemory.heapTotal,

      heapUsedBytes:
        processMemory.heapUsed,

      externalBytes:
        processMemory.external,

      arrayBuffersBytes:
        processMemory.arrayBuffers,

      heapUsagePercent:
        processMemory.heapTotal > 0
          ? roundPercentage(
              (
                processMemory.heapUsed /
                processMemory.heapTotal
              ) * 100
            )
          : null,

      hostMemorySharePercent:
        totalBytes > 0
          ? roundPercentage(
              (
                processMemory.rss /
                totalBytes
              ) * 100
            )
          : null,
    },
  };
}

// ============================================
// FORMAT UPTIME
// ============================================

function formatUptime(totalSeconds) {
  const seconds = Math.max(
    0,
    Math.floor(totalSeconds)
  );

  return {
    totalSeconds: seconds,

    days: Math.floor(
      seconds / 86400
    ),

    hours: Math.floor(
      (seconds % 86400) / 3600
    ),

    minutes: Math.floor(
      (seconds % 3600) / 60
    ),

    seconds: seconds % 60,
  };
}

// ============================================
// COLLECT SERVER RESOURCE METRICS
// ============================================

async function collectResourceMetrics() {
  // Capture the first CPU counters.

  const cpuBefore = getCpuSnapshot();

  const processCpuBefore =
    process.cpuUsage();

  const startedAt =
    performance.now();

  // CPU usage must be measured over
  // a time interval.

  await delay(
    RESOURCE_SAMPLE_MS
  );

  // Capture the second CPU counters.

  const cpuAfter = getCpuSnapshot();

  const processCpuDifference =
    process.cpuUsage(
      processCpuBefore
    );

  const elapsedMs =
    performance.now() - startedAt;

  const elapsedMicroseconds =
    elapsedMs * 1000;

  // Host CPU utilization across
  // all logical processors.

  const hostCpuUsage =
    calculateCpuUsage(
      cpuBefore,
      cpuAfter
    );

  // Node.js process CPU utilization.
  // 100% represents one logical core.

  const processCpuPercent =
    elapsedMicroseconds > 0
      ? roundPercentage(
          (
            (
              processCpuDifference.user +
              processCpuDifference.system
            ) /
            elapsedMicroseconds
          ) * 100
        )
      : null;

  // Normalize process CPU usage
  // against all reported host cores.

  const processCpuHostShare =
    cpuAfter.logicalCores > 0 &&
    processCpuPercent !== null
      ? roundPercentage(
          processCpuPercent /
            cpuAfter.logicalCores
        )
      : null;

  const memory =
    getMemoryStatistics();

  // Actual uptime values.

  const hostUptimeSeconds =
    os.uptime();

  const backendUptimeSeconds =
    process.uptime();

  const sampledAt = Date.now();

  return {
    scope: "CURRENT_BACKEND_HOST",

    cpu: {
      hostUsagePercent:
        hostCpuUsage,

      logicalCores:
        cpuAfter.logicalCores,

      backendProcessUsagePercent:
        processCpuPercent,

      backendHostSharePercent:
        processCpuHostShare,

      samplingDurationMs:
        Math.round(elapsedMs),

      measurementType:
        "CPU_COUNTER_DELTA",
    },

    memory,

    uptime: {
      host: formatUptime(
        hostUptimeSeconds
      ),

      backend: formatUptime(
        backendUptimeSeconds
      ),

      backendStartedAt: new Date(
        sampledAt -
          backendUptimeSeconds * 1000
      ).toISOString(),

      historicalUptimeAvailable:
        false,

      historicalUptimePercent:
        null,
    },

    // Unsupported metrics must not
    // return fabricated percentages.

    databaseConnections: {
      usagePercent: null,

      status: "NOT_MONITORED",
    },

    storageCapacity: {
      usagePercent: null,

      status: "NOT_MONITORED",
    },

    generatedAt: new Date(
      sampledAt
    ).toISOString(),
  };
}

// ============================================
// GET RESOURCE METRICS WITH CACHE
// ============================================

async function getResourceMetrics() {
  if (
    cachedResources &&
    Date.now() <
      resourceCacheExpiresAt
  ) {
    return {
      ...cachedResources,

      cached: true,

      cacheDurationSeconds:
        RESOURCE_CACHE_MS / 1000,
    };
  }

  // Concurrent dashboard requests reuse
  // the same resource sampling operation.

  if (!activeResourceRequest) {
    activeResourceRequest =
      collectResourceMetrics()
        .then((result) => {
          cachedResources = result;

          resourceCacheExpiresAt =
            Date.now() +
            RESOURCE_CACHE_MS;

          return result;
        })
        .finally(() => {
          activeResourceRequest = null;
        });
  }

  const result =
    await activeResourceRequest;

  return {
    ...result,

    cached: false,

    cacheDurationSeconds:
      RESOURCE_CACHE_MS / 1000,
  };
}

// ============================================
// SERVICE EXPORTS
// ============================================

module.exports = {
  getSystemHealth,
  getResourceMetrics,
};