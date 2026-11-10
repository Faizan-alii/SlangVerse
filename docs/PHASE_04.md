# Phase 04: DFA Implementation

## Objective

Recognise every dictionary slang expression in a sentence with a genuine deterministic finite automaton built from the Phase 02 dictionary and driven by the Phase 03 tokens. The automaton returns dictionary entry ids and exact positions. It does not translate, use regex, or look up words by searching.

A plain-English walkthrough with a real transition table is in [DFA_IMPLEMENTATION.md](DFA_IMPLEMENTATION.md).

## What was verified before starting

- Phase 03 was already committed. `PreprocessingResult` provides `tokens` (normalised) and `tokenDetails` (with original offsets), which is all the DFA needs. No re-tokenising happens.
- Dictionary entries expose `id`, `term`, `alternativeSpellings` and `abbreviations`. Real data: 1,193 entries, 341 alternative spellings, 2 abbreviation fields.
- **One compatibility fix to Phase 02:** `createDictionary` and the `Dictionary` type moved from `slangRepository.ts` to a new `slangDictionary.ts`, and the repository re-exports them. Reason: the repository uses Vite's `import.meta.glob`, so Node scripts (the report and benchmark) could not import it. No behaviour changed, and every existing import still works.
- The DFA Lab previously validated a letter-level alphabet (a–z, 0–9) for a character automaton. That no longer matches a token automaton, so the validator `utils/automatonInput.ts` was removed (nothing else used it).

## Algorithm

**A multi-pattern trie with Aho–Corasick failure links, evaluated as a complete DFA over word tokens.**

Why:

- SlangVerse must find many expressions (1,505 patterns) in one sentence. One DFA per pattern would rerun the input 1,505 times. A multi-pattern automaton reads the sentence once.
- A trie is the natural minimal structure for a set of patterns: states are prefixes, and shared prefixes share states.
- Failure links make the transition function total and let the automaton continue after a partial match without restarting.
- It is deterministic by construction. There is no backtracking and no choice.

## Formal definition

**M = (Q, Σ, δ, q₀, F)** with the real automaton built from the real dictionary:

| | Definition | Real value |
|---|---|---|
| **Q** | One state per distinct prefix of a pattern (including the empty prefix) | 2,057 states, ids `q0`…`q2056` |
| **Σ** | Σ_dict (distinct normalised tokens in patterns) ∪ {⊥} | 1,605 + ⊥ = 1,606 symbols |
| **δ** | Total function Q × Σ → Q (below) | domain size 2,057 × 1,606 = 3,303,542 |
| **q₀** | The empty prefix | `q0` |
| **F** | States whose path ends with at least one complete pattern | 1,520 states |

States: 1,501 end exactly one distinct token sequence; 19 more are accepting only because a shorter pattern is a suffix of their path (for example the state for `no cap` also ends the pattern `cap`).

**δ** is stored as explicit trie edges plus failure links, and evaluated as:

```text
δ(q, a) = goto(q, a)          if q has an explicit edge labelled a
        = δ(failure(q), a)    otherwise, when q ≠ q0
        = q0                  otherwise, when q = q0
δ(q, ⊥) = q0                  for every token not in Σ_dict
```

This is a complete DFA transition function: every (state, symbol) pair has exactly one next state, and the failure chain is finite because each link goes to a strictly shallower state and ends at `q0`. Only 2,056 explicit edges are stored instead of 3.3 million table cells.

### Unknown tokens

A token that is not in any pattern is the symbol ⊥ and always leads to `q0` (transition type `ROOT_FALLBACK`). The trace row marks it `inAlphabet: false`. A *known* token with no edge on the failure chain also ends in `q0` (`ROOT_FALLBACK`). The automaton stays deterministic and never throws on unknown input.

### Accepting states

Each accepting state keeps `PatternRef { entryId, kind, text }` for the patterns that end exactly there, and a `dictionaryLink` to the nearest shorter pattern that is a suffix. Definitions are never copied. Callers look up `dictionary.byId.get(entryId)`.

## Dictionary integration

`extractPatterns` turns entries into patterns, normalised with Phase 03's `normalizeDictionaryTerm`, the same rules applied to user sentences.

| Source | Used | Notes |
|---|---|---|
| `term` | yes | 1,193 patterns |
| `alternativeSpellings` | yes | 310 patterns (341 in the dictionary: 3 are emoji, and 28 normalise to a token sequence that the same entry already has) |
| `abbreviations` | yes | 2 patterns (`OP`, `FYP`) |
| `synonyms`, `standsFor` | **no** | A synonym is a different expression; an expansion is ordinary English |
| generated spelling variants | **never** | Only dictionary-approved forms |

Real build report:

