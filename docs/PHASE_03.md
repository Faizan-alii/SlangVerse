# Phase 03: Text Preprocessing Engine

## Objective

Turn raw user input into a clean, tokenized, position-aware structure that the DFA (Phase 04) and regex (Phase 05) phases can consume. This phase does **not** recognise or translate slang. It does not contain a DFA, regex matching, translation or AI.

A plain-English explanation with examples is in [TEXT_PREPROCESSING.md](TEXT_PREPROCESSING.md).

## What was verified before starting

- Phase 02 was confirmed in the code, not just the docs: 1,193 entries validate, the search tests pass.
- The Translator page used a Phase 01 sample lookup with its own small normaliser (`utils/slangFilters.ts`). The dictionary had a second one (`services/slang/slangNormalizer.ts`). Phase 03 replaced both with the new engine (see *One tokenizer for the project*).
- Vitest and Testing Library were already installed. No new dependencies were added. No linter is configured, so none was run.

## Architecture

```text
src/preprocessing/                  framework-free: imports nothing from React
  types.ts                          TokenDetail, EmojiDetail, PreprocessingResult, ...
  core/
    unicodeNormalizer.ts            NFC (default); foldDiacritics (Phase 02 compatibility only)
    caseNormalizer.ts               locale-independent lowercase
    whitespaceNormalizer.ts         trim + collapse; whitespace counting
    punctuationProcessor.ts         scanText(): the single scanner, and the punctuation policy
    emojiProcessor.ts               emoji / keycap patterns
    textTokenizer.ts                tokenizeText, normalizeToken, normalizeTokenValues, normalizeDictionaryTerm
    creativeSpelling.ts             optional repeat collapsing
    positionMapper.ts               getTokenSpan, UTF-16 → code point / grapheme converters
  services/preprocessingService.ts  preprocessText(): the pipeline
  utils/preprocessingValidator.ts   input validation and limits
  utils/textStatistics.ts           statistics
  index.ts                          public API
src/components/preprocessing/PreprocessingResult.tsx   display only
```

