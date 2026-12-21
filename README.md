# SlangVerse

**Decode the Slang. Explore the Verse.**

SlangVerse explains internet slang in plain English: Gen-Z and Gen-Alpha words, chat abbreviations, gaming, meme, platform, crypto and developer terms, and regional slang from the UK, Australia, South Asia and the Philippines. It is a **Theory of Automata (TOA)** semester project: slang is recognised by a deterministic finite automaton (DFA) and by regular expressions, and the app visualises those automata so the theory can be seen, not just read. It is a client-only app: there is no backend, and everything runs in the browser.

## Objectives

- Translate slang phrases into simple English meanings.
- Recognise slang terms with a DFA built from the dictionary.
- Match spelling variants with regular expressions.
- Visualise state transitions interactively (DFA Lab).
- Teach slang through a searchable dictionary and quizzes.

## Features

- **Slang dictionary** (Phase 02): 1,193 hand-written entries in 25 categories, 828 of them corroborated against Wiktionary. Search by word, meaning, abbreviation, spelling or synonym. Category, region and mature-language filters, sorting, pagination, and a detail page per term with multiple meanings, examples, usage notes, content warnings and sources.
- **Text preprocessing engine** (Phase 03): turns raw input into normalised, tokenized, position-aware text (Unicode, case, whitespace, punctuation, contractions, emoji, exact original character ranges) ready for the upcoming DFA. The Translator page shows its real output. No slang recognition yet.
- **DFA slang recognition** (Phase 04): a dictionary-driven deterministic finite automaton (multi-pattern trie with failure links) that reads the preprocessed tokens once and reports every slang expression with its dictionary entry ids, exact positions and a real transition trace. Try it in the DFA Lab and on the Translator page. It recognises expressions; it does not translate yet.
- **Cinematic homepage**: the original intro (about 3.4 s, plays on every load of Home; none on inner routes or with reduced motion) that hands off into the real hero, plus scroll reveals. See [docs/ANIMATION_SYSTEM.md](docs/ANIMATION_SYSTEM.md).
- **Regex slang recognition** (Phase 05): one escaped, Unicode-bounded regular expression per dictionary expression, compiled in groups and cached, run over the same tokens. It reports entry ids, exact positions and every raw match, independently of the DFA. Try it in the Regex Lab and on the Translator page. It recognises expressions; it does not translate yet.
- **Translation engine** (Phase 06): runs the DFA and the Regex engine on the same preprocessed text, reconciles their matches (and records which engine found each), resolves overlaps, looks the meanings up in the dictionary and rewrites the sentence by position, keeping punctuation and spacing. It is dictionary-based: it cannot judge context, and its wording is only as short as the dictionary's meanings. Try it on the Translator page or the home-page preview.
- **Interactive DFA Visualizer** (Phase 07): open **DFA Lab** in the navigation. Pick one of seven slang expressions and one of up to three automata (the real Phase 04 sentence scanner, or an educational exact-match DFA at token or letter level), read the diagram and its transition table, then type an input and Run, Step, Pause, Resume, Reset or Replay it. The current state, the arrow just taken and a full trace update at every step, and the page explains why the input is accepted or rejected, including the dead state. The diagram, table and simulator all read one DFA definition.
- **Slang Quiz** (Phase 08): choose 10, 20 or 30 questions and Easy, Medium or Hard. The questions come from a bank of 4,022 questions generated from the dictionary (1,166 easy, 1,533 medium, 1,323 hard), chosen with a Fisher–Yates shuffle so no question repeats within a quiz. Answers are scored when you submit, with a full review and explanations, and an unfinished quiz survives a page refresh. See [docs/QUIZ_SYSTEM.md](docs/QUIZ_SYSTEM.md).
- **Search history** (Phase 08): every Translator search is saved in this browser (latest 100), newest first, with its translation and detected slang. Open, delete one, clear all (with confirmation) or filter them on the **History** page. See [docs/SEARCH_HISTORY.md](docs/SEARCH_HISTORY.md).

## Tech stack

| Technology | Version | Purpose |
|---|---|---|
| React | 19 | UI |
| TypeScript | 7 | Type safety (strict mode) |
| Vite | 8 | Dev server and build |
| Tailwind CSS | 4 | Styling and design tokens |
| Motion (`motion/react`) | 14 | Animation |
| React Router | 8 | Routing |
| Lucide React | 1.x | Icons |
| Vitest + Testing Library | 5 / 16 | Unit and UI tests (dev only) |

## Getting started

Requires Node.js 20+ (developed on Node 22).

```bash
npm install
```

```bash
npm run dev
```

