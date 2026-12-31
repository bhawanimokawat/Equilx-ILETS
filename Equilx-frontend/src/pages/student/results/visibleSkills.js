import { X } from "lucide-react";
import { SKILL_NAMES } from "./constants.js";
import { getQuestionSections, getSectionQuestions, getStatusEntries } from "./resultHelpers.js";
import { buildFeedbackItems } from "./feedbackUtils.js";

export const NOT_TAKEN = ["NOT_APPLICABLE", "NOT_STARTED", "SKIPPED", "NONE", "N/A"];

export const skillFromText = (value) => {
  const upper = String(value || "").toUpperCase();
  return SKILL_NAMES.find((name) => upper.includes(name.toUpperCase())) || null;
};

export const getVisibleSkills = (test, isPractice, reviewData, feedbackData, statusData) => {
  if (!isPractice) return SKILL_NAMES;

  // 1. Explicit module field on the attempt / result
  const raw = test?.raw || {};
  const detail = test?.detail || {};

  const candidates = [
    raw.module, raw.section, raw.skill, raw.moduleType, raw.practiceModule, raw.testType,
    raw.test?.module, raw.test?.skill, raw.test?.section, raw.test?.type,
    raw.testVersion?.test?.module, raw.testVersion?.test?.skill,
    detail.module, detail.section, detail.skill, detail.moduleType, detail.practiceModule,
    detail.test?.module, detail.test?.skill, detail.test?.section, detail.test?.type,
  ];

  const explicit = candidates.map(skillFromText).filter(Boolean);
  if (explicit.length) return SKILL_NAMES.filter((name) => explicit.includes(name));

  // 2. Infer from the data we actually have
  const found = new Set();

  SKILL_NAMES.forEach((name) => {
    const key = name.toLowerCase();
    if (Number(test?.[key]) > 0) found.add(name);
  });

  if (test?.listeningRaw) found.add("Listening");
  if (test?.readingRaw) found.add("Reading");

  getQuestionSections(reviewData).forEach((section) => {
    const name = skillFromText(section?.section || section?.name);
    if (name && getSectionQuestions(section).length) found.add(name);
  });

  if (buildFeedbackItems(feedbackData, "Writing").length) found.add("Writing");
  if (buildFeedbackItems(feedbackData, "Speaking").length) found.add("Speaking");

  // 3. Status entries, only when the server marks other modules as not applicable
  const statusEntries = getStatusEntries(statusData);
  const hasSkipped = statusEntries.some(([, value]) => NOT_TAKEN.includes(String(value || "").toUpperCase()));

  if (hasSkipped) {
    statusEntries.forEach(([section, value]) => {
      const name = skillFromText(section);
      if (name && !NOT_TAKEN.includes(String(value || "").toUpperCase())) found.add(name);
    });
  }

  const result = SKILL_NAMES.filter((name) => found.has(name));
  return result.length ? result : SKILL_NAMES;
};

// =====================================================
// RESULT MODAL (used by the Exam page and the Progress page)
// =====================================================
//
// Props:
//   attemptId     - required, the attempt to show
//   initialTest   - optional, row already known (Progress page passes it)
//   target        - target band shown in the overview
//   onClose       - called on X, Close, backdrop click and Esc
//   showGoButton  - show the "Go to mock tests / practice" button (default true)

