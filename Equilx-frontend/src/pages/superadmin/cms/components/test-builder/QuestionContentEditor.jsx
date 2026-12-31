
import React, { useState } from "react";
import {
    Pencil,
    ImagePlus,
    Trash2,
    X,
    Loader2
} from "lucide-react";

import MediaPicker from "../audio-library/MediaPicker.jsx";
import cmsService from "../../../../../services/super-admin/cmsService";

import QuestionDiagram, {
    getDiagramSrc
} from "../../../../../components/common/QuestionDiagram.jsx";

const promptFields = [
    "prompt",
    "task",
    "text",
    "question",
    "questionText"
];

export async function prepareDiagram(file) {
    if (!file) throw new Error("Select an image.");

    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
        throw new Error("Use a PNG, JPG or WebP image.");
    }

    if (file.size > 8 * 1024 * 1024) {
        throw new Error("Maximum source image size is 8 MB.");
    }

    const bitmap = await createImageBitmap(file);

    try {
        if (
            bitmap.width < 1 ||
            bitmap.height < 1 ||
            bitmap.width * bitmap.height > 16000000
        ) {
            throw new Error("Unsupported image dimensions.");
        }

        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");

        if (!context) {
            throw new Error("Image processing is unavailable.");
        }

        for (const maxSide of [1800, 1400, 1100, 900]) {
            const scale = Math.min(
                1,
                maxSide / Math.max(bitmap.width, bitmap.height)
            );

            canvas.width = Math.max(
                1,
                Math.round(bitmap.width * scale)
            );

            canvas.height = Math.max(
                1,
                Math.round(bitmap.height * scale)
            );

            context.fillStyle = "#FFFFFF";
            context.fillRect(0, 0, canvas.width, canvas.height);

            context.drawImage(
                bitmap,
                0,
                0,
                canvas.width,
                canvas.height
            );

            for (const quality of [0.92, 0.82, 0.72, 0.60]) {
                const result = canvas.toDataURL("image/webp", quality);

                if (
                    result.length <= 75000 &&
                    getDiagramSrc({ diagramImage: result })
                ) {
                    return result;
                }
            }
        }

        throw new Error(
            "Diagram is too complex. Crop the image and try again."
        );
    } finally {
        bitmap.close();
    }
}

