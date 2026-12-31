import { useCallback, useEffect } from "react";
import attemptService from "../../../services/student/attemptService";
import { unwrapResponse, getErrorMessage } from "./questionHelpers.js";

export function useSpeakingWorkflow({ attemptId, activePartKey, currentPartNumber, recordingActive, recordingConsent, recordingUploading, recordingCompleted, recordingBlob, mountedRef, submittedRef, mediaRecorderRef, mediaStreamRef, recordingChunksRef, recordingStartedAtRef, recordingSubmissionRef, recordingStatusRef, recordingPartRef, recordingDurationRef, setRecordingCompleted, setRecordingUploading, setRecordingError, setRecordingBlob, setTranscriptionJob, setRecordingActive, setRecordingSeconds, setRecordingAudioUrl, setRecordingConsent, stopMediaStream }) {
    // ----------------------------------------------------------------
    // Speaking recording workflow
    // ----------------------------------------------------------------

    const uploadSpeakingBlob = useCallback(
        async (blob, durationSeconds, submissionId) => {
            if (!blob || blob.size === 0) {
                throw new Error("The recording is empty.");
            }

            if (!submissionId) {
                throw new Error("Speaking submission ID is missing.");
            }

            if (blob.size > 25 * 1024 * 1024) {
                throw new Error(
                    "Recording exceeds the maximum allowed size of 25 MB."
                );
            }

            const mimeType = blob.type || "audio/webm";

            const extension = mimeType.includes("mp4")
                ? "m4a"
                : mimeType.includes("ogg")
                    ? "ogg"
                    : mimeType.includes("mpeg")
                        ? "mp3"
                        : "webm";

            const recordingFile = new File(
                [blob],
                `speaking-recording-${Date.now()}.${extension}`,
                { type: mimeType }
            );

            await attemptService.uploadSpeakingRecording(
                submissionId,
                recordingFile,
                Math.max(1, Math.ceil(durationSeconds))
            );

            if (!mountedRef.current) return;

            if (submissionId && recordingPartRef.current) {
                recordingStatusRef.current[recordingPartRef.current] = {
                    hasRecording: true,
                    consentStatus: "GRANTED",
                };
            }

            setRecordingCompleted(true);
            setRecordingUploading(false);
            setRecordingError("");
            setRecordingBlob(null);
        },
        []
    );

    const startSpeakingRecording = useCallback(async () => {
        if (
            !currentPartNumber ||
            submittedRef.current ||
            recordingActive ||
            recordingUploading
        ) {
            if (!currentPartNumber) {
                setRecordingError(
                    "Speaking part number is missing from the question data."
                );
            }

            return;
        }

        if (!recordingConsent) {
            setRecordingError(
                "Please grant recording consent before recording."
            );
            return;
        }

        if (!navigator.mediaDevices?.getUserMedia) {
            setRecordingError(
                "Your browser does not support microphone recording."
            );
            return;
        }

        if (typeof MediaRecorder === "undefined") {
            setRecordingError(
                "Audio recording is not supported in this browser."
            );
            return;
        }

        try {
            setRecordingError("");
            setRecordingCompleted(false);
            setTranscriptionJob(null);

            let submissionId =
                recordingSubmissionRef.current[currentPartNumber];

            if (!submissionId) {
                const submissionResponse =
                    await attemptService.createSpeakingSubmission(attemptId, {
                        partNumber: currentPartNumber,
                        consentStatus: "GRANTED",
                    });

                const submissionData = unwrapResponse(submissionResponse);

                submissionId =
                    submissionData?.id || submissionData?.submission?.id;

                if (!submissionId) {
                    throw new Error(
                        "Speaking submission could not be created."
                    );
                }

                recordingSubmissionRef.current[currentPartNumber] =
                    submissionId;
            }

            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                },
            });

            mediaStreamRef.current = stream;

            const supportedMimeTypes = [
                "audio/webm;codecs=opus",
                "audio/webm",
                "audio/mp4",
            ];

            const mimeType = supportedMimeTypes.find((type) =>
                MediaRecorder.isTypeSupported(type)
            );

            const recorder = mimeType
                ? new MediaRecorder(stream, { mimeType })
                : new MediaRecorder(stream);

            mediaRecorderRef.current = recorder;
            recordingChunksRef.current = [];

            recordingSubmissionRef.current[currentPartNumber] = submissionId;

            recordingPartRef.current = currentPartNumber;
            recordingStartedAtRef.current = Date.now();
            recordingDurationRef.current = 0;

            recorder.ondataavailable = (event) => {
                if (event.data?.size > 0) {
                    recordingChunksRef.current.push(event.data);
                }
            };

            recorder.onerror = () => {
                setRecordingError("An error occurred while recording audio.");

                setRecordingActive(false);
                stopMediaStream();
            };

            recorder.onstop = async () => {
                const durationSeconds =
                    recordingDurationRef.current ||
                    (Date.now() - recordingStartedAtRef.current) / 1000;

                const blob = new Blob(recordingChunksRef.current, {
                    type: recorder.mimeType || "audio/webm",
                });

                setRecordingBlob(blob);

                recordingChunksRef.current = [];

                stopMediaStream();

                setRecordingActive(false);
                setRecordingUploading(true);

                try {
                    await uploadSpeakingBlob(blob, durationSeconds, submissionId);
                } catch (error) {
                    setRecordingUploading(false);
                    setRecordingError(
                        getErrorMessage(error, "Recording upload failed.")
                    );
                }
            };

            recorder.start(1000);

            setRecordingActive(true);
            setRecordingSeconds(0);
        } catch (error) {
            stopMediaStream();

            setRecordingActive(false);

            setRecordingError(
                getErrorMessage(error, "Unable to start microphone recording.")
            );
        }
    }, [
        attemptId,
        currentPartNumber,
        recordingActive,
        recordingConsent,
        recordingUploading,
        stopMediaStream,
        uploadSpeakingBlob,
    ]);

    useEffect(() => {
        if (!recordingBlob) {
            setRecordingAudioUrl("");
            return;
        }

        const audioUrl = URL.createObjectURL(recordingBlob);

        setRecordingAudioUrl(audioUrl);

        return () => {
            URL.revokeObjectURL(audioUrl);
        };
    }, [recordingBlob]);

    const stopSpeakingRecording = useCallback(() => {
        const recorder = mediaRecorderRef.current;

        if (recorder?.state === "recording") {
            recordingDurationRef.current = Math.max(
                1,
                Math.floor((Date.now() - recordingStartedAtRef.current) / 1000)
            );

            recorder.stop();
        }
    }, []);

    useEffect(() => {
        if (!recordingActive) return;

        const interval = window.setInterval(() => {
            if (recordingStartedAtRef.current) {
                setRecordingSeconds(
                    Math.floor(
                        (Date.now() - recordingStartedAtRef.current) / 1000
                    )
                );
            }
        }, 500);

        return () => window.clearInterval(interval);
    }, [recordingActive]);

    // Restore the recording state for the currently selected Speaking part.
    useEffect(() => {
        if (recordingActive || recordingUploading) return;

        const partStatus = recordingStatusRef.current[currentPartNumber];

        setRecordingCompleted(Boolean(partStatus?.hasRecording));
        setRecordingConsent(partStatus?.consentStatus === "GRANTED");

        setTranscriptionJob(null);
        setRecordingBlob(null);
        setRecordingSeconds(0);
        setRecordingError("");

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activePartKey, currentPartNumber]);

    const completeSpeakingSubmission = useCallback(async () => {
        const submissionId = recordingSubmissionRef.current[currentPartNumber];

        if (!submissionId || !recordingCompleted || recordingUploading) {
            return;
        }

        try {
            setRecordingError("");

            const response = await attemptService.completeSpeakingSubmission(
                submissionId
            );

            const result = unwrapResponse(response);

            setTranscriptionJob(
                result?.transcription || {
                    status: "QUEUED",
                    jobId: result?.jobId || null,
                }
            );
        } catch (error) {
            setRecordingError(
                getErrorMessage(error, "Unable to queue speaking transcription.")
            );
        }
    }, [currentPartNumber, recordingCompleted, recordingUploading]);

    return { uploadSpeakingBlob, startSpeakingRecording, stopSpeakingRecording, completeSpeakingSubmission };
}
