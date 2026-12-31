import existingService from "../../services/student/attemptService";
import api from "../../api/axiosInstance";

const localSuccess = async () => ({
    success: true,
    preview: true,
});

const mockReferenceService = {
    getAttempt: (...args) =>
        existingService.getAttempt(...args),

    getQuestions: (...args) =>
        existingService.getQuestions(...args),

    getAnswers: (...args) =>
        existingService.getAnswers(...args),

    getListeningAudio: (...args) =>
        existingService.getListeningAudio(...args),

    getSpeakingSubmissions: (...args) =>
        existingService.getSpeakingSubmissions(...args),

    getQuestionImage: async (
        attemptId,
        questionId,
        imageId,
        options = {}
    ) => {
        if (typeof existingService.getQuestionImage === "function") {
            const response = await existingService.getQuestionImage(
                attemptId,
                questionId,
                imageId,
                options
            );

            return response?.data ?? response;
        }

        const response = await api.get(
            `/attempts/${encodeURIComponent(attemptId)}/questions/${encodeURIComponent(questionId)}/images/${encodeURIComponent(imageId)}`,
            {
                responseType: "blob",
                signal: options.signal,
            }
        );

        return response.data;
    },

    saveAnswer: localSuccess,
    submitAttempt: localSuccess,
    submitWriting: localSuccess,

    createSpeakingSubmission: async () => ({
        success: true,
        data: {
            id: `preview-${Date.now()}`,
        },
    }),

    uploadSpeakingRecording: localSuccess,
    completeSpeakingSubmission: localSuccess,
};

export default mockReferenceService;