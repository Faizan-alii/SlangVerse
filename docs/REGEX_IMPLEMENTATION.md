# How the Regex engine works

A plain-English guide to the Phase 05 engine in `src/regex/`. All examples below are real output from the real dictionary (`npm run report:regex`).

## 1. What a regular expression is

A regular expression (regex) describes a set of strings with a small pattern language. In Theory of Automata, every regular expression describes a *regular language*, and every regular language is also recognised by a finite automaton. The Phase 04 DFA and this Phase 05 engine are two different ways to recognise the same kind of language: the DFA builds one automaton by hand, and the regex engine hands the patterns to JavaScript's own regex machinery.

The two engines are **independent**. Neither imports the other, and a test checks that.

## 2. From dictionary text to a regex

```text
dictionary entry  →  extract  →  normalise  →  escape + generate  →  compile  →  execute  →  collect  →  resolve overlaps
```

1. **Extract.** For each entry: its `term`, `alternativeSpellings` and `abbreviations`. (Synonyms and "stands for" are not patterns.)
2. **Normalise.** The Phase 03 function `normalizeDictionaryTerm`: NFC, lowercase, punctuation becomes a separator, hyphen = space. `No-Cap` becomes the tokens `no` `cap`, written `no cap`.
3. **Escape and generate.** Each token is escaped, tokens are joined with `\s+`, and Unicode word edges are added.
4. **Compile.** Patterns are compiled in groups of 256, longest first.
5. **Execute.** The compiled regexes run over the user's normalised text.
6. **Collect.** Each hit becomes a match with dictionary entry ids and positions.
7. **Resolve overlaps.** A separate step; the raw matches are always kept.

### Real generated patterns

| Dictionary text | Expression | Generated regex source |
|---|---|---|
| `rizz` | `rizz` | `(?<![\p{L}\p{N}\p{M}_'])rizz(?![\p{L}\p{N}\p{M}_'])` |
| `no cap` | `no cap` | `(?<![\p{L}\p{N}\p{M}_'])no\s+cap(?![\p{L}\p{N}\p{M}_'])` |
| `main character energy` | `main character energy` | `(?<![\p{L}\p{N}\p{M}_'])main\s+character\s+energy(?![\p{L}\p{N}\p{M}_'])` |
| `riz` (alternative spelling of `rizz`) | `riz` | `(?<![\p{L}\p{N}\p{M}_'])riz(?![\p{L}\p{N}\p{M}_'])` |

## 3. Dictionary text is data, not regex

Dictionary text is never put into a regex as it is. Every token goes through `escapeRegexLiteral`, which puts a backslash in front of `\ ^ $ . * + ? ( ) [ ] { } | /`. (With the `u` flag only these characters may be escaped, so this is the exact set.) User input is never compiled at all; it is only the text the patterns run on.

In practice Phase 03 already turns punctuation and symbols into separators, so the dictionary texts `c++`, `c#`, `100%`, `what?` and `(whatever)` normalise to the plain words `c`, `c`, `100`, `what` and `whatever`, and `a+b` becomes the two-word pattern `a b`. The escaper is a second layer of defence and is tested on its own with every metacharacter and with `c++`, `c#`, `a+b`, `100%`, `what?`, `(whatever)`: each one matches only itself.

## 4. Word boundaries

`\b` only understands ASCII letters, so it is not used. Each pattern is wrapped like this:

```text
(?<![\p{L}\p{N}\p{M}_'])  PATTERN  (?![\p{L}\p{N}\p{M}_'])
```

A pattern can match only if the characters just before and after it are not letters, numbers, combining marks, underscores or apostrophes. This is the standard `[\p{L}\p{N}_]` boundary plus two additions: `\p{M}` (so an accent cannot be split off a letter) and `'` (so `can` does not match inside `can't`).

| Text | `bet` matches? |
|---|---|
| `bet`, `BET`, `bet!`, `(bet)`, `"bet"`, `bet, bet`, `bet-good` | yes |
| `better`, `alphabet`, `bets`, `bet2`, `2bet`, `ébet`, `bet٣` | no |

Between the words of a multi-word pattern, `\s+` accepts any run of spaces, tabs or newlines: `no cap`, `No   Cap` and `no` + newline + `cap` all match. Case is handled by matching against the already lowercased text, so there is one pattern per expression and never a duplicate per capitalisation. The match keeps the user's capitalisation in `matchedText`.

