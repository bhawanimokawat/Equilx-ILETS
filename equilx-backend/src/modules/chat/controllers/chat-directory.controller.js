const { z } = require("zod");
const { CHAT_ROLES, findChatContacts } = require("../services/chat-directory.service");

const chatContactsSchema = z.object({
  params: z.object({
    instituteId: z.string().uuid(),
  }).strict(),
  query: z.object({
    type: z.enum(["direct", "group"]).default("direct"),
    role: z.enum(CHAT_ROLES).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().trim().max(150).optional(),
  }).strict(),
});

async function listChatContacts(req, res, next) {
  if (!req.user?.id) {
    return res.status(401).json({
      success: false,
      error: { code: "UNAUTHORIZED", message: "Authentication required." },
    });
  }

  const parsed = chatContactsSchema.safeParse({ params: req.params, query: req.query });
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      error: { code: "VALIDATION_ERROR", message: "Invalid chat contact filters." },
    });
  }

  try {
    const data = await findChatContacts({
      userId: req.user.id,
      instituteId: parsed.data.params.instituteId,
      ...parsed.data.query,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

module.exports = { listChatContacts };
