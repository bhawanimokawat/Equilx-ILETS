import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { PenLine, Mic, BarChart3, Activity, ClipboardCheck } from "lucide-react";
import progressService from "../../../services/student/resultService";
import { SKILLS } from "./constants.js";
import { unwrap, normalizeResult, hasPendingEvaluation, getErrorMessage } from "./resultHelpers.js";
import { getVisibleSkills } from "./visibleSkills.js";

export function useResultDetails(attemptId, initialTest, onClose) {
  const navigate = useNavigate();

  const [test, setTest] = useState(
    initialTest || { id: attemptId, name: "IELTS Test", band: 0 }
  );
  const [activeTab, setActiveTab] = useState("Overview");

  const [detailLoading, setDetailLoading] = useState(true);
  const [detailError, setDetailError] = useState("");

  const [reviewData, setReviewData] = useState(null);
  const [feedbackData, setFeedbackData] = useState(null);
  const [statusData, setStatusData] = useState(null);

  const [reviewLoading, setReviewLoading] = useState(true);
  const [feedbackLoading, setFeedbackLoading] = useState(true);
  const [statusLoading, setStatusLoading] = useState(true);

  const [reviewError, setReviewError] = useState("");
  const [feedbackError, setFeedbackError] = useState("");
  const [statusError, setStatusError] = useState("");

  const [isPolling, setIsPolling] = useState(false);

  const activeRef = useRef(attemptId);
  const finalRefreshRef = useRef(null);

  // ---------- initial load ----------
  useEffect(() => {
    activeRef.current = attemptId;
    finalRefreshRef.current = null;

    const isCurrent = () => activeRef.current === attemptId;

    progressService
      .getResultByAttemptId(attemptId)
      .then((response) => {
        if (!isCurrent()) return;
        const payload = unwrap(response);
        setTest((current) => ({ ...current, ...normalizeResult(payload), detail: payload }));
      })
      .catch((err) => isCurrent() && setDetailError(getErrorMessage(err, "Unable to load overall result.")))
      .finally(() => isCurrent() && setDetailLoading(false));

    progressService
      .getAttemptReview(attemptId)
      .then((response) => isCurrent() && setReviewData(unwrap(response)))
      .catch((err) => isCurrent() && setReviewError(getErrorMessage(err, "Unable to load answer review.")))
      .finally(() => isCurrent() && setReviewLoading(false));

    progressService
      .getAttemptFeedback(attemptId)
      .then((response) => isCurrent() && setFeedbackData(unwrap(response)))
      .catch((err) => isCurrent() && setFeedbackError(getErrorMessage(err, "Unable to load AI feedback.")))
      .finally(() => isCurrent() && setFeedbackLoading(false));

    progressService
      .getAttemptStatus(attemptId)
      .then((response) => isCurrent() && setStatusData(unwrap(response)))
      .catch((err) => isCurrent() && setStatusError(getErrorMessage(err, "Unable to load evaluation status.")))
      .finally(() => isCurrent() && setStatusLoading(false));

    return () => {
      activeRef.current = null;
    };
  }, [attemptId]);

  // ---------- poll while evaluation is pending ----------
  useEffect(() => {
    if (!statusData || !hasPendingEvaluation(statusData)) {
      setIsPolling(false);
      return undefined;
    }

    setIsPolling(true);

    const timer = setTimeout(async () => {
      try {
        const response = await progressService.getAttemptStatus(attemptId);
        if (activeRef.current !== attemptId) return;
        setStatusData(unwrap(response));
        setStatusError("");
      } catch (err) {
        if (activeRef.current !== attemptId) return;
        setStatusError(getErrorMessage(err, "Unable to refresh evaluation status."));
        // Re-trigger the next polling cycle.
        setStatusData((current) => (current ? { ...current } : current));
      }
    }, 5000);

    return () => clearTimeout(timer);
  }, [attemptId, statusData]);

  // ---------- refresh result + feedback once evaluation finishes ----------
  useEffect(() => {
    if (!statusData || hasPendingEvaluation(statusData)) return;
    if (finalRefreshRef.current === attemptId) return;

    finalRefreshRef.current = attemptId;

    setIsPolling(false);
    setDetailLoading(true);
    setFeedbackLoading(true);
    setDetailError("");
    setFeedbackError("");

    Promise.allSettled([
      progressService.getResultByAttemptId(attemptId),
      progressService.getAttemptFeedback(attemptId),
    ])
      .then(([resultRes, feedbackRes]) => {
        if (activeRef.current !== attemptId) return;

        if (resultRes.status === "fulfilled") {
          const payload = unwrap(resultRes.value);
          setTest((current) => ({ ...current, ...normalizeResult(payload), detail: payload }));
        } else {
          setDetailError(getErrorMessage(resultRes.reason, "Unable to refresh overall result."));
        }

        if (feedbackRes.status === "fulfilled") {
          setFeedbackData(unwrap(feedbackRes.value));
        } else {
          setFeedbackError(getErrorMessage(feedbackRes.reason, "Unable to refresh AI feedback."));
        }
      })
      .finally(() => {
        if (activeRef.current !== attemptId) return;
        setDetailLoading(false);
        setFeedbackLoading(false);
      });
  }, [attemptId, statusData]);

  // ---------- Esc key + lock body scroll ----------
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose?.();
    };

    document.addEventListener("keydown", onKey);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  const isPractice = test.usageType === "PRACTICE";

  // Mock = all 4 modules. Practice = only the module that was taken.
  const visibleSkills = useMemo(
    () => getVisibleSkills(test, isPractice, reviewData, feedbackData, statusData),
    [test, isPractice, reviewData, feedbackData, statusData]
  );

  const visibleSkillCards = SKILLS.filter((skill) => visibleSkills.includes(skill.name));
  const singleSkill = visibleSkillCards.length === 1 ? visibleSkillCards[0] : null;

  const tabs = [
    { label: "Overview", icon: BarChart3 },
    (visibleSkills.includes("Listening") || visibleSkills.includes("Reading")) && {
      label: "Answer Review",
      icon: ClipboardCheck,
    },
    visibleSkills.includes("Writing") && { label: "Writing Feedback", icon: PenLine },
    visibleSkills.includes("Speaking") && { label: "Speaking Feedback", icon: Mic },
    { label: "Status", icon: Activity },
  ].filter(Boolean);

  const currentTab = tabs.some((t) => t.label === activeTab) ? activeTab : "Overview";

  // ring shows the module band for a single-module practice, otherwise the overall band
  const ringScore = singleSkill ? test[singleSkill.name.toLowerCase()] || 0 : test.band || 0;
  const ringLabel = singleSkill ? singleSkill.name : "Overall";

  return {
    navigate,
    test,
    setActiveTab,
    detailLoading,
    detailError,
    reviewData,
    feedbackData,
    statusData,
    reviewLoading,
    feedbackLoading,
    statusLoading,
    reviewError,
    feedbackError,
    statusError,
    isPolling,
    isPractice,
    visibleSkills,
    visibleSkillCards,
    singleSkill,
    tabs,
    currentTab,
    ringScore,
    ringLabel
  };
}
