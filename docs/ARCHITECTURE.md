# Architecture

## Overview

SlangVerse is a client-only single-page app. There is no backend; all data is static TypeScript modules for now.

```text
main.tsx → App.tsx (routes) → RootLayout (Navbar · animated <main> · Footer) → pages/*
```

## Layers

| Layer | Folder | Rule |
|---|---|---|
| Types | `src/types` | Shared shapes (`SlangEntry`, `TranslationSample`, `QuizQuestion`). No logic. |
| Data | `src/data` | Static content and sample data. No React. |
| Logic | `src/utils` | Pure functions (filtering, normalisation, validation). No React, no DOM. |
| Hooks | `src/hooks` | Small reusable React behaviour (`useCopyToClipboard`, `useDocumentTitle`). |
| UI primitives | `src/components/ui` | Stateless building blocks with no domain knowledge. |
| Domain components | `src/components/{cards,translator,navigation,layout,common}` | Composed from primitives; read from data. |
| Pages | `src/pages/<Page>/` | One folder per route. Page-only sections live next to the page (e.g. `Home/HeroSection.tsx`). |

Components never hold business rules. For example, `DictionaryPage` calls `filterSlang()` and `TranslatorPanel` calls `findSample()`; both are pure and can be unit-tested or swapped out.

## Routing

`react-router` with a layout route:

| Path | Component |
|---|---|
| `/` | `pages/Home/HomePage` |
| `/translator` | `pages/Translator/TranslatorPage` |
| `/dictionary` | `pages/Dictionary/DictionaryPage` |
| `/dfa-lab` | `pages/DfaLab/DfaLabPage` |
| `/regex-lab` | `pages/RegexLab/RegexLabPage` |
| `/quiz` | `pages/Quiz/QuizPage` |
| `/history` | `pages/History/HistoryPage` |
| `/about` | `pages/About/AboutPage` |
| `*` | `pages/NotFound/NotFoundPage` |

`RootLayout` uses `useOutlet()` inside `AnimatePresence mode="wait"` so the outgoing page keeps its content while it animates out. When the exit finishes, it scrolls to the top. Nav items come from `data/siteContent.ts`.

Static hosting needs an SPA fallback (every path serves `index.html`). The Vite dev and preview servers already do this.

## Where the automata will go

The future engine should be a separate, framework-free module, for example:

```text
src/automata/
  dfa.ts          buildDfa(entries) → { states, alphabet, delta, start, accepting }
  simulate.ts     run(dfa, input) → Step[]  (state, symbol, next) + accepted
  regex.ts        variant patterns → canonical slang id
  translate.ts    tokenize → recognise (DFA + regex) → compose plain English
```

The UI then switches over in a few places:

- `TranslatorPanel.runPreview` replaces `findSample` with `translate()`; the `ResultState` union already models the result.
- `DfaLabPage` feeds `simulate()` steps into the existing result, state and transition-history panels. `ExampleDfaDiagram` becomes a generic renderer driven by the DFA object.
- `slangEntries[].id` stays the stable key that links dictionary entries, DFA accepting states and translations.

Keep `src/automata` free of React so it can be unit-tested on its own and explained in the report.

## Phase 02 additions

- **Dictionary data layer:** `src/data/slang/` holds the types, categories, validation schema, `entries/*.json` and `verification.json`. `src/services/slang/` holds the normaliser, search index, filters and repository. The UI only calls `loadDictionary()` and `queryDictionary()`. See [PHASE_02.md](PHASE_02.md).
- **Routes:** `/dictionary/:entryId` was added for term details. All routes except `/` are now `React.lazy` chunks, wrapped in `<Suspense>` inside the animated `<main>`. Dictionary JSON loads as separate chunks on first use.
- The Phase 01 sample data (`mockSlangData`) was removed in Phase 09. The Home "popular slang" cards read the real dictionary; the Translator's example sentences are `translatorExamples` in `src/data/translatorSamples.ts`.

## Phase 03 additions

