# How the Translation Engine works

A plain-English guide to the Phase 06 engine in `src/translation/`. Every example below is real output from the real dictionary (`npm run report:translation`).

## 1. What a translation engine is, and why SlangVerse needs one

The earlier phases only *recognise* slang: the DFA and the Regex engine say "the words `no cap` appear at characters 0 to 6 and belong to dictionary entry `no-cap`". They do not change the sentence. The translation engine is the layer that uses those results to produce a new sentence in simple English.

It is a **dictionary-based** translator. It does not understand the sentence. It replaces a recognised slang expression with wording taken from the dictionary, and leaves every other character alone.

## 2. The pipeline

```text
user text → preprocess → DFA + Regex → reconcile → resolve overlaps → resolve meanings → rewrite by position → validate
```

Each step is a separate module in `src/translation/core/`:

| Step | Module | Job |
|---|---|---|
| Recognise | `recognitionCoordinator` | Run both engines on the same preprocessing result |
| Reconcile | `matchReconciler` | Merge the two engines' results |
| Overlaps | `overlapResolver` | Choose spans that can be replaced safely |
| Meanings | `meaningResolver` | Look the entry up in the dictionary and pick the wording |
| Rewrite | `sentenceTransformer` | Build the new sentence from the original, by position |
| Validate | `translationValidator` | Check the result is consistent |

## 3. Preprocessing

The Phase 03 engine runs once. It gives the tokens and, for every token, its exact position in the original text. Both recognition engines receive that same object, so they use the same normalisation, and the UI reuses it too instead of preprocessing again.

## 4. What the DFA and the Regex engine contribute

Both engines are asked for *every* occurrence (the DFA with its `all` policy, the Regex engine with its raw matches). Nothing is hidden from the translation layer, which is the only place overlaps are resolved. The engines stay independent: neither imports the other, and neither imports the translation code. A test checks all of this.

Each engine runs on its own inside `try/catch`. If one fails, the other's results are kept.

## 5. Why the results are combined, and how duplicates are handled

For the real dictionary the two engines report the same occurrences, so combining them mostly *confirms* each match: `No cap, bro!` gives 2 occurrences from each engine, and the engine says `BOTH` for each. Having two independent recognisers that agree is a useful check, and if they ever disagree the engine says so (`DFA_ONLY` or `REGEX_ONLY`) and reports it in the warnings instead of hiding it.

An occurrence is identified by its token range, its original character range and its normalised pattern, not by the word alone. So `Bro, bro` is two occurrences, while the same `bro` reported by both engines is one.

Measured on the real dictionary over all 1,194 example sentences in it: 1,617 occurrences were reported by both engines and none by only one (no `DFA_ONLY` and no `REGEX_ONLY`).

## 6. Overlapping expressions

The dictionary has `main`, `main character` and `main character energy`. For `Main Character Energy` both engines report all three. The default policy, **longest-first**, takes the candidates by length and keeps one only if it does not overlap one already kept. The result is the longest expression:

```text
Main Character Energy  →  Confidence that makes you feel like the lead in your own story
```

`main character` and `main` are not lost: they are listed in `suppressedMatches` with the reason (`contained`). Independent expressions are all kept. A second policy, `leftmost-longest`, exists to show that the policy is replaceable.

## 7. Dictionary meanings

The dictionary is the only source of wording. For each selected occurrence the engine looks up its entry ids with `dictionary.byId`:

- **One entry, one meaning:** that meaning is used.
- **Several senses** (for example `rizz` has two): the primary meaning (`entry.meaning`, the first sense) is used, the result is marked *ambiguous*, and the other meanings are kept for the UI. The engine does not claim to understand context, because the dictionary has no signal for choosing another sense.
- **Several entries share the expression** (for example `op` is both "original poster" and "overpowered"): the entry whose own term is the expression is preferred, then the more popular one, then the smaller id. All meanings are kept.
- **Entry not found:** the original text is kept, a warning names the missing id, and the result says so. Nothing is invented.
- **Offensive entries** are never substituted; the text stays and the reason is reported.
- **Interjections** (`bet`, `same`, `this`) are replies. They are replaced only when they stand alone as a clause (`Bet.`, `Same!`), because inside a sentence they are ordinary words (`the same shirt`).