Differences from the suggested layout, on purpose: tests sit next to the code they test (the repository's existing convention); the four small display components are one file; the types are one file. The stages follow the requested pipeline but are applied *per token* rather than as separate whole-text passes (see below).

### Public API

```ts
preprocessText(input: string, options?: { collapseRepeats?: boolean; maxRepeat?: number }): PreprocessingResult
tokenizeText(input): TokenDetail[]                  // tokens with positions
normalizeTokenValues(input, { foldDiacritics? }): string[]   // plain values, no positions
normalizeDictionaryTerm(term): string[]             // tokens of a dictionary term, same rules as user text
normalizeUnicode / normalizeCase / normalizeWhitespace / normalizeApostrophes / collapseRepeatedCharacters
getTokenSpan(result, firstTokenIndex, lastTokenIndex)       // original range covering consecutive tokens
utf16ToCodePointOffset / utf16ToGraphemeOffset
getPreprocessingStatistics(original, normalized, tokens, counts, emojiCount)
```

Phase 04 usage: `preprocessText(input).tokens` (a `string[]`). Build the DFA from `normalizeDictionaryTerm(term)` for each term and alternative spelling. Use `tokenDetails` and `getTokenSpan` to highlight matches in `originalText`.

## Pipeline

```text
raw input
 1. validate        type, length limit, blank check                  → INVALID_INPUT / EMPTY_INPUT (never throws)
 2. preserve        originalText = input, untouched
 3. Unicode         NFC → unicodeNormalizedText
 4. scan            words / emoji / separators as exact ranges in the ORIGINAL text
 5. tokenise        each word: NFC → apostrophes to ASCII → lowercase → (optional) repeat collapsing
 6. positions       original range from the scan; normalised range from joining with single spaces
 7. statistics + warnings
```

Why per token: normalising each token separately means a token can never move, so original positions cannot drift. `normalizedText` is the normalised tokens joined by one space, which gives the whitespace and punctuation behaviour automatically. A randomised test over 3,000 inputs checks that this joined text and every position stay consistent.

## Rules

| Area | Rule |
|---|---|
| Unicode | NFC. Accents, other scripts and emoji are preserved. NFKC/NFKD are **not** used by default because they rewrite characters. |
| Case | `toLowerCase()` (locale-independent). The original is never lowercased. |
| Whitespace | Any run of whitespace (including tab, newline, NBSP, U+3000) separates words and never merges them. |
| Words | Start with a letter or digit of any script; continue with letters, digits and combining marks. |
| Apostrophes | Part of a word only **between** two letters/digits: `don't`, `I'm`, `90's`. Straight, curly (‘ ’), modifier (ʼ), backtick and acute all count; the normalised value uses `'`. Leading/trailing apostrophes are punctuation. |
| Hyphens, slashes, dots, underscores | Separate words (`no-cap` → `no`, `cap`). Matches how Phase 02 normalised terms, so dictionary and user text agree. |
| Numbers | Ordinary tokens (`2k`, `24`). `3.14` → `3`, `14`. Not interpreted. |
| Stop words | Never removed. |
| Repeated letters | Kept (`brooo`). Optional `collapseRepeats` shortens runs longer than `maxRepeat` (default 2): `goooood` → `good`, `brooooo` → `broo`. |
| Emoji | Not tokens. Reported in `emojis` with positions; they separate words. Sequences (flags, ZWJ families, skin tones, keycaps, tag sequences) are never split. © ® ™ are not emoji. |
| Invisible characters | Control and zero-width characters and unpaired surrogates act as separators, are counted, and trigger a warning. |

## Token positions

- Offsets are **UTF-16 code units**, zero-based, **end-exclusive**: `originalText.slice(originalStart, originalEnd) === value`.
- They are computed by scanning the original text, never with `indexOf`.
- JavaScript counts an emoji like 🔥 as 2 units. Converters `utf16ToCodePointOffset` and `utf16ToGraphemeOffset` (via `Intl.Segmenter`) are provided for tools that count differently. They are tested, but no current feature needs them.
- `normalizedStart`/`normalizedEnd` are offsets into `normalizedText`.

Example (`"Bro, No Cap! That is fire."`): tokens `Bro [0,3)`, `No [5,7)`, `Cap [8,11)`, `That [13,17)`, `is [18,20)`, `fire [21,25)`. `getTokenSpan(result, 1, 2)` → `{ start: 5, end: 11, text: "No Cap" }`.

## Output and status

`PreprocessingResult` = `originalText`, `unicodeNormalizedText`, `normalizedText`, `tokens`, `tokenDetails`, `emojis`, `statistics`, `status`, `warnings`.

| Status | When |
|---|---|
| `SUCCESS` | Input has content. May have zero tokens (punctuation/emoji only), with a warning. |
| `EMPTY_INPUT` | `""`, whitespace-only, newlines-only. |
| `INVALID_INPUT` | Not a string, or longer than 200,000 characters (rejected, never truncated). `originalText` is `""`. |

Warnings are produced for: input not in NFC form, invisible/control characters, unpaired surrogates, no word tokens, and repeat-collapsing being on.

Statistics: original and normalised character counts (UTF-16 units), total and unique tokens, punctuation count (apostrophes inside words excluded), whitespace count, emoji count. The brief's example signature `getPreprocessingStatistics(original, normalized, tokens)` is extended by two arguments (separator counts, emoji count), because those cannot be recovered from the tokens.

## Real input and output

Produced by the engine (also asserted in tests):

| Input | Normalized | Tokens |
|---|---|---|
| `BROOO!! No Cap, THAT outfit is FIRE!!!` | `brooo no cap that outfit is fire` | brooo, no, cap, that, outfit, is, fire |
| `!!!No???Cap,,,Bro!!!` | `no cap bro` | no, cap, bro (at `[3,5)`, `[8,11)`, `[14,17)`) |
| `I’m not gonna lie.` | `i'm not gonna lie` | i'm, not, gonna, lie |
| `Bro bro bro` | `bro bro bro` | positions `[0,3)`, `[4,7)`, `[8,11)` |
| `That is fire 🔥` | `that is fire` | emoji `🔥` at `[13,15)`, after token 2 |
| `Cafe` + accent (decomposed) | `café` | warning: not in NFC; original untouched |
| `   ` | (empty) | `EMPTY_INPUT` |

## One tokenizer for the project

The dictionary search used its own normaliser, and the Phase 01 sample matcher a third. Both now call the preprocessing tokenizer.

- `services/slang/slangNormalizer.ts` calls `normalizeTokenValues(text, { foldDiacritics: true })`. The only difference from the pipeline is that search folds accents and compatibility characters (as it always did).
- `utils/slangFilters.ts` (sample matcher) calls `normalizeTokenValues` without folding.
- **Safety check:** the old Phase 02 function was compared with the new one on 4,238 strings (every term, spelling, synonym, meaning and example in the dictionary, plus tricky Unicode). They differed on **one** pathological string, `a''b`, which the old code left with stray apostrophes and the new code splits into two words. All 61 existing tests still pass.

## Translator page

The full Translator page now shows a "Text preprocessing" panel after **Translate**: status, original text with each token's exact range highlighted (original casing kept), the normalised text, token chips, statistics, engine warnings, and an expandable token-position table. It is real engine output only. The home page's compact preview is unchanged. The sample translation panel next to it still works and is still labelled as hand-written samples.

## Testing

All commands were run in this session.

| Check | Result |
|---|---|
| `npm test` | **246 / 246 pass** (11 files) |
| `npm run typecheck` | Pass |
| `tsc -p tsconfig.node.json` (scripts) | Pass |
| `npm run validate:dictionary` | 1,193 valid, 0 invalid, 0 duplicates |
| `npm run build` | Pass. Main bundle 108 KB gzip (was 105 KB) |
| Linting | Not configured in this project; not run |

Test breakdown: 61 existing (Phase 01/02) + 185 new = 176 engine tests (unit tests per stage, scanner policy, tokenizer, positions, pipeline and edge cases, 3,000 generated inputs, real-dictionary compatibility, performance) + 7 Translator UI tests + 2 sample-matcher tests.

What the tests cover:
- **Every edge case from the brief**, including `!!!No???Cap,,,Bro!!!`, `Bro bro bro` positions, `Café`, emoji, `"   "`.
- **Invariants over 3,000 generated inputs** (fixed seed): original preserved; every token range contains exactly its value; ranges are ordered and never overlap each other or emoji; normalised text equals the joined tokens with matching offsets; tokens are never empty; all entry points agree; output is deterministic and idempotent.
- **All 1,193 real dictionary terms:** each yields tokens; typed inside a sentence it produces exactly the dictionary tokens, consecutively, at consistent positions; ASCII terms are case-insensitive and agree with the Phase 02 normaliser.
- **Malformed input:** non-strings, over-length input, control and zero-width characters, broken surrogates.
- **UI:** panel shows real output, exact highlights, empty-input state, warnings, resets on edit, compact preview unchanged.

### Performance (measured)

Median of 5 runs, on this machine, inside Vitest (jsdom): realistic mixed text with punctuation, emoji and accents.

| Input | Tokens | Time |
|---:|---:|---:|
| 100 characters | 16 | 0.12 ms |
| 1,000 | 166 | 0.54 ms |
| 10,000 | 1,652 | 3.40 ms |
| 100,000 | 16,515 | 21.64 ms |

Another run gave 0.05 / 0.36 / 3.11 / 23.79 ms, so treat these as order-of-magnitude. Growth is linear. Eight adversarial inputs (100k alternating apostrophes, 100k combining marks, 50k emoji, 50k zero-width joiners, 100k punctuation, and others) all finish well under the 3-second test ceiling, showing no catastrophic regex backtracking. No Web Worker is needed. Time was not measured for the real Translator UI.

### Browser checks (desktop app browser pane)

- The brief's example gives the expected normalised text, 7 tokens, 6 punctuation, 1 emoji, 41 original characters (🔥 counts as 2 units), and positions `[0,5)`, `[8,10)`, ….
- A real bug was found and fixed: a very long unbroken word (a pasted URL, for instance) made the panel overflow on phones. The panel now has no overflow at 320, 375, 768, 1024 and 1440 px, even with a URL and a 50-character word.
- All 9 routes were loaded at 375 and 1440 px: no horizontal overflow, headings and dictionary results intact. The home intro still plays and skips; the console is clean.
- Screenshots from the pane's mobile emulation render cropped, so the mobile layout was verified by measuring element rectangles, not by eye.

## Known limitations

- **Accents are kept** in the pipeline, so a user typing `cafe` will not match a dictionary term `café` in Phase 04 unless an extra folded form is added. Phase 02 search still folds. Checked against the real data: none of the dictionary's terms, spellings, synonyms or abbreviations contains an accented letter.
- **Compatibility characters are not folded** by default: fullwidth `ＲＩＺＺ` lowercases to fullwidth `ｒｉｚｚ`, not `rizz`.
- **Trailing apostrophes are dropped**, so `gettin'` → `gettin` and `dogs'` → `dogs`.
- **Splitting on `-`, `/`, `.`, `_`** means `w/o` → `w`, `o`; `3.14` → `3`, `14`; a URL becomes several tokens.
- **Text emoticons** (`:)`, `<3`) are punctuation, not tokens or emoji, as in Phase 02.
- **Emoji alternative spellings produce no tokens.** Three dictionary alt spellings are emoji (`📸` photo credit, `🤦` facepalm, `🧵` thread). Emoji are not tokens by design, so `normalizeDictionaryTerm("🧵")` returns `[]`. Phase 04 must skip empty token lists when building patterns, or match emoji through `result.emojis`. Nothing in Phase 03 depends on these.
- **Emoji detection** uses Unicode properties, not an emoji list. Some text-style pictographic symbols (such as `‼` or `↔`) are counted as emoji. © ® ™ are not.
- **A soft hyphen or zero-width character inside a word splits it** (and triggers a warning).
- **Input over 200,000 characters** is rejected.
- Only Chromium was tested. Zero-width and surrogate behaviour is unit-tested but was not exercised by hand in a browser.

## Boundary

Nothing from Phase 04+ exists: no DFA, states or transitions, no regex recognition, no slang detection, no translation, no AI. Phase 04 can consume `result.tokens` directly.

## Update (Phase 04)

The limitation above about emoji alternative spellings was handled in Phase 04: the DFA builder skips patterns with no tokens and lists them in its build report (`🤦`, `📸`, `🧵`). See [PHASE_04.md](PHASE_04.md#dictionary-integration).