- **`src/preprocessing/`** is the shared text layer: `preprocessText()` for user input, `normalizeDictionaryTerm()` for dictionary terms. It is framework-free (no React imports). Its files use explicit `.ts` import extensions so the Node scripts can load it directly.
- The dictionary normaliser (`services/slang/slangNormalizer.ts`) and the Phase 01 sample matcher (`utils/slangFilters.ts`) are now thin callers of the preprocessing tokenizer, so the project has one tokenizer. See [PHASE_03.md](PHASE_03.md).
- The Translator page (`components/translator/TranslatorPanel.tsx`) calls `preprocessText` on submit and renders `components/preprocessing/PreprocessingResult.tsx` on the full page only.
- Future DFA/regex code: build patterns from `normalizeDictionaryTerm`, feed it `preprocessText(input).tokens`, and use `tokenDetails` / `getTokenSpan` to highlight matches in the original text.

## Phase 04 additions

- **`src/automata/dfa/`** is the DFA engine (no React, no Vite-only code, explicit `.ts` import extensions so Node scripts can load it): `core/` (trie, failure links, transition function, builder, executor, match policy, validator), `utils/` (pattern extraction, state inspector), `services/slangDfaService.ts` (public API), `types.ts`.
- It reads dictionary entries (`id`, `term`, `alternativeSpellings`, `abbreviations`) and the Phase 03 `PreprocessingResult`. It returns entry ids and positions, never definitions.
- `services/slang/slangDictionary.ts` now holds `createDictionary` and the `Dictionary` type (Node-safe); `slangRepository.ts` keeps the Vite loaders and re-exports them.
- UI: `components/dfa/` (DfaRecognition, DfaMatchList, DfaTraceTable), the DFA Lab page, and a lazy-loaded recognition panel on the Translator page. The Translator's compact home preview is unchanged. See [PHASE_04.md](PHASE_04.md).

## Phase 05 additions

- **`src/regex/`** is the regex engine (no React, explicit `.ts` import extensions): `core/` (escaper, extractor, generator, compiler, executor, position mapper, match collector, overlap resolver, validator), `services/` (registry build and cache, recognition), `utils/` (cache, statistics), `types.ts`. It imports only the Phase 03 preprocessing code, never `src/automata`; a test enforces that, in both directions.
- It reads dictionary entries and the Phase 03 `PreprocessingResult` and returns entry ids and positions, plus the raw matches for Phase 06.
- UI: `components/regex/`, the Regex Lab page, and a lazy panel on the Translator page beside the DFA panel. The two engines' results are shown separately. See [PHASE_05.md](PHASE_05.md).

## Phase 06 additions

- **`src/translation/`** is the integration layer (no React, explicit `.ts` import extensions): `core/` (recognition coordinator, match reconciler, overlap resolver, meaning resolver, sentence transformer, validator), `services/translationService.ts` (`createTranslator`), `utils/`, `types.ts`. It is the only code that imports both the DFA and the Regex engine; neither engine imports it, and a test enforces that.
- The Translator page's result panel (`components/translator/LiveTranslation.tsx`, a lazy chunk) shows `TranslationResult`; the DFA and Regex panels stay below as separate results. See [PHASE_06.md](PHASE_06.md).

## Phase 07 additions

- **`src/automata/visualizer/`** (no React): explicit DFA models M = (Q, Σ, δ, q0, F) built from real dictionary expressions (the scanner model reads δ from the Phase 04 transition function), a validator, an execution engine, a pure playback reducer and a deterministic graph layout. It imports Phase 04 and Phase 03 code; neither imports it.
- **`components/dfa-visualizer/`** draws those models as SVG with a transition table, simulator and explanations; `hooks/useDfaPlayback.ts` owns the single playback timer. The DFA Lab page (`pages/DfaLab`) hosts the visualizer above the unchanged Phase 04 whole-dictionary panel. See [PHASE_07.md](PHASE_07.md).

## Phase 08 additions

- **`src/quiz/`** (no React): the question bank built from the dictionary, its validator, Fisher–Yates session generation, scoring, a pure session reducer and `localStorage` persistence. **`src/history/`**: the observable search-history store. **`src/storage/safeStorage.ts`**: the failure-proof `localStorage` wrapper both use.
- Hooks `useQuestionBank`, `useQuizSession` and `useSearchHistory` connect them to React; `components/quiz`, `components/history` and `components/ui/ConfirmDialog` draw them. Routes: `/quiz` (rewritten) and `/history` (new).
- The quiz reads the dictionary; the Translator writes the history. Neither the DFA, the Regex engine nor the translation engine imports them. See [PHASE_08.md](PHASE_08.md).
