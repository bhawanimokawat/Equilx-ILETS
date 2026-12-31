const { test } = require("node:test");
const assert = require("node:assert/strict");
const aiConfig = require("../../src/modules/ai/config/ai.config");
const { createAIFallbackService } = require("../../src/modules/ai/services/ai-fallback.service");
const openrouter = require("../../src/modules/ai/providers/openrouter.provider");
const path = require("node:path");

const writing = aiConfig.openrouter.modelCatalog.find(x => x.purposes.includes("WRITING")).modelName;
const audio = aiConfig.openrouter.modelCatalog.find(x => x.methods.includes("generateAudioEvaluation")).modelName;
const stt = aiConfig.openrouter.modelCatalog.find(x => x.methods.includes("transcribeAudio")).modelName;
const speakingText = aiConfig.openrouter.modelCatalog.find(x => x.purposes.includes("SPEAKING") && x.methods.includes("generateText")).modelName;
const fixturePath = path.join(__dirname, "fixtures", "arth_mb.mp3");

function route(provider, modelName, priority) {
  return { id: String(priority), priority, aiModel: { id: String(priority), provider, modelName, isActive: true } };
}
function service(routes, provider) {
  return createAIFallbackService({ database: { aIModelRoute: { findMany: async () => routes } }, provider, config: {
    ...aiConfig, openrouter: { ...aiConfig.openrouter, apiKey: "dummy" },
  }});
}
test("healthy Gemini does not call OpenRouter", async () => {
  const calls = [];
  const sut = service([route("gemini", aiConfig.gemini.model, 0), route("openrouter", writing, 10)], {
    generateText: async options => { calls.push(options.provider); return { text: "{}" }; },
  });
  const result = await sut.generateTextWithFallback({ prompt: "test" });
  assert.deepEqual(calls, ["gemini"]);
  assert.equal(result.provider, "gemini");
});
for (const status of [429, 503, 401, 404]) {
  test("Gemini " + status + " falls back to OpenRouter", async () => {
    const calls = [];
    const sut = service([route("gemini", aiConfig.gemini.model, 0), route("openrouter", writing, 10)], {
      generateText: async options => {
        calls.push(options.provider);
        if (options.provider === "gemini") throw Object.assign(Error("simulated"), {status});
        return { text: "{}", usage: { inputTokens: 2, outputTokens: 3 } };
      },
    });
    const result = await sut.generateTextWithFallback({ prompt: "test" });
    assert.deepEqual(calls, ["gemini", "openrouter"]);
    assert.equal(result.provider, "openrouter");
    assert.equal(result.model, writing);
    assert.equal(result.fallback, true);
  });
}
test("Speaking audio and transcript select different capabilities", async () => {
  const calls = [];
  const sut = service([route("openrouter", speakingText, 10), route("openrouter", audio, 20)], {
    generateText: async options => { calls.push(options.model); return {text:"{}"}; },
    generateAudioEvaluation: async options => { calls.push(options.model); return {text:"{}"}; },
  });
  await sut.generateAudioEvaluationWithFallback({});
  await sut.generateSpeakingTextWithFallback({});
  assert.deepEqual(calls, [audio, speakingText]);
});
test("OpenRouter sends expected text and audio payloads", async t => {
  if (!aiConfig.openrouter.apiKey) return t.skip("Set OPENROUTER_API_KEY to a dummy value for this mocked provider test");
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const body = JSON.parse(options.body);
    calls.push({ url, body });
    return { ok: true, json: async () => url.endsWith("/audio/transcriptions")
      ? { text: "Mock transcript" }
      : { choices: [{ message: { content: "{}" } }], usage: { prompt_tokens: 2, completion_tokens: 3, total_tokens: 5 } } };
  });
  assert.equal((await openrouter.generateText({ prompt: "Test", model: writing })).usage.totalTokens, 5);
  assert.equal((await openrouter.transcribeAudio({filePath:fixturePath,mimeType:"audio/mpeg",model:stt})).transcript, "Mock transcript");
  await openrouter.generateAudioEvaluation({prompt:"Test",filePath:fixturePath,mimeType:"audio/mpeg",model:audio});
  assert.equal(calls[0].body.response_format.type, "json_object");
  assert.equal(calls[1].body.input_audio.format, "mp3");
  assert.equal(calls[2].body.messages[0].content[1].type, "input_audio");
});

test("OpenRouter invalid JSON moves to next enabled text model", async t => {
  if (!aiConfig.openrouter.apiKey) return t.skip("Mock key needed");
  const second = aiConfig.openrouter.modelCatalog.filter(x => x.purposes.includes("WRITING"))[1].modelName;
  const calls = [];
  t.mock.method(globalThis, "fetch", async (_url, options) => {
    const body = JSON.parse(options.body);
    calls.push(body.model);
    return { ok: true, json: async () => ({ choices: [{ message: { content: body.model === writing ? "invalid" : '{"ok":true}' } }] }) };
  });
  const sut = service([route("openrouter", writing, 0), route("openrouter", second, 10)], openrouter);
  const result = await sut.generateTextWithFallback({ prompt: "test" });
  assert.equal(result.model, second);
  assert.deepEqual(calls, [writing, second]);
});

test("Gemini missing key skips its provider and switches to OpenRouter", async () => {
  const calls = [];
  const sut = service([route("gemini", aiConfig.gemini.model, 0), route("openrouter", writing, 10)], {
    generateText: async options => {
      calls.push(options.provider);
      if (options.provider === "gemini") throw Object.assign(Error("Missing key"), { code: "AI_PROVIDER_NOT_CONFIGURED" });
      return { text: "{}" };
    },
  });
  assert.equal((await sut.generateTextWithFallback({prompt:"test"})).provider,"openrouter");
  assert.deepEqual(calls,["gemini","openrouter"]);
});