## 5. What text the regexes run on

The regexes run over `PreprocessingResult.normalizedText` (the tokens joined by single spaces), not over the raw string. This keeps the engine consistent with Phase 03 (punctuation, emoji and case are already handled) and makes position mapping exact. After Phase 03, underscore and hyphen are separators, so `bet_good` and `bet-good` both contain the word `bet`.

## 6. Finding every match

The compiled regex for a group is a zero-width lookahead with a capture group:

```text
(?<!W)(?=((?:LONGEST|…|SHORTEST)(?!W)))
```

Because it consumes nothing, the next search can start one token later. That is how `bro bro bro` gives three matches, and how a pattern that begins inside an earlier match is still found. A zero-width match does not move `lastIndex` by itself, so the executor sets it to the start of the next token after each hit. This guarantees progress and avoids an infinite loop. The `lastIndex` of every regex is reset after each request, so no state leaks from one sentence to the next.

The alternatives are ordered longest first. If several patterns start at the same token (`main`, `main character`, `main character energy`), the scan finds the longest one. The shorter ones are found by running a sticky copy of the same regex again on the text with the last token removed, until nothing matches. For `Main character energy` the real raw matches are, in order: `main character energy`, `main character`, `main`.

A pattern can only match if its first token is one of the text's tokens, so a group of 256 patterns whose first tokens do not occur in the sentence is skipped. This does not change the result; it only saves work.

## 7. Overlap resolution

A separate function, `resolveOverlaps`, decides which raw matches to report. It never changes the raw list, which Phase 06 receives unfiltered.

| Policy | Rule |
|---|---|
| `maximal` (default) | Hide a match that lies fully inside a longer one. Keep partial overlaps and independent matches. |
| `all` | Keep everything. |
| `non-overlapping` | Greedy, left to right: drop any match that overlaps one already kept. |

Example, `Main character energy, no cap.`: raw = 5 matches, `maximal` = 2 (`Main character energy`, `no cap`).

## 8. Positions

A regex hit is a range in the normalised text. The engine maps it to a token range (the hit must start exactly at a token start and end exactly at a token end) and then to original characters through the Phase 03 `tokenDetails`. It never searches the original text with `indexOf`, which would be wrong for repeated words.

For `Bro, your rizz is strong, no cap!`:

| Match | Tokens | Original characters |
|---|---|---|
| `Bro` | 0 | `[0, 3)` |
| `rizz` | 2 | `[10, 14)` |
| `no cap` | 5–6 | `[26, 32)` |

Offsets are UTF-16 code units, end-exclusive, like `String.prototype.slice`. If a token position cannot be mapped (an inconsistent preprocessing result), the match is still returned with `originalStart` and `originalEnd` left out and a warning, never an invented number.

## 9. Compilation, caching and failures

- Patterns are compiled in groups (default 256) rather than as one huge regex or thousands of tiny ones. The benchmark in [PHASE_05.md](PHASE_05.md) shows why.
- If a group fails to compile, it is split in half and retried down to single patterns. A pattern that still fails is marked `valid: false` with its error and listed in `report.compileFailures`. Nothing is hidden and nothing throws.
- The engine is built once per dictionary and cached (a small least-recently-used cache, at most 4 engines). It is never compiled per sentence or per keystroke. `rebuildRegexEngine` discards the cached copy; a new dictionary or different build options never receives a stale engine.
- The registry (`patterns`, counts, `buildVersion`) is plain data and can be saved as JSON. The compiled `RegExp` objects exist only in memory.
- Equal expressions are merged into one pattern that keeps every owning entry id. Real example: `op` belongs to both `op` and `overpowered`; `sweaty` to both `sweat` and `tryhard`.

## 10. What the engine does not do

- **No translation.** It reports which dictionary entries were found and where.
- **No fuzzy matching.** `riiizz` does not match; `riz` does, because it is a listed alternative spelling.
- **No context.** Ordinary words are also entries (`this`, `real`), so they match everywhere.
- **Sentence boundaries are invisible.** Phase 03 removes punctuation, so `I said no. Cap is a type of hat.` contains `no cap`.
- **Emoji-only spellings** produce no pattern. The three real cases are reported as skipped.
- **Very large dictionaries on very long text are slow.** See the measured numbers in [PHASE_05.md](PHASE_05.md).
