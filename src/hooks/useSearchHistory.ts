import { useCallback, useSyncExternalStore } from "react";
import { createHistoryStore, type HistoryStore, type NewHistoryItem } from "../history";
import { getBrowserStorage } from "../storage/safeStorage";

let shared: HistoryStore | null = null;

/** The one history store of the app, created on first use. */
export function getHistoryStore(): HistoryStore {
  shared ??= createHistoryStore(getBrowserStorage());
  return shared;
}

/** Test hook: replaces the shared store (and stops listening with the old one). */
export function setHistoryStoreForTests(store: HistoryStore | null): void {
  shared?.dispose();
  shared = store;
}

/** The search history, kept in step with storage (including changes made in another tab). */
export function useSearchHistory(store: HistoryStore = getHistoryStore()) {
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const add = useCallback((input: NewHistoryItem) => store.add(input), [store]);
  const remove = useCallback((id: string) => store.remove(id), [store]);
  const clear = useCallback(() => store.clear(), [store]);
  return { items: snapshot.items, persistProblem: snapshot.persistProblem, add, remove, clear };
}
