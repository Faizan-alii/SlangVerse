# Phase 07: Interactive DFA Visualizer

## Objective

An educational, mathematically correct DFA visualizer for SlangVerse: choose an expression, read its DFA as a diagram and a transition table, run an input and follow every state change. A walkthrough with the formal definitions is in [DFA_VISUALIZER.md](DFA_VISUALIZER.md).

## What was verified before starting

- The Phase 04 automaton is a multi-pattern scanner (a trie with failure links, about two thousand states for the whole dictionary). It has **no dead state** and its accepting states mean "a pattern just ended"; it does not accept a language of exact strings. A diagram of "an exact `no cap` DFA with a dead state" therefore cannot be read from Phase 04 directly.
- Decision: per expression, build the **real Phase 04 automaton for that one expression** (the scanner) and show it as it is, with its complete δ read from the Phase 04 transition function. Alongside it, offer two clearly labelled **educational exact-sequence DFAs** (token-level and character-level) that do have a dead state. The page labels which is which, and never presents an exact DFA as the translator's engine.
- Phase 04 was not changed. Existing dependencies were enough (React, Motion); no graph library was added.

## What was built

`src/automata/visualizer/` (no React; explicit `.ts` import extensions):

| Module | Job |
|---|---|
| `types.ts` | `DfaModel` (M = (Q, Σ, δ, q0, F)), steps, results, playback state |
| `core/modelBuilder.ts` | scanner model (Phase 04 `buildSlangDFA` + `resolveTransition`), exact token model (from the trie edges), exact character model |
| `core/modelValidator.ts` | nine formal checks; never throws |
| `core/executionEngine.ts` | `runModel`: executes δ symbol by symbol and records a typed trace |
| `core/playback.ts` | pure reducer for Run, Step, Pause, Resume, Reset, Replay, speed, Clear |
| `core/graphLayout.ts` | deterministic layout and edge routing (self-loops, arcs, dead-state edges, labels) |
| `utils/explanations.ts` | plain-English text generated from the model data |

`src/components/dfa-visualizer/`: `DfaVisualizer` (page body), `DfaSelector`, `DfaGraph` (SVG, zoom, pan, token dot), `DfaLegend`, `DfaTransitionTable`, `DfaInfoPanel`, `DfaInspector`, `DfaSimulator`, `DfaExecutionTrace`, `DfaExplanationPanel`. Hook: `useDfaPlayback` (the only timer).

`src/pages/DfaLab/DfaLabPage.tsx` is now "Interactive DFA Visualizer" with the Theory of Automata badge. The Phase 04 whole-dictionary panel (statistics, sentence runner, transition history) moved unchanged in behaviour into `FullDictionaryAutomaton.tsx`, below the visualizer. The static illustration `ExampleDfaDiagram.tsx` was removed: the interactive diagram replaces it.

## Supported automata (18)

Seven expressions: `rizz`, `sus`, `no cap`, `lowkey`, `delulu`, `let him cook`, `main character energy`. Each has a sentence scanner and an exact-token DFA (14), plus an exact-letters DFA for the four single words (rizz, sus, lowkey, delulu): 18 models. All 18 pass the validator. Multi-word and long expressions have no letter-level automaton (the page says why).

Sizes (from the models): `no cap` scanner 3 states × 3 symbols = 9 transitions; `no cap` exact 4 × 2 = 8; `rizz` letters 6 × 3 = 18; `lowkey` letters 8 × 6 = 48.

## Correctness guarantees and how they are checked

- **One source of truth.** The table, the diagram and the information panel are generated from `model.transitions`. A test reads every edge and its label out of the rendered SVG and compares them with the rendered table rows: they are equal.
- **The scanner is Phase 04's δ.** Tests compare the model with an independent dense-table construction for all seven expressions, and run 300 random sentences through the model and through `executeDFA`: the same states are visited.
- **Exact `no cap`** matches the transition table in the brief exactly, and the six inputs in the brief give the expected results.
- **Trace.** For every step: it uses the real transition, it starts from the previous step's destination, the first state is q0, no step is skipped, acceptance is membership in F, replay gives an identical trace, and Step and Run end with identical results.

