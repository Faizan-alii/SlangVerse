# Phase 01: Foundation & UI

## Objectives

Set up the project, build the design system and brand, and ship the full frontend shell for all six pages. Phase 01 deliberately excludes the DFA engine, regex matching, translation logic and backend.

## Completed

- Vite + React 19 + TypeScript (strict, `noUncheckedIndexedAccess`) project from an empty folder.
- Tailwind CSS 4 with all brand tokens in `src/styles/index.css` (`@theme`).
- Brand identity: `slangverse.` wordmark, chat-bubble mark, matching `favicon.svg`.
- App shell: sticky navbar with animated active pill, full-screen mobile menu (Esc to close, scroll lock, closes on navigation), footer, skip link, animated page transitions, scroll-to-top on route change, per-page document titles, 404 page.
- Pages: Home, Translator, Dictionary, DFA Lab, Quiz, About.

## Pages

| Route | Page | What works |
|---|---|---|
| `/` | Home | Hero, translator preview, 8 popular slang cards, how-it-works, TOA preview |
| `/translator` | Translator | Input with counter (280 max), samples, translate, clear, result, slang list, copy |
| `/dictionary` | Dictionary | Live search (term, meaning, example), category filter, result count, empty state |
| `/dfa-lab` | DFA Lab | Static example DFA for "sus", input validation against Σ, empty result and history panels |
| `/quiz` | Quiz | Intro, 3 sample questions, answer reveal with explanation, progress bar, score placeholder |
| `/about` | About | Purpose, TOA concepts, stack, roadmap, team placeholders |

## Components

`Button` / `ButtonLink`, `Chip`, `Badge`, `SectionHeading`, `PreviewNotice`, `Logo` / `LogoMark`, `Reveal`, `SlangCard`, `ConceptCard`, `TranslatorPanel`, `Navbar`, `Footer`, `PageHeader`, `RootLayout`, `ExampleDfaDiagram`.

## Dependencies added

Runtime: `react`, `react-dom`, `react-router`, `motion`, `lucide-react`.
Dev: `vite`, `@vitejs/plugin-react`, `typescript`, `tailwindcss`, `@tailwindcss/vite`, `@types/react`, `@types/react-dom`, `@types/node`.
No class-merging or utility libraries; `cn()` is a 3-line helper.

## Honesty rules applied

- The translator only answers when the input matches one of four hand-written samples (case and punctuation are ignored). Every result is labelled "Hand-written sample · Phase 01". Other input gets a message that the engine isn't built yet.
- DFA Lab never fakes a run. "Run simulation" validates input only and says so. The diagram is a correct DFA for "sus", marked "Example structure · static".
- TOA cards on Home are tagged "Planned · Phase 0X".
- The quiz score is an explicit placeholder.

## Decisions

- **Name:** the brief said "Slangify"; the project is named **SlangVerse** as requested.
- **Design references:** Dribbble blocked automated access to the Birdwingo shot, so the direction comes from the attached Mama Said screens (condensed poster type, mint/violet/coral slabs, ink-outlined pills) plus the brief's palette. The result is an original treatment, not a copy.
- **Fonts:** Bebas Neue for poster headlines, Space Grotesk for UI headings, Inter for body.
- **Contrast:** added `violet-deep`, `mint-deep` and `coral-deep` text tones and darkened muted gray to `#6B6B75`, because the brand violet, coral and `#85858F` fall below WCAG AA for small text on the light background.
- **Routing:** a single `BrowserRouter` with a layout route. Pages are imported eagerly; the bundle is 146 KB gzipped, so code-splitting isn't needed yet.

## Addendum: homepage animation enhancement

After the base UI, the homepage got a motion layer with no visual changes:
- a one-time cinematic intro (about 3.4 s) whose logo and slang bubbles land on the real navbar logo and hero bubbles;
- masked headline reveals;
- staggered scroll reveals for every home section and the footer;
- light hero parallax.

It plays on every full load or reload of Home, never on in-app navigation back to Home, is skippable by any input, and respects reduced motion. The hero's mint block behind "Everything." was replaced with a drawn violet underline. Architecture, timeline and test results are in [ANIMATION_SYSTEM.md](ANIMATION_SYSTEM.md).

## Known limitations

- No translation, DFA, regex or quiz-scoring engine (by design).
- Translation history (localStorage) is not started.
- Reduced-motion support is set up through `<MotionConfig reducedMotion="user">` and a CSS media query, but it was not tested with the OS setting turned on.
- Team, university and instructor details are placeholders.
- No automated unit or e2e tests yet.
- Google Fonts load from the network; offline it falls back to system fonts.

## What later phases build on

| Phase | Builds on |
|---|---|
| 02: DFA engine | `slangEntries[].id`/`term` (alphabet + accepting paths), `validateAutomatonInput`, DFA Lab panels, `ExampleDfaDiagram` coordinates |
| 03: Regex | `normalizePhrase` in `utils/slangFilters.ts`; replace `findSample` with the real engine in `TranslatorPanel` |
| 04: Visualisation | SVG canvas in DFA Lab, transition history panel |
| 05: Quiz & history | `QuizQuestion` type, quiz stage machine, `useCopyToClipboard` pattern for a `useLocalStorage` hook |
