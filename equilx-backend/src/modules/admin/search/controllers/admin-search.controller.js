const { z } = require("zod");

const {
  SEARCH_TYPES,
  searchPlatform,
} = require("../services/admin-search.service");

// ==================================================
// SEARCH QUERY VALIDATION
// ==================================================

const searchQuerySchema = z
  .object({
    q: z
      .string()
      .trim()
      .min(
        2,
        "Search must contain at least 2 characters."
      )
      .max(100),

    type: z
      .enum([
        "ALL",
        ...SEARCH_TYPES,
      ])
      .default("ALL"),

    limit: z
      .coerce
      .number()
      .int()
      .min(1)
      .max(20)
      .default(5),
  })
  .strict();

// ==================================================
// GET GLOBAL SEARCH RESULTS
// ==================================================

async function getGlobalSearch(
  req,
  res,
  next
) {
  const parsed =
    searchQuerySchema.safeParse(
      req.query
    );

  res.setHeader(
    "Cache-Control",
    "no-store"
  );

  if (!parsed.success) {
    return res.status(400).json({
      success: false,

      error: {
        code: "VALIDATION_ERROR",

        message:
          "Invalid global search request.",

        details:
          parsed.error.issues.map(
            (issue) => ({
              path:
                issue.path.join("."),

              message:
                issue.message,
            })
          ),
      },
    });
  }

  try {
    const data =
      await searchPlatform(
        parsed.data
      );

    return res.status(200).json({
      success: true,

      message:
        "Global search results fetched successfully.",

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
  getGlobalSearch,
};