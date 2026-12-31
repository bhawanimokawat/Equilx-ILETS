import { Headphones, Volume2 } from "lucide-react";
import { BRAND, mutedText } from "./constants.js";

export function renderListeningAudio({ isListening, currentPart, audioLoading, audioError, listeningAudioUrl, audioRef }) {
    return (isListening && currentPart?.id && (
                            <div className="eq-listening-player">
                                <span
                                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white"
                                    style={{ backgroundColor: BRAND }}
                                >
                                    <Headphones size={20} />
                                </span>

                                <div className="min-w-0 flex-1">
                                    <p className="text-[0.85em] font-bold">
                                        {currentPart.title || "Listening audio"}
                                    </p>

                                    {audioLoading && (
                                        <p className={`mt-1 text-[0.7em] ${mutedText}`}>
                                            Loading audio...
                                        </p>
                                    )}

                                    {audioError && (
                                        <p className="mt-1 text-[0.7em] text-red-500">
                                            {audioError}
                                        </p>
                                    )}

                                    {listeningAudioUrl && (
                                        <audio
                                            ref={audioRef}
                                            key={listeningAudioUrl}
                                            controls
                                            preload="metadata"
                                            src={listeningAudioUrl}
                                            className="mt-3 h-9 w-full"
                                        >
                                            Your browser does not support audio playback.
                                        </audio>
                                    )}
                                </div>

                                <Volume2 size={18} className={mutedText} />
                            </div>
                        ));
}
