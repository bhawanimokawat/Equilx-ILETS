import { AlertCircle, CheckCircle2, Mic, Square, Upload } from "lucide-react";
import { BRAND, mutedText, buttonBase } from "./constants.js";
import { formatTime } from "./questionHelpers.js";

export function renderSpeakingRecorder({ isSpeaking, preview, currentPartNumber, recordingConsent, setRecordingConsent, recordingActive, recordingUploading, recordingCompleted, recordingSeconds, recordingAudioUrl, recordingError, transcriptionJob, submitted, startSpeakingRecording, stopSpeakingRecording, completeSpeakingSubmission }) {
    return (isSpeaking && !preview && (
                            <div className="eq-speaking-recorder rounded-xl border border-[var(--border-color)] p-4 sm:p-5">
                                <div className="flex items-center gap-2">
                                    <Mic size={18} style={{ color: BRAND }} />

                                    <h3 className="text-[0.85em] font-extrabold">
                                        Speaking recording · Part{" "}
                                        {currentPartNumber || "—"}
                                    </h3>
                                </div>

                                <label className="mt-4 flex items-start gap-3 text-[0.8em] leading-6">
                                    <input
                                        type="checkbox"
                                        checked={recordingConsent}
                                        disabled={
                                            recordingActive ||
                                            recordingUploading ||
                                            submitted
                                        }
                                        onChange={(event) =>
                                            setRecordingConsent(event.target.checked)
                                        }
                                        className="mt-1.5 accent-[#EB455F]"
                                    />

                                    <span>
                                        I consent to recording and processing my
                                        Speaking response for IELTS assessment.
                                    </span>
                                </label>

                                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded bg-[var(--surface-bg)] p-4">
                                    <div>
                                        <p className="text-[0.9em] font-extrabold">
                                            {recordingActive
                                                ? "Recording in progress"
                                                : recordingUploading
                                                    ? "Uploading recording..."
                                                    : recordingCompleted
                                                        ? "Recording uploaded"
                                                        : "Ready to record"}
                                        </p>

                                        <p className={`mt-1 text-[0.75em] ${mutedText}`}>
                                            {formatTime(recordingSeconds)} /
                                            00:15:00 maximum
                                        </p>
                                    </div>

                                    {!recordingActive &&
                                        !recordingUploading &&
                                        !recordingCompleted && (
                                            <button
                                                type="button"
                                                disabled={
                                                    submitted ||
                                                    !recordingConsent ||
                                                    !currentPartNumber
                                                }
                                                onClick={startSpeakingRecording}
                                                className={`${buttonBase} rounded bg-[#EB455F] px-4 py-2.5 text-[0.75em] font-bold text-white hover:bg-[#D63A53]`}
                                            >
                                                <Mic size={16} />
                                                Start recording
                                            </button>
                                        )}

                                    {recordingActive && (
                                        <button
                                            type="button"
                                            onClick={stopSpeakingRecording}
                                            className={`${buttonBase} rounded bg-[#EB455F] px-4 py-2.5 text-[0.75em] font-bold text-white hover:bg-[#D63A53]`}
                                        >
                                            <Square size={15} />
                                            Stop recording
                                        </button>
                                    )}

                                    {recordingUploading && (
                                        <div className="flex items-center gap-2 text-[0.75em] font-bold text-[#E8A12C]">
                                            <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#E8A12C] border-t-transparent" />
                                            Uploading
                                        </div>
                                    )}

                                    {recordingCompleted && (
                                        <CheckCircle2
                                            size={25}
                                            className="text-[#16A37A]"
                                        />
                                    )}
                                </div>

                                {recordingAudioUrl && (
                                    <div className="mt-3 rounded border border-[var(--border-color)] bg-[var(--surface-bg)] p-4">
                                        <p className="mb-2 text-[0.8em] font-bold">
                                            Your recording preview
                                        </p>

                                        <audio
                                            controls
                                            preload="metadata"
                                            src={recordingAudioUrl}
                                            className="h-9 w-full"
                                        >
                                            Your browser does not support audio playback.
                                        </audio>
                                    </div>
                                )}

                                {recordingError && (
                                    <div className="mt-3 flex items-start gap-2 rounded bg-[#FFF0F3] p-3 text-[0.75em] text-[#B42342]">
                                        <AlertCircle
                                            size={16}
                                            className="mt-0.5 shrink-0"
                                        />
                                        {recordingError}
                                    </div>
                                )}

                                {recordingCompleted && !transcriptionJob && (
                                    <button
                                        type="button"
                                        onClick={completeSpeakingSubmission}
                                        disabled={submitted}
                                        className={`${buttonBase} mt-3 w-full rounded bg-[#EB455F] px-4 py-3 text-[0.75em] font-bold text-white hover:bg-[#D63A53]`}
                                    >
                                        <Upload size={15} />
                                        Submit recording for transcription
                                    </button>
                                )}

                                {transcriptionJob && (
                                    <div className="mt-3 rounded border border-[#16A37A]/30 bg-[#16A37A]/5 p-3">
                                        <p className="flex items-center gap-2 text-[0.8em] font-extrabold">
                                            <CheckCircle2
                                                size={17}
                                                className="text-[#16A37A]"
                                            />
                                            Transcription queued
                                        </p>

                                        <p className={`mt-2 text-[0.75em] ${mutedText}`}>
                                            Status: {transcriptionJob.status}
                                        </p>

                                        {transcriptionJob.jobId && (
                                            <p className={`mt-1 break-all text-[0.65em] ${mutedText}`}>
                                                Job ID: {transcriptionJob.jobId}
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                        ));
}
