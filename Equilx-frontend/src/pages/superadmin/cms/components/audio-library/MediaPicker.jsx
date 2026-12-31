
import React, { useState } from "react";

import cmsService from "../../../../../services/super-admin/cmsService";

import MediaBrowser, {
  mediaButton
} from "./MediaBrowser.jsx";

function toDataUrl(blob) {

  return new Promise((resolve, reject) => {

    const reader = new FileReader();

    reader.onload = () => resolve(reader.result);

    reader.onerror = () =>
      reject(Error("Cannot read image."));

    reader.readAsDataURL(blob);
  });
}

export default function MediaPicker({
  type,
  onSelect,
  disabled = false,
  onBusy = () => {},
  image = ""
}) {

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function pick(item) {

    setBusy(true);
    onBusy(true);
    setMessage("");

    try {

      if (type === "image") {

        const value = await toDataUrl(
          await cmsService.getMediaFile(item.id)
        );

        if (
          typeof value !== "string" ||
          value.length > 75000 ||
          !/^data:image\/(png|jpeg|webp);base64,/.test(value)
        ) {
          throw Error("Invalid library image.");
        }

        await onSelect(value);

      } else {

        const applied = await onSelect(item.id);

        if (applied === false) return;
      }

      setOpen(false);

    } finally {

      onBusy(false);
      setBusy(false);
    }
  }

  async function saveImage() {

    const name = window.prompt("Library image name");

    if (!name?.trim()) return;

    setBusy(true);
    onBusy(true);
    setMessage("");

    try {

      await cmsService.uploadLibraryImage(
        name.trim().slice(0, 180),
        image
      );

      setMessage("Image saved to library.");

    } catch (error) {

      setMessage(error.message);

    } finally {

      onBusy(false);
      setBusy(false);
    }
  }

  return (

    <div className="space-y-2">

      <div className="flex flex-wrap gap-2">

        <button
          type="button"
          className={mediaButton}
          disabled={disabled || busy}
          onClick={() => setOpen(v => !v)}
        >
          {open
            ? "Close library"
            : "Choose from Media Library"}
        </button>

        {type === "image" && image && (

          <button
            type="button"
            className={mediaButton}
            disabled={disabled || busy}
            onClick={saveImage}
          >
            Save current image to library
          </button>

        )}

      </div>

      {message && (
        <p role="status" className="text-sm">
          {message}
        </p>
      )}

      {open && (

        <div className="rounded-xl border p-3 dark:border-gray-700">

          <MediaBrowser
            type={type}
            onSelect={pick}
            disabled={disabled || busy}
          />

        </div>

      )}

    </div>

  );
}
