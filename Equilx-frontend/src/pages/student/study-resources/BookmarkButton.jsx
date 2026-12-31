import { Bookmark, BookmarkCheck, LoaderCircle } from "lucide-react";

export function BookmarkButton({
  saved,
  busy,
  onClick,
  variant = "icon",
}) {
  const Icon = saved ? BookmarkCheck : Bookmark;

  if (variant === "featured") {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        aria-label={saved ? "Remove bookmark" : "Save resource"}
        aria-pressed={saved}
        className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-[#10265F] shadow-sm transition hover:text-[#FF456C] disabled:cursor-wait disabled:opacity-60 dark:bg-[#211e27]/95 dark:text-[#FFF8FA]"
      >
        {busy ? (
          <LoaderCircle size={17} className="animate-spin" />
        ) : (
          <Icon
            size={17}
            className={saved ? "text-[#FF456C]" : ""}
          />
        )}
      </button>
    );
  }

  if (variant === "modal") {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        aria-pressed={saved}
        className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#DCE4F3] px-4 py-3 text-sm font-bold text-[#506995] transition hover:bg-[#F5F7FF] disabled:cursor-wait disabled:opacity-60 dark:border-[#49333D] dark:text-[#C1B5C0] dark:hover:bg-[#30232B]"
      >
        {busy ? (
          <LoaderCircle size={17} className="animate-spin" />
        ) : (
          <Icon size={17} />
        )}
        {busy ? "Saving..." : saved ? "Saved" : "Save resource"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-label={saved ? "Remove saved resource" : "Save resource"}
      aria-pressed={saved}
      className="shrink-0 text-[#71809D] transition hover:text-[#FF456C] disabled:cursor-wait disabled:opacity-60 dark:text-[#AFA2AE] dark:hover:text-[#FF8CA5]"
    >
      {busy ? (
        <LoaderCircle size={17} className="animate-spin" />
      ) : (
        <Icon
          size={17}
          className={saved ? "text-[#FF456C]" : ""}
        />
      )}
    </button>
  );
}

// =====================================================
// MAIN PAGE
// =====================================================

