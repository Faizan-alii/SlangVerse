# Phase 06: Translation Engine

## Objective

Turn a sentence containing slang into simple English by combining the Phase 02 dictionary, Phase 03 preprocessing, the Phase 04 DFA and the Phase 05 Regex engine. Dictionary-driven and deterministic: no AI, no network, no hard-coded meanings. A plain-English walkthrough is in [TRANSLATION_ENGINE.md](TRANSLATION_ENGINE.md).

## What was verified before starting

- Phases 03 to 05 were committed and their tests passed (513 tests).
- Both engines already return dictionary entry ids and exact original positions, and on the real dictionary they find the same occurrences (tested in Phase 05).
- **Finding that shapes the design:** dictionary `meaning` fields are explanations ("Charm; the ability to attract a romantic interest."), not words that can be substituted. All 1,193 meanings were measured: 125 give a 1-word replacement, 275 give 2 to 3 words, 360 give 4 to 6, and 433 give 7 or more under the rules below. So replacement text is *derived* from the meaning by fixed rules, and the output is wordy for many entries. No schema or data change was made.
- Existing Translator page: hand-written samples for the home preview and the Phase 03/04/05 panels on the full page.

## Architecture

```text
src/translation/
  types.ts
  core/      recognitionCoordinator · matchReconciler · overlapResolver · meaningResolver · sentenceTransformer · translationValidator
  services/  translationService          createTranslator(dictionary) → translate(text)
  utils/     matchIdentity · textReplacement · translationStatistics
  index.ts
```

Pipeline: preprocess → recognise (DFA + Regex, same input) → reconcile → resolve overlaps → resolve meanings → rewrite by position → validate. Each stage is its own module and function. No React; `.ts` import extensions so Node scripts can run it.

The translation layer is the **only** code that imports both engines. A test checks that the DFA and Regex code import neither each other nor the translation layer.

## Integration

- **DFA:** `executeSlangDFA` with the `all` match policy and no trace. Fields used: entry ids, normalised pattern, token range, original range, matched text, accepting state id.
- **Regex:** `executeSlangRegex` and its `rawMatches` (overlap policy `all`). Fields used: entry ids, pattern, token range, original range, pattern id.
- Both are built once and cached by their own services (`getSlangDFA`, `getRegexEngine`); nothing is rebuilt per sentence. The same Phase 03 object is passed to both, and to the UI.
- Each engine runs in its own `try/catch`. A thrown error or an `INVALID_INPUT` status marks it FAILED. Spans an engine reports that do not fit the text (range out of bounds, pattern differs from the tokens, no entry id) are dropped with a warning, not trusted.

## Reconciliation

Identity = token range + original character range + normalised pattern. The same occurrence from both engines becomes one match with `recognitionSource` `BOTH`; otherwise `DFA_ONLY` or `REGEX_ONLY`. If the engines give different entry ids for one occurrence the union is kept and a warning is added. "Only" matches produce a per-match warning only when both engines ran.

## Overlap resolution (documented policy)

Default `longest-first`: candidates are taken by token count (longest first; ties by earlier start, then "confirmed by both", then pattern text) and kept if they do not overlap one already kept. A contained match is reported as `contained`, a partial overlap as `overlaps`; both stay in `suppressedMatches`. Raw engine results are never filtered. `leftmost-longest` is available to show the policy can be swapped. Property tests check that selected spans never overlap.

## Meaning resolution

- Entry choice (several entries share an expression): the entry whose own term is the expression, then popularity, then entry id.
- Sense choice: the primary meaning. The dictionary has no context signal, so no context understanding is claimed. More than one meaning (several senses or several entries) sets `isAmbiguous` and keeps every meaning, with its context label.
- Missing entry id: text kept, warning, id recorded in `unresolvedEntryIds`.
- Offensive entries are not substituted. Interjections are substituted only when they stand alone as a clause.
- Replacement text: shortened from the meaning by fixed rules that never add words (see TRANSLATION_ENGINE.md §8), with capitalisation following the original span.

## Sentence transformation

