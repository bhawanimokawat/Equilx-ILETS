import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import practiceService from "../../../services/student/practiceService";
import { getPayload, getList, getErrorMessage, getSkillName, getModules, getVersion } from "./utils.js";

export function usePracticePage() {
  const navigate = useNavigate();

  const [testCategory, setTestCategory] = useState("ACADEMIC");
  const [activeSkill, setActiveSkill] = useState("Reading");
  const [search, setSearch] = useState("");

  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedPractice, setSelectedPractice] = useState(null);
  const [testDetails, setTestDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [starting, setStarting] = useState(false);
  const [selectedPartId, setSelectedPartId] = useState("");
  const [modalError, setModalError] = useState("");

  const loadTests = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await practiceService.getTests(
        1,
        50,
        testCategory
      );

      setTests(getList(response));
    } catch (err) {
      setTests([]);
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [testCategory]);

  useEffect(() => {
    loadTests();
  }, [loadTests]);

  // One display card is created for each test/module pair.
  // A test without the selected skill module is never shown.
  const practiceItems = useMemo(() => {
    const items = [];

    tests.forEach((test) => {
      const version = getVersion(test);
      const modules = getModules({ publishedVersion: version });

      modules.forEach((module) => {
        if (getSkillName(module) !== activeSkill || !module?.id) return;

        items.push({
          id: `${test.id}-${module.id}`,
          testId: test.id,
          title:
            test.title ||
            test.name ||
            version?.title ||
            "IELTS Practice Test",
          skill: activeSkill,
          categoryLabel:
            test.category === "GENERAL_TRAINING"
              ? "General Training"
              : "Academic",
          version,
          module,
          moduleId: module.id,
          durationSeconds: module.durationSeconds,
          questionCount:
            module.questionCount ??
            module.totalQuestions ??
            module.questions?.length ??
            null,
          test,
        });
      });
    });

    return items;
  }, [tests, activeSkill]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return practiceItems;

    return practiceItems.filter((item) =>
      `${item.title} ${item.categoryLabel} ${item.skill}`
        .toLowerCase()
        .includes(query)
    );
  }, [practiceItems, search]);

  const closePracticeSection = () => {
    if (starting) return;
    setSelectedPractice(null);
    setTestDetails(null);
    setSelectedPartId("");
    setModalError("");
    setDetailsLoading(false);
  };

  const startAttempt = async (item, selection) => {
    if (!item?.version?.id) {
      setModalError("Published test version ID is missing.");
      return;
    }

    try {
      setStarting(true);
      setModalError("");

      const response = await practiceService.startAttempt(
        item.version.id,
        selection
      );

      const data = getPayload(response);
      const attempt = data.attempt || data;
      const attemptId = attempt?.id || attempt?.attemptId;

      if (!attemptId) {
        throw new Error("Attempt ID was not returned by the server.");
      }

      setSelectedPractice(null);
      setTestDetails(null);
      setSelectedPartId("");
      navigate(`/practice/attempt/${encodeURIComponent(attemptId)}`);
    } catch (err) {
      setModalError(getErrorMessage(err));
    } finally {
      setStarting(false);
    }
  };

  // Take Test starts the complete selected skill module.
  const handleTakeTest = (item) => {
    startAttempt(item, { moduleId: item.moduleId });
  };

  // Practice Section loads the test's parts and lets the student
  // start one individual part using the existing partId attempt flow.
  const handlePracticeSection = async (item) => {
    setSelectedPractice(item);
    setTestDetails(null);
    setSelectedPartId("");
    setModalError("");
    setDetailsLoading(true);

    try {
      const response = await practiceService.getTestDetails(item.testId);
      const data = getPayload(response);
      const details = data.test || data;

      const detailVersion = getVersion(details) || item.version;
      const detailModules = Array.isArray(detailVersion?.modules)
        ? detailVersion.modules
        : [];

      const matchingModule = detailModules.find(
        (module) => module.id === item.moduleId
      );

      setTestDetails({
        ...details,
        resolvedVersion: detailVersion,
        resolvedModule: matchingModule || item.module,
      });

      const parts = matchingModule?.parts || item.module?.parts || [];
      if (parts.length === 1 && parts[0]?.id) {
        setSelectedPartId(parts[0].id);
      }
    } catch (err) {
      setModalError(getErrorMessage(err));
    } finally {
      setDetailsLoading(false);
    }
  };

  const selectedModule =
    testDetails?.resolvedModule || selectedPractice?.module || null;

  const practiceParts = useMemo(() => {
    if (!selectedModule) return [];
    const parts = selectedModule.parts;
    return Array.isArray(parts) ? parts : [];
  }, [selectedModule]);

  return {
    testCategory,
    setTestCategory,
    activeSkill,
    setActiveSkill,
    search,
    setSearch,
    tests,
    loading,
    error,
    selectedPractice,
    detailsLoading,
    starting,
    selectedPartId,
    setSelectedPartId,
    modalError,
    loadTests,
    filteredItems,
    closePracticeSection,
    startAttempt,
    handleTakeTest,
    handlePracticeSection,
    practiceParts
  };
}
