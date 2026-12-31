const { prisma } = require("../../../config/database");
const aiConfig = require("../config/ai.config");
const aiProvider = require("../providers/ai.provider");

const {
  recordAIUsage,
} = require("./ai-usage-logger.service");

const {
  publishAIBudgetNotifications,
} = require(
  "../../notifications/services/ai-budget-notification.service"
);

const PURPOSE_JOB_TYPES = {
  WRITING: "WRITING_EVALUATION",
  SPEAKING: "SPEAKING_EVALUATION",
  TRANSCRIPTION: "TRANSCRIPTION",
};

const PRIMARY_PROVIDER = "gemini";
const SUPPORTED_PROVIDERS = ["gemini", "openrouter"];

const RETRYABLE_STATUS_CODES = new Set([
  408,
  429,
  500,
  502,
  503,
  504,
]);

const RETRYABLE_NETWORK_CODES = new Set([
  "ECONNRESET",
  "ETIMEDOUT",
  "EAI_AGAIN",
  "ECONNREFUSED",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_SOCKET",
  "ENOTFOUND",
  "AI_NETWORK_ERROR",
  "AI_INVALID_RESPONSE",
  "TimeoutError",
  "RequestTimeoutError",
  "AbortError",
]);

function getErrorDetails(error) {
  let current = error;
  const visited = new Set();

  let status = null;
  let code = null;

  while (current && !visited.has(current)) {
    visited.add(current);

    status =
      status ||
      Number(current.status) ||
      Number(current.statusCode) ||
      Number(current.response?.status) ||
      null;

    code = code || current.code || (["TimeoutError", "AbortError", "RequestTimeoutError"].includes(current.name) ? current.name : null) || null;

    if (status && code) break;

    current = current.cause;
  }

  return { status, code };
}

function isRetryableError(error) {
  const { status, code } = getErrorDetails(error);

  if (status) {
    return RETRYABLE_STATUS_CODES.has(status) || status === 404;
  }

  return Boolean(code && RETRYABLE_NETWORK_CODES.has(code));
}

function isProviderUnavailable(error) {
  const { status, code } = getErrorDetails(error);
  return status === 401 || status === 402 ||
    code === "AI_PROVIDER_NOT_CONFIGURED" ||
    ([400, 403].includes(status) && /API_KEY_INVALID|API_KEY_SERVICE_BLOCKED|invalid api key|api key (?:is )?(?:invalid|expired|blocked|revoked)|invalid credentials/i.test(String(error?.message || "")));
}