Position-aware: copy text, insert replacement, continue. `String.replace` is not used. Spans that are unsorted, overlapping or out of range raise a `RangeError` (caught and turned into `FAILED`) instead of producing a wrong sentence. Every replaced match records where it landed (`translatedStart`/`translatedEnd`); the UI uses this to mark replacements.

## Result model

`TranslationResult` has `status` (`TRANSLATED`, `NO_SLANG_FOUND`, `EMPTY_INPUT`, `PARTIAL`, `FAILED`), `originalText`, `translatedText`, `matches` (resolved, with `recognitionSource`, `meanings`, `selectedMeaning`, `isAmbiguous`, positions), `suppressedMatches`, `engines` (status per engine), `agreement` (both / DFA only / Regex only), `warnings`, `processingSummary`, the reused `preprocessing`, and measured `timings`. `dfaStatus` and `regexStatus` are the engines' own statuses.

## Error handling

| Situation | Result |
|---|---|
| Blank input | `EMPTY_INPUT` |
| Not a string, preprocessing rejects it, or both engines fail | `FAILED`, text unchanged |
| One engine fails | `PARTIAL` (never reported as a full success, even if the other finds nothing) |
| Engines ran, nothing replaced (including all matches left unchanged) | `NO_SLANG_FOUND` |
| Result fails validation | `FAILED`, translation discarded |
| Missing dictionary entry, unusable meaning, offensive entry | span kept, warning added |

The validator checks: original unchanged, spans in range, ordered and non-overlapping, `matchedText` equals the original slice, translated text equals the rewritten original, replacement positions, and the summary counts. It never throws.

## Real examples

From `npm run report:translation` (real dictionary):

| Input | Output | Notes |
|---|---|---|
| `No cap, bro! That outfit is fire.` | `No lie, casual word for a friend or any person! That outfit is amazing.` | 3 selected, `cap` hidden inside `no cap`; DFA 4, Regex 4, both 4 |
| `No cap, he let him cook.` | `No lie, he let someone continue.` | multi-word replaced as a whole |
| `Main Character Energy` | `Confidence that makes you feel like the lead in your own story` | DFA 3, Regex 3, 2 hidden inside the longest |
| `BRO!!! No Cap??? That's fire!!!` | `Casual word for a friend or any person!!! No lie??? That's amazing!!!` | punctuation and capitals kept |
| `I think this movie is mid, but the ending was fire.` | `I think this movie is average, but the ending was amazing.` | `this` left alone (interjection inside a clause) |
| `She has too much rizz.` | `She has too much charm.` | ambiguous: 2 meanings kept |
| `RIZZ` | `CHARM` | |
| `I am studying computer science today.` | unchanged | `NO_SLANG_FOUND` |
| `This expression is not in our dictionary.` | unchanged | `NO_SLANG_FOUND` |

**Engine agreement, measured:** over the 1,194 example sentences in the dictionary, 1,617 occurrences were found by both engines and 0 by only one. Of those sentences 1,130 gave `TRANSLATED` and 64 `NO_SLANG_FOUND`; 1,407 occurrences were selected, 1,316 replaced, 91 left unchanged (interjections inside a clause, offensive entries), 52 ambiguous.

## UI

On the full Translator page the result panel (same layout and colours) now shows the real translation: the translated sentence with replacements marked, a list of detected slang (matched text, replacement, dictionary meaning, category, "DFA + Regex / DFA only / Regex only", "N meanings" with the other meanings in a disclosure, a link to the dictionary entry, and "left unchanged: reason" when a span was not replaced), a one-line summary, collapsible notes for warnings, and a Copy button. Failures and partial results are shown as such. Sample chips now run the real engine. The Phase 03, 04 and 05 panels remain below, each showing its own engine separately. The home-page preview (compact variant) was updated afterwards to use the same real engine: the translated sentence, the slang as short "term → replacement" pills and Copy, without the summary, notes or the Phase 03 to 05 panels. The Phase 01 hand-written sample answers are gone; the sample chips only fill in example inputs. The engine code is a lazy chunk (about 7.2 KB gzip for the component), so the main bundle stayed at 108.64 KB gzip (108.38 KB before).

## Testing

`npm test`: **651 tests in 27 files, all passing** (513 before this phase, 138 new):