## Edge routing and the dead state

See DFA_VISUALIZER.md §3 and §4. In short: one row of states, dead state below it; self-loops are curved loops; forward edges are straight; backward edges are arcs in separate lanes; every path ends on the destination circle's boundary; transitions with different destinations are never merged; label plates never overlap each other or any circle (tested for all 18 models). The dead state is a dashed circle labelled DEAD with dashed coral arrows into it, so it cannot be confused with an accepting (double-circled, mint) state.

## Execution and animation

The whole execution is computed once; the animation only reveals steps. A single timer dispatches ticks while running and is cleared on every state change, so two loops can never run together; Reset, Replay, new input, a different automaton and leaving the page all end an old run (tests check `vi.getTimerCount() === 0`). A small dot travels along the latest edge; it is decoration only and is not drawn with `prefers-reduced-motion`.

## Testing

`npm test`: **773 tests in 31 files, all passing** (651 before this phase, 122 new):

| File | Tests | Covers |
|---|---|---|
| `core/model.test.ts` | 30 | all 18 models valid, completeness and determinism, dead-state properties, nine negative tests with broken DFAs, the brief's `no cap` table, equivalence with Phase 04 |
| `core/execution.test.ts` | 45 | the brief's six inputs, accepted/rejected/empty/invalid/dead-state inputs for all seven expressions, character-level, trace correctness, replay, and the playback reducer (Run, Step, Pause, Resume, Reset, Replay, speed, Clear) |
| `core/layout.test.ts` | 14 | diagram and data agree, grouping, arrow tips on circle boundaries, loops, reverse and parallel edges, dead-state geometry, no overlaps, everything inside the view box |
| `components/dfa-visualizer/DfaVisualizer.test.tsx` | 31 | selection, diagram elements (start arrow, double circle, dead state, labels, arrowheads), diagram = table = information panel, inspection by click and keyboard, simulation with fake timers (Step, Run, Pause, Resume, Reset, Replay, speed, switching DFA while running, no leftover timers), explanations, reduced motion |
| `pages/DfaLab/DfaLabPage.test.tsx` | +2 (7 total) | the page order and which expressions are offered; the existing Phase 04 tests still pass with their input query made explicit |

Also run: `tsc -b --noEmit` and `tsc -p tsconfig.node.json --noEmit` (clean), `npm run validate:dictionary` (1,193 unique valid entries) and `npm run build` (passes; the visualizer is part of the lazy DFA Lab chunk, 19.9 KB gzip). The project has no lint script, so no linting was run.

Browser checks (built-in browser): the page loads, selecting `no cap` and the exact-tokens DFA draws q0, q1, q2 and DEAD with the expected labels; two Steps on `no cap` end in q2, shown with the active violet edge; the layout was loaded at 375, 768, 1024 and 1440 px for four different automata with no horizontal page overflow. A first look at 339 px showed a legend label touching the edge; the legend was changed to one column on very narrow screens.

## Known limitations

- Zoom is by buttons and Ctrl/Cmd + wheel; there is no pinch gesture. Touch scrolls the diagram box. This was not tested on a real touch device.
- There is no fullscreen mode (it was optional).
- Wide diagrams (for example the 8-state letter-level `lowkey`, about 1,300 units wide) are shown at a reduced scale and need zoom or sideways scrolling on a phone.
- The scanner's "accepted" means "a match was found anywhere in the sentence", not "the sentence is in a language"; the page words it as Match found / No match.
- The exact automata are educational and are not what the translator runs. Only the scanner is the real engine, and only for one expression at a time; the whole-dictionary automaton is too large to draw.
- Character-level automata exist only for single words of at most 10 letters.
- Only Chromium was tested, and not with a screen reader. Edges and states are focusable and Enter or Space selects them.

## Previous phases

Phase 04 code was not modified. The Phase 06 Translator is untouched. `ExampleDfaDiagram.tsx` was removed and the DFA Lab page was restructured, as above. The earlier Phase 04 DFA Lab tests (statistics, running a sentence, transition history, empty input, example chips) still pass.
