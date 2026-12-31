const env = require("../../../config/env");

// ============================================
// CONFIGURED AI MODELS
// ============================================

const configuredModels = [
  {
    modelName: env.GEMINI_MODEL,
    purposes: ["WRITING"],
  },

  // Optional Writing fallback model.

  {
    modelName: env.GEMINI_WRITING_FALLBACK_MODEL,
    purposes: ["WRITING"],
  },

  {
    modelName: env.GEMINI_SPEAKING_MODEL,
    purposes: ["SPEAKING"],
  },

  {
    modelName:
      env.GEMINI_SPEAKING_FALLBACK_MODEL ||
      "gemini-3.7-flash",

    purposes: ["SPEAKING"],
  },

  {
    modelName: env.GEMINI_TRANSCRIPTION_MODEL,
    purposes: ["TRANSCRIPTION"],
  },
].filter(
  (model) =>
    typeof model.modelName === "string" &&
    model.modelName.trim().length > 0
);

// ============================================
// MERGE DUPLICATE MODELS
// ============================================

const modelMap = new Map();

for (const model of configuredModels) {
  const existing = modelMap.get(
    model.modelName
  );

  if (existing) {
    existing.purposes.push(
      ...model.purposes
    );
  } else {
    modelMap.set(model.modelName, {
      modelName: model.modelName,

      purposes: [
        ...model.purposes,
      ],
    });
  }
}

// ============================================
// SERVER-SIDE MODEL ALLOWLIST
// ============================================

const modelCatalog = Object.freeze(
  [...modelMap.values()].map((model) =>
    Object.freeze({
      modelName: model.modelName,

      purposes: Object.freeze([
        ...new Set(model.purposes),
      ]),
    })
  )
);

// ============================================
// AI CONFIGURATION
// ============================================

const aiConfig = Object.freeze({
  provider: env.AI_PROVIDER,
  timeoutMs: env.AI_REQUEST_TIMEOUT_MS,

  openrouter: {
    apiKey: env.OPENROUTER_API_KEY,
    modelCatalog: [
      { modelName: env.OPENROUTER_MODEL, purposes: ["WRITING", "SPEAKING"], methods: ["generateText"] },
      { modelName: env.OPENROUTER_FALLBACK_MODEL, purposes: ["WRITING", "SPEAKING"], methods: ["generateText"] },
      { modelName: env.OPENROUTER_AUDIO_MODEL, purposes: ["SPEAKING"], methods: ["generateAudioEvaluation"] },
      { modelName: env.OPENROUTER_TRANSCRIPTION_MODEL, purposes: ["TRANSCRIPTION"], methods: ["transcribeAudio"] },
    ],
  },

  gemini: {
    apiKey: env.GEMINI_API_KEY,

    model: env.GEMINI_MODEL,

    writingFallbackModel:
      env.GEMINI_WRITING_FALLBACK_MODEL,

    transcriptionModel:
      env.GEMINI_TRANSCRIPTION_MODEL,

    speakingModel:
      env.GEMINI_SPEAKING_MODEL,

    modelCatalog,
  },

  // Existing generation settings.

  generation: {
    temperature: 0.2,

    maxOutputTokens: 4096,
  },

  // Existing queue settings.

  queue: {
    name: "equilx-ai",

    attempts: 3,

    backoff: {
      type: "exponential",

      delay: 5000,
    },
  },
});

// ============================================
// EXPORT
// ============================================

module.exports = aiConfig;