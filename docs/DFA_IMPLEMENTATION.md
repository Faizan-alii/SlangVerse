# The DFA, Explained

A plain-English guide to the automaton in SlangVerse. Technical details and measurements are in [PHASE_04.md](PHASE_04.md). All state names and numbers below come from the real automaton built from the real dictionary (`npm run report:dfa`).

## 1. What is a DFA?

A **deterministic finite automaton** is a very simple machine. It is always in exactly one *state*. It reads input one symbol at a time, and after each symbol it moves to exactly one new state. It never guesses and never goes back. When the input ends, the state it is in tells you the answer.

"Deterministic" means: **for a given state and symbol there is exactly one next state.** There is never a choice.

## 2. The formal 5-tuple

A DFA is written **M = (Q, Σ, δ, q₀, F)**.

| Part | Meaning | In SlangVerse (real numbers) |
|---|---|---|
| **Q** | The set of states | 2,057 states, generated from the dictionary |
| **Σ** | The alphabet: the symbols it can read | 1,605 dictionary tokens, plus one extra symbol **⊥** for "any other token" (1,606 in all) |
| **δ** | The transition function: (state, symbol) → next state | Defined for every pair: 2,057 × 1,606 = 3,303,542 of them |
| **q₀** | The start state | `q0` |
| **F** | The accepting states | 1,520 states |

## 3. What states represent

A state means: *"the last few tokens I read could be the beginning of a slang expression."* The state `q1176` means "I have just read `no`". The state `q1177` means "I have just read `no cap`".

Nothing is written by hand. For every dictionary expression the engine creates one state per prefix. Expressions that start the same way **share** states: `no cap`, `no way` and `noob` all go through the same state for `no`, then split.

State `q0` is the start state. It means "nothing useful has been read yet".

## 4. What the alphabet is

The alphabet is made of **tokens**, whole normalised words from the Phase 03 preprocessing engine (`no`, `cap`, `bro`), not letters. That is why `bet` is never found inside `better` and `cap` is never found inside `captain`: the automaton only ever sees whole words.

A dictionary can have thousands of tokens, so the alphabet is stored compactly. Every token that appears in some dictionary expression is a real symbol. **Every other token is treated as one extra symbol, ⊥ ("something unknown").**

## 5. What a transition means

A transition says: *"if I am in this state and I read this token, I go to that state."* Written δ(q1176, cap) = q1177.

Only the transitions that continue an expression are stored as explicit edges. For example, from the state after `no` there are exactly six (`cap`, `crumbs`, `scope`, `thoughts`, `worries`, `wukkas`). All other (state, token) pairs are answered by a rule, explained in section 8, so the function is still defined everywhere without storing three million entries.

## 6. What an accepting state means

An accepting state means: *"a complete slang expression has just ended here."* Each accepting state remembers **which dictionary entries** it stands for (their ids), not their definitions. The definitions stay in the dictionary. `q1177` ("no cap") is accepting and points to the entry `no-cap`.

## 7. How multi-word expressions are recognised

A multi-word expression is just a longer path. `main character energy` is the path `q0 → main → character → energy`, and its last state is accepting. The automaton recognises it only if it reads all three tokens in a row, in order. If a different token appears in the middle, the path breaks.

When the input is `no cap bro`, the automaton reads `no`, then `cap` (accepting: `no cap` ends here), then `bro`, and reports `no cap` at tokens 0 to 1. It reads the sentence **once**, left to right, and finds all the expressions in it.

## 8. Failure transitions

Suppose the automaton has just read `no cap` and the next token is `bro`. The state `q1177` has no edge for `bro`. A simple machine would restart, but `bro` might still begin (or be) another expression.

Every state therefore has a **failure link**: the state for the *longest ending of what was read that could still be the start of another expression*. For `q1177` (`no cap`) that is `q281` (`cap`), and from there `q0`. The rule for the next state is:

> If the state has an edge for the token, take it. Otherwise follow the failure link and try again. If you reach `q0` and it has no edge either, stay in `q0`.

This always ends and always gives **exactly one answer**, so the machine is still deterministic. The failure links are built once, when the automaton is built. They are not a search at run time: they are part of the definition of δ.

## 9. Unknown input

A token that is in no dictionary expression is the symbol **⊥**. For ⊥ the answer is always the same: **go back to `q0`**. An unknown token never causes an error and never produces a match. It simply means "what I have read so far cannot continue into an expression".

## 10. A complete example: `no cap`

The real states for the pattern `no cap`:

| state | depth | path | explicit edges (token → state) | failure link | accepting | patterns ending here |
|---|---|---|---|---|---|---|
| q0 | 0 | (empty) | `no → q1176`, … (1,247 edges in all) | q0 | no | none |
| q1176 | 1 | no | `cap → q1177`, `crumbs → q1179`, `scope → q1180`, `thoughts → q1185`, `worries → q1188`, `wukkas → q1189` | q0 | no | none |
| q1177 | 2 | no cap | none | q281 | **yes** | `no cap` (entry `no-cap`) |

Reading the input `No cap, bro! That outfit is fire.` The Phase 03 engine first produces the tokens `no cap bro that outfit is fire`. Real trace:

| step | token | from | to | how | failure path | accepting | entries |
|---|---|---|---|---|---|---|---|
| 1 | no | q0 | q1176 | direct edge | | no | |
| 2 | cap | q1176 | q1177 | direct edge | | **yes** | no-cap, cap |
| 3 | bro | q1177 | q236 | failure | q281 → q0 | **yes** | bro |
| 4 | that | q236 | q1749 | failure | q0 | no | |
| 5 | outfit (⊥) | q1749 | q0 | back to q0 | | no | |
| 6 | is | q0 | q0 | back to q0 | | no | |
| 7 | fire | q0 | q585 | direct edge | | **yes** | fire |

Notes on this trace:

- Step 2: two patterns end at the same token, `no cap` and the shorter `cap`. By default the longer one wins, so the report is `no cap` (tokens 0–1).
- Step 3 is a real failure transition: `q1177` has no edge for `bro`, so the failure links `q281 → q0` are followed, and the root has an edge for `bro`.
- Step 5: `outfit` is in no dictionary expression, so it is read as ⊥.
- Step 6: `is` does appear inside some dictionary expressions, but nothing in `q0` starts with it.

Result: **No cap**, **bro** and **fire**, each with its exact character range in the original sentence.

A sentence with no slang, `I am going to university.`, ends in `q0` with no match. `am` and `university` are read as ⊥.

## 11. What the DFA does *not* do

It matches **dictionary expressions**, one token at a time. It does not understand context. It cannot tell `This` the slang from `this` the ordinary word, because both are the same token. The dictionary contains the entry `this`, so `This sentence contains no dictionary slang.` reports one match. Deciding which meaning applies is the job of a later phase.
