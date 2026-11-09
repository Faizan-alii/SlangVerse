import { useEffect, useState } from "react";
import { loadDictionary, type Dictionary } from "../services/slang/slangRepository";

export type DictionaryState =
  | { status: "loading" }
  | { status: "ready"; dictionary: Dictionary }
  | { status: "error"; message: string };

/** Loads the dictionary chunk once (cached in the repository) and exposes loading/error state. */
export function useDictionary(): DictionaryState & { retry: () => void } {
  const [state, setState] = useState<DictionaryState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ status: "loading" });
    loadDictionary()
      .then((dictionary) => active && setState({ status: "ready", dictionary }))
      .catch((error: unknown) => active && setState({ status: "error", message: error instanceof Error ? error.message : "Unknown error" }));
    return () => {
      active = false;
    };
  }, [attempt]);

  return { ...state, retry: () => setAttempt((n) => n + 1) };
}
