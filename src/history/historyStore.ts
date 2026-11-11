/**
 * The search history store: an observable list persisted in localStorage.
 *
 *   key           slangverse_search_history_v1     value { version: 1, items: SearchHistoryItem[] }  (newest first)
 *   retention     at most HISTORY_LIMIT items; the oldest are dropped when a new one would exceed it
 *   one per text  searching the same text again moves its record to the top with the new result and time
 *                 (so history does not fill with repeats)
 *   empty input   blank text is never saved
 *   unreadable    malformed JSON or a different version is treated as empty and kept under a ".corrupt" key, never
 *                 silently destroyed; individual malformed items are dropped and the valid ones kept
 *   writes        only when something changed; a failed write (quota, blocked) keeps the history in memory and is
 *                 reported through `persistProblem`
 *   sync          the snapshot object only changes when the data does (for `useSyncExternalStore`), and a storage
 *                 event from another tab reloads the list
 */
import { isRecord, readJson, writeJson, type StorageLike } from "../storage/safeStorage.ts";
import { HISTORY_STATUSES, type HistorySnapshot, type HistoryStatus, type NewHistoryItem, type PersistProblem, type SearchHistoryItem } from "./types.ts";

export const HISTORY_KEY = "slangverse_search_history_v1";
export const HISTORY_CORRUPT_KEY = "slangverse_search_history_v1.corrupt";
export const HISTORY_LIMIT = 100;
/** Stored text is cut at these lengths so a few huge searches cannot fill storage. */
export const MAX_ORIGINAL_CHARS = 500;
export const MAX_TRANSLATED_CHARS = 2000;

const defaultId = (): string =>
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" ? `h-${crypto.randomUUID()}` : `h-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const normalizeKey = (text: string) => text.trim().replace(/\s+/g, " ").toLowerCase();

function parseItem(value: unknown): SearchHistoryItem | null {
  if (!isRecord(value)) return null;
  const { id, originalText, translatedText, detectedSlang, searchedAt, status } = value;
  if (typeof id !== "string" || id === "" || typeof originalText !== "string" || originalText.trim() === "") return null;
  if (typeof searchedAt !== "string" || Number.isNaN(Date.parse(searchedAt))) return null;
  if (typeof status !== "string" || !(HISTORY_STATUSES as readonly string[]).includes(status)) return null;
  const item: SearchHistoryItem = {
    id,
    originalText: originalText.slice(0, MAX_ORIGINAL_CHARS),
    detectedSlang: Array.isArray(detectedSlang) ? detectedSlang.filter((s): s is string => typeof s === "string").slice(0, 50) : [],
    searchedAt,
    status: status as HistoryStatus,
  };
  if (typeof translatedText === "string") item.translatedText = translatedText.slice(0, MAX_TRANSLATED_CHARS);
  return item;
}

export interface HistoryStore {
  getSnapshot(): HistorySnapshot;
  subscribe(listener: () => void): () => void;
  /** Saves a search. Returns the stored record, or null when the text is blank. */
  add(input: NewHistoryItem): SearchHistoryItem | null;
  remove(id: string): boolean;
  clear(): void;
  /** Re-reads storage (used after a storage event from another tab). */
  reload(): void;
  /** Stops listening to storage events. */
  dispose(): void;
}

export interface HistoryStoreOptions {
  limit?: number;
  now?: () => Date;
  createId?: () => string;
  /** Listen to `storage` events on this window. Default: the real window, when there is one. */
  eventTarget?: { addEventListener: (type: "storage", listener: (event: Event) => void) => void; removeEventListener: (type: "storage", listener: (event: Event) => void) => void } | null;
}

export function createHistoryStore(storage: StorageLike | null, options: HistoryStoreOptions = {}): HistoryStore {
  const limit = options.limit ?? HISTORY_LIMIT;
  const now = options.now ?? (() => new Date());
  const createId = options.createId ?? defaultId;
  const listeners = new Set<() => void>();

  const load = (): readonly SearchHistoryItem[] => {
    const read = readJson(storage, HISTORY_KEY);
    if (read.kind === "missing" || read.kind === "unavailable") return [];
    if (read.kind === "corrupt") {
      writeJson(storage, HISTORY_CORRUPT_KEY, read.raw); // keep what was there instead of destroying it
      return [];
    }
    const value = read.value;
    if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.items)) {
      writeJson(storage, HISTORY_CORRUPT_KEY, value);
      return [];
    }
    return value.items.map(parseItem).filter((i): i is SearchHistoryItem => i !== null).slice(0, limit);
  };

  let snapshot: HistorySnapshot = { items: load(), persistProblem: null };

  const emit = () => listeners.forEach((l) => l());
  const same = (a: readonly SearchHistoryItem[], b: readonly SearchHistoryItem[]) => a.length === b.length && a.every((item, i) => item === b[i]);

  const commit = (items: readonly SearchHistoryItem[]) => {
    let persistProblem: PersistProblem = null;
    const result = writeJson(storage, HISTORY_KEY, { version: 1, items });
    if (!result.ok) persistProblem = result.reason;
    snapshot = { items, persistProblem };
    emit();
  };

  const onStorage = (event: Event) => {
    const key = (event as { key?: string | null }).key ?? null;
    if (key !== null && key !== HISTORY_KEY) return;
    store.reload();
  };
  const target = options.eventTarget === undefined ? (typeof window !== "undefined" ? window : null) : options.eventTarget;
  target?.addEventListener("storage", onStorage);

  const store: HistoryStore = {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    add(input) {
      const text = typeof input.originalText === "string" ? input.originalText : "";
      if (text.trim() === "") return null;
      const key = normalizeKey(text);
      const item: SearchHistoryItem = {
        id: createId(),
        originalText: text.slice(0, MAX_ORIGINAL_CHARS),
        detectedSlang: [...new Set(input.detectedSlang ?? [])].slice(0, 50),
        searchedAt: now().toISOString(),
        status: input.status,
        ...(input.translatedText !== undefined ? { translatedText: input.translatedText.slice(0, MAX_TRANSLATED_CHARS) } : {}),
      };
      const rest = snapshot.items.filter((existing) => normalizeKey(existing.originalText) !== key);
      commit([item, ...rest].slice(0, limit));
      return item;
    },
    remove(id) {
      const items = snapshot.items.filter((i) => i.id !== id);
      if (items.length === snapshot.items.length) return false;
      commit(items);
      return true;
    },
    clear() {
      if (snapshot.items.length === 0) return;
      commit([]);
    },
    reload() {
      const items = load();
      if (same(items, snapshot.items)) return;
      snapshot = { items, persistProblem: snapshot.persistProblem };
      emit();
    },
    dispose() {
      target?.removeEventListener("storage", onStorage);
      listeners.clear();
    },
  };
  return store;
}

/** Case-insensitive filter over the text, the translation and the detected slang. */
export function filterHistory(items: readonly SearchHistoryItem[], query: string): SearchHistoryItem[] {
  const q = query.trim().toLowerCase();
  if (q === "") return [...items];
  return items.filter((i) => i.originalText.toLowerCase().includes(q) || (i.translatedText ?? "").toLowerCase().includes(q) || i.detectedSlang.some((s) => s.toLowerCase().includes(q)));
}