The app runs at http://localhost:5173.

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run typecheck` | Run the TypeScript checker |
| `npm run build` | Typecheck, then build to `dist/` |
| `npm run preview` | Serve the production build |
| `npm test` | Run all tests (data, engines, UI, end-to-end, 100k-entry performance) |
| `npm run validate:dictionary` | Dictionary report: counts, duplicates, invalid entries, by category |
| `npm run report:dfa` | Real DFA statistics, validation, transition table and sample traces |
| `npm run bench:dfa` | DFA benchmark on synthetic patterns (100 to 100,000) |
| `npm run report:regex` | Real regex registry statistics, validation, generated patterns and sample runs |
| `npm run bench:regex` | Regex benchmark on synthetic patterns (100 to 100,000) and chunk-size comparison |
| `npm run report:translation` | Real translations of example sentences with engine agreement |
| `npm run report:quiz` | Build the question bank from the dictionary, validate it and print the dataset report |
| `npm run bench:translation` | Translation timing on the real dictionary (100, 1,000, 10,000 characters) |
| `npm run verify:dictionary` | Re-check terms against Wiktionary (network, ~5–8 min) |

## Project structure

```text
public/favicon.svg          Brand mark
src/
  animations/               Motion tokens (easing, durations) and shared variants
  components/
    animations/             Cinematic intro, intro state, ScrollReveal
    cards/                  ConceptCard
    preprocessing/          PreprocessingResult (Translator page panel)
    dfa/                    DfaRecognition, DfaMatchList, DfaTraceTable
    regex/                  RegexRecognition, RegexMatchList, RegexRawMatchTable
    translator/             TranslatorPanel, LiveTranslation (real translation result)
    quiz/                   QuizSetup, QuizRunner, QuizQuestionCard, QuizProgress, QuizResults
    history/                HistoryItemCard, HistoryEmptyState
    dfa-visualizer/         DfaVisualizer, DfaGraph (SVG), simulator, transition table, inspector, explanations
    dictionary/             DictionarySearch, CategoryFilter, DictionaryCard, DictionaryPagination
    common/                 Logo, Reveal (scroll animation)
    layout/                 RootLayout, Footer, PageHeader
    navigation/             Navbar (desktop + mobile)
    translator/             TranslatorPanel (shared by Home and /translator)
    ui/                     Button, Chip, Badge, SectionHeading, PreviewNotice
  data/
    slang/                  Dictionary: types, categories, validation schema, entries/*.json, verification.json
                            (plus Phase 01 samples for home, translator and quiz)
  automata/dfa/             DFA engine (framework-free): trie, failure links, executor, validator, service
  regex/                    Regex engine (framework-free, independent of the DFA): generator, compiler, executor, overlap resolver, validator, services
  automata/visualizer/      DFA Visualizer core (framework-free): model builders, validator, execution engine, playback reducer, graph layout
  quiz/                     Quiz (framework-free): question bank, validator, session generation, scoring, persistence
  history/                  Search history store (framework-free)
  storage/                  Failure-proof localStorage wrapper
  translation/              Translation engine (framework-free): coordinator, reconciler, overlap resolver, meaning resolver, sentence transformer, validator
  preprocessing/            Text preprocessing engine (framework-free): scanner, tokenizer, positions, pipeline
  hooks/                    useDictionary, useDebouncedValue, useCopyToClipboard, useDocumentTitle
  integration/              Phase 09 end-to-end and cross-phase data-integrity tests
  pages/                    Home, Translator, Dictionary (+ detail), DfaLab, RegexLab, Quiz, History, About, NotFound
  services/slang/           Normaliser, search index, filters, repository (data access)
  test/                     Test setup and fixtures
  styles/index.css          Tailwind import + design tokens
  types/                    Shared TypeScript types
  utils/                    Pure helpers (filtering, input validation)
scripts/                    validate-dictionary.ts, verify-dictionary.ts, dfa-report.ts, dfa-benchmark.ts, regex-report.ts, regex-benchmark.ts, translation-report.ts, translation-benchmark.ts, quiz-report.ts
docs/                       Phase, architecture, design, animation, dictionary and testing docs
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for details.

## Current status: Phase 09 complete

| Area | Status |
|---|---|
| Project setup, design system, branding | Done |
| Six responsive pages + 404 | Done |
| Slang dictionary | **Done**: 1,193 entries, search, filters, sorting, pagination, detail pages ([docs/PHASE_02.md](docs/PHASE_02.md)) |
| Translator | **Done**: real dictionary-based translation on the Translator page ([docs/PHASE_06.md](docs/PHASE_06.md)); the home-page preview uses the same real engine in a compact card |
| DFA Lab | **Done**: interactive DFA visualizer with 18 validated automata, transition tables, step-by-step simulation and explanations ([docs/PHASE_07.md](docs/PHASE_07.md)) |
| Homepage motion | One-time cinematic intro that hands off into the real hero, plus scroll reveals ([docs/ANIMATION_SYSTEM.md](docs/ANIMATION_SYSTEM.md)) |
| Text preprocessing | **Done**: tokens, normalised text and exact positions ([docs/PHASE_03.md](docs/PHASE_03.md)) |
| DFA recognition | **Done**: 1,505 patterns → 2,057 states; recognises single and multi-word slang with a real trace ([docs/PHASE_04.md](docs/PHASE_04.md)) |
| Regex recognition | **Done**: 1,501 distinct patterns, all compiled; every match has entry ids, exact positions and a raw-match list ([docs/PHASE_05.md](docs/PHASE_05.md)) |
| Translation engine | **Done**: DFA + Regex results reconciled, dictionary meanings, position-aware rewrite ([docs/PHASE_06.md](docs/PHASE_06.md)) |
| Quiz and search history | **Done**: 4,022-question bank, 10/20/30 questions by difficulty, scoring and review, persistent history ([docs/PHASE_08.md](docs/PHASE_08.md)) |
| Final QA, polish and documentation | **Done**: audit and fixes, end-to-end and data-integrity tests, 958 tests passing ([docs/PHASE_09.md](docs/PHASE_09.md), [docs/BUG_FIXES.md](docs/BUG_FIXES.md), [docs/TESTING_REPORT.md](docs/TESTING_REPORT.md)) |

Details: [docs/PHASE_01.md](docs/PHASE_01.md) · [docs/PHASE_02.md](docs/PHASE_02.md) · [docs/PHASE_03.md](docs/PHASE_03.md) · [docs/PHASE_04.md](docs/PHASE_04.md) · [docs/PHASE_05.md](docs/PHASE_05.md) · [docs/PHASE_06.md](docs/PHASE_06.md) · [docs/PHASE_07.md](docs/PHASE_07.md) · [docs/PHASE_08.md](docs/PHASE_08.md) · [docs/PHASE_09.md](docs/PHASE_09.md) · [Testing report](docs/TESTING_REPORT.md) · [Bug fixes](docs/BUG_FIXES.md) · [How the quiz works](docs/QUIZ_SYSTEM.md) · [Search history](docs/SEARCH_HISTORY.md) · [How the DFA Visualizer works](docs/DFA_VISUALIZER.md) · [How the Translation engine works](docs/TRANSLATION_ENGINE.md) · [How the DFA works](docs/DFA_IMPLEMENTATION.md) · [How the Regex engine works](docs/REGEX_IMPLEMENTATION.md) · [How preprocessing works](docs/TEXT_PREPROCESSING.md) · Data: [docs/DICTIONARY_DATA.md](docs/DICTIONARY_DATA.md) · [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md) · Design: [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) · Motion: [docs/ANIMATION_SYSTEM.md](docs/ANIMATION_SYSTEM.md) · Tests: [docs/TESTING.md](docs/TESTING.md)

## Theory of Automata concepts used

- **DFA**: the slang recogniser is a multi-pattern deterministic automaton (a trie with failure links, i.e. Aho-Corasick) over word tokens, with an explicit dead state. It reads the text once. The DFA Lab shows complete automata (every state has a transition for every symbol) and runs them step by step.
- **Regular expressions**: one escaped, Unicode-bounded expression per dictionary entry, so whole words only. The regex engine and the DFA find the same occurrences; the Translator reconciles both and the tests check that they agree.
- **State transitions**: transition tables and traces are real output of the engines, not illustrations.

## Testing

```bash
npx tsc -b --noEmit
npm test
npm run build
```

Last full run (2026-11-11): TypeScript clean, 40 test files and 958 tests passing, production build succeeds. There is no linter configured. What was and was not tested is listed in [docs/TESTING_REPORT.md](docs/TESTING_REPORT.md).

## Known limitations

- Translation is dictionary-based: it cannot judge context, and its wording is only as good as the dictionary meanings.
- Four expressions share a spelling with another entry (auntie, fyp, op, sweaty); the translator prefers the entry whose own term it is.
- No backend: quiz progress and search history live in the browser storage and are lost if site data is cleared.
- Not tested in Firefox or Safari or on physical devices, and not with a screen reader.
- No linter is configured.

## Team

Team member names are not filled in; the About page shows a team section only when members are added to `SITE.team` in `src/data/siteContent.ts`.
