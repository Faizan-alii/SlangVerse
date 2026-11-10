# Phase 05: Regex Implementation

## Objective

Recognise dictionary slang with a genuine, dictionary-driven regular expression engine. It consumes the Phase 03 `PreprocessingResult`, builds safe regexes from the Phase 02 dictionary, and returns dictionary entry ids with exact positions. It does not translate, use AI, or call the Phase 04 DFA. A plain-English walkthrough is in [REGEX_IMPLEMENTATION.md](REGEX_IMPLEMENTATION.md).

## What was verified before starting

- Phase 03's `normalizedText` is the tokens joined by single spaces, and `tokenDetails` carries both normalised and original offsets. That is enough to map regex matches back to the original text without searching it.
- The DFA's extraction rules (term, alternative spellings, abbreviations; skip texts with no tokens) were read, not imported. The regex engine has its own extractor and shares only `normalizeDictionaryTerm` with the rest of the project, so the engines stay independent.
- Real data: 1,193 entries.

## Structure

```text
src/regex/
  types.ts
  core/        regexEscaper · patternNormalizer · patternExtractor · regexGenerator · regexCompiler
               regexExecutor · positionMapper · matchCollector · overlapResolver · regexValidator
  services/    regexRegistryService (build, cache, rebuild) · regexRecognitionService (execute)
  utils/       regexCache · regexStatistics
  index.ts
```