- **1,505 patterns**, 1,501 distinct token sequences, max length 9 tokens.
- **Skipped (reported, not silently dropped):** `🤦` (facepalm), `📸` (photo cred), `🧵` (thread). Emoji are not tokens in Phase 03, so these spellings have nothing to match.
- **Duplicate patterns (4),** where different entries share one token sequence. The accepting state keeps all entry ids, so no dictionary information is lost: `auntie` → aunty, uncle · `fyp` → for-you-page, fyp · `op` → op, overpowered · `sweaty` → sweat, tryhard.
- **Multiple senses:** an entry with several senses is one pattern and one entry id. The senses stay in the dictionary for Phase 06. No context is guessed.

## Construction

`buildAutomaton(entries)` in `core/dfaBuilder.ts`:

1. **Extract patterns** (`utils/patternExtractor.ts`): term, alternative spellings, abbreviations → token lists.
2. **Build the trie and generate states** (`core/trieBuilder.ts`): each pattern is walked from `q0`; missing edges create new states with ids `q1, q2, …` in insertion order. Tokens are interned into the alphabet.
3. **Build failure links** (`core/failureLinkBuilder.ts`): breadth-first. `failure(s)` = the state of the longest proper suffix of `s`'s path that is also a pattern prefix. Also builds `dictionaryLink` and the `accepting` flag.
4. **Statistics and report:** counts, duplicates, skipped patterns, build time.

State ids are stable for the same dictionary (patterns are inserted in the dictionary's A–Z order). The automaton is built **once** and cached per dictionary (`getSlangDFA`, a `WeakMap` keyed by the dictionary's entries). A new `Dictionary` object triggers a new build automatically, and `rebuildSlangDFA` forces one.

Real statistics: 1,193 entries → 1,505 patterns → 2,057 states, 2,056 explicit transitions, 2,056 failure links, 1,520 accepting states, built in about 5 ms on this machine.

## Execution

`executeDFA` in `core/dfaExecutor.ts`. For each token, in order:

1. Look up its alphabet id (a missing token is ⊥).
2. Compute the single next state with δ (direct edge, failure links, or return to `q0`).
3. If the new state is accepting, record every pattern ending at this token: its own, then shorter ones through `dictionaryLink`.
4. Append a trace row (optional, on by default).

The input is read exactly once, never tokenised again, and processed in its original order.

### Failure transitions

Failure links are part of δ, not a runtime search. Example from the real trace: after `no cap` (`q1177`), the token `bro` has no edge, so δ follows `q1177 → q281 ("cap") → q0` and takes the root's `bro` edge to `q236`. The trace records `transitionType: "FAILURE"` with `failurePath: ["q281", "q0"]`.

Another real example: `1v1 me irl` reads `1v1` (`q6`), `me` (`q7`), then `irl` has no edge from `q7`; the failure link `q7 → q1097` (`me`) has one, giving `q1098`. That state ends both `me irl` and the shorter `irl`.

### Match policy

- `maximal` (default): an occurrence lying **fully inside** a longer one is dropped; partly overlapping occurrences are both kept. `cap` inside `no cap` is dropped; `1v1 me` and `me irl` in `1v1 me irl` are both kept, because neither contains the other.
- `all`: report every occurrence.

Option `matchPolicy` selects the policy. The shorter patterns are always visible in the trace (`acceptedEntryIds`) and in the `all` policy.

### Recognition output

```ts
DFAExecutionResult {
  status: "MATCH_FOUND" | "NO_MATCH" | "EMPTY_INPUT" | "INVALID_INPUT"
  totalTokensProcessed, totalMatches, candidateMatches   // candidates = before the policy
  matches: SlangMatch[]                                  // see below
  initialStateId, finalStateId
  trace: DFATraceStep[]                                  // one row per token
  warnings, policy
}
SlangMatch {
  entryIds: string[]            // every entry whose pattern is exactly this token sequence
  sources: PatternRef[]         // which dictionary field and text matched each entry
  matchedText, normalizedPattern
  startTokenIndex, endTokenIndex                         // inclusive
  originalStart, originalEnd                             // UTF-16, end-exclusive (Phase 03)
  acceptingStateId
}
DFATraceStep { step, tokenIndex, token, inAlphabet, currentStateId, nextStateId,
               transitionType: "DIRECT" | "FAILURE" | "ROOT_FALLBACK",
               failurePath, isAccepting, acceptedEntryIds }
```

`entryId` (singular) from the brief became `entryIds`, because several entries can share one pattern.

Statuses: `MATCH_FOUND`; `NO_MATCH` for any valid text with no dictionary expression (ordinary sentences are not an error); `EMPTY_INPUT` for empty, whitespace-only, punctuation-only or emoji-only input; `INVALID_INPUT` for rejected preprocessing or a malformed result object. Never throws.

