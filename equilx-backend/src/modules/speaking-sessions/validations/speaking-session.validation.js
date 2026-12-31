const { z } = require("zod");

const providerSchema = z.enum(["GOOGLE_MEET", "ZOOM"]);
const idParams = z.object({ instituteId: z.string().uuid() });

const sessionParams = z.object({
  instituteId: z.string().uuid(),
  sessionId: z.string().uuid(),
});

const sessionBody = z.object({
  studentId: z.string().uuid(),
  batchId: z.string().uuid().nullable().optional(),
  scheduledAt: z.string().datetime({ offset: true }),
  duration: z.coerce.number().int().min(5).max(180),
  type: z.string().trim().min(1).max(80).default("Full Speaking Test"),
  provider: providerSchema,
  notes: z.string().trim().max(4000).optional().default(""),
}).strict();

const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(100),
}).strict();

const scoreBody = z.object({
  scores: z.object({
    fluency: z.number().min(0).max(9).multipleOf(0.5),
    vocabulary: z.number().min(0).max(9).multipleOf(0.5),
    grammar: z.number().min(0).max(9).multipleOf(0.5),
    pronunciation: z.number().min(0).max(9).multipleOf(0.5),
  }).strict(),
  feedback: z.string().trim().max(10000).optional().default(""),
}).strict();

const providerParams = idParams.extend({ provider: providerSchema });

module.exports = { providerSchema, idParams, sessionParams, sessionBody, listQuery, scoreBody, providerParams };