## 8. From meaning to replacement text

Dictionary meanings are written as explanations, for example `Charm; the ability to attract a romantic interest.` Dropping that whole line into a sentence would be wrong, so the engine shortens it with fixed rules and **never adds words**:

1. a gloss such as `One-word reply meaning 'I strongly agree with this'` becomes the quoted part;
2. remove notes in brackets;
3. keep the text before the first `;` or the first full stop;
4. for adjectives, adverbs and interjections, keep the first item of a comma list when it is at most three words;
5. remove trailing punctuation.

So `Charm; the ability…` becomes `charm`, `Amazing, excellent.` becomes `amazing`, and `No lie; I'm being completely honest.` becomes `no lie`. The shortened text is always a part of the dictionary's own wording, and a test checks this for the example sentences.

Capitalisation follows the original: `rizz` → `charm`, `Rizz` → `Charm`, `RIZZ` → `CHARM`. A multi-word replacement is never shouted word by word.

## 9. Keeping the sentence structure

The rewrite works by position, not by `String.replace`. It copies the text before the first match, inserts the replacement, copies the text up to the next match, and so on. Because only the matched spans change, punctuation, spacing, line breaks and emoji stay exactly as the user wrote them, and a repeated word can never be replaced at the wrong place. The original input string is never modified.

| Input | Output |
|---|---|
| `No cap, he let him cook.` | `No lie, he let someone continue.` |
| `BRO!!! No Cap??? That's fire!!!` | `Casual word for a friend or any person!!! No lie??? That's amazing!!!` |
| `Bro, bro, that was fire!` | `Casual word for a friend or any person, casual word for a friend or any person, that was amazing!` |
| `I think this movie is mid, but the ending was fire.` | `I think this movie is average, but the ending was amazing.` |
| `Stop being delulu.` | `Stop being delusional.` |
| `She has too much rizz.` | `She has too much charm.` |

The `bro` lines show the main weakness: the dictionary explains `bro` instead of giving a one-word equivalent, and the engine is not allowed to invent a better one (see section 11).

## 10. Unknown slang and ordinary sentences

Text the dictionary does not contain stays unchanged, and an ordinary sentence is not an error:

```text
I am studying computer science today.   →   NO_SLANG_FOUND, text unchanged
This expression is not in our dictionary.   →   NO_SLANG_FOUND, text unchanged
```

(`This` is a dictionary entry, but as an interjection it is only replaced when it stands alone.)

## 11. What the engine does not do

- **It cannot judge context.** Many entries are ordinary words (`fire`, `cap`, `bro`, `bet`). `The house is on fire` becomes `The house is on amazing`. The result panel always lists what was replaced, and the translation is labelled as dictionary-based.
- **The wording is only as good as the dictionary.** Only about one in three of the 1,193 meanings (400) gives a replacement of 1 to 3 words; the rest give a longer explanation, which makes the output wordy (`bro` above).
- **No grammar repair.** Verbs are not inflected and articles are not adjusted; the dictionary's wording is inserted as it is.
- **No fuzzy matching.** Only the dictionary's own spellings are recognised.
- **Sentence boundaries are invisible** after Phase 03, so `I said no. Cap is a type of hat.` still contains `no cap`.

A short, plain replacement field for each dictionary entry would be the best way to improve the output, and the engine would use it without other changes. That is a data task, not part of this phase.

## 12. Errors and partial results

| Situation | Status | Behaviour |
|---|---|---|
| Blank input | `EMPTY_INPUT` | Text unchanged |
| Input that is not text, or both engines fail | `FAILED` | Text unchanged, reason in `warnings` |
| One engine fails | `PARTIAL` | The other engine's results are used, the failure is reported; never shown as a full success |
| Engines ran, nothing replaced | `NO_SLANG_FOUND` | Text unchanged |
| Engines ran, something replaced | `TRANSLATED` | |
| The finished result fails validation | `FAILED` | The translation is discarded, text unchanged |