## Complexity

Let **P** = total tokens over all patterns, **N** = input tokens, **Z** = pattern occurrences found.

| Step | Cost | Note |
|---|---|---|
| Normalise patterns | linear in dictionary text | Phase 03 scanner |
| Trie construction | O(P) expected | hash-map edges |
| Failure links | O(P) amortised | standard Aho–Corasick argument |
| Execution | O(N + Z) amortised | each token deepens the state by at most 1; each failure link lowers it, so link steps total O(N). Each occurrence is reached through dictionary links in O(1). |
| Match policy | O(Z log Z) | sorting occurrences by start; Z is small for sentences |
| Memory | O(P) | at most P + 1 states and P edges |

So construction and execution are **O(P + N + Z)**, plus **O(Z log Z)** for ordering matches. Per-token cost is amortised constant, not constant in the worst case for a single token (one token can follow several failure links). Edge lookups use hash maps, so those bounds are expected, not worst-case.

## Validation

`validateSlangDFA(automaton, { entries })` runs ten checks and returns structured errors:

1. exactly one initial state · 2. unique state ids · 3. all transitions reference valid states (and agree with parent/depth/token) · 4. failure links valid and each the **longest** suffix (recomputed independently) · 5. every state reachable from `q0` · 6. δ deterministic and total (compared with a separately built full table; sampled for very large automata) · 7. accepting states reference real dictionary entries and the `accepting` flag is consistent · 8. every stored pattern equals its state's path (no fabricated accepting states) · 9. every registered pattern is recognised **exactly** (compared with a plain lookup), and no state accepts anything the dictionary does not register · 10. identical inputs give identical results.

On the real dictionary all 10 pass. The full table was compared for all 3,301,485 (state, dictionary-token) pairs, and 1,505 patterns were run in 4,515 comparisons. The validator never throws on a corrupted automaton: it reports errors, and skips the checks that depend on valid structure. Two weaknesses in its first version (a crash on a bad failure link, and a missed invented pattern) were found by its own tests and fixed.

## Testing

All run in this session.

| Check | Result |
|---|---|
| `npm test` | **359 / 359 pass** (17 files) |
| `npm run typecheck`, `tsc -p tsconfig.node.json` | Pass |
| `npm run validate:dictionary` | 1,193 valid, 0 invalid, 0 duplicates |
| `npm run build` | Pass |
| Linting | Not configured in this project; not run |

359 = 246 from earlier phases + **113 new**: 103 DFA engine tests (construction 16, execution and trace 33, validation 17, real-dictionary integration 32, scale 5) + 5 Translator DFA-panel tests + 5 DFA Lab tests.

What the tests cover:

- **Construction:** state generation and ids, prefix sharing (`no cap` / `no way` / `noob` → 5 states), duplicate patterns, the classic failure-link example checked by hand (`a b c`, `b c d`, `c`), pattern extraction rules.
- **Transition function:** DIRECT, FAILURE (one and several links), ROOT_FALLBACK, ⊥; compared with an independently built full table for every (state, token).
- **Differential testing against a brute-force oracle** that uses no automaton: 1,500 random automata and sentences for the raw occurrences, 1,500 for the match policy, and 300 where every trace row is replayed through the full table.
- **Real dictionary:** every one of the 1,193 terms and every alternative spelling is recognised and returns its own id; all the cases in the brief (basic words, multi-word, repeated, case, punctuation, word boundaries, no-match, empty, Unicode, emoji, long input of 6,000 matches); original positions preserved; ids always exist in the dictionary.
- **Validator:** passes on correct automata and detects each kind of deliberate corruption.
- **UI:** the DFA Lab and the Translator panel on a fixture dictionary.
- **Regression:** Phase 02 search and all earlier tests still pass.

### Performance (measured)

Node v22.23.1, Windows x64, synthetic patterns (never mixed into the real dictionary), 10,000-token input, medians. Heap is measured with forced GC around the build. Run it yourself with `npm run bench:dfa`.

| Patterns | Build | States | Edges | Heap after build | Run 10k tokens | With trace | Occurrences |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 100 | 0.4 ms | 133 | 132 | 0.2 MB | 6.90 ms | 16.16 ms | 6,688 |
| 1,000 | 6.9 ms | 1,118 | 1,117 | 0.4 MB | 9.39 ms | 18.32 ms | 9,012 |
| 10,000 | 20.2 ms | 10,096 | 10,095 | 3.2 MB | 5.52 ms | 14.33 ms | 9,290 |
| 100,000 | 337.5 ms | 98,523 | 98,522 | 30.9 MB | 13.49 ms | 35.39 ms | 9,353 |

