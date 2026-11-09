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
- **Cinematic homepage** with scroll reveals (Phase 01 add-on).
- Translator, DFA Lab and Quiz UIs (engines arrive in later phases).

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
    dictionary/             DictionarySearch, CategoryFilter, DictionaryCard, DictionaryPagination
    common/                 Logo, Reveal (scroll animation)
    layout/                 RootLayout, Footer, PageHeader
    navigation/             Navbar (desktop + mobile)
    translator/             TranslatorPanel (shared by Home and /translator)
    ui/                     Button, Chip, Badge, SectionHeading, PreviewNotice
  data/
    slang/                  Dictionary: types, categories, validation schema, entries/*.json, verification.json
                            (plus Phase 01 samples for home, translator and quiz)
  preprocessing/            Text preprocessing engine (framework-free): scanner, tokenizer, positions, pipeline
  hooks/                    useDictionary, useDebouncedValue, useCopyToClipboard, useDocumentTitle
  pages/                    Home, Translator, Dictionary (+ detail), DfaLab, Quiz, About, NotFound
  services/slang/           Normaliser, search index, filters, repository (data access)
  test/                     Test setup and fixtures
  styles/index.css          Tailwind import + design tokens
  types/                    Shared TypeScript types
  utils/                    Pure helpers (filtering, input validation)
scripts/                    validate-dictionary.ts, verify-dictionary.ts
docs/                       Phase, architecture, design, animation, dictionary and testing docs
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for details.

## Current status: Phase 03 complete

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
| DFA engine, regex matching, history | Not started (Phase 04+) |

Details: [docs/PHASE_01.md](docs/PHASE_01.md) · [docs/PHASE_02.md](docs/PHASE_02.md) · [docs/PHASE_03.md](docs/PHASE_03.md) · [How preprocessing works](docs/TEXT_PREPROCESSING.md) · Data: [docs/DICTIONARY_DATA.md](docs/DICTIONARY_DATA.md) · [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md) · Design: [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) · Motion: [docs/ANIMATION_SYSTEM.md](docs/ANIMATION_SYSTEM.md) · Tests: [docs/TESTING.md](docs/TESTING.md)

## Team

Team member placeholders are in `src/pages/About/AboutPage.tsx`.
