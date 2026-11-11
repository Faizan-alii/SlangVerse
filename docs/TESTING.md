# Testing — Phase 01

Run on 2026-11-09, Windows 11, Node 22.23.1, npm 10.9.8, in the Claude desktop app's built-in Chromium browser.

## Commands

| Command | Result |
|---|---|
| `npm install` | OK, 0 vulnerabilities |
| `npm run typecheck` (`tsc -b --noEmit`) | Exit 0, no errors |
| `npm run build` | Exit 0 · JS 458.6 KB (146.2 KB gzip) · CSS 35.6 KB (7.3 KB gzip) |
| `npm run dev` | Server started on :5173 |

## Technical checks

| Check | Result |
|---|---|
| Installs, dev server starts, build succeeds | Pass |
| TypeScript strict checks | Pass |
| All 6 routes + 404 render | Pass (visited each in the browser) |
| Console errors or React key warnings | None seen during the session |
| Navbar and mobile-menu links navigate | Pass (menu closes after navigating) |

## Responsive (horizontal overflow)

A script loaded every route in iframes at 320, 375, 480, 768 and 1024 px and compared `scrollWidth` with `clientWidth`. 1440 px was checked in an earlier pass.

- First run found overflow on every route at 320 and 375 px: the navbar CTA's `hidden sm:inline-flex` lost to the button's own `inline-flex`. **Fixed** by moving visibility to a wrapper.
- DFA Lab overflowed: the canvas grid item had no `min-w-0`. **Fixed.**
- Dictionary at 320 px: "Situationship" plus its badge was too wide. **Fixed** by letting the card header wrap and using a smaller term size on mobile.
- Final run: **no overflow on any route at any tested width.**

Visual review by screenshot: Home (all sections) at 1440; every inner page at 1440; Home, mobile menu, DFA Lab and Quiz at 375.

## Interaction checks

| Flow | Result |
|---|---|
| Translator: pick sample → mint result, slang list, sample label, copy button | Pass |
| Translator: unknown text → honest "engine arrives later" notice | Pass |
| Translator: editing text clears a stale result | Pass (bug found and fixed during testing) |
| Dictionary: search "charm" → 1 of 18; + "Judgement" filter → empty state; "Clear filters" → all 18 | Pass |
| DFA Lab: invalid input `no c@p!` → inline error, red border, `aria-invalid` | Pass |
| Quiz: start → wrong answer → coral wrong / mint correct + explanation + Next | Pass |

## Not tested / known gaps

- **Reduced motion** was not tested with the OS setting on. It is set up in code (`MotionConfig reducedMotion="user"` plus a CSS media query).
- Copy-to-clipboard success wasn't confirmed by reading the clipboard; the button renders and the hook handles failure.
- No automated unit or e2e test suite yet. `utils/` functions are pure and ready for Vitest in Phase 02.
- No screen-reader pass. Semantics (labels, `aria-live`, `aria-pressed`, skip link) were reviewed in code only.
- Only Chromium was tested; Firefox and Safari were not.

## Phase 02

An automated suite now exists: `npm test` (Vitest + Testing Library, 61 tests). See [PHASE_02.md](PHASE_02.md#testing) for the full list, results and 100k-entry performance figures.

## Phase 03

`npm test` now runs 246 tests (preprocessing unit, invariant, dictionary-compatibility and performance tests, plus Translator UI tests). Measured preprocessing speed and the browser checks are in [PHASE_03.md](PHASE_03.md#testing).

## Phase 04

`npm test` now runs 359 tests, including 103 DFA engine tests (differential tests against a brute-force oracle, real-dictionary recognition, validator corruption tests, scale tests) and 10 DFA UI tests. Measured performance and browser checks are in [PHASE_04.md](PHASE_04.md#testing).

## Phase 05

`npm test` now runs 513 tests (154 new): regex generation and escaping, boundaries, multi-word, overlap, positions, error handling, real-dictionary integration with a brute-force oracle and a cross-check against the DFA, scale tests, and 5 Regex Lab UI tests. Benchmarks and browser checks are in [PHASE_05.md](PHASE_05.md#testing).

## Phase 06

`npm test` now runs 651 tests (138 new): translation utilities, recognition coordinator and reconciliation, overlap and meaning resolution, transformation and validation, the brief's scenarios, partial and failed engines, real-dictionary integration over all 1,194 example sentences, and Translator UI tests. Benchmarks and browser checks are in [PHASE_06.md](PHASE_06.md#testing).

## Phase 07

`npm test` now runs 773 tests (122 new): DFA model validation with negative tests, execution and trace correctness, the playback reducer, diagram geometry (arrow tips, loops, no overlapping labels) and the visualizer UI with fake timers. Browser checks and limitations are in [PHASE_07.md](PHASE_07.md#testing).

## Phase 08

`npm test` now runs 922 tests (149 new): the question bank and its validator (including negative tests), session generation (exact counts, difficulty purity, no repeated question in 360 seeded sessions, unbiased shuffle), scoring, the session reducer, saving and restoring sessions, the search-history store, and the Quiz, History and Translator UI. Dataset numbers and browser checks are in [PHASE_08.md](PHASE_08.md#testing).
