import React from "react";
import PracticeResultModal from "../mock-reference-results/PracticeResultModal";
import { SKILL_NAMES } from "../mock-reference-results/praticseResult";
import { getMockModuleBand, getMockOverallBand } from "./mockReference";

export default function MockResultModal({ result, score, title, timeTaken, onReview, onExit }) {
  const mergedResult = {
    ...result,
    mainBand: getMockOverallBand(score, result.mainBand),
    bands: {
      ...result.bands,
      listening: result.bands?.listening ?? getMockModuleBand(score, result.bands, "LISTENING"),
      reading: result.bands?.reading ?? getMockModuleBand(score, result.bands, "READING"),
      writing: result.bands?.writing ?? getMockModuleBand(score, result.bands, "WRITING"),
      speaking: result.bands?.speaking ?? getMockModuleBand(score, result.bands, "SPEAKING"),
    },
  };

  return (
    <PracticeResultModal
      result={mergedResult}
      skills={SKILL_NAMES}
      title={title}
      timeTaken={timeTaken}
      onClose={onReview}
      onRetake={onExit}
    />
  );
}
