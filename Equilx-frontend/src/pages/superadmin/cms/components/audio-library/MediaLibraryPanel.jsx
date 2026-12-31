
import React, { useState } from "react";

import cmsService from "../../../../../services/super-admin/cmsService";

import {
  prepareDiagram
} from "../test-builder/QuestionContentEditor.jsx";

import MediaBrowser, {
  mediaButton
} from "./MediaBrowser.jsx";

export default function MediaLibraryPanel() {

  const [type, setType] = useState("audio");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function upload() {

    if (!file) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {

      if (type === "audio") {

        if (
          !file.size ||
          file.size > 25 * 1024 * 1024
        ) {
          throw Error("Audio must not exceed 25 MB.");
        }

        await cmsService.uploadLibraryAudio(file);

      } else {

        const data = await prepareDiagram(file);

        await cmsService.uploadLibraryImage(
          file.name.slice(0, 180),
          data
        );
      }

      setFile(null);
      setRevision(n => n + 1);
      setMessage("Media saved to library.");

    } catch (error) {

      setError(error.message);

    } finally {

      setBusy(false);
    }
  }

  return (

    <section className="space-y-4 rounded-2xl border bg-white p-5 dark:bg-[#211E27] dark:border-gray-700">

      <div>

        <h2 className="text-lg font-bold">
          Central Media Library
        </h2>

        <p className="text-sm opacity-70">
          Upload once and reuse in draft tests.
        </p>

      </div>

      <div className="flex gap-2">

        {["audio", "image"].map(t => (

          <button
            key={t}
            type="button"
            disabled={busy}
            className={
              mediaButton +
              (t === type
                ? " bg-[#FF2454] text-white"
                : "")
            }
            onClick={() => {

              setType(t);
              setFile(null);
              setMessage("");
              setError("");

            }}
          >
            {t === "audio"
              ? "Audio recordings"
              : "Images & diagrams"}
          </button>

        ))}

      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border p-3">

        <input
          key={type + "-" + revision}
          aria-label="Upload media file"
          type="file"
          className="max-w-full text-sm"
          accept={
            type === "audio"
              ? ".mp3,.wav,.m4a,.webm,.ogg,.aac,.flac"
              : "image/png,image/jpeg,image/webp"
          }
          disabled={busy}
          onChange={e => {

            setFile(e.target.files?.[0] || null);
            setError("");
            setMessage("");

          }}
        />

        <button
          type="button"
          disabled={busy || !file}
          className={mediaButton + " bg-[#FF2454] text-white"}
          onClick={upload}
        >
          {busy
            ? "Uploading..."
            : "Upload to library"}
        </button>

      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      {message && (
        <p role="status" className="text-sm text-green-600">
          {message}
        </p>
      )}

      <MediaBrowser
        key={type}
        type={type}
        manage
        disabled={busy}
        revision={revision}
      />

    </section>

  );
}
