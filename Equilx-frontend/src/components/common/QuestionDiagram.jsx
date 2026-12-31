
import React from "react";

export function getDiagramSrc(content) {
    const src = content?.diagramImage;

    if (
        typeof src !== "string" ||
        src.length > 75000 ||
        !/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(src)
    ) {
        return "";
    }

    return src;
}

export default function QuestionDiagram({ content }) {
    const src = getDiagramSrc(content);

    if (!src) return null;

    return (
        <figure className="my-4 overflow-hidden rounded-xl border border-gray-200 bg-white p-3 dark:border-gray-700">
            <img
                src={src}
                alt="Question diagram"
                className="mx-auto h-auto max-h-[550px] max-w-full object-contain"
            />
        </figure>
    );
}
