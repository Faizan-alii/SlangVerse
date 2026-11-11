import { describe, expect, it, vi } from "vitest";
import { createHistoryStore, filterHistory, HISTORY_CORRUPT_KEY, HISTORY_KEY, HISTORY_LIMIT, MAX_ORIGINAL_CHARS, MAX_TRANSLATED_CHARS } from "./historyStore";
import type { StorageLike } from "../storage/safeStorage";
import type { SearchHistoryItem } from "./types";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage = {
    data,
    sets: 0,
    getItem: (k: string) => data.get(k) ?? null,
    setItem(k: string, v: string) {
      storage.sets++;
      data.set(k, v);
    },
    removeItem: (k: string) => void data.delete(k),
  };
  return storage;
}

/** Each store gets a clock that moves one minute per call and sequential ids, so order is exact. */
function makeStore(storage: StorageLike | null = memoryStorage(), limit?: number) {
  let tick = 0;
  let n = 0;
  return createHistoryStore(storage, { now: () => new Date(Date.UTC(2026, 0, 1, 12, tick++, 0)), createId: () => `h${++n}`, eventTarget: null, limit });
}
const saved = (storage: { data: Map<string, string> }): { version: number; items: SearchHistoryItem[] } => JSON.parse(storage.data.get(HISTORY_KEY)!);

describe("saving searches", () => {
  it("saves the text, translation, detected slang, time, status and an id", () => {
    const storage = memoryStorage();
    const store = makeStore(storage);
    const item = store.add({ originalText: "No cap, bro!", translatedText: "No lie, friend!", detectedSlang: ["no cap", "bro"], status: "translated" });
    expect(item).toEqual({ id: "h1", originalText: "No cap, bro!", translatedText: "No lie, friend!", detectedSlang: ["no cap", "bro"], searchedAt: "2026-01-01T12:00:00.000Z", status: "translated" });
    expect(saved(storage).items).toEqual([item]);
    expect(saved(storage).version).toBe(1);
  });

  it("never saves an empty or blank submission", () => {
    const storage = memoryStorage();
    const store = makeStore(storage);
    for (const text of ["", "   ", "\n\t"]) expect(store.add({ originalText: text, status: "no_slang_found" })).toBeNull();
    expect(store.add({ originalText: undefined as unknown as string, status: "failed" })).toBeNull();
    expect(store.getSnapshot().items).toEqual([]);
    expect(storage.sets).toBe(0);
  });

  it("lists the newest search first", () => {
    const store = makeStore();
    store.add({ originalText: "first", status: "translated" });
    store.add({ originalText: "second", status: "translated" });
    store.add({ originalText: "third", status: "no_slang_found" });
    expect(store.getSnapshot().items.map((i) => i.originalText)).toEqual(["third", "second", "first"]);
  });

  it("searching the same text again moves it to the top with the new result instead of adding a copy", () => {
    const store = makeStore();
    store.add({ originalText: "No cap", translatedText: "old", status: "translated" });
    store.add({ originalText: "other", status: "translated" });
    const again = store.add({ originalText: "  no   CAP ", translatedText: "new", status: "translated" })!;
    const items = store.getSnapshot().items;
    expect(items.map((i) => i.originalText)).toEqual(["  no   CAP ", "other"]);
    expect(items[0]).toBe(again);
    expect(items[0]!.translatedText).toBe("new");
  });

  it("keeps the statuses translated, partial, no_slang_found and failed", () => {
    const store = makeStore();
    for (const status of ["translated", "partial", "no_slang_found", "failed"] as const) store.add({ originalText: status, status });
    expect(store.getSnapshot().items.map((i) => i.status)).toEqual(["failed", "no_slang_found", "partial", "translated"]);
  });

  it("de-duplicates detected slang and cuts very long text", () => {
    const store = makeStore();
    const item = store.add({ originalText: "x".repeat(MAX_ORIGINAL_CHARS + 100), translatedText: "y".repeat(MAX_TRANSLATED_CHARS + 100), detectedSlang: ["a", "a", "b"], status: "translated" })!;
    expect(item.originalText).toHaveLength(MAX_ORIGINAL_CHARS);
    expect(item.translatedText).toHaveLength(MAX_TRANSLATED_CHARS);
    expect(item.detectedSlang).toEqual(["a", "b"]);
  });
});

