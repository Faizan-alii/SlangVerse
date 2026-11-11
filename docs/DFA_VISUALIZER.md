# How the DFA Visualizer works

A guide to the Phase 07 visualizer at `/dfa-lab` (code in `src/automata/visualizer/` and `src/components/dfa-visualizer/`). Every transition, state and example below comes from the real dictionary and the real Phase 04 engine.

## 1. The formal definition

A DFA is a five-tuple **M = (Q, Σ, δ, q0, F)**:

| Symbol | Meaning | In the code |
|---|---|---|
| Q | the finite set of states | `model.states` (unique ids) |
| Σ | the input alphabet | `model.alphabet` |
| δ | the transition function Q × Σ → Q | `model.transitions`: exactly one entry for every (state, symbol) |
| q0 | the start state | `model.initialStateId` |
| F | the accepting states | `model.acceptingStateIds` |

`model.transitions` is the **single source of truth**. The diagram, the transition table, the information panel and the simulator all read it. Nothing is typed in twice.

Before a model is shown, `validateModel` checks nine things: unique state ids, exactly one initial state, valid accepting states, a clean alphabet, valid transitions, determinism (no (state, symbol) twice), completeness (no (state, symbol) missing), the dead state (if any) and that every state is reachable. The "About this DFA" panel shows the result. Tests break each rule on purpose and confirm it is caught.

## 2. The three automata for each expression

The visualizer offers seven expressions from the dictionary: `rizz`, `sus`, `no cap`, `lowkey`, `delulu`, `let him cook`, `main character energy`. For each there is a choice of automaton. **Token-level** means the symbols are words (Phase 03 tokens). **Character-level** means the symbols are letters. They are never mixed in one diagram, and each is labelled.

| Automaton | Level | Where it comes from | Dead state |
|---|---|---|---|
| **Sentence scanner** | token | The real Phase 04 automaton built for this one expression. δ is read from the Phase 04 transition function for every state and symbol, plus ⊥ | none |
| **Exact tokens** | token | A DFA that accepts only this exact word sequence. The state chain and labels are the explicit trie edges of the Phase 04 automaton; other pairs go to a dead state | yes |
| **Exact letters** | character | The same exact-sequence construction over the letters (a space is ␣). Offered only for single words of at most 10 letters | yes |

**Only the scanner is what the translator runs.** The two exact automata are educational. They answer "which strings does a DFA for exactly this phrase accept?", which the translator never asks.

### Why the scanner has no dead state

The Phase 04 automaton has to find the expression anywhere in a sentence. A dead state would stop it for good after the first wrong word and it would miss an expression that starts later. So a symbol that does not continue the phrase sends it back along a failure link or to q0. The symbol **⊥** stands for any token that is not in the expression's alphabet, which is how the real engine treats unknown words.

Real transitions of the scanner for `no cap` (Σ = { no, cap, ⊥ }):

| State | no | cap | ⊥ |
|---|---|---|---|
| q0 | q1 | q0 | q0 |
| q1 | q1 (failure link) | q2 | q0 |
| q2 (accepting) | q1 (failure link) | q0 | q0 |

A test builds the same table with an independent dense-table construction and compares it with the model, and another runs 300 random sentences through the model and through `executeDFA` and checks that both visit the same states.

### The exact-sequence DFA for `no cap`

Σ = { no, cap }, Q = { q0, q1, q2, qdead }, F = { q2 }:

| State | no | cap |
|---|---|---|
| q0 | q1 | qdead |
| q1 | qdead | q2 |
| q2 | qdead | qdead |
| qdead | qdead | qdead |

This is the table from the brief. It accepts exactly `no cap` over the alphabet { no, cap }. It does **not** accept arbitrary sentences, and the page says so. Any token outside Σ is reported as invalid input (section 5).

## 3. The dead state

A dead (trap) state is non-accepting and every symbol of Σ loops back to it, so once the machine is there it can never reach an accepting state. The validator checks all three properties. It is drawn as a dashed circle labelled **DEAD**, with a dashed coral arrow for every transition into it, so it cannot be mistaken for an accepting state (a double circle, filled mint).

An ordinary non-accepting state such as q1 is **not** dead: it can still reach F. When the machine enters the dead state the simulator shows: "The automaton has entered a trap state. All remaining valid input symbols keep the machine in this state, so the string cannot be accepted."

