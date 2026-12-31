import { useCallback } from "react";
import attemptService from "../../../services/student/attemptService";
import { unwrapResponse, getInitialAnswer, getSectionFromQuestion, getWritingTaskNumber, getErrorMessage } from "./questionHelpers.js";

export function useExamSubmission({ attemptId, attempt, submittingRef, submittedRef, setSubmitting, setSaveError, latestAnswersRef, saveQueuesRef, flushPendingAnswers, questions, writingSubmittedTasksRef, setSubmitted, setShowSubmitModal, stopMediaStream, setShowResult }) {
    // ----------------------------------------------------------------
    // Submit
    // ----------------------------------------------------------------

    const handleSubmit = useCallback(
        async () => {
            if (!attemptId || submittingRef.current || submittedRef.current) {
                return;
            }

            try {
                submittingRef.current = true;
                setSubmitting(true);
                setSaveError("");

                // 1. Save all pending answers first.
                
                const expired = attempt?.deadlineAt &&
                  Date.now() >= Date.parse(attempt.deadlineAt);

                let finalAnswers = latestAnswersRef.current;

                if(expired){
                    await Promise.allSettled(
                      [...saveQueuesRef.current.values()]
                    );

                    const saved = unwrapResponse(
                      await attemptService.getAnswers(attemptId)
                    );

                    finalAnswers = Object.fromEntries(
                      (saved?.answers || []).map(a=>[
                        a.questionId,
                        getInitialAnswer(a.answer)
                      ])
                    );
                }else{
                    await flushPendingAnswers();
                }

                // 2. Collect Writing questions by IELTS task number.
                const writingQuestions = questions.filter(
                    (question) =>
                        getSectionFromQuestion(question) === "WRITING" &&
                        getWritingTaskNumber(question.questionType)
                );

                const writingTasks = new Map();

                writingQuestions.forEach((question) => {
                    const taskNumber = getWritingTaskNumber(
                        question.questionType
                    );

                    if (!writingTasks.has(taskNumber)) {
                        writingTasks.set(taskNumber, []);
                    }

                    writingTasks.get(taskNumber).push(question);
                });

                // 3. Submit each non-empty Writing task.
                for (const [taskNumber, taskQuestions] of writingTasks) {
                    if (writingSubmittedTasksRef.current.has(taskNumber)) {
                        continue;
                    }

                    if (taskQuestions.length > 1) {
                        throw new Error(
                            `Multiple questions found for Writing Task ${taskNumber}. Please contact support.`
                        );
                    }

                    const question = taskQuestions[0];
                    const responseText = String(
                        finalAnswers[question.id] ?? ""
                    ).trim();

                    // Empty tasks are not submitted.
                    if (!responseText) continue;

                    let writingResponse;

      try {
        writingResponse = await attemptService.submitWriting(
          attemptId,
          {taskNumber,responseText}
        );
      } catch(error) {
        if(
          error?.response?.data?.error?.code ===
          "WRITING_ALREADY_SUBMITTED"
        ){
          writingSubmittedTasksRef.current.add(taskNumber);
          continue;
        }
        throw error;
      }

                    if (!writingResponse?.success) {
                        throw new Error(
                            writingResponse?.message ||
                            `Unable to submit Writing Task ${taskNumber}.`
                        );
                    }

                    writingSubmittedTasksRef.current.add(taskNumber);
                }

                // 4. Submit the final attempt.
                const response = await attemptService.submitAttempt(attemptId);

                if (!response?.success) {
                    throw new Error(response?.message || "Submission failed.");
                }

                submittedRef.current = true;
                setSubmitted(true);
                setShowSubmitModal(false);

                stopMediaStream();

                // Show the result modal straight away (no page change).
                setShowResult(true);
            } catch (error) {
                setSaveError(getErrorMessage(error, "Unable to submit exam."));
            } finally {
                submittingRef.current = false;
                setSubmitting(false);
            }
        },
        [attemptId, attempt?.deadlineAt, questions, flushPendingAnswers, stopMediaStream]
    );


    return { handleSubmit };
}
