import { useCallback } from "react";
import attemptService from "../../../services/student/attemptService";
import { getErrorMessage } from "./questionHelpers.js";

export function useAnswerManagement({ attemptId, attempt, preview, submittedRef, submittingRef, saveQueuesRef, mountedRef, pendingAnswersRef, latestAnswersRef, setSavingQuestion, setSaveError, setAnswers }) {
    // ----------------------------------------------------------------
    // Saving answers
    // ----------------------------------------------------------------

    const saveAnswer = useCallback(
        async (questionId, value) => {
            if (!attemptId || !questionId || submittedRef.current) {
                return;
            }

            const previousRequest =
                saveQueuesRef.current.get(questionId) || Promise.resolve();

            const request = previousRequest
                .catch(() => undefined)
                .then(async () => {
                    if (submittedRef.current) return;

                    await attemptService.saveAnswer(
                        attemptId,
                        questionId,
                        value
                    );

                    pendingAnswersRef.current.delete(questionId);
                });

            saveQueuesRef.current.set(questionId, request);

            if (mountedRef.current) {
                setSavingQuestion(questionId);
                setSaveError("");
            }

            try {
                await request;
            } catch (error) {
                pendingAnswersRef.current.set(questionId, value);

                if (mountedRef.current) {
                    setSaveError(
                        getErrorMessage(
                            error,
                            "Answer could not be saved. Please retry."
                        )
                    );
                }

                throw error;
            } finally {
                if (saveQueuesRef.current.get(questionId) === request) {
                    saveQueuesRef.current.delete(questionId);
                }

                if (mountedRef.current) {
                    setSavingQuestion((previous) =>
                        previous === questionId ? "" : previous
                    );
                }
            }
        },
        [attemptId]
    );

    const selectAnswer = useCallback(
        (questionId, value) => {
            if (submittedRef.current || submittingRef.current || (attempt?.deadlineAt && Date.now() >= Date.parse(attempt.deadlineAt))) return;

            latestAnswersRef.current = {
                ...latestAnswersRef.current,
                [questionId]: value,
            };

            if(!preview)pendingAnswersRef.current.set(questionId, value);

            setAnswers((previous) => ({
                ...previous,
                [questionId]: value,
            }));

            if(!preview)saveAnswer(questionId, value).catch(() => undefined);
        },
        [saveAnswer,preview,attempt?.deadlineAt]
    );

    const flushPendingAnswers = useCallback(async () => {
        const pending = Array.from(pendingAnswersRef.current.entries());

        if (pending.length === 0) return;

        const results = await Promise.allSettled(
            pending.map(([questionId, value]) => saveAnswer(questionId, value))
        );

        const failed = results.filter((result) => result.status === "rejected");

        if (failed.length > 0 || pendingAnswersRef.current.size > 0) {
            throw new Error(
                "Some answers could not be saved. Please retry before submitting."
            );
        }
    }, [saveAnswer]);

    return { saveAnswer, selectAnswer, flushPendingAnswers };
}
