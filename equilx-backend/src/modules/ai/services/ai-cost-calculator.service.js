const { Prisma } = require("@prisma/client");

const TOKENS_PER_MILLION = new Prisma.Decimal(
  1000000
);

const MAX_ESTIMATED_COST = new Prisma.Decimal(
  "999999.999999"
);

// =====================================================
// VALIDATE PRICE
// =====================================================

function parsePrice(value) {
  if (
    value === null ||
    value === undefined ||
    typeof value === "boolean" ||
    (typeof value === "string" && !value.trim())
  ) {
    return null;
  }

  try {
    const price = new Prisma.Decimal(value);

    if (!price.isFinite() || price.lt(0)) {
      return null;
    }

    return price;
  } catch {
    return null;
  }
}

// =====================================================
// VALIDATE TOKEN COUNT
// =====================================================

function isValidTokenCount(value) {
  return (
    Number.isSafeInteger(value) &&
    value >= 0 &&
    value <= 2147483647
  );
}

// =====================================================
// CALCULATE ESTIMATED AI COST
// =====================================================

function calculateEstimatedAICost({
  inputTokens,
  outputTokens,
  inputPricePerMillion,
  outputPricePerMillion,
  currency = "USD",
} = {}) {
  if (
    !isValidTokenCount(inputTokens) ||
    !isValidTokenCount(outputTokens)
  ) {
    return {
      calculated: false,
      reason: "INVALID_TOKEN_COUNT",
      estimatedCost: null,
    };
  }

  if (
    typeof currency !== "string" ||
    !/^[A-Z]{3}$/.test(currency)
  ) {
    return {
      calculated: false,
      reason: "INVALID_PRICING_CURRENCY",
      estimatedCost: null,
    };
  }

  const inputPrice = parsePrice(
    inputPricePerMillion
  );

  const outputPrice = parsePrice(
    outputPricePerMillion
  );

  if (
    inputPrice === null ||
    outputPrice === null
  ) {
    return {
      calculated: false,
      reason: "MODEL_PRICING_NOT_CONFIGURED",
      estimatedCost: null,
      currency,
    };
  }

  const inputCost = new Prisma.Decimal(
    inputTokens
  )
    .mul(inputPrice)
    .div(TOKENS_PER_MILLION);

  const outputCost = new Prisma.Decimal(
    outputTokens
  )
    .mul(outputPrice)
    .div(TOKENS_PER_MILLION);

  const estimatedCost = inputCost
    .plus(outputCost)
    .toDecimalPlaces(
      6,
      Prisma.Decimal.ROUND_HALF_UP
    );

  if (estimatedCost.gt(MAX_ESTIMATED_COST)) {
    return {
      calculated: false,
      reason: "ESTIMATED_COST_OUT_OF_RANGE",
      estimatedCost: null,
      currency,
    };
  }

  return {
    calculated: true,
    estimatedCost: estimatedCost.toFixed(6),
    currency,
  };
}

// =====================================================
// EXPORTS
// =====================================================

module.exports = {
  calculateEstimatedAICost,
};