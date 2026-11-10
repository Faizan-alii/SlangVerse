/**
 * A small bounded cache for built engines. Building (extracting, generating, compiling) is the expensive step, so an
 * engine is built once per dictionary and reused for every sentence; it is never compiled per request.
 *
 * Bounded: at most `maxSize` engines are kept (least recently used is evicted). Not stale: an engine is keyed by the
 * identity of the dictionary's `entries` array (a new Dictionary has a new array), the entry count, and the build
 * options, so a changed dictionary or different options can never be served an old engine.
 */
import type { RegexDictionaryEntry, SlangRegexEngine } from "../types.ts";

interface CacheRecord {
  entries: readonly RegexDictionaryEntry[];
  count: number;
  optionsKey: string;
  engine: SlangRegexEngine;
}

export interface EngineCache {
  get(entries: readonly RegexDictionaryEntry[], optionsKey: string): SlangRegexEngine | undefined;
  set(entries: readonly RegexDictionaryEntry[], optionsKey: string, engine: SlangRegexEngine): void;
  delete(entries: readonly RegexDictionaryEntry[]): void;
  clear(): void;
  readonly size: number;
}

export function createEngineCache(maxSize = 4): EngineCache {
  const limit = Math.max(1, Math.floor(maxSize));
  let records: CacheRecord[] = []; // most recently used last

  return {
    get(entries, optionsKey) {
      const index = records.findIndex((r) => r.entries === entries && r.count === entries.length && r.optionsKey === optionsKey);
      if (index === -1) return undefined;
      const [record] = records.splice(index, 1);
      records.push(record!);
      return record!.engine;
    },
    set(entries, optionsKey, engine) {
      records = records.filter((r) => !(r.entries === entries && r.optionsKey === optionsKey));
      records.push({ entries, count: entries.length, optionsKey, engine });
      while (records.length > limit) records.shift();
    },
    delete(entries) {
      records = records.filter((r) => r.entries !== entries);
    },
    clear() {
      records = [];
    },
    get size() {
      return records.length;
    },
  };
}