describe("persistence", () => {
  it("survives a refresh: a new store on the same storage sees the same history", () => {
    const storage = memoryStorage();
    const before = makeStore(storage);
    before.add({ originalText: "one", status: "translated" });
    before.add({ originalText: "two", status: "translated" });
    const afterRefresh = makeStore(storage);
    expect(afterRefresh.getSnapshot().items.map((i) => i.originalText)).toEqual(["two", "one"]);
  });

  it("uses the versioned key slangverse_search_history_v1", () => {
    expect(HISTORY_KEY).toBe("slangverse_search_history_v1");
  });

  it("starts empty when nothing is stored or storage is unavailable, and works in memory", () => {
    expect(makeStore(memoryStorage()).getSnapshot().items).toEqual([]);
    const store = makeStore(null);
    store.add({ originalText: "still works", status: "translated" });
    expect(store.getSnapshot().items).toHaveLength(1);
    expect(store.getSnapshot().persistProblem).toBe("unavailable");
  });
});

describe("deleting", () => {
  it("removes one item and leaves the rest", () => {
    const storage = memoryStorage();
    const store = makeStore(storage);
    store.add({ originalText: "a", status: "translated" });
    const b = store.add({ originalText: "b", status: "translated" })!;
    store.add({ originalText: "c", status: "translated" });
    expect(store.remove(b.id)).toBe(true);
    expect(store.getSnapshot().items.map((i) => i.originalText)).toEqual(["c", "a"]);
    expect(saved(storage).items.map((i) => i.originalText)).toEqual(["c", "a"]);
    expect(store.remove("missing")).toBe(false);
  });

  it("clears everything", () => {
    const storage = memoryStorage();
    const store = makeStore(storage);
    store.add({ originalText: "a", status: "translated" });
    store.add({ originalText: "b", status: "translated" });
    store.clear();
    expect(store.getSnapshot().items).toEqual([]);
    expect(saved(storage).items).toEqual([]);
    expect(makeStore(storage).getSnapshot().items).toEqual([]);
  });
});

describe("bad stored data", () => {
  it("malformed JSON is treated as empty, kept under a backup key, and replaced on the next save", () => {
    const storage = memoryStorage({ [HISTORY_KEY]: "{broken" });
    const store = makeStore(storage);
    expect(store.getSnapshot().items).toEqual([]);
    expect(JSON.parse(storage.data.get(HISTORY_CORRUPT_KEY)!)).toBe("{broken");
    store.add({ originalText: "fresh", status: "translated" });
    expect(saved(storage).items).toHaveLength(1);
  });

  it("an unknown version or shape is treated as empty and backed up", () => {
    for (const value of [{ version: 2, items: [] }, { version: 1 }, [], "text", 5]) {
      const storage = memoryStorage({ [HISTORY_KEY]: JSON.stringify(value) });
      expect(makeStore(storage).getSnapshot().items).toEqual([]);
      expect(storage.data.has(HISTORY_CORRUPT_KEY)).toBe(true);
    }
  });

  it("drops malformed items and keeps the valid ones", () => {
    const good = { id: "g", originalText: "ok", detectedSlang: ["x"], searchedAt: "2026-01-01T00:00:00.000Z", status: "translated" };
    const items = [good, null, 5, { ...good, id: "" }, { ...good, id: "2", originalText: " " }, { ...good, id: "3", searchedAt: "yesterday" }, { ...good, id: "4", status: "nope" }, { ...good, id: "5", detectedSlang: "x" }];
    const store = makeStore(memoryStorage({ [HISTORY_KEY]: JSON.stringify({ version: 1, items }) }));
    expect(store.getSnapshot().items.map((i) => i.id)).toEqual(["g", "5"]);
    expect(store.getSnapshot().items[1]!.detectedSlang).toEqual([]);
  });

  it("a throwing storage never throws out of the store", () => {
    const broken: StorageLike = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); }, removeItem: () => { throw new Error("blocked"); } };
    const store = makeStore(broken);
    expect(() => store.add({ originalText: "x", status: "translated" })).not.toThrow();
    expect(store.getSnapshot().items).toHaveLength(1);
    expect(store.getSnapshot().persistProblem).toBe("error");
  });

  it("a full storage (quota) keeps the history in memory and reports it", () => {
    const storage = memoryStorage();
    const store = makeStore(storage);
    store.add({ originalText: "before", status: "translated" });
    storage.setItem = () => {
      const error = new Error("full");
      error.name = "QuotaExceededError";
      throw error;
    };
    store.add({ originalText: "after", status: "translated" });
    expect(store.getSnapshot().items.map((i) => i.originalText)).toEqual(["after", "before"]);
    expect(store.getSnapshot().persistProblem).toBe("quota");
  });
});