Each stage is a separate module with its own tests. Files use explicit `.ts` import extensions so the Node scripts can load them. (The brief suggested `types/regex.types.ts`; the repo's convention, `types.ts` next to the engine, was followed.)

## Real registry

From `npm run report:regex` on the real dictionary:

| | |
|---|---|
| Dictionary entries | 1,193 |
| Patterns extracted | 1,505 (1,193 terms, 310 alternative spellings, 2 abbreviations) |
| Distinct patterns (after merging equal expressions) | 1,501, all valid, 0 invalid |
| Patterns by token count | 1 token: 951 · 2: 386 · 3: 98 · 4: 34 · 5: 21 · 6: 7 · 7: 2 · 8: 1 · 9: 1 |
| Compiled groups | 6 (256 patterns each, none had to be split) |
| Skipped (no word tokens) | 3: `🤦` (facepalm), `📸` (photo cred), `🧵` (thread) |
| Shared expressions | 4: `auntie` (aunty, uncle), `fyp` (for-you-page, fyp), `op` (op, overpowered), `sweaty` (sweat, tryhard) |
| Build version | `rx1-569f98a5ec43751a-1501` (deterministic) |
| Build time | about 34–63 ms across runs |

The DFA built from the same dictionary also reports 1,505 patterns; the regex engine reports the same four shared expressions as the DFA.

## Design decisions

- **Run on `normalizedText`.** Punctuation, case and emoji are already handled by Phase 03, so the regex engine and the DFA see the same words.
- **Unicode boundary, not `\b`.** `(?<![\p{L}\p{N}\p{M}_'])…(?![\p{L}\p{N}\p{M}_'])` with the `u` flag. The brief's `[\p{L}\p{N}_]` was extended with `\p{M}` and the apostrophe so `can` does not match in `can't`.
- **Zero-width lookahead capture.** Matching consumes no text, so overlapping occurrences (`bro bro bro`) are all found. `lastIndex` is advanced by hand and reset after every request.
- **Longest first, then shorter ones.** All patterns that start at the same token are reported as raw matches. See REGEX_IMPLEMENTATION.md §6.
- **Group compilation with split-on-failure.** A failing group is halved until the bad pattern is isolated and recorded.
- **First-token skip.** A group is not run if none of its first tokens occurs in the text. Results are identical (a test compares chunk sizes).
- **Bounded, never stale cache.** Keyed by the dictionary's `entries` array, entry count and options; at most 4 engines.

## Validation

`validateRegexRegistry(engine, { entries })` runs 9 checks, none of which can throw: counts, unique ids and expressions, normalised expressions, regex sources equal the generated ones, entry ids exist, every valid pattern is in exactly one group, the build version, every usable entry owns a pattern, and every regex recognises its own expression. `validateRegexResult` checks ordering, counts, offsets and that `matchedText` is the original slice. Tests corrupt each of these and confirm detection.

## Testing

`npm test`: **513 tests in 22 files, all passing** (359 before this phase, 154 new):

| File | Tests | Covers |
|---|---|---|
| `core/generation.test.ts` | 44 | escaping of every metacharacter and of `c++`, `c#`, `a+b`, `100%`, `what?`, `(whatever)`; normalisation; single and multi-word generation; alternative spellings; duplicates; no case variants; Unicode and NFC; empty, emoji-only and non-string texts; determinism; build version; JSON-safe registry |
| `core/execution.test.ts` | 77 | boundaries (`bet` in 16 matching and 12 non-matching texts, `can`/`can't`, Unicode); multi-word spacing; repeats; overlap policies and `resolveOverlaps` alone; punctuation; positions (repeated, emoji, newlines, unmappable); no match; error handling; catastrophic-backtracking input; compile failures; caching |
| `services/slangRegex.integration.test.ts` | 22 | real dictionary: counts recomputed independently, every entry recognises its own term and alternative spellings, all example sentences give valid results, brute-force oracle on 400 random sentences, identical occurrences to the DFA on every example sentence, independence of the two engines, validator corruption |
| `services/regex.perf.test.ts` | 6 | 100 / 1,000 / 10,000 / 100,000 synthetic entries, same matches for every chunk size, 10,000-pattern validation |
| `pages/RegexLab/RegexLabPage.test.tsx` | 5 | Regex Lab statistics, run, no match, empty input, policy change |

Also run: `tsc -b --noEmit` and `tsc -p tsconfig.node.json --noEmit` (both clean), `npm run validate:dictionary` (1,193 unique valid entries) and `npm run build` (passes; the main bundle is unchanged at 108.38 KB gzip, because the Regex code loads lazily).

Browser checks (built-in browser): Regex Lab renders, runs `Main character energy, no cap.` and shows 2 matches and the raw table; the Translator page shows the DFA and Regex panels separately; no console errors; no horizontal overflow on `/regex-lab`, `/translator` or `/` at 320, 375, 768, 1024 and 1280 px. The sweep found the seventh nav item wrapped "DFA Lab" and "Regex Lab" onto two lines at 1024 px; fixed with `whitespace-nowrap` and smaller padding below the `xl` breakpoint, then re-checked.

## Performance

`npm run bench:regex` on synthetic dictionaries (never mixed into the real one). Node 22.23.1, Windows x64, one run on a quiet machine; the first run of each size is slower because V8 compiles regexes to native code lazily, so both are shown. "Entries" is the number of synthetic dictionary entries; "distinct" is the number of different expressions they produce (the synthetic words repeat).

| Entries | Distinct valid | Invalid | Generate ms | Compile ms | Total build ms | Heap | 10,000-token text, first / warm ms | 12-token sentence ms |
|---|---|---|---|---|---|---|---|---|
| 100 | 89 | 0 | 1.6 | 3.4 | 7.7 | 0.2 MB | 49 / 24 | 0.02 |
| 1,000 | 769 | 0 | 2.8 | 10.2 | 18.0 | 0.6 MB | 75 / 34 | 0.04 |
| 10,000 | 6,914 | 0 | 31.7 | 72.9 | 135.7 | 4.9 MB | 382 / 84 | 0.13 |
| 100,000 | 66,954 | 0 | 314.8 | 611.6 | 1,159 | 53.7 MB | 6,371 / 5,879 | 0.81 |

**Honest reading:** 100,000 entries build in about a second and a short sentence is answered in about a millisecond, but a 10,000-token text takes about 6 seconds, so this engine is not suited to huge dictionaries *and* huge inputs together. The DFA reads each token once regardless of dictionary size (see [PHASE_04.md](PHASE_04.md)).  The timings are for the whole `executeSlangRegex` call (scan, collection and overlap resolution).

**Run-to-run variance is large on this laptop.** Repeating the benchmark while other programs were running gave results two to ten times slower (for example 100,000 entries, 10,000-token text: 5.9 s in the run above, 14 to 23 s in later runs; short sentence 0.8 to 5.9 ms). The numbers above are from the quietest run; treat them as order of magnitude. Memory is the heap growth around the build, with the garbage collector forced.

**Chunk size** (10,000 synthetic entries, 10,000-token text, warm run): 16 per group 840 ms · 64: 110 ms · **256: 113 ms** · 1,024: 1,621 ms · 4,096: 3,022 ms · 10,000 (one regex): 7,409 ms. Compile time falls as groups get bigger (457 ms at 16, about 45 ms at 4,096). Small groups pay for many scans; large ones make each scan slow. 64 to 256 was best in every run, and on the 1,500-pattern, 1,000-token case (the real dictionary's size) 256 was fastest (2.1 ms). The default is 256.

For the real dictionary, five-to-six groups compile in about 10–35 ms.

## UI integration

- **Regex Lab** (`/regex-lab`, new nav item): real registry statistics, two real generated patterns read from the registry, input with example chips, an overlap-policy selector, the result (status, matches, tokens read, patterns checked and matched, highlighted original text, entry links) and a raw-match table that shows which matches the policy kept. The existing theme, components and loading states are reused.
- **Translator page:** a separate "Slang found by the Regex engine" panel below the DFA panel. The two results are not combined and nothing is translated.
- Both panels are lazy chunks.

## Known limitations

See [REGEX_IMPLEMENTATION.md §10](REGEX_IMPLEMENTATION.md#10-what-the-engine-does-not-do). In short: recognition only, no fuzzy matching, no context (ordinary words that are entries always match), sentence boundaries are invisible after Phase 03, emoji-only spellings produce no pattern, and large dictionaries on very long text are slow. The About page and the Home TOA preview still show the Phase 01 roadmap text (written before the phases were renumbered); they were not changed in this phase.

## Reuse in Phase 06

`recognizeSlangRegex(text, engine)` returns `matches` (policy applied) and `rawMatches` (everything). Entries are looked up in the dictionary with `dictionary.byId.get(id)`. The DFA and the regex engine can be run on the same `PreprocessingResult` and compared; combining them is left to a later phase.

## Commands

```bash
npm run report:regex
npm run bench:regex
npm test
```
