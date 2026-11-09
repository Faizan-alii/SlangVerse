# Text Preprocessing, Explained

A plain-English guide to what the Phase 03 engine does and why. For the technical details see [PHASE_03.md](PHASE_03.md).

## 1. What is text preprocessing?

People type messy text: `BROOO!! No Cap, THAT outfit is FIRE!!!`. A program that wants to recognise the slang inside it cannot work with this directly. **Text preprocessing** is the cleaning step that comes first. It turns raw text into a simple, predictable form, so later steps only have to deal with the *content*, not the mess.

## 2. Why SlangVerse needs it

The later phases (a DFA and regular expressions) read text one symbol at a time and decide whether it matches a slang term. A DFA is strict. It does not know that `RIZZ`, `Rizz` and `rizz` are the same word, or that the `!!!` after `fire` is not part of it. Preprocessing gives it one consistent input:

```text
Raw text:   BROOO!! No Cap, THAT outfit is FIRE!!!
Processed:  brooo no cap that outfit is fire
Tokens:     ["brooo", "no", "cap", "that", "outfit", "is", "fire"]
```

In automata terms, the raw string uses a huge alphabet (upper and lower case, hundreds of punctuation marks, emoji, every script). Preprocessing reduces it to a much smaller, regular alphabet. That is what makes a clean finite automaton possible.

Dictionary terms go through **exactly the same steps**, so `Main Character Energy` in the dictionary and `main-character energy!!!` typed by a user become the same tokens: `["main", "character", "energy"]`.

## 3. Normalization

*Normalization* means writing different versions of the same thing in one standard way. The engine does three kinds:

| Kind | What it does | Example |
|---|---|---|
| **Unicode** | Some characters can be stored in more than one way. `é` is one character, or `e` plus a separate accent mark. Unicode normalization (form NFC) makes them identical. Accents are kept. | `Cafe` + accent → `Café` |
| **Case** | Everything is lowercased for matching. The original is kept untouched. | `FIRE` → `fire` |
| **Whitespace** | Any run of spaces, tabs or new lines counts as one separator. | `no   cap` and `no⏎cap` → `no cap` |

Apostrophes are also unified: a curly `’` becomes a normal `'` in the processed form, so `don’t` and `don't` match.

## 4. Tokenization

*Tokenization* means cutting the text into **tokens**: the words. The engine reads the text from left to right and starts a word at a letter or digit. The word continues until it reaches something that cannot be part of a word.

```text
Bro, no cap! That outfit is fire.
→ bro | no | cap | that | outfit | is | fire
```

Words like `is`, `the` and `bro` are **kept**. A slang pattern may depend on the words around it, so nothing is thrown away.

## 5. Punctuation

The rule is simple:

- Punctuation **between** words separates them and is dropped from the processed form.
- An apostrophe **inside** a word is part of the word. `don't`, `I'm` and `it's` stay whole.
- An apostrophe at the start or end of a word is just punctuation: `'rizz'` → `rizz`.
- Hyphens, slashes, dots and underscores separate words: `no-cap` → `no`, `cap`. The Phase 02 dictionary always worked this way, which is why a dictionary term and a typed sentence agree.

```text
!!!No???Cap,,,Bro!!!   →   no | cap | bro
That's fire!!!         →   that's | fire
IYKYK...               →   iykyk
WTF?!                  →   wtf
```

Punctuation is only dropped from the processed form. It always stays in the original text.

## 6. Emoji

Emoji are **not** words, so they never become tokens. They are listed separately, with their positions, and they separate words (`no🔥cap` → `no`, `cap`). Complicated emoji such as flags `🇵🇰`, families `👨‍👩‍👧` and skin tones `👍🏽` are kept whole as single items. The engine does not say what any emoji means.

## 7. Multi-word expressions

A slang phrase is simply **several tokens in a row**, in order:

| Phrase | Tokens |
|---|---|
| No Cap | `["no", "cap"]` |
| Touch Grass | `["touch", "grass"]` |
| Main Character Energy | `["main", "character", "energy"]` |

Preprocessing does **not** find these phrases in a sentence. It only makes sure the words stay separate, ordered and clean. Finding them is the job of the DFA phase.

## 8. How original positions are kept

The engine never changes the original text. While reading it, the engine records where every token starts and ends **in the original**. It does not search for the token afterwards, because that fails when a word appears twice or has different capitalisation.

```text
Original:  Bro, No Cap! That is fire.
           0123456789...

token 0  "Bro"   original [0, 3)
token 1  "No"    original [5, 7)
token 2  "Cap"   original [8, 11)
```

A range `[start, end)` means: start counting at 0, and `end` is the first character *after* the token. So `original.slice(5, 11)` is exactly `No Cap`, with its capital letters. This lets a later phase highlight the recognised slang inside the user's own sentence.

**Counting unit.** JavaScript counts text in *UTF-16 code units*. Most letters are one unit. An emoji like 🔥 is two. The engine uses JavaScript's own counting, so the ranges work directly with `slice` and with the page. Converters to code-point and visible-character (grapheme) counts are provided for tools that count differently.

## 9. Full example

```text
Input:       "BROOO!! No Cap, THAT outfit is FIRE!!! 🔥"

Original:    BROOO!! No Cap, THAT outfit is FIRE!!! 🔥      (never changed)
Normalized:  brooo no cap that outfit is fire
Tokens:      brooo · no · cap · that · outfit · is · fire    (7 tokens, 7 unique)
Emoji:       🔥 at [39, 41), after token 6
Punctuation: 6        Whitespace: 7
```

### Repeated letters

`brooo` stays `brooo`. Repeated letters are often deliberate, so by default they are **not** shortened. An optional switch (`collapseRepeats`) can shorten long runs (`goooood` → `good`), but it is off unless asked for.

### What the engine does *not* do

It does not recognise slang, translate, correct spelling, guess meaning, or remove common words. Those belong to later phases.
