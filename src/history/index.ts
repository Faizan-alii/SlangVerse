/** Search history (Phase 08): an observable, persisted list of translator searches. Framework-free. */
export { createHistoryStore, filterHistory, HISTORY_KEY, HISTORY_CORRUPT_KEY, HISTORY_LIMIT, MAX_ORIGINAL_CHARS, MAX_TRANSLATED_CHARS } from "./historyStore.ts";
export type { HistoryStore, HistoryStoreOptions } from "./historyStore.ts";
export { HISTORY_STATUSES } from "./types.ts";
export type { HistorySnapshot, HistoryStatus, NewHistoryItem, PersistProblem, SearchHistoryItem } from "./types.ts";
