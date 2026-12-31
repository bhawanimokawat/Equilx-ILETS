require("dotenv").config();

const http = require("http");

const env = require("./config/env");
const app = require("./app");

const {
  startAIWorker,
  closeAIWorker,
} = require("./modules/ai/workers/ai.worker");

const {
  startAIHealthMonitor,
  stopAIHealthMonitor,
} = require(
  "./modules/notifications/services/ai-health-notification.service"
);

const {
  startSystemHealthMonitor,
  stopSystemHealthMonitor,
} = require(
  "./modules/notifications/services/system-health-notification.service"
);

const {
  startNotificationEmailScheduler,
  stopNotificationEmailScheduler,
} = require(
  "./modules/notifications/services/notification-email-scheduler.service"
);

const {
  connectDatabase,
  disconnectDatabase,
} = require("./config/database");

const {
  initializeAIModelRegistry,
} = require("./modules/ai/services/ai-model-registry.service");

const { initializeSocket } = require("./config/socket");
const { closeRedis } = require("./config/redis");

const {
  expirePendingPayments,
} = require("./modules/payments/services/payment-expiry.service");

const phase1Billing = require('./phase1-billing');
const phase1Retention = require('./workers/retention.worker');
let server;
let io;
let shuttingDown = false;
let paymentExpiryInterval;

async function runPaymentExpiry() {
  try {
    const result = await expirePendingPayments();

    if (result.expiredCount > 0) {
      console.log(
        `[Payment Expiry] ${result.expiredCount} payment(s) expired.`
      );
    }
  } catch (error) {
    console.error(
      "[Payment Expiry] Scheduler error:",
      error.message
    );
  }
}

async function startServer() {
  try {
    await connectDatabase();

    // Initialize configured AI models and their default routes.
    await initializeAIModelRegistry();

    // Start the AI BullMQ worker.
    startAIWorker();

// Monitor routing failures and Redis queue backlog.
startAIHealthMonitor();
    // Run payment expiry check immediately.


    // Create one HTTP server for Express and Socket.IO.
    server = http.createServer(app);

    // Initialize Socket.IO and Redis Adapter.
    io = await initializeSocket(server);

    server.listen(env.PORT, () => {
  console.log(
    `Equilx IELTS API running on port ${env.PORT} (${env.NODE_ENV})`
  );

  // Start only after PostgreSQL, Redis,
  // Socket.IO and the HTTP server initialize.

  startSystemHealthMonitor();

// Automatically check pending notification emails.

startNotificationEmailScheduler();
phase1Billing.start();
if(process.env.EQUILX_RETENTION_EXECUTE === 'YES') phase1Retention.startRetentionScheduler();
});
  } catch (error) {
    console.error("Server startup failed:", error.message);

    if (paymentExpiryInterval) {
      clearInterval(paymentExpiryInterval);
      paymentExpiryInterval = null;
    }

  await phase1Billing.stop();
  await phase1Retention.stopRetentionScheduler();
  await stopNotificationEmailScheduler().catch(() => { });

await stopSystemHealthMonitor().catch(() => { });

await stopAIHealthMonitor().catch(() => { });

await closeAIWorker().catch(() => { });
    if (io) {
      await new Promise((resolve) => io.close(resolve));
      io = null;
      server = null;
    } else if (server?.listening) {
      await new Promise((resolve) => server.close(resolve));
      server = null;
    }

    await closeRedis().catch(() => { });
    await disconnectDatabase().catch(() => { });

    process.exitCode = 1;
  }
}

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;

  console.log(`${signal} received. Closing server...`);

  try {
    // Stop payment expiry scheduler.
    if (paymentExpiryInterval) {
      clearInterval(paymentExpiryInterval);
      paymentExpiryInterval = null;
    }
// Stop health monitors before closing dependencies.

await phase1Billing.stop();
await phase1Retention.stopRetentionScheduler();
await stopNotificationEmailScheduler();

await stopSystemHealthMonitor();

await stopAIHealthMonitor();

// Close AI BullMQ worker.

await closeAIWorker();

    // Close Socket.IO and its attached HTTP server.
    if (io) {
      await new Promise((resolve) => io.close(resolve));
      io = null;
      server = null;
    } else if (server?.listening) {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      });

      server = null;
    }

    // Close Socket.IO Redis publisher and subscriber.
    await closeRedis();

    // Disconnect PostgreSQL.
    await disconnectDatabase();

    console.log("[SERVER] Graceful shutdown completed.");
  } catch (error) {
    console.error(
      "[SERVER] Shutdown failed:",
      error.message
    );

    process.exitCode = 1;
  }
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));

startServer();
