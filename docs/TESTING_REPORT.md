# Phase 09: Testing report

Run on 2026-11-11, Windows 11, Node 22.

## Results (actual output)

| Check | Command | Result |
|---|---|---|
| TypeScript (app) | `npx tsc -b --noEmit` | Pass, exit 0 |
| TypeScript (scripts/config) | `npx tsc -p tsconfig.node.json --noEmit` | Pass, exit 0 |
| Dictionary validation | `npm run validate:dictionary` | 1,193 valid entries, 0 invalid records. It prints warnings for a few entries that have no example sentence (deliberate for offensive terms) |
| Automated tests | `npx vitest run` | **40 files, 958 tests, all passing** (after restoring the original intro) |
| Production build | `npm run build` | Pass; main chunk 485 KB (157 KB gzip) |
| Lint | n/a | The project has no ESLint configuration and no lint script, so nothing was run |

One full run before the final fix had 1 failing test (a 1 s wait too short for lazily built engines under load, see BUG_FIXES #11); it passed alone and, after raising that file's wait, in the full run.

## What the tests cover

| Area | Files |
|---|---|
| Dictionary, search, filters, repository | `services/slang`, `data/slang`, `pages/Dictionary` tests |
| Preprocessing (Phase 03) | `preprocessing` tests |
| DFA (Phase 04), Regex (Phase 05), Translation (Phase 06) | `automata/dfa`, `regex`, `translation` tests |
| Visualizer (Phase 07) | `automata/visualizer` and component tests |
| Quiz and history (Phase 08) | `quiz`, `history`, `storage` tests (including blocked and corrupt storage) |
| **Phase 09 end-to-end** | `integration/app.test.tsx`: every route renders, internal links resolve, translator workflow, console stays clean, accessibility structure |
| **Phase 09 data integrity** | `integration/dataIntegrity.test.ts`: dictionary, DFA, Regex, DFA-vs-Regex agreement, translator reconstruction, visualizer models, quiz bank, all against the real dictionary |
| **Phase 09 intro** | `intro.test.tsx`, `intro.boundary.test.tsx` (7 tests: plays on Home, none on inner routes or reduced motion, Skip, no replay on internal navigation, crashing intro never hides the page) |

## Manual checks in a real browser (Chromium, desktop app pane)

- Original intro confirmed to start and remove itself at 1280x800 in the visible browser pane (about 4.2 s including page load).
- Home, About, Regex Lab and the other routes were reviewed after the content fixes.

## Not tested / limits

- Real OS reduced-motion setting (mocked in unit tests only).
- Firefox, Safari, real phones. The mobile checks use viewport emulation.
- Frame-by-frame animation smoothness (the pane can be hidden, which throttles frames).
- Automated screen-reader testing; accessibility is checked structurally (landmarks, names, labels, headings) rather than with assistive technology.
- Screenshots were not compared pixel by pixel; there is no visual-regression tool in the project.
- There is no backend. All persistence is `localStorage` (quiz session, search history).
