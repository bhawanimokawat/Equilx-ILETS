const notificationService = require(
  "../services/notification.service"
);

// ==================================================
// 01. LIST NOTIFICATIONS
// ==================================================

async function listNotifications(
  req,
  res,
  next
) {
  try {
    const data =
      await notificationService.listNotifications(
        req.user.id,

        req.validated.query
      );

    return res.status(200).json({
      success: true,

      message:
        "Notifications fetched successfully.",

      data,
    });
  } catch (error) {
    return next(error);
  }
}

// ==================================================
// 02. GET UNREAD COUNT
// ==================================================

async function getUnreadCount(
  req,
  res,
  next
) {
  try {
    const data =
      await notificationService.getUnreadCount(
        req.user.id
      );

    return res.status(200).json({
      success: true,

      message:
        "Unread notification count fetched successfully.",

      data,
    });
  } catch (error) {
    return next(error);
  }
}

// ==================================================
// 03. GET NOTIFICATION DETAILS
// ==================================================

async function getNotificationDetails(
  req,
  res,
  next
) {
  try {
    const data =
      await notificationService.getNotificationDetails(
        req.user.id,

        req.validated.params.notificationId
      );

    return res.status(200).json({
      success: true,

      message:
        "Notification fetched successfully.",

      data,
    });
  } catch (error) {
    return next(error);
  }
}

// ==================================================
// 04. MARK NOTIFICATION AS READ
// ==================================================

async function markNotificationAsRead(
  req,
  res,
  next
) {
  try {
    const data =
      await notificationService.markNotificationAsRead(
        req.user.id,

        req.validated.params.notificationId
      );

    return res.status(200).json({
      success: true,

      message: data.alreadyRead
        ? "Notification is already marked as read."
        : "Notification marked as read successfully.",

      data,
    });
  } catch (error) {
    return next(error);
  }
}

// ==================================================
// 05. MARK ALL NOTIFICATIONS AS READ
// ==================================================

async function markAllNotificationsAsRead(
  req,
  res,
  next
) {
  try {
    const data =
      await notificationService.markAllNotificationsAsRead(
        req.user.id
      );

    return res.status(200).json({
      success: true,

      message:
        "All notifications marked as read successfully.",

      data,
    });
  } catch (error) {
    return next(error);
  }
}

// ==================================================
// 06. GET NOTIFICATION PREFERENCES
// ==================================================

async function getNotificationPreferences(
  req,
  res,
  next
) {
  try {
    const data =
      await notificationService.getNotificationPreferences(
        req.user.id
      );

    return res.status(200).json({
      success: true,

      message:
        "Notification preferences fetched successfully.",

      data,
    });
  } catch (error) {
    return next(error);
  }
}

// ==================================================
// 07. UPDATE NOTIFICATION PREFERENCES
// ==================================================

async function updateNotificationPreferences(
  req,
  res,
  next
) {
  try {
    const data =
      await notificationService.updateNotificationPreferences(
        req.user.id,

        req.validated.body
      );

    return res.status(200).json({
      success: true,

      message:
        "Notification preferences updated successfully.",

      data,
    });
  } catch (error) {
    return next(error);
  }
}

// ==================================================
// EXPORTS
// ==================================================

module.exports = {
  listNotifications,

  getUnreadCount,

  getNotificationDetails,

  markNotificationAsRead,

  markAllNotificationsAsRead,

  getNotificationPreferences,

  updateNotificationPreferences,
};