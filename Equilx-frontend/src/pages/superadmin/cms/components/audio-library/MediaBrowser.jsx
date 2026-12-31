
import React, {
  useEffect,
  useRef,
  useState
} from "react";

import cmsService from "../../../../../services/super-admin/cmsService";

export const mediaButton =
  "rounded-xl border px-3 py-2 text-sm font-semibold disabled:opacity-50 dark:border-gray-700";

export const mediaInput =
  "min-w-0 rounded-xl border bg-transparent px-3 py-2 text-sm dark:border-gray-700";

export default function MediaBrowser({
  type,
  onSelect,
  manage = false,
  disabled = false,
  revision = 0
}) {

  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);

  const [result, setResult] = useState({
    items: [],
    total: 0
  });

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(null);

  const alive = useRef(false);
  const urlRef = useRef("");

  function clearPreview() {

    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
    }

    urlRef.current = "";
    setPreview(null);
  }

  useEffect(() => {

    alive.current = true;

    return () => {

      alive.current = false;

      if (urlRef.current) {
        URL.revokeObjectURL(urlRef.current);
      }

      urlRef.current = "";
    };

  }, []);

  useEffect(() => {

    let current = true;

    setLoading(true);
    setError("");

    cmsService.listMedia({
      type,
      search: query,
      page
    }).then(data => {

      if (current) setResult(data);

    }).catch(error => {

      if (current) {

        setResult({
          items: [],
          total: 0
        });

        setError(error.message);
      }

    }).finally(() => {

      if (current) setLoading(false);

    });

    return () => {
      current = false;
    };

  }, [type, query, page, reload, revision]);

  async function action(fn) {

    setBusy(true);
    setError("");

    try {

      await fn();

    } catch (error) {

      if (alive.current) {
        setError(error.message || "Media request failed.");
      }

    } finally {

      if (alive.current) setBusy(false);
    }
  }

  const blocked = busy || disabled || loading;

  return (

    <div className="space-y-3">

      <div className="flex flex-wrap gap-2">

        <input
          aria-label="Search media"
          placeholder="Search file name"
          className={mediaInput + " flex-1"}
          value={search}
          maxLength={180}
          disabled={busy || disabled}
          onChange={e => setSearch(e.target.value)}
        />

        <button
          type="button"
          className={mediaButton}
          disabled={blocked}
          onClick={() => {

            clearPreview();

            setPage(1);
            setQuery(search.trim());
            setReload(n => n + 1);

          }}
        >
          Search
        </button>

        <button
          type="button"
          className={mediaButton}
          disabled={blocked}
          onClick={() => {

            clearPreview();
            setReload(n => n + 1);

          }}
        >
          Refresh
        </button>

      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      {loading ? (

        <p className="text-sm">
          Loading media...
        </p>

      ) : (

        <>

          {!result.items.length && (
            <p className="rounded-xl border border-dashed p-4 text-sm">
              No media found.
            </p>
          )}

          {result.items.map(item => (

            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 dark:border-gray-700"
            >

              <div className="min-w-0 flex-1">

                <p className="break-all font-semibold text-sm">
                  {item.name}
                </p>

                <p className="text-xs opacity-70">
                  {Math.ceil(item.size / 1024)} KB
                  {" - "}
                  {new Date(item.createdAt).toLocaleDateString()}
                </p>

              </div>

              <div className="flex flex-wrap gap-2">

                <button
                  type="button"
                  className={mediaButton}
                  disabled={blocked}
                  onClick={() => action(async () => {

                    const blob = await cmsService.getMediaFile(item.id);

                    if (!alive.current) return;

                    clearPreview();

                    const url = URL.createObjectURL(blob);

                    urlRef.current = url;

                    setPreview({
                      ...item,
                      url
                    });

                  })}
                >
                  Preview
                </button>

                {onSelect && (

                  <button
                    type="button"
                    className={mediaButton + " bg-[#FF2454] text-white"}
                    disabled={blocked}
                    onClick={() => action(() => onSelect(item))}
                  >
                    Use this file
                  </button>

                )}

                {manage && (

                  <button
                    type="button"
                    className={mediaButton + " text-red-600"}
                    disabled={blocked}
                    onClick={() => {

                      if (!window.confirm(
                        "Delete only this library copy? Existing test attachments will remain."
                      )) return;

                      action(async () => {

                        await cmsService.deleteMedia(item.id);

                        clearPreview();
                        setPage(1);
                        setReload(n => n + 1);

                      });

                    }}
                  >
                    Delete
                  </button>

                )}

              </div>

            </div>

          ))}

          <div className="flex items-center justify-between gap-2">

            <button
              type="button"
              className={mediaButton}
              disabled={blocked || page === 1}
              onClick={() => {
                clearPreview();
                setPage(n => n - 1);
              }}
            >
              Previous
            </button>

            <span className="text-xs">
              {result.total} files - Page {page}
            </span>

            <button
              type="button"
              className={mediaButton}
              disabled={blocked || page * 20 >= result.total}
              onClick={() => {
                clearPreview();
                setPage(n => n + 1);
              }}
            >
              Next
            </button>

          </div>

        </>

      )}

      {preview && (

        <div className="rounded-xl border p-3 space-y-2">

          <div className="flex items-center justify-between gap-2">

            <strong className="break-all text-sm">
              {preview.name}
            </strong>

            <button
              type="button"
              className={mediaButton}
              onClick={clearPreview}
            >
              Close
            </button>

          </div>

          {preview.type === "audio" ? (

            <audio
              controls
              className="w-full"
              src={preview.url}
            />

          ) : (

            <img
              src={preview.url}
              alt={preview.name}
              className="mx-auto max-h-64 max-w-full object-contain"
            />

          )}

        </div>

      )}

    </div>

  );
}
