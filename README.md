# SlangVerse

**Decode the Internet Language.**

SlangVerse translates Gen-Z internet slang ("rizz", "delulu", "no cap") into plain English. It is a **Theory of Automata (TOA)** semester project: slang recognition will be built from deterministic finite automata (DFA) and regular expressions, and the app visualises those automata so the theory can be seen, not just read.

## Objectives

- Translate slang phrases into simple English meanings.
- Recognise slang terms with a DFA built from the dictionary.
- Match spelling variants with regular expressions.
- Visualise state transitions interactively (DFA Lab).
- Teach slang through a dictionary and quizzes.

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

## Project structure

```text
public/favicon.svg          Brand mark
src/
  components/
    cards/                  SlangCard, ConceptCard
    common/                 Logo, Reveal (scroll animation)
    layout/                 RootLayout, Footer, PageHeader
    navigation/             Navbar (desktop + mobile)
    translator/             TranslatorPanel (shared by Home and /translator)
    ui/                     Button, Chip, Badge, SectionHeading, PreviewNotice
  data/                     Sample slang, translator samples, quiz samples, site copy
  hooks/                    useCopyToClipboard, useDocumentTitle
  pages/                    Home, Translator, Dictionary, DfaLab, Quiz, About, NotFound
  styles/index.css          Tailwind import + design tokens
  types/                    Shared TypeScript types
  utils/                    Pure helpers (filtering, input validation)
docs/                       Phase, architecture, design system and testing docs
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for details.

## Current status: Phase 01 complete

| Area | Status |
|---|---|
| Project setup, design system, branding | Done |
| Six responsive pages + 404 | Done |
| Dictionary search and category filter | Working (sample data) |
| Translator | UI done; shows **hand-written samples only**, clearly labelled |
| DFA Lab | UI shell; input validation works; **no simulation yet** |
| Quiz | Sample questions with answer reveal; **no scoring yet** |
| DFA engine, regex matching, history | Not started (Phase 02+) |

Details: [docs/PHASE_01.md](docs/PHASE_01.md) · Design: [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) · Tests: [docs/TESTING.md](docs/TESTING.md)

## Academic attribution

Theory of Automata semester project · [Team Name] · [University Name] · Supervised by [Instructor Name].
Placeholders live in `src/data/siteContent.ts`.
