const { prisma } = require("../../../config/database");

const {
  calculateEstimatedAICost,
} = require("./ai-cost-calculator.service");

const AI_SETTINGS_ID =
  "00000000-0000-4000-8000-000000000001";

const VALID_JOB_TYPES = new Set([
  "WRITING_EVALUATION",
  "SPEAKING_EVALUATION",
  "TRANSCRIPTION",
]);

// =====================================================
// NORMALIZE TOKEN COUNT
// =====================================================

function getValidTokenCount(...values) {
  for (const value of values) {
    if (
      typeof value === "number" &&
      Number.isInteger(value) &&
      value >= 0 &&
      value <= 2147483647
    ) {
      return value;
    }
  }

  return null;
}

// =====================================================
// NORMALIZE PROVIDER USAGE
// =====================================================

function normalizeAIUsage(usage) {
  if (
    !usage ||
    typeof usage !== "object" ||
    Array.isArray(usage)
  ) {
    return null;
  }

  const inputTokens = getValidTokenCount(
    usage.inputTokens,
    usage.promptTokenCount,
    usage.input_tokens,
    usage.total_input_tokens
  );

  const outputTokens = getValidTokenCount(
    usage.outputTokens,
    usage.candidatesTokenCount,
    usage.output_tokens,
    usage.total_output_tokens
  );

  const totalTokens = getValidTokenCount(
    usage.totalTokens,
    usage.totalTokenCount,
    usage.total_tokens
  );

  if (
    inputTokens === null ||
    outputTokens === null
  ) {
    return null;
  }

  if (
    inputTokens === 0 &&
    outputTokens === 0
  ) {
    return null;
  }

  return {
    inputTokens,
    outputTokens,
    totalTokens:
      totalTokens ?? inputTokens + outputTokens,
  };
}

// =====================================================
// CREATE ACTUAL AI USAGE LOG
// =====================================================

async function recordAIUsage({
  database = prisma,
  userId = null,
  aiModelId,
  promptVersionId = null,
  jobType,
  usage,
}) {
  try {
    if (!VALID_JOB_TYPES.has(jobType)) {
      return {
        skipped: true,
        reason: "INVALID_AI_JOB_TYPE",
      };
    }

    if (
      typeof aiModelId !== "string" ||
      !aiModelId.trim()
    ) {
      return {
        skipped: true,
        reason: "AI_MODEL_ID_REQUIRED",
      };
    }

    const normalizedUsage =
      normalizeAIUsage(usage);

    if (!normalizedUsage) {
      return {
        skipped: true,
        reason: "AI_USAGE_METADATA_UNAVAILABLE",
      };
    }

    // ---------------------------------------------
    // CHECK PLATFORM LOGGING SETTINGS
    // ---------------------------------------------

    const settings =
      await database.aISettings.findUnique({
        where: {
          id: AI_SETTINGS_ID,
        },

        select: {
          loggingEnabled: true,
        },
      });

    if (!settings) {
      return {
        skipped: true,
        reason: "AI_SETTINGS_NOT_FOUND",
      };
    }

    if (!settings.loggingEnabled) {
      return {
        skipped: true,
        reason: "AI_LOGGING_DISABLED",
      };
    }

    // ---------------------------------------------
    // FETCH MODEL PRICING
    // ---------------------------------------------

    const model = await database.aIModel.findUnique({
      where: {
        id: aiModelId,
      },

      select: {
        id: true,
        inputPricePerMillion: true,
        outputPricePerMillion: true,
        pricingCurrency: true,
      },
    });

    if (!model) {
      return {
        skipped: true,
        reason: "AI_MODEL_NOT_FOUND",
      };
    }

    const pricing = calculateEstimatedAICost({
      inputTokens:
        normalizedUsage.inputTokens,

      outputTokens:
        normalizedUsage.outputTokens,

      inputPricePerMillion:
        model.inputPricePerMillion,

      outputPricePerMillion:
        model.outputPricePerMillion,

      currency:
        model.pricingCurrency,
    });

    // ---------------------------------------------
    // STORE REAL PROVIDER TOKEN COUNTS
    // ---------------------------------------------

    const usageLog =
      await database.aIUsageLog.create({
        data: {
          userId,
          aiModelId,
          promptVersionId,
          jobType,

          inputTokens:
            normalizedUsage.inputTokens,

          outputTokens:
            normalizedUsage.outputTokens,

                    estimatedCost:
            pricing.calculated
              ? pricing.estimatedCost
              : null,

          currency:
            model.pricingCurrency,
        },

        select: {
          id: true,
          userId: true,
          aiModelId: true,
          jobType: true,
          inputTokens: true,
          outputTokens: true,
          estimatedCost: true,
          currency: true,
          createdAt: true,
        },
      });

    console.log(
      "[AI USAGE] Usage recorded successfully.",
      {
        usageLogId: usageLog.id,
        aiModelId,
        jobType,
        inputTokens:
          normalizedUsage.inputTokens,
        outputTokens:
          normalizedUsage.outputTokens,
      }
    );

    return {
      skipped: false,
      usageLog,
    };

  } catch (error) {
    // Logging errors must not cause a successful
    // AI evaluation to retry or fail.

    console.error(
      "[AI USAGE] Failed to record usage.",
      {
        jobType,
        aiModelId,
        code: error?.code || "UNKNOWN",
      }
    );

    return {
      skipped: true,
      reason: "AI_USAGE_LOG_FAILED",
    };
  }
}

// =====================================================
// EXPORTS
// =====================================================

module.exports = {
  normalizeAIUsage,
  recordAIUsage,
};