| File | Tests | Covers |
|---|---|---|
| `utils/textReplacement.test.ts` | 40 | replacement derivation, capitalisation, position rewriting (repeats, emoji, invalid spans), standalone-clause rule, match identity |
| `core/recognition.test.ts` | 17 | both engines on one input, common span shape, engine failure and invalid-status handling, dropping invalid spans, reconciliation (BOTH / ONLY, repeats, union ids, ordering) |
| `core/resolution.test.ts` | 25 | overlap policies and a randomised no-overlap property, meaning resolution (ambiguity, shared entries, missing entries, unusable and offensive entries, interjections, case), transformation, validator corruption |
| `services/translationService.test.ts` | 29 | brief scenarios A to I on a fixture dictionary, statuses, partial and failed engines, disagreement, missing entry, a 10,000-character input, emoji and markup |
| `services/translation.integration.test.ts` | 19 | real dictionary: the brief's examples, all 1,194 example sentences valid and agreeing, inserted text comes from the dictionary, text outside spans unchanged, cached engines reused, DFA and Regex still work alone, search intact, independence and no-AI scans |
| `components/translator/TranslatorPanel.test.tsx` | 9 added, 1 replaced (20 total) | live translation, slang list, ambiguity, no-slang, empty input, copy, clear, separate DFA and Regex panels, compact preview unchanged |

Also run: `tsc -b --noEmit` and `tsc -p tsconfig.node.json --noEmit` (clean), `npm run validate:dictionary` (1,193 unique valid entries), `npm run build` (passes). The project has no lint script, so no linting was run.

Browser checks (built-in browser): the Translator page translated `No cap, bro! That outfit is fire. Main Character Energy` with 4 detected slang cards and the expected summary; no console errors; no horizontal page overflow at 375 px even with a very long unbroken URL in the input.

## Performance

`npm run bench:translation`, real dictionary, Node 22.23.1, Windows x64, one run. Inputs are the dictionary's own example sentences cut to length. One-time build: DFA 18.6 ms, Regex 44.2 ms (cached afterwards).

| Chars | Tokens | Selected / reconciled matches | First run ms | Warm total ms (median) | Preprocess | Recognition (both engines) | Rest |
|---|---|---|---|---|---|---|---|
| 100 | 21 | 5 / 7 | 40.35 | 0.27 | 0.04 | 0.12 | 0.12 |
| 1,000 | 178 | 35 / 40 | 20.66 | 1.48 | 0.21 | 0.56 | 0.71 |
| 10,000 | 1,851 | 367 / 424 | 75.25 | 19.87 | 2.85 | 7.70 | 9.31 |

The first run is slower because V8 compiles the regexes lazily. Timings on this laptop vary between runs (Phase 05 measured 2 to 10 times slower under load), so treat these as order of magnitude.

## Known limitations

- **No context.** Ordinary words that are entries (`fire`, `cap`, `bro`, `bet`) are replaced everywhere. `The house is on fire` would become `The house is on amazing`. The UI lists every replacement so it is visible.
- **Wordy output.** Only about one in three meanings gives a 1 to 3 word replacement. `bro` becomes `casual word for a friend or any person`, not `friend`. The best fix is a short plain-replacement field per dictionary entry, which the engine could use directly; that is a data change left for later.
- No grammar repair (no inflection, no articles). Sentence boundaries are invisible after Phase 03. No fuzzy matching.
- Overlap resolution is O(n²) in the number of candidate matches (about 424 for 10,000 characters here); fine at this size.
- The About page and Home TOA preview still show the Phase 01 roadmap text (unchanged since earlier phases).

## Reuse in later phases

- **Phase 07 (DFA visualisation):** the translation engine does not touch the DFA's trace. `executeSlangDFA(result, automaton)` with `trace: true` (the DFA Lab already does this) returns the per-token transition rows the visualiser needs, and `TranslationResult.preprocessing` provides the same tokens, so Phase 07 can reuse them without re-running preprocessing.
- **Phase 08 (history):** `TranslationResult` is plain data (apart from the reused preprocessing object) and can be stored.

## Commands

```bash
npm run report:translation
npm run bench:translation
npm test
```