export default function QuestionContentEditor({
    question,
    onSaved
}) {
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [original, setOriginal] = useState(null);
    const [prompt, setPrompt] = useState("");
    const [image, setImage] = useState("");

    const openEditor = async () => {
        setBusy(true);
        setError("");
        setOriginal(null);
        setOpen(true);

        try {
            const response = await cmsService.getQuestionById(
                question.id
            );

            const record = response?.data?.data ??
                response?.data ??
                response;

            const content = record?.content;

            if (
                !content ||
                typeof content !== "object" ||
                Array.isArray(content)
            ) {
                throw new Error("Question content could not be loaded.");
            }

            const key = promptFields.find(
                field =>
                    typeof content[field] === "string" &&
                    content[field].trim()
            );

            setOriginal(content);
            setPrompt(key ? content[key] : "");
            setImage(getDiagramSrc(content));
        } catch (err) {
            setError(
                err?.response?.data?.message ||
                err.message ||
                "Question could not be loaded."
            );
        } finally {
            setBusy(false);
        }
    };

    const selectImage = async (event) => {
        const file = event.target.files?.[0];
        event.target.value = "";

        if (!file) return;

        setBusy(true);
        setError("");

        try {
            setImage(await prepareDiagram(file));
        } catch (err) {
            setError(err.message || "Invalid image.");
        } finally {
            setBusy(false);
        }
    };

    const save = async () => {
        if (!original || !prompt.trim()) {
            setError("Question text is required.");
            return;
        }

        const content = { ...original };

        const key = promptFields.find(
            field =>
                typeof original[field] === "string" &&
                original[field].trim()
        ) || "prompt";

        const previousText = original[key];

        content[key] = prompt.trim();

        for (const field of promptFields) {
            if (
                typeof previousText === "string" &&
                original[field] === previousText
            ) {
                content[field] = prompt.trim();
            }
        }

        if (image) {
            content.diagramImage = image;
        } else {
            delete content.diagramImage;
        }

        const body = { content };

        const size = new TextEncoder().encode(
            JSON.stringify(body)
        ).length;

        if (size > 92 * 1024) {
            setError(
                "Question content is too large. Use a smaller diagram."
            );
            return;
        }

        setBusy(true);
        setError("");

        try {
            await cmsService.updateQuestion(question.id, body);
            setOpen(false);
            await onSaved?.();
        } catch (err) {
            setError(
                err?.response?.data?.message ||
                err.message ||
                "Question update failed."
            );
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <button
                type="button"
                onClick={openEditor}
                className="flex items-center gap-2 rounded-lg border border-blue-200 px-3 py-2 text-xs font-bold text-blue-600 hover:bg-blue-50 dark:text-blue-300"
            >
                <Pencil size={15} />
                Edit Question
            </button>

            {open && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Edit writing question"
                    className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4"
                >
                    <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl dark:bg-[#211E27] dark:text-white">
                        <div className="mb-5 flex items-center justify-between">
                            <h3 className="text-lg font-bold">
                                Edit Question
                            </h3>

                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => setOpen(false)}
                                aria-label="Close editor"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {error && (
                            <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">
                                {error}
                            </div>
                        )}

                        {!original && busy && (
                            <div className="flex gap-2 py-6">
                                <Loader2 className="animate-spin" />
                                Loading question...
                            </div>
                        )}

                        {original && (
                            <>
                                <label className="mb-2 block text-sm font-semibold">
                                    Question text
                                </label>

                                <textarea
                                    rows={5}
                                    value={prompt}
                                    disabled={busy}
                                    onChange={e =>
                                        setPrompt(e.target.value)
                                    }
                                    className="w-full rounded-xl border border-gray-300 bg-transparent p-3 text-sm"
                                />

                                <div className="mt-5 rounded-xl border border-gray-200 p-4 dark:border-gray-700">
                                    <h4 className="mb-3 font-semibold">
                                        Question Diagram
                                    </h4>

                                    {image ? (
                                        <QuestionDiagram
                                            content={{
                                                diagramImage: image
                                            }}
                                        />
                                    ) : (
                                        <p className="mb-3 text-sm text-gray-500">
                                            No diagram attached.
                                        </p>
                                    )}

                                    <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-300 p-3 text-sm">
                                        <ImagePlus size={18} />

                                        <input
                                            type="file"
                                            accept="image/png,image/jpeg,image/webp"
                                            disabled={busy}
                                            onChange={selectImage}
                                        />
                                    </label>


                                    <MediaPicker
                                      type="image"
                                      image={image}
                                      disabled={busy}
                                      onSelect={setImage}
                                      onBusy={setBusy}
                                    />

                                    {image && (
                                        <button
                                            type="button"
                                            disabled={busy}
                                            onClick={() => setImage("")}
                                            className="mt-3 flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm text-red-600"
                                        >
                                            <Trash2 size={16} />
                                            Remove Diagram
                                        </button>
                                    )}

                                    <p className="mt-3 text-xs text-gray-500">
                                        PNG, JPG or WebP. Check that the
                                        diagram labels remain readable.
                                    </p>
                                </div>

                                <div className="mt-5 flex justify-end gap-3">
                                    <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => setOpen(false)}
                                        className="rounded-lg border px-4 py-2"
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        type="button"
                                        disabled={busy}
                                        onClick={save}
                                        className="rounded-lg bg-[#FF2454] px-5 py-2 font-semibold text-white disabled:opacity-50"
                                    >
                                        {busy
                                            ? "Processing..."
                                            : "Save Changes"}
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}
        </>
    );
}
