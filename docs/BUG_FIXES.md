# Phase 09: Bugs and inconsistencies fixed

Each entry: what was wrong, the root cause, the fix. Nothing was hidden or mocked; where content was stale it was corrected or removed.

| # | Where | Problem | Root cause | Fix |
|---|---|---|---|---|
| 1 | Home, "Popular slang" | Showed hand-written sample cards, not the real dictionary | The section still used the Phase 01 mock data (`mockSlangData`, `SlangCard`) | Rewritten to load eight real entries (`POPULAR_SLANG_IDS`) through `useDictionary()` and the shared `DictionaryCard`, with loading and error (retry) states |
| 2 | About, TOA concepts | "Planned" badges and text describing the DFA/Regex as future work | Copy was written in Phase 01 and never updated | Concepts rewritten to describe what exists and link to the DFA Lab, Regex Lab and visualizer; `ConceptCard` shows a link instead of a "Planned" badge |
| 3 | About, roadmap | Listed phases as upcoming; invented team placeholder | Stale Phase 01 content | Replaced with a nine-phase "Project phases" list marked Complete; the team section renders only when `SITE.team` has members (none are invented) |
| 4 | Regex Lab, Home "How it works" | Said the regex engine / translation "will" be added | Stale copy | Reworded to the current behaviour (the lab recognises; the Translator turns matches into a translation) |
| 5 | Dead code | `SlangCard`, `mockSlangData`, `types/slang.ts`, `slangFilters` and its test were unused | Left over from Phase 01 | Deleted. The Translator's example sentences moved to `translatorExamples` |
| 6 | Branding | The tagline differed between `index.html`, the document title, the README and the site content | Edited at different times | One tagline, "Decode the Slang. Explore the Verse.", everywhere |
| 7 | Intro, failure | A render error inside the intro would blank the page | No error boundary around the overlay | `IntroBoundary` in `RootLayout` removes a crashing overlay; the original 5 s failsafe is unchanged |
| 8 | Lint comments | Two `eslint-disable` comments in `DictionaryPage.tsx` for a linter the project does not have | Copied boilerplate | Removed |
| 9 | Flaky test | `TranslatorPanel.test.tsx` failed once in a full parallel run and passed alone | The first async assertion builds the DFA and regex engines; on a loaded machine that exceeded Testing Library's 1 s default wait | `configure({ asyncUtilTimeout: 8000 })` in that file. The assertions are unchanged; the full suite then passed |

## Checked and found correct (no change needed)

- Dictionary integrity (unique ids and terms, valid categories, senses, no examples on offensive entries).
- DFA validation, Regex registry validation, and DFA/Regex agreement on every dictionary example sentence.
- Four expressions deliberately share a spelling with another entry (`auntie`, `fyp`, `op`, `sweaty`); the translator resolves them to the entry whose own term the text is (asserted in `dataIntegrity.test.ts`).
- Quiz bank validity, no quizzing of offensive or vulgar entries.
- Accessibility and console cleanliness on every route (asserted in `app.test.tsx`).
