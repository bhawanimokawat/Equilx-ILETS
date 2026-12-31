const fs = require("node:fs/promises");
const aiConfig = require("../config/ai.config");

const BASE_URL = "https://openrouter.ai/api/v1";
const FORMATS = {
  "audio/webm": "webm", "audio/mpeg": "mp3", "audio/mp3": "mp3",
  "audio/mp4": "m4a", "audio/m4a": "m4a", "audio/wav": "wav",
  "audio/x-wav": "wav", "audio/ogg": "ogg", "audio/aac": "aac",
  "audio/flac": "flac",
};

function error(message, code, status, cause) {
  return Object.assign(new Error(message, cause ? { cause } : undefined), { code, status });
}

function resolveModel(model, purpose, method) {
  if (!aiConfig.openrouter.apiKey) {
    throw error("OpenRouter API key is not configured.", "AI_PROVIDER_NOT_CONFIGURED");
  }
  if (!aiConfig.openrouter.modelCatalog.some(entry =>
    entry.modelName === model && entry.purposes.includes(purpose) && entry.methods.includes(method)
  )) {
    throw error("OpenRouter model is not configured for this operation.", "AI_MODEL_NOT_CONFIGURED");
  }
  return model;
}

async function request(endpoint, body, externalSignal) {
  let response;
  let result;
  try {
    response = await fetch(BASE_URL + endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${aiConfig.openrouter.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ...body,
        provider: { data_collection: "deny" },
      }),
      signal: externalSignal ? AbortSignal.any([externalSignal, AbortSignal.timeout(aiConfig.timeoutMs)]) : AbortSignal.timeout(aiConfig.timeoutMs),
    });
    result = await response.json().catch(() => null);
  } catch (cause) {
    if (externalSignal?.aborted) throw externalSignal.reason;
    if (["TimeoutError", "AbortError"].includes(cause.name)) {
      throw error("OpenRouter request timed out.", "ETIMEDOUT", undefined, cause);
    }
    throw error("OpenRouter network request failed.", "AI_NETWORK_ERROR", undefined, cause);
  }

  if (!response.ok || result?.error) {
    const status = !response.ok ? response.status : Number(result?.error?.code) || 502;
    // Do not log the key, prompt, student audio or upstream error body.
    throw error(`OpenRouter request failed (HTTP ${status}).`, "OPENROUTER_HTTP_ERROR", status);
  }
  if (!result || typeof result !== "object") {
    throw error("OpenRouter returned an invalid response.", "AI_INVALID_RESPONSE");
  }
  return result;
}

function usageOf(result) {
  const usage = result.usage;
  if (!usage) return null;
  const inputTokens = usage.prompt_tokens ?? usage.input_tokens;
  const outputTokens = usage.completion_tokens ?? usage.output_tokens;
  if (!Number.isInteger(inputTokens) || !Number.isInteger(outputTokens)) return null;
  return {
    inputTokens,
    outputTokens,
    totalTokens: usage.total_tokens ?? inputTokens + outputTokens,
  };
}

function evaluationText(result) {
  const choice = result.choices?.[0];
  const message = choice?.message;
  const content = message?.content;
  if (choice?.finish_reason === "content_filter" || message?.refusal) {
    throw error("OpenRouter blocked the evaluation.", "AI_CONTENT_FILTER");
  }
  if (typeof content !== "string" || !content.trim() || choice?.error || ["length", "error"].includes(choice?.finish_reason)) {
    throw error("OpenRouter returned no evaluation text.", "AI_INVALID_RESPONSE");
  }
  const text = content.trim().replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "");
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw Error();
  } catch {
    throw error("OpenRouter returned invalid evaluation JSON.", "AI_INVALID_RESPONSE");
  }
  return text;
}

async function audioInput(filePath, mimeType) {
  if (!filePath || !mimeType) throw new Error("Audio file path and MIME type are required.");
  const format = FORMATS[mimeType.toLowerCase().split(";")[0].trim()];
  if (!format) throw new Error("Unsupported audio MIME type.");
  const { size } = await fs.stat(filePath);
  if (size === 0 || size > 25 * 1024 * 1024) throw new Error("Audio file is empty or too large.");
  const data = await fs.readFile(filePath);
  return { data: data.toString("base64"), format };
}

async function generateText({ prompt, systemInstruction, generation = {}, model, purpose = "WRITING", signal }) {
  if (typeof prompt !== "string" || !prompt.trim()) throw new Error("A valid AI prompt is required.");
  resolveModel(model, purpose, "generateText");
  const messages = [];
  if (systemInstruction) messages.push({ role: "system", content: systemInstruction });
  messages.push({ role: "user", content: prompt });
  const result = await request("/chat/completions", {
    model,
    messages,
    response_format: { type: "json_object" },
    max_tokens: generation.maxOutputTokens ?? aiConfig.generation.maxOutputTokens,
    temperature: generation.temperature ?? aiConfig.generation.temperature,
    stream: false,
  }, signal);
  return { text: evaluationText(result), model, usage: usageOf(result) };
}

async function transcribeAudio({ filePath, mimeType, model, signal }) {
  resolveModel(model, "TRANSCRIPTION", "transcribeAudio");
  const result = await request("/audio/transcriptions", {
    model,
    input_audio: await audioInput(filePath, mimeType),
    language: "en",
    response_format: "json",
  }, signal);
  if (typeof result.text !== "string" || !result.text.trim()) {
    throw error("OpenRouter returned an empty transcript.", "AI_INVALID_RESPONSE");
  }
  return { transcript: result.text.trim(), model, usage: usageOf(result) };
}

async function generateAudioEvaluation({ prompt, systemInstruction, filePath, mimeType, model, signal }) {
  if (typeof prompt !== "string" || !prompt.trim()) throw new Error("A valid Speaking prompt is required.");
  resolveModel(model, "SPEAKING", "generateAudioEvaluation");
  const result = await request("/chat/completions", {
    model,
    messages: [{
      role: "user",
      content: [
        { type: "text", text: `${systemInstruction || ""}\n\n${prompt}\nReturn only the requested JSON object.` },
        { type: "input_audio", input_audio: await audioInput(filePath, mimeType) },
      ],
    }],
    modalities: ["text"],
    max_tokens: aiConfig.generation.maxOutputTokens,
    stream: false,
  }, signal);
  return { text: evaluationText(result), model, usage: usageOf(result) };
}

module.exports = { generateText, transcribeAudio, generateAudioEvaluation };