function createAIFallbackService({
  database,
  provider,
  config,
}) {
  if (!database?.aIModelRoute?.findMany) {
    throw new Error("A valid AI model route database dependency is required.");
  }

  if (!provider || !config) {
    throw new Error("AI provider and configuration dependencies are required.");
  }

  async function getModelRoutes(purpose, method) {
    const enabledProviders = SUPPORTED_PROVIDERS.filter(name =>
      name === "gemini" || Boolean(config[name]?.apiKey)
    );
    const routes = await database.aIModelRoute.findMany({
      where: {
        purpose,
        isEnabled: true,
        aiModel: {
          isActive: true,
          provider: { in: enabledProviders },
        },
      },
      select: {
        id: true,
        priority: true,
        aiModel: {
          select: {
            id: true,
            provider: true,
            modelName: true,
            isActive: true,
          },
        },
      },
      orderBy: [
        { priority: "asc" },
        { id: "asc" },
      ],
    });

    const validRoutes = routes.filter((route) => {
      const model = route.aiModel;

      return (
        model &&
        enabledProviders.includes(model.provider) &&
        model.isActive &&
        (config[model.provider]?.modelCatalog || []).some(
          (configured) =>
            configured.modelName === model.modelName &&
            configured.purposes.includes(purpose) &&
            (!method || !configured.methods || configured.methods.includes(method))
        )
      );
    });

    if (validRoutes.length === 0) {
      const error = new Error(
        `No enabled and configured AI model routes found for ${purpose}.`
      );

      error.code = "AI_MODEL_ROUTE_NOT_FOUND";
      throw error;
    }

    return validRoutes;
  }

  async function executeWithFallback({
    purpose,
    method,
    options,
  }) {
    if (config.provider !== PRIMARY_PROVIDER) {
      throw new Error(
        `Fallback routing currently supports only ${PRIMARY_PROVIDER} as primary.`
      );
    }

    const routes = await getModelRoutes(purpose, method);
    const providerMethod = provider[method];

    if (typeof providerMethod !== "function") {
      throw new Error(
        `AI provider method "${method}" is not available.`
      );
    }

    const attemptedModels = [];
    let lastError = null;
    const unavailableProviders = new Set();

    for (let index = 0; index < routes.length; index += 1) {
      options?.signal?.throwIfAborted();
      const { modelName, provider: providerName } = routes[index].aiModel;
      if (unavailableProviders.has(providerName)) continue;
      attemptedModels.push(modelName);

      try {
        console.log(
          `[AI FALLBACK] Trying ${providerName}/${modelName} for ${purpose}.`
        );

          const {
          usageContext,
          ...providerOptions
        } = options || {};

        const result = await providerMethod({
          ...providerOptions,
          model: modelName,
          provider: providerName,
          purpose,
        });

        // Record actual usage against the model
        // that successfully executed the request.

       if (usageContext) {

  try {
    // Store actual provider token usage.

    await recordAIUsage({
      database,

      userId:
        usageContext.userId ?? null,

      aiModelId:
        routes[index].aiModel.id,

      promptVersionId:
        usageContext.promptVersionId ?? null,

      jobType:
        PURPOSE_JOB_TYPES[purpose],

      usage:
        result?.usage,
    });

    // Check daily and monthly estimated costs.

    await publishAIBudgetNotifications({
      database,
    });

  } catch (monitoringError) {

    // Monitoring failures must not trigger
    // another paid AI provider request.

    console.error(
      "[AI USAGE MONITORING] Failed.",
      {
        code:
          monitoringError?.code || "UNKNOWN",
      }
    );
  }
}
          

        console.log(
          `[AI FALLBACK] Successfully completed ${purpose} using ${modelName}.`
        );

        return {
          ...result,
          model: modelName,
          provider: providerName,
          fallback: attemptedModels.length > 1,
          attemptedModels,
        };
      } catch (error) {
        if (options?.signal?.aborted) throw error;
        lastError = error;

        const retryable = isRetryableError(error);
        const providerUnavailable = isProviderUnavailable(error);
        if (providerUnavailable) unavailableProviders.add(providerName);
        const hasNextModel = routes.slice(index + 1).some(
          route => !unavailableProviders.has(route.aiModel.provider)
        );

        const { status, code } = getErrorDetails(error);
        console.error(`[AI FALLBACK] ${providerName}/${modelName} failed.`, { status, code });

        if ((!retryable && !providerUnavailable) || !hasNextModel) {
          break;
        }

        console.warn(
          `[AI FALLBACK] Retrying ${purpose} with the next configured model.`
        );
      }
    }

    const fallbackError = new Error(
      `AI ${purpose.toLowerCase()} failed after attempting ${attemptedModels.length} model(s).`
    );

    fallbackError.code = "AI_ALL_MODELS_FAILED";
    fallbackError.attemptedModels = attemptedModels;
    fallbackError.retryable = isRetryableError(lastError);
    fallbackError.cause = lastError;

    throw fallbackError;
  }

  return {
    getModelRoutes,

    generateTextWithFallback(options) {
      return executeWithFallback({
        purpose: "WRITING",
        method: "generateText",
        options,
      });
    },

    // Transcript-based Speaking evaluation using text generation.
    generateSpeakingTextWithFallback(options) {
      return executeWithFallback({
        purpose: "SPEAKING",
        method: "generateText",
        options,
      });
    },

    transcribeAudioWithFallback(options) {
      return executeWithFallback({
        purpose: "TRANSCRIPTION",
        method: "transcribeAudio",
        options,
      });
    },

    // Audio-based Speaking evaluation.
    generateAudioEvaluationWithFallback(options) {
      return executeWithFallback({
        purpose: "SPEAKING",
        method: "generateAudioEvaluation",
        options,
      });
    },
  };
}

const aiFallbackService = createAIFallbackService({
  database: prisma,
  provider: aiProvider,
  config: aiConfig,
});

module.exports = {
  ...aiFallbackService,
  createAIFallbackService,
  isRetryableError,
};
