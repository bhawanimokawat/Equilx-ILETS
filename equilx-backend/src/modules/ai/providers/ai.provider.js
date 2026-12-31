
const aiConfig = require("../config/ai.config");

const geminiProvider = require("./gemini.provider");
const openrouterProvider = require("./openrouter.provider");

// Register future providers here using the same interface.
const providers = {
  gemini: geminiProvider,
  openrouter: openrouterProvider,
};

function getActiveProvider(providerName = aiConfig.provider) {
  const provider = providers[providerName];

  if (!provider) {
    throw new Error(
      `AI provider "${providerName}" is not implemented.`
    );
  }

  return provider;
}

async function generateText(options) {
  return getActiveProvider(options?.provider).generateText(options);
}

async function transcribeAudio(options) {
  const provider = getActiveProvider(options?.provider);

  if (typeof provider.transcribeAudio !== "function") {
    throw new Error(
      `Audio transcription is not supported by AI provider "${aiConfig.provider}".`
    );
  }

  return provider.transcribeAudio(options);
}

async function generateAudioEvaluation(options) {
  const provider = getActiveProvider(options?.provider);

  if (typeof provider.generateAudioEvaluation !== "function") {
    throw new Error(
      `Audio evaluation is not supported by AI provider "${aiConfig.provider}".`
    );
  }

  return provider.generateAudioEvaluation(options);
}
module.exports = {
  generateText,
  transcribeAudio,
  getActiveProvider,
  generateAudioEvaluation,
};