## 4. How the diagram is drawn

Pure geometry in `layoutModel` (`core/graphLayout.ts`), so the same model always gives the same picture, and tests can check it. Rendering is plain SVG; no graph library was added, because the models are small and the routing needed is specific.

- **Layout.** The non-dead states sit in one row, left to right in q-order. The dead state sits below the middle of the row, so every edge into it is a short straight line. Spacing is computed from the widest label so labels do not collide.
- **One drawn edge per (source, destination).** Symbols that share both are grouped into one label (`cap, ⊥`). Transitions with different destinations are never merged (a test checks that `q2 → q0` and `q2 → q1` stay separate).
- **Self-loops** are cubic curves above the state (below the dead state) that leave and re-enter the same circle, with the arrowhead entering on the right.
- **Forward edges** between neighbours are straight arrows. **Backward edges** are quadratic arcs below the row, one lane each, so a reverse edge never lies on top of its forward edge and arcs never coincide.
- **Arrowheads.** Every path ends exactly on the destination circle's boundary (a test checks the distance to the centre), so the arrowhead is never hidden behind a node.
- **Labels** sit on a plate beside their own edge. Tests check that no label overlaps another label, the "start" label or any state circle, for all 18 models.
- **Start state.** An arrow that comes from nowhere (not from another state) points at q0.
- **States.** Normal: one circle. Accepting: a double circle. Active (current): violet fill. Dead: dashed circle, labelled DEAD.

Zoom in, zoom out and fit buttons (Ctrl or Cmd plus the wheel also zooms) and dragging with a mouse move the diagram. On touch screens the diagram box scrolls sideways, so wide diagrams stay readable.

## 5. How an input is executed

```text
currentState = q0
for each symbol of the input:
    t = δ(currentState, symbol)          # the model's own transition
    record (from, symbol, to)
    currentState = t.to
accepted  ⇔  currentState ∈ F
```

`runModel` does exactly this and returns every step. The animation does not re-implement it: it only decides how many of the computed steps are shown. Therefore Step and Run always end with the same trace, replay is identical, and a change of speed cannot skip or reorder a step.

- **Splitting the input.** Token-level automata use the Phase 03 tokens (case and punctuation are handled as in the translator: `No Cap!` is `no`, `cap`). Character-level automata use the lowercase letters of the input.
- **Empty input** is not executed; a message says so.
- **A symbol outside Σ** (exact automata only) stops the run with an explanation: it is reported as invalid input, not sent to the dead state and not ignored. A valid prefix is still played.
- **The scanner** reads an unknown word as ⊥ (the step is marked "read as ⊥") because Σ includes ⊥.
- **Result.** Exact automata report Accepted or Rejected from membership in F. The scanner reports Match found or No match: it found the expression when it entered an accepting state at least once, wherever the sentence ends. The final state is also shown.

### Controls

Run (play at the chosen speed), Step (one transition), Pause, Resume, Reset (back to q0, trace cleared), Replay (restart from q0), Clear (input and run), and a Slow / Normal / Fast speed (1.5 s, 0.9 s and 0.4 s per step). Playback is a pure reducer (`core/playback.ts`) and one timer in `useDfaPlayback`: every state change clears the old timer, and Reset, Replay, new input, a different automaton and leaving the page all end the old run. With `prefers-reduced-motion` the travelling dot is not drawn and colour changes do not animate; the current state and edge are still highlighted.

## 6. Reading the page

1. Choose an expression and an automaton.
2. Read the diagram and the legend. Click a state or an arrow (or press Enter on it, or click a table row) to see its formal notation, e.g. `δ(q0, no) = q1`, and a plain-English reason.
3. Type an input and press Run or Step. The current state, the arrow just taken, the visited path, the next transition and the trace table update together.
4. "How This DFA Works" explains the language, the alphabet, the meaning of each state, valid and invalid sequences, the dead state and acceptance for the selected automaton.

## 7. The full dictionary automaton

Below the visualizer, the page still shows the Phase 04 automaton for the **whole** dictionary: its real statistics, a sentence runner and the per-token transition history. The translator runs that single large automaton, which is why it is not drawn: it has about two thousand states.
