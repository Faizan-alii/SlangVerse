import { useEffect } from "react";

const BASE = "SlangVerse";

/** Sets `<title>` per page: "Dictionary · SlangVerse", or the default tagline on home. */
export function useDocumentTitle(page?: string) {
  useEffect(() => {
    document.title = page ? `${page} · ${BASE}` : `${BASE} — Decode the Slang. Explore the Verse.`;
  }, [page]);
}