100,000 patterns were tested. Run time does not grow with the number of patterns, as expected for a DFA (the 100-pattern row is slowest because the first runs include JIT warm-up). Validating a 10,000-pattern automaton took 531 ms. The synthetic data shares few prefixes (states ≈ patterns), so it is close to a worst case for memory. The real dictionary is smaller: 1,505 patterns make 2,057 states, because multi-word patterns add intermediate states. Timings come from one machine and one run each; the Vitest versions (`dfa.perf.test.ts`) run under jsdom and printed different but similar figures.

### Browser checks (desktop app browser pane)

- The DFA Lab shows the real statistics (1,193 / 1,505 / 2,057 / 2,056 / 1,520 / 1,605 + ⊥), and running `No cap, bro! That outfit is fire.` gives 3 matches and a 7-row trace identical, state for state, to the Node report.
- No horizontal overflow on `/dfa-lab` or `/translator` at 320, 375, 768, 1024 and 1440 px with a long sentence containing a URL and a 40-character word.
- All 9 routes load at 375 and 1440 px with no overflow; the home intro still plays and skips; the console is clean.
- The browser pane's mobile screenshots render cropped, so mobile layout was verified by measurement.

## UI integration

- **DFA Lab** (`/dfa-lab`): input sentence (with example chips), **Run DFA**, status badge, match count, tokens read, start and final state, the recognised expressions (with meanings from the dictionary), and the transition history table. The automaton card shows the real statistics. The diagram is a labelled **static illustration** of the pattern `no cap` and is not generated from the automaton; the interactive graph and step-by-step playback belong to Phase 07. The trace table displays at most 200 rows (the engine records all of them).
- **Translator** (`/translator`): after **Translate**, a "Slang recognised by the DFA" panel lists the matches (original text marked, entry links, meanings) next to the preprocessing panel. It is recognition only: the translation shown beside it is still the Phase 01 hand-written sample. The panel is lazy-loaded, so the home page does not download the DFA code (main bundle 108.2 KB gzip, was 108.1).
- Mature entries keep their badge, and offensive entries hide their meaning in the list, as in the dictionary.

## Known limitations

- **Context-free.** An ordinary word that is also a dictionary entry is always reported. `This sentence contains no dictionary slang.` returns the entry `this`; `Real talk, same, facts.` returns `real`, `same` and `facts`. Choosing the slang or ordinary meaning is for a later phase.
- **Sentence boundaries are invisible.** Phase 03 drops punctuation, so `I said no. Cap is a type of hat.` matches `no cap` (reported as `no. Cap`). Verified.
- **No fuzzy matching.** Typos and stretched spellings are not matched unless the dictionary lists them: `riiizz` gives no match, `riz` (listed) does.
- **Longer expressions hide the ones inside them** by default. The shorter ones remain in the trace and under the `all` policy.
- **Duplicate patterns return several entries** (4 in the real dictionary) with no ranking between them.
- **3 emoji alternative spellings cannot be patterns** (`🤦`, `📸`, `🧵`), and symbol-only terms such as `:)` do not exist in the dictionary, because Phase 03 does not treat them as tokens.
- **Phase 03 behaviour carries over:** accents are kept (`cafe` ≠ `café`), fullwidth letters are not folded, trailing apostrophes are dropped (`gettin'` → `gettin`).
- **Only whole-token matching.** A dictionary spelling such as `no-cap` becomes the tokens `no cap`, and the typed `nocap` matches only because the dictionary lists it as an alternative spelling.
- **Execution cost is amortised, not worst-case constant per token.** δ is evaluated through failure links instead of from a precomputed 3.3-million-cell table (a table is built only for validation and small tests).
- **Benchmarks** are synthetic, from one machine; heap numbers are approximate.
- **No linter,** and only Chromium was used for browser checks.

## Reuse in later phases

- **Phase 05 (regex):** reuse `preprocessText` output, `SlangMatch` positions and the `matchedText` ranges, and combine recognition by matching `executeSlangDFA(...).matches` with regex hits over the same token or character ranges. The match shape is deliberately independent of how a match was found.
- **Phase 06 (translation):** consume `matches[].entryIds` and look up `dictionary.byId` for senses; use the `DuplicatePattern` report and `sources` to choose between entries.
- **Phase 07 (visualisation):** the data is ready. `describeState`, the `DFATraceStep` rows (state, token, transition type, failure path) and `describeFormalDefinition` give everything an animated graph needs. Nothing graphical was built in this phase.

## Commands

```bash
npm run report:dfa
```

```bash
npm run bench:dfa
```

`report:dfa` prints real statistics, the build report, the validation result, a transition table and sample traces from the real dictionary. `bench:dfa` runs the synthetic benchmark.
