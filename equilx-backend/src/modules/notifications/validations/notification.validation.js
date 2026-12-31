const { z } = require("zod");

const { NotificationType } = require("@prisma/client");

// ==================================================
// LIST NOTIFICATIONS
// ==================================================

const listNotificationsSchema = z.object({
  query: z.object({
    page: z.coerce
      .number()
      .int()
      .min(1)
      .max(100000)
      .default(1),

    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(100)
      .default(20),

    type: z
      .nativeEnum(NotificationType)
      .optional(),

    status: z
      .enum(["ALL", "READ", "UNREAD"])
      .default("ALL"),

    search: z
      .string()
      .trim()
      .max(100)
      .optional(),

    resourceType: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .optional(),
  }).strict(),
});

// ==================================================
// NOTIFICATION ID
// ==================================================

const notificationIdSchema = z.object({
  params: z.object({
    notificationId: z.string().uuid(),
  }).strict(),
});

// ==================================================
// UPDATE NOTIFICATION PREFERENCES
// ==================================================

const updatePreferencesSchema = z.object({
  body: z.object({
    inAppEnabled: z
      .boolean()
      .optional(),

    emailEnabled: z
      .boolean()
      .optional(),

    messageEmailEnabled: z
      .boolean()
      .optional(),
  })
    .strict()
    .refine(
      (body) => Object.keys(body).length > 0,
      {
        message:
          "At least one notification preference is required.",
      }
    ),
});

// ==================================================
// EXPORTS
// ==================================================

module.exports = {
  listNotificationsSchema,
  notificationIdSchema,
  updatePreferencesSchema,
};