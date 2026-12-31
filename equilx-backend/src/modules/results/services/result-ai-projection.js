"use strict";

// Read-time projection: completed evaluations are the source of truth.
// Do not write fabricated score rows or expose responses in result history.
const evaluation = {
  orderBy: { createdAt: "desc" },
  select: { status: true, isFinal: true, overallBand: true, evaluatedAt: true },
};
const scopeSelection = {
  module: { select: { section: true } },
  part: { select: { testModule: { select: { section: true } } } },
};
const aiResultSelection = {
  ...scopeSelection,
  writingSubmissions: { select: { taskNumber: true, evaluations: evaluation } },
  speakingSubmissions: { select: { partNumber: true, evaluations: evaluation } },
};
function practiceSection(attempt) {
  return attempt.usageType === "PRACTICE"
    ? attempt.part?.testModule?.section || attempt.module?.section || null
    : null;
}
function band(value) {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n <= 9 ? n : null;
}
function summarize(submissions, writing) {
  if (!submissions?.length) return null;
  const chosen = submissions.map(s => ({
    task: s.taskNumber,
    evaluation: s.evaluations.find(e => e.isFinal) || s.evaluations[0],
  }));
  if (!chosen.every(s => s.evaluation?.status === "COMPLETED")) return null;
  const scored = chosen.map(s => ({
    band: band(s.evaluation.overallBand),
    weight: writing && s.task === 2 ? 2 : 1,
  }));
  const scoredAll = scored.every(s => s.band !== null);
  const score = scoredAll
    ? Math.round(2 * scored.reduce((n,s) => n+s.band*s.weight,0) / scored.reduce((n,s) => n+s.weight,0))/2
    : null;
  const dates = chosen.map(s => s.evaluation.evaluatedAt).filter(Boolean)
    .sort((a,b) => new Date(b)-new Date(a));
  return { band: score, status: "COMPLETED", evaluatedAt: dates[0] || null };
}
function projectAIResult(attempt) {
  const mock = attempt.usageType === "FULL_MOCK";
  const stored = mock ? attempt.mockScore : attempt.practiceResult;
  if (attempt.detailsPurgedAt || !["SUBMITTED","AUTO_SUBMITTED"].includes(attempt.status)) return stored;
  const scope = practiceSection(attempt);
  const writing = mock || scope === "WRITING" ? summarize(attempt.writingSubmissions,true) : null;
  const speaking = mock || scope === "SPEAKING" ? summarize(attempt.speakingSubmissions,false) : null;
  if (!writing && !speaking) return stored;
  const snapshot = { ...(stored?.scoreSnapshot || {}) };
  if (writing) snapshot.writing = { ...snapshot.writing, ...writing };
  if (speaking) snapshot.speaking = { ...snapshot.speaking, ...speaking };
  const dates = [stored?.completedAt,writing?.evaluatedAt,speaking?.evaluatedAt].filter(Boolean)
    .sort((a,b) => new Date(b)-new Date(a));
  const result = { ...stored, scoreSnapshot: snapshot, completedAt: dates[0] || attempt.submittedAt };
  if (mock) {
    if (writing) result.writingBand = writing.band;
    if (speaking) result.speakingBand = speaking.band;
    const scores = ["listening","reading","writing","speaking"].map(key =>
      band(result[key+"Band"] ?? snapshot[key]?.band));
    result.overallBand = scores.every(b => b !== null)
      ? Math.round(scores.reduce((sum,b)=>sum+b,0)/scores.length*2)/2
      : null;
  }
  return result;
}
module.exports = { aiResultSelection, scopeSelection, practiceSection, projectAIResult };
