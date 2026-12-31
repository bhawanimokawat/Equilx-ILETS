import { useCallback, useEffect } from "react";
import { getPartKey, questionWidth, answeredSlots } from "./questionHelpers.js";

export function useExamNavigation({ questions, allParts, activePartIndex, activePartKey, currentQuestion, flagged, answers, scrollTarget, leftScrollRef, rightScrollRef, setCurrentQuestion, setActivePartKey, setShowPalette, setScrollTarget, setShowMenu, setFlagged }) {
    // ----------------------------------------------------------------
    // Navigation
    // ----------------------------------------------------------------

    const goToQuestion = useCallback(
        (index) => {
            const question = questions[index];
            if (!question) return;

            setCurrentQuestion(index);
            setActivePartKey(getPartKey(question));
            setShowPalette(false);
            setScrollTarget(question.id);
        },
        [questions]
    );

    const goToPart = useCallback(
        (key) => {
            const part = allParts.find((item) => item.key === key);
            if (!part) return;

            setActivePartKey(key);
            setCurrentQuestion(part.items[0].index);
            setShowMenu(false);
        },
        [allParts]
    );

    const changeSection = useCallback(
        (section) => {
            const part = allParts.find((item) => item.section === section);
            if (part) goToPart(part.key);
        },
        [allParts, goToPart]
    );

    const previousPart = () => {
        if (activePartIndex > 0) goToPart(allParts[activePartIndex - 1].key);
    };

    const nextPart = () => {
        if (activePartIndex < allParts.length - 1) {
            goToPart(allParts[activePartIndex + 1].key);
        }
    };

    // Reset scroll positions when the part changes.
    useEffect(() => {
        if (leftScrollRef.current) leftScrollRef.current.scrollTop = 0;
        if (rightScrollRef.current) rightScrollRef.current.scrollTop = 0;
    }, [activePartKey]);

    // Scroll to a question picked from the palette.
    useEffect(() => {
        if (!scrollTarget) return;

        const element = document.getElementById(`q-${scrollTarget}`);

        if (element) {
            element.scrollIntoView({ behavior: "smooth", block: "center" });
        }

        setScrollTarget("");
    }, [scrollTarget, activePartKey]);

    const toggleFlag = (questionId) => {
        if (!questionId) return;

        setFlagged((previous) =>
            previous.includes(questionId)
                ? previous.filter((item) => item !== questionId)
                : [...previous, questionId]
        );
    };

    const getQuestionStatus = (index) => {
        const question = questions[index];

        if (!question) return "unanswered";
        if (index === currentQuestion) return "current";
        if (flagged.includes(question.id)) return "flagged";

        return answeredSlots(question,answers[question.id]) === questionWidth(question) ? "answered" : "unanswered";
    };

    return { goToQuestion, goToPart, changeSection, previousPart, nextPart, toggleFlag, getQuestionStatus };
}
