# How the quiz system works

The quiz (code in `src/quiz/`, screens in `src/components/quiz/`, page `/quiz`) is driven by a **question bank built from the SlangVerse dictionary**. The numbers below come from `npm run report:quiz` on the real dictionary.

## 1. The question bank

Every question is derived from one dictionary entry. The correct answer is that entry's own wording; the wrong answers are other entries' wording. Nothing is invented, no AI is used, and everything works offline.

| | |
|---|---|
| Dictionary entries | 1,193 |
| Questions | **4,022** |
| Easy / Medium / Hard | 1,166 / 1,533 / 1,323 |
| Slang terms covered | 1,159 |
| Categories covered | 25 (all of them) |
| Entries with no question | 34 (offensive or vulgar, emoji and suffix entries, and entries without enough safe distractors) |

The bank is built once per dictionary (about 0.8 s on this machine, measured) when the Quiz page first needs it, then cached. It is not rebuilt per render or per session.

### Question data model (`QuizQuestion`)

```ts
{
  id: "meaning-rizz",            // unique and stable: <type>-<entry id>[-<sense>]
  slangId: "rizz",               // the dictionary entry
  slangTerm: "rizz",
  difficulty: "easy",            // easy | medium | hard
  category: "gen-z",             // a dictionary category
  questionType: "meaning",       // meaning | recognition | context | abbreviation | distinction
  question: "What does “rizz” mean?",
  options: [{ id: "a", text: "Downloadable content" }, { id: "b", text: "Charm" }, …],   // exactly four
  correctOptionId: "b",
  explanation: "“rizz” means: Charm; the ability to attract a romantic interest. Example: …",
  context?: "…",                 // the example sentence or context label used
  source: "SlangVerse dictionary" // or the entry's first recorded source
}
```

