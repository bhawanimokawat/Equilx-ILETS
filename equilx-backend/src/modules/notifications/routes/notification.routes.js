const express = require("express");

const {
  requireAuth,
} = require(
  "../../../middleware/auth.middleware"
);

const {
  validate,
} = require(
  "../../../middleware/validate.middleware"
);

const notificationController = require(
  "../controllers/notification.controller"
);

const {
  listNotificationsSchema,

  notificationIdSchema,

  updatePreferencesSchema,
} = require(
  "../validations/notification.validation"
);

const router = express.Router();

// ==================================================
// AUTHENTICATION
// All authenticated roles can access their
// own notifications.
// ==================================================

router.use(requireAuth);

// ==================================================
// 01. LIST NOTIFICATIONS
// GET /notifications
// ==================================================

router.get(
  "/",

  validate(listNotificationsSchema),

  notificationController.listNotifications
);

// ==================================================
// 02. UNREAD COUNT
// GET /notifications/unread-count
// ==================================================

router.get(
  "/unread-count",

  notificationController.getUnreadCount
);

// ==================================================
// 03. GET PREFERENCES
// GET /notifications/preferences
// ==================================================

router.get(
  "/preferences",

  notificationController.getNotificationPreferences
);

// ==================================================
// 04. UPDATE PREFERENCES
// PATCH /notifications/preferences
// ==================================================

router.patch(
  "/preferences",

  validate(updatePreferencesSchema),

  notificationController.updateNotificationPreferences
);

// ==================================================
// 05. MARK ALL AS READ
// PATCH /notifications/read-all
// ==================================================

router.patch(
  "/read-all",

  notificationController.markAllNotificationsAsRead
);

// ==================================================
// 06. NOTIFICATION DETAILS
// GET /notifications/:notificationId
// ==================================================

router.get(
  "/:notificationId",

  validate(notificationIdSchema),

  notificationController.getNotificationDetails
);

// ==================================================
// 07. MARK SINGLE NOTIFICATION AS READ
// PATCH /notifications/:notificationId/read
// ==================================================

router.patch(
  "/:notificationId/read",

  validate(notificationIdSchema),

  notificationController.markNotificationAsRead
);

module.exports = router;