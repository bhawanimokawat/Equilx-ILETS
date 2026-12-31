
const { prisma } = require("../../../../config/database");
const { Prisma } = require("@prisma/client");

const ALLOWED_PURPOSES = [
  "WRITING",
  "SPEAKING",
  "TRANSCRIPTION",
];

function fail(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
}

// =====================================================
// AI MODEL PRICING VALIDATION
// =====================================================

const MAX_MODEL_PRICE = new Prisma.Decimal(
  "99999999.999999"
);

const MODEL_PRICING_SELECT = {
  id: true,
  provider: true,
  modelName: true,
  version: true,
  isActive: true,
  inputPricePerMillion: true,
  outputPricePerMillion: true,
  pricingCurrency: true,
  pricingUpdatedAt: true,
};

function validateModelId(modelId) {
  if (
    typeof modelId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      modelId
    )
  ) {
    fail("Invalid AI model ID.");
  }
}

function validateModelPrice(value, fieldName) {
  // Null explicitly removes configured pricing.
  if (value === null) {
    return null;
  }

  if (
    typeof value !== "number" &&
    typeof value !== "string"
  ) {
    fail(`${fieldName} must be a valid decimal or null.`);
  }

  const normalizedValue = String(value).trim();

  if (
    !/^\d+(\.\d{1,6})?$/.test(normalizedValue)
  ) {
    fail(
      `${fieldName} must be non-negative with up to 6 decimal places.`
    );
  }

  let price;

  try {
    price = new Prisma.Decimal(normalizedValue);
  } catch {
    fail(`${fieldName} must be a valid decimal.`);
  }

  if (
    !price.isFinite() ||
    price.lt(0) ||
    price.gt(MAX_MODEL_PRICE)
  ) {
    fail(`${fieldName} is outside the supported range.`);
  }

  return price.toFixed(6);
}

function validatePricingCurrency(value) {
  if (typeof value !== "string") {
    fail("Pricing currency must be a string.");
  }

  const currency = value.trim().toUpperCase();

  if (!/^[A-Z]{3}$/.test(currency)) {
    fail("Pricing currency must be a 3-letter currency code.");
  }

  return currency;
}

// =====================================================
// AI ADMIN MODEL SERVICE
// =====================================================

function createAIAdminModelService({
  database = prisma,
} = {}) {
  async function listModels() {
    return database.aIModel.findMany({
      orderBy: [{ provider: "asc" }, { modelName: "asc" }],
      include: {
        routes: {
          orderBy: [{ purpose: "asc" }, { priority: "asc" }],
        },
        _count: {
          select: { usageLogs: true },
        },
      },
    });
  }

  async function createModel({ provider, modelName, version }) {
    if (
      typeof provider !== "string" ||
      !provider.trim() ||
      typeof modelName !== "string" ||
      !modelName.trim()
    ) {
      fail("Provider and model name are required.");
    }

    return database.aIModel.create({
      data: {
        provider: provider.trim().toLowerCase(),
        modelName: modelName.trim(),
        version: version?.trim() || null,
      },
      include: { routes: true },
    });
  }

  async function updateModel(modelId, data) {
    const update = {};

    if (typeof data.isActive === "boolean") {
      update.isActive = data.isActive;
    }

    if (data.modelName !== undefined) {
      if (typeof data.modelName !== "string" || !data.modelName.trim()) {
        fail("Model name cannot be empty.");
      }
      update.modelName = data.modelName.trim();
    }

    if (data.version !== undefined) {
      update.version = data.version?.trim() || null;
    }

    if (!Object.keys(update).length) {
      fail("No valid model fields supplied.");
    }

    try {
      return await database.aIModel.update({
        where: { id: modelId },
        data: update,
        include: { routes: true },
      });
    } catch (error) {
      if (error.code === "P2025") fail("AI model not found.", 404);
      throw error;
    }
  }

   // ===================================================
  // GET INDIVIDUAL AI MODEL PRICING
  // ===================================================

  async function getModelPricing(modelId) {
    validateModelId(modelId);

    const model = await database.aIModel.findUnique({
      where: {
        id: modelId,
      },

      select: MODEL_PRICING_SELECT,
    });

    if (!model) {
      fail("AI model not found.", 404);
    }

    return {
      ...model,

      pricingConfigured:
        model.inputPricePerMillion !== null &&
        model.outputPricePerMillion !== null,
    };
  }

  // ===================================================
  // UPDATE AI MODEL PRICING
  // ===================================================

  async function updateModelPricing(modelId, data) {
    validateModelId(modelId);

    if (
      !data ||
      typeof data !== "object" ||
      Array.isArray(data)
    ) {
      fail("A valid pricing request body is required.");
    }

    const allowedFields = new Set([
      "inputPricePerMillion",
      "outputPricePerMillion",
      "pricingCurrency",
    ]);

    const suppliedFields = Object.keys(data);

    if (!suppliedFields.length) {
      fail("No pricing fields supplied.");
    }

    for (const field of suppliedFields) {
      if (!allowedFields.has(field)) {
        fail(`Unsupported pricing field: ${field}`);
      }
    }

    const hasInputPrice =
      Object.prototype.hasOwnProperty.call(
        data,
        "inputPricePerMillion"
      );

    const hasOutputPrice =
      Object.prototype.hasOwnProperty.call(
        data,
        "outputPricePerMillion"
      );

    const hasCurrency =
      Object.prototype.hasOwnProperty.call(
        data,
        "pricingCurrency"
      );

    const update = {};

    if (hasInputPrice) {
      update.inputPricePerMillion =
        validateModelPrice(
          data.inputPricePerMillion,
          "inputPricePerMillion"
        );
    }

    if (hasOutputPrice) {
      update.outputPricePerMillion =
        validateModelPrice(
          data.outputPricePerMillion,
          "outputPricePerMillion"
        );
    }

    if (hasCurrency) {
      // Prevent existing prices from being silently
      // reinterpreted in another currency.
      if (!hasInputPrice || !hasOutputPrice) {
        fail(
          "Supply both input and output prices when updating currency."
        );
      }

      update.pricingCurrency =
        validatePricingCurrency(
          data.pricingCurrency
        );
    }

    // Require both prices when resetting pricing.
    if (
      (hasInputPrice && update.inputPricePerMillion === null) ||
      (hasOutputPrice && update.outputPricePerMillion === null)
    ) {
      if (
        !hasInputPrice ||
        !hasOutputPrice ||
        update.inputPricePerMillion !== null ||
        update.outputPricePerMillion !== null
      ) {
        fail(
          "Both input and output prices must be null to reset pricing."
        );
      }
    }

    update.pricingUpdatedAt = new Date();

    try {
      const model = await database.aIModel.update({
        where: {
          id: modelId,
        },

        data: update,

        select: MODEL_PRICING_SELECT,
      });

      return {
        ...model,

        pricingConfigured:
          model.inputPricePerMillion !== null &&
          model.outputPricePerMillion !== null,
      };

    } catch (error) {
      if (error.code === "P2025") {
        fail("AI model not found.", 404);
      }

      throw error;
    }
  }

  // ===================================================
  // EXISTING AI MODEL ROUTING
  // ===================================================

  async function createRoute({ aiModelId, purpose, priority = 0 }) {
    if (!ALLOWED_PURPOSES.includes(purpose)) {
      fail("Unsupported AI route purpose.");
    }

    if (!Number.isInteger(priority) || priority < 0) {
      fail("Priority must be a non-negative integer.");
    }

    const model = await database.aIModel.findUnique({
      where: { id: aiModelId },
      select: { id: true, isActive: true },
    });

    if (!model) fail("AI model not found.", 404);
    if (!model.isActive) fail("Cannot route to an inactive model.");

    return database.aIModelRoute.create({
      data: { aiModelId, purpose, priority },
      include: { aiModel: true },
    });
  }

  async function updateRoute(routeId, data) {
    const update = {};

    if (typeof data.isEnabled === "boolean") {
      update.isEnabled = data.isEnabled;
    }

    if (data.priority !== undefined) {
      if (!Number.isInteger(data.priority) || data.priority < 0) {
        fail("Priority must be a non-negative integer.");
      }
      update.priority = data.priority;
    }

    if (!Object.keys(update).length) {
      fail("No valid route fields supplied.");
    }

    try {
      return await database.aIModelRoute.update({
        where: { id: routeId },
        data: update,
        include: { aiModel: true },
      });
    } catch (error) {
      if (error.code === "P2025") fail("AI route not found.", 404);
      throw error;
    }
  }

  async function deleteRoute(routeId) {
    const route = await database.aIModelRoute.findUnique({
      where: { id: routeId },
    });

    if (!route) fail("AI route not found.", 404);

    if (route.isEnabled) {
      const enabledCount = await database.aIModelRoute.count({
        where: {
          purpose: route.purpose,
          isEnabled: true,
        },
      });

      if (enabledCount <= 1) {
        fail("Cannot delete the last enabled route for this purpose.");
      }
    }

    return database.aIModelRoute.delete({
      where: { id: routeId },
    });
  }

  return {
    listModels,
    createModel,
    updateModel,

    getModelPricing,
    updateModelPricing,

    createRoute,
    updateRoute,
    deleteRoute,
  };
}

const service = createAIAdminModelService();

module.exports = {
  ...service,
  createAIAdminModelService,
};