While a learner answers, components receive a `PublicQuestion`: the same object **without** `correctOptionId` and `explanation`. The answer key is read in one place only, `scoreAnswers`, when the quiz is submitted. (This is a client-side app, so the key is in the page's memory; the point is that no screen shows it and nothing saved contains it.)

### The five question types

| Type | What the learner does | Count |
|---|---|---|
| `meaning` | Choose the meaning of a term: "What does “rizz” mean?" | 1,159 |
| `recognition` | Choose the expression for a meaning: "Which slang expression means “Suspicious or questionable”?" | 1,120 |
| `context` | Read a dictionary example sentence and choose the meaning in it, or choose the meaning in a labelled context ("In the context of “gaming”, what does “op” mean?", where the entry's other senses are the distractors) | 1,087 |
| `abbreviation` | Choose what an abbreviation stands for: "What does the abbreviation “iykyk” stand for?" | 190 |
| `distinction` | Two look-alike expressions: "“day one” and “day in my life” look alike but mean different things. Which meaning belongs to “day one”?" | 466 |

Look-alikes are single words within one or two letter edits of each other, or phrases that start with the same word. Each question tests different knowledge, and the same term appears in different formats only when the formats ask different things. Question ids are unique, and the validator finds no identical or near-identical text.

## 2. Difficulty

A question's difficulty is a **score**, not a label:

| Part | Points |
|---|---|
| Type: meaning 0, recognition 1, abbreviation 1, context 2, distinction 4 | 0 to 4 |
| Familiarity of the entry's category: mainstream (Gen-Z, abbreviations, social media, memes, TikTok, Instagram, Twitter/X, friendship, dating, catchphrases, school) 0; specialist communities (gaming, Twitch, Discord, tech, crypto, workplace, music, classic internet, AAVE, Gen-Alpha) 2; regional (British, Australian, South Asian, Filipino) 3 | 0 to 3 |
| Entry status dated, historical or emerging | +2 |
| Phrase of three words +1, four or more +2 | 0 to 2 |
| Depends on a labelled context (other senses are the distractors) | +4 |

Score 0 to 1 is **easy**, 2 to 3 **medium**, 4 and above **hard**. So a basic meaning question about everyday slang is easy; the same kind of question about British slang is medium; asking for the British word from its meaning is hard; look-alike questions and labelled-context questions are always hard. A question cannot be made harder by rewording it.

The dictionary records no popularity or frequency figures (the field exists but is empty for every entry), so no popularity is used or implied. Familiarity is the entry's category.

| | Easy | Medium | Hard |
|---|---|---|---|
| meaning | 542 | 556 | 61 |
| recognition | 474 | 437 | 209 |
| context | 0 | 503 | 584 |
| abbreviation | 150 | 37 | 3 |
| distinction | 0 | 0 | 466 |

## 3. How distractors are chosen (and why they cannot also be right)

A wrong option is accepted only if it passes all of these:

- it is not a synonym, alternative spelling or abbreviation of the target, in either entry;
- it shares no meaningful word with the target's meaning (words are stemmed, and everyday English synonyms such as amazing, excellent and good count as one idea, so "Amazing" never appears next to "Excellent");
- it does not contain the target term, and is not equal to any other option;
- for "which expression means …" questions, **no other entry has the same meaning** (otherwise there would be two right answers; the validator found 16 groups of such questions during development and they are no longer built);
- among the candidates that pass, the three closest in length to the correct answer are used, preferring a different category and part of speech, so the correct answer is not the longest or most detailed. Measured: the correct answer is the longest option in 17.2 % of questions (chance level is 25 %), and it is at position a, b, c, d in 24.8 %, 25.1 %, 25.0 % and 25.0 %.

Offensive and vulgar entries are never quizzed. If three safe distractors do not exist, no question is built for that entry and the report says so.

All of this is a lexical check. It cannot see that two differently worded meanings are close in sense. See Known limitations in [PHASE_08.md](PHASE_08.md).

### Validation

`validateBank` (run by `npm run report:quiz` and by the tests) checks every question: unique id; the entry exists in the dictionary; supported difficulty and category; non-empty question and explanation; exactly four options with ids a to d; no duplicate option labels; exactly one correct option that exists; no wrong option sharing a meaningful word with the right one. Across the bank it reports identical question text and questions that differ only in punctuation. Result: 0 invalid and 0 duplicate records. Negative tests break each rule and confirm it is caught.

## 4. Choosing the questions for a quiz

`generateSession` (`core/sessionGenerator.ts`) runs once when a quiz starts, never during rendering:

1. take every bank question of the chosen difficulty (identified by question id);
2. if there are fewer than the chosen count (10, 20 or 30), **refuse**: the Start button is disabled with the exact reason; the count is never reduced and other difficulties are never mixed in;
3. shuffle with a **Fisher–Yates shuffle** over an injectable random source (crypto when available). `sort(() => Math.random() - 0.5)` is never used, and a test scans the quiz code to confirm it;
4. put questions not used recently before ones that were, so a restart is fresh;
5. take questions until the count is reached, first at most one per slang term (more variety), and only if that is impossible allow a second question about the same term;
6. shuffle the selection once more and store only the question **ids** in the session.

A question id is tracked in a set, so no id can be taken twice, and the result is checked (exact length, no repeats) before it is returned. Tests: 360 seeded sessions across every size and difficulty, the real random source, consecutive sessions, restarts, and a small pool; and `npm run report:quiz` generates 4,500 more with 0 repeats.

### Within one session

- Going back shows the same question and the same answer; changing an answer never changes the questions.
- Nothing is random while rendering (a test checks the components contain no random code).
- A page refresh restores the same session from `localStorage`, it does not generate a new one.

### Restart and recent questions

"Try Again" generates a fresh quiz with the same count and difficulty. The last 200 question ids per difficulty (`slangverse_quiz_recent_v1`) are kept, and unseen questions are preferred. Old ids fall off the list, so no question is ever excluded for good. If the pool is too small for a fresh set, only the necessary questions are reused, still without repeats inside the quiz.

## 5. Scoring

Done once, at submission, in `scoring.ts`:

- **correct**: the chosen option is the question's correct option; **incorrect**: an option was chosen and it is wrong; **unanswered**: nothing chosen, no point and not counted as wrong;
- **percentage** = correct ÷ total × 100 (one decimal), where total is the number of questions in this session; zero questions gives 0;
- grade: 90 % and above excellent, 70 % good, 50 % fair, below that poor, each with its own fixed message (never random);
- time taken is the number of seconds between start and submission.

`SUBMIT` in the reducer returns the same state when the quiz is already submitted, so a score cannot be calculated twice, and answers cannot change after submission. The result is stored with the session.

## 6. Screens

1. **Setup**: 10 / 20 / 30 questions, Easy / Medium / Hard with a short description each, the real number of available questions per difficulty, an estimated time (reading time of the actual questions plus a few seconds per answer), and Start Quiz. Nothing starts by itself.
2. **Quiz**: question number, progress bar, difficulty, category and type, the question, four options (real radio buttons, so arrow keys work), Previous / Next, a numbered navigator that shows which questions are answered, and Submit Quiz. Submitting always asks for confirmation and says how many questions are unanswered, with a Review unanswered button.
3. **Results**: score, accuracy, correct / incorrect / unanswered, difficulty, time, a grade message, Review Answers, Try Again, New Quiz, Back to Quiz Home.
4. **Review**: every question with the learner's answer, the correct answer and the explanation.

## 7. Saved data

| Key | Content |
|---|---|
| `slangverse_quiz_session_v1` | the current session: question ids, answers, position, status and the result once submitted. No answer key |
| `slangverse_quiz_recent_v1` | recently used question ids per difficulty |

On load a saved session is accepted only if it fully matches the current bank (same bank version, every id present, right difficulty and length, no repeats, valid answers). Otherwise it is discarded and the learner is told why. A damaged or outdated session is never silently turned into a different quiz.