describe("retention limit", () => {
  it("keeps at most HISTORY_LIMIT items, dropping the oldest", () => {
    const store = makeStore(memoryStorage());
    for (let i = 0; i < HISTORY_LIMIT + 15; i++) store.add({ originalText: `search ${i}`, status: "translated" });
    const items = store.getSnapshot().items;
    expect(items).toHaveLength(HISTORY_LIMIT);
    expect(items[0]!.originalText).toBe(`search ${HISTORY_LIMIT + 14}`);
    expect(items.at(-1)!.originalText).toBe("search 15");
  });

  it("applies a smaller limit and trims stored lists that are too long", () => {
    const store = makeStore(memoryStorage(), 3);
    for (let i = 0; i < 5; i++) store.add({ originalText: `s${i}`, status: "translated" });
    expect(store.getSnapshot().items.map((i) => i.originalText)).toEqual(["s4", "s3", "s2"]);
  });
});

describe("writes and notifications", () => {
  it("writes only when something changed", () => {
    const storage = memoryStorage();
    const store = makeStore(storage);
    store.add({ originalText: "a", status: "translated" });
    const writes = storage.sets;
    store.clear();
    expect(storage.sets).toBe(writes + 1);
    store.clear(); // already empty
    store.remove("nothing");
    store.reload(); // nothing changed in storage
    expect(storage.sets).toBe(writes + 1);
  });

  it("notifies subscribers, keeps the snapshot object stable until data changes, and unsubscribes cleanly", () => {
    const store = makeStore();
    const listener = vi.fn();
    const stop = store.subscribe(listener);
    const empty = store.getSnapshot();
    expect(store.getSnapshot()).toBe(empty);
    store.add({ originalText: "x", status: "translated" });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot()).not.toBe(empty);
    stop();
    store.add({ originalText: "y", status: "translated" });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("reloads when another tab changes storage, and removes its listener on dispose", () => {
    const storage = memoryStorage();
    const handlers: Array<(e: Event) => void> = [];
    const target = { addEventListener: (_t: "storage", l: (e: Event) => void) => void handlers.push(l), removeEventListener: (_t: "storage", l: (e: Event) => void) => void handlers.splice(handlers.indexOf(l), 1) };
    const store = createHistoryStore(storage, { eventTarget: target, createId: () => "x" });
    expect(handlers).toHaveLength(1);
    const other = makeStore(storage);
    other.add({ originalText: "from another tab", status: "translated" });
    handlers[0]!({ key: HISTORY_KEY } as unknown as Event);
    expect(store.getSnapshot().items.map((i) => i.originalText)).toEqual(["from another tab"]);
    handlers[0]!({ key: "unrelated" } as unknown as Event);
    store.dispose();
    expect(handlers).toHaveLength(0);
  });
});

describe("filtering", () => {
  const item = (id: string, original: string, translated: string, slang: string[]): SearchHistoryItem => ({ id, originalText: original, translatedText: translated, detectedSlang: slang, searchedAt: "2026-01-01T00:00:00.000Z", status: "translated" });
  const items = [item("1", "No cap, bro", "No lie, friend", ["no cap", "bro"]), item("2", "That is fire", "That is amazing", ["fire"])];
  it("matches the text, the translation and the detected slang, ignoring case", () => {
    expect(filterHistory(items, "BRO").map((i) => i.id)).toEqual(["1"]);
    expect(filterHistory(items, "amazing").map((i) => i.id)).toEqual(["2"]);
    expect(filterHistory(items, "fire").map((i) => i.id)).toEqual(["2"]);
    expect(filterHistory(items, "  ")).toHaveLength(2);
    expect(filterHistory(items, "zzz")).toEqual([]);
  });
});
