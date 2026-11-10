# SlangVerse

**Decode the Internet Language.**

SlangVerse explains internet slang in plain English: Gen-Z and Gen-Alpha words, chat abbreviations, gaming, meme, platform, crypto and developer terms, and regional slang from the UK, Australia, South Asia and the Philippines. It is a **Theory of Automata (TOA)** semester project: slang recognition will be built from deterministic finite automata (DFA) and regular expressions, and the app visualises those automata so the theory can be seen, not just read.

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
- **Cinematic homepage** with scroll reveals (Phase 01 add-on).
- **Regex slang recognition** (Phase 05): one escaped, Unicode-bounded regular expression per dictionary expression, compiled in groups and cached, run over the same tokens. It reports entry ids, exact positions and every raw match, independently of the DFA. Try it in the Regex Lab and on the Translator page. It recognises expressions; it does not translate yet.
- Translator and Quiz UIs (the translation engine arrives in a later phase).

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
| `npm test` | Run all tests (data, search, filters, UI, 100k-entry performance) |
| `npm run validate:dictionary` | Dictionary report: counts, duplicates, invalid entries, by category |
| `npm run report:dfa` | Real DFA statistics, validation, transition table and sample traces |
| `npm run bench:dfa` | DFA benchmark on synthetic patterns (100 to 100,000) |
| `npm run report:regex` | Real regex registry statistics, validation, generated patterns and sample runs |
| `npm run bench:regex` | Regex benchmark on synthetic patterns (100 to 100,000) and chunk-size comparison |
| `npm run verify:dictionary` | Re-check terms against Wiktionary (network, ~5–8 min) |

## Project structure

```text
public/favicon.svg          Brand mark
src/
  animations/               Motion tokens (easing, durations) and shared variants
  components/
    animations/             Cinematic intro, intro state, ScrollReveal
    cards/                  SlangCard, ConceptCard
    preprocessing/          PreprocessingResult (Translator page panel)
    dfa/                    DfaRecognition, DfaMatchList, DfaTraceTable
    regex/                  RegexRecognition, RegexMatchList, RegexRawMatchTable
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
  preprocessing/            Text preprocessing engine (framework-free): scanner, tokenizer, positions, pipeline
  hooks/                    useDictionary, useDebouncedValue, useCopyToClipboard, useDocumentTitle
  pages/                    Home, Translator, Dictionary (+ detail), DfaLab, RegexLab, Quiz, About, NotFound
  services/slang/           Normaliser, search index, filters, repository (data access)
  test/                     Test setup and fixtures
  styles/index.css          Tailwind import + design tokens
  types/                    Shared TypeScript types
  utils/                    Pure helpers (filtering, input validation)
scripts/                    validate-dictionary.ts, verify-dictionary.ts, dfa-report.ts, dfa-benchmark.ts, regex-report.ts, regex-benchmark.ts
docs/                       Phase, architecture, design, animation, dictionary and testing docs
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for details.

## Current status: Phase 05 complete

| Area | Status |
|---|---|
| Project setup, design system, branding | Done |
| Six responsive pages + 404 | Done |
| Slang dictionary | **Done**: 1,193 entries, search, filters, sorting, pagination, detail pages ([docs/PHASE_02.md](docs/PHASE_02.md)) |
| Translator | UI done; shows **hand-written samples only**, clearly labelled |
| DFA Lab | UI shell; input validation works; **no simulation yet** |
| Quiz | Sample questions with answer reveal; **no scoring yet** |
| Homepage motion | One-time cinematic intro that hands off into the real hero, plus scroll reveals ([docs/ANIMATION_SYSTEM.md](docs/ANIMATION_SYSTEM.md)) |
| Text preprocessing | **Done**: tokens, normalised text and exact positions ([docs/PHASE_03.md](docs/PHASE_03.md)) |
| DFA recognition | **Done**: 1,505 patterns → 2,057 states; recognises single and multi-word slang with a real trace ([docs/PHASE_04.md](docs/PHASE_04.md)) |
| Regex recognition | **Done**: 1,501 distinct patterns, all compiled; every match has entry ids, exact positions and a raw-match list ([docs/PHASE_05.md](docs/PHASE_05.md)) |
| Translation engine, graph visualisation, quiz, history | Not started (Phase 06+) |

Details: [docs/PHASE_01.md](docs/PHASE_01.md) · [docs/PHASE_02.md](docs/PHASE_02.md) · [docs/PHASE_03.md](docs/PHASE_03.md) · [docs/PHASE_04.md](docs/PHASE_04.md) · [docs/PHASE_05.md](docs/PHASE_05.md) · [How the DFA works](docs/DFA_IMPLEMENTATION.md) · [How the Regex engine works](docs/REGEX_IMPLEMENTATION.md) · [How preprocessing works](docs/TEXT_PREPROCESSING.md) · Data: [docs/DICTIONARY_DATA.md](docs/DICTIONARY_DATA.md) · [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md) · Design: [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) · Motion: [docs/ANIMATION_SYSTEM.md](docs/ANIMATION_SYSTEM.md) · Tests: [docs/TESTING.md](docs/TESTING.md)

## Team

Team member placeholders are in `src/pages/About/AboutPage.tsx`.
