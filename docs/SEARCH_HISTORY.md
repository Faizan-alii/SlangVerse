# Search history

Every translation a learner runs on the Translator page (full page or the home preview) is saved so it can be found again. Code: `src/history/`, hook `src/hooks/useSearchHistory.ts`, page `/history`.

## Data model

```ts
interface SearchHistoryItem {
  id: string;                    // unique
  originalText: string;          // exactly what was typed (cut at 500 characters)
  translatedText?: string;       // the translation, when there was one (cut at 2,000)
  detectedSlang: string[];       // dictionary terms that were recognised
  searchedAt: string;            // ISO 8601
  status: "translated" | "partial" | "no_slang_found" | "failed";
}
```

`partial` was added to the suggested statuses because the translation engine can finish with one recognition engine failed. The statuses come straight from the Phase 06 result (`TRANSLATED`, `PARTIAL`, `NO_SLANG_FOUND`, `FAILED`).

## Behaviour

- **Saving.** `LiveTranslation` saves a search once when its translation completes. Blank input is never saved (and never produces a translation).
- **One entry per text.** Searching the same text again (ignoring case and extra spaces) moves its entry to the top with the new result and time, instead of adding a copy.
- **Order.** Newest first.
- **Retention.** At most **100** searches are kept; the oldest are dropped. The history page says so.
- **Open.** "Open" links to `/translator?q=<text>&from=history`. The Translator fills the box and translates it, without saving it again (`from=history`). Searching anything else saves normally.
- **Delete / Clear all.** Delete removes one entry. Clear all asks for confirmation ("This deletes all N saved searches … It cannot be undone.") and only then deletes.
- **Filter.** A box filters by text, translation or detected slang, with its own empty state.
- **Empty state** with a link to the Translator.
- Searches from the Dictionary page are not part of this history: it covers translator searches.

## Persistence

| | |
|---|---|
| Storage | `localStorage` |
| Key | `slangverse_search_history_v1` |
| Value | `{ "version": 1, "items": [ … ] }`, newest first |
| Corrupt data | Not valid JSON, or a different version or shape: treated as empty and copied to `slangverse_search_history_v1.corrupt`, never destroyed silently. Individual malformed items are dropped and the valid ones kept |
| Writes | Only when something changed (clearing an empty history, deleting a missing id or reloading unchanged data writes nothing) |
| Storage full or blocked | The write failure is caught. The history stays in memory for the visit and the page shows a notice (`persistProblem`: `quota`, `error` or `unavailable`) |
| Other tabs | A `storage` event reloads the list, so tabs stay in step. The React hook uses `useSyncExternalStore`, so the snapshot object only changes when the data does |

There was no earlier `localStorage` use in the project, so nothing existing could be affected. No backend is involved.

## Files

- `historyStore.ts`: the observable store (add, remove, clear, reload, subscribe) and `filterHistory`.
- `types.ts`: the types above.
- `../storage/safeStorage.ts`: the failure-proof `localStorage` wrapper shared with the quiz.
- `../components/history/`: the list items and the empty state; `../pages/History/HistoryPage.tsx`: the page.
