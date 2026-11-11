import { describe, expect, it } from "vitest";
import { buildExactCharacterModel, buildExactTokenModel, buildExpressionModels, buildScannerModel, createTransitionIndex } from "./modelBuilder";
import { runModel, runModelOnText, tokenizeInput } from "./executionEngine";
import { currentStateId, initialPlayback, isComplete, playbackReducer, revealedSteps, type PlaybackAction } from "./playback";
import { DEAD_STATE_ID, OTHER_SYMBOL, type DfaModel, type PlaybackState } from "../types";
import { createDictionary } from "../../../services/slang/slangRepository";
import { realFiles, realVerification } from "../../../test/fixtures";

const dictionary = createDictionary(realFiles, realVerification);
const expression = (id: string) => {
  const e = dictionary.byId.get(id)!;
  return { id: e.id, term: e.term, meaning: e.meaning };
};
const noCap = buildExactTokenModel(expression("no-cap"));
const scanner = buildScannerModel(expression("no-cap"));
const run = (model: DfaModel, text: string) => runModelOnText(model, text);

describe("the exact “no cap” DFA: the brief's table", () => {
  it.each([
    ["no cap", "ACCEPTED", "q2"],
    ["no", "REJECTED", "q1"],
    ["cap", "REJECTED", DEAD_STATE_ID],
    ["no no", "REJECTED", DEAD_STATE_ID],
    ["cap no", "REJECTED", DEAD_STATE_ID],
    ["no cap no", "REJECTED", DEAD_STATE_ID],
  ] as const)("%s → %s (ends in %s)", (input, status, final) => {
    const r = run(noCap, input);
    expect(r.status).toBe(status);
    expect(r.finalStateId).toBe(final);
    expect(r.finalAccepting).toBe(status === "ACCEPTED");
  });

  it("handles case and punctuation through Phase 03 tokens", () => {
    expect(run(noCap, "No Cap!").status).toBe("ACCEPTED");
    expect(run(noCap, "  no,   cap  ").status).toBe("ACCEPTED");
  });

  it("empty input is not executed", () => {
    for (const text of ["", "   ", "!!!"]) {
      const r = run(noCap, text);
      expect(r.status).toBe("EMPTY_INPUT");
      expect(r.steps).toHaveLength(1); // only the start
      expect(r.summary).toMatch(/no input/i);
    }
  });

  it("an input symbol outside Σ is reported as invalid, not ignored and not sent to the dead state", () => {
    const r = run(noCap, "no hello cap");
    expect(r.status).toBe("INVALID_INPUT");
    expect(r.invalid).toMatchObject({ index: 1, symbol: "hello" });
    expect(r.invalid!.message).toMatch(/not in Σ/);
    expect(r.steps.map((s) => s.to)).toEqual(["q0", "q1"]); // stopped before consuming it
    expect(r.deadAtStep).toBeUndefined();
  });

  it("keeps the machine in the dead state once it is there, and says so", () => {
    const r = run(noCap, "cap no cap no cap");
    expect(r.steps.map((s) => s.to)).toEqual(["q0", DEAD_STATE_ID, DEAD_STATE_ID, DEAD_STATE_ID, DEAD_STATE_ID, DEAD_STATE_ID]);
    expect(r.deadAtStep).toBe(1);
    expect(r.steps.slice(2).every((s) => s.isSelfLoop && s.toIsDead)).toBe(true);
    expect(r.summary).toMatch(/dead state at step 1/);
    expect(r.steps[2]!.explanation).toMatch(/already in the dead state/);
  });

  it("an input that ends in a normal non-accepting state is rejected without touching the dead state", () => {
    const r = run(noCap, "no");
    expect(r.status).toBe("REJECTED");
    expect(r.deadAtStep).toBeUndefined();
    expect(r.summary).toMatch(/incomplete/);
  });
});

describe("every supported DFA: accepted and rejected inputs of several lengths", () => {
  const ids = ["rizz", "sus", "no-cap", "lowkey", "delulu", "let-him-cook", "main-character-energy"];
  it.each(ids)("%s: exact models", (id) => {
    const models = buildExpressionModels(expression(id));
    for (const model of [models.exactToken, models.exactCharacter].filter((m): m is DfaModel => m !== null)) {
      const join = (parts: string[]) => (model.level === "token" ? parts.join(" ") : parts.join("")).replaceAll("␣", " ");
      const whole = join(model.pattern);
      expect(run(model, whole).status, `${model.id} accepts ${whole}`).toBe("ACCEPTED");
      expect(run(model, whole).steps).toHaveLength(model.pattern.length + 1);
      if (model.pattern.length > 1) expect(run(model, join(model.pattern.slice(0, -1))).status).toBe("REJECTED"); // a prefix
      expect(run(model, `${whole}${model.level === "token" ? " " : ""}${model.pattern[0]!.replaceAll("␣", " ")}`).status).toBe("REJECTED"); // one extra
      expect(run(model, model.level === "token" ? "zzzz" : "#").status).toBe("INVALID_INPUT");
      expect(run(model, "").status).toBe("EMPTY_INPUT");
    }
  });

  it.each(ids)("%s: the scanner finds the expression anywhere in a sentence and nowhere else", (id) => {
    const model = buildScannerModel(expression(id));
    const term = expression(id).term;
    expect(run(model, term).status).toBe("ACCEPTED");
    expect(run(model, `lol ${term} lol`).status).toBe("ACCEPTED");
    expect(run(model, `${term} ${term}`).acceptingSteps).toHaveLength(2);
    expect(run(model, "nothing to see here").status).toBe("REJECTED");
    expect(run(model, "nothing to see here").steps.every((s) => s.kind === "START" || s.to === "q0")).toBe(true);
  });

  it("the scanner reads unknown words as ⊥ and says so", () => {
    const r = run(scanner, "yo no cap");
    expect(r.steps.map((s) => s.to)).toEqual(["q0", "q0", "q1", "q2"]);
    expect(r.steps[1]).toMatchObject({ symbol: OTHER_SYMBOL, typedAs: "yo" });
    expect(r.steps[1]!.explanation).toMatch(/read as ⊥/);
    expect(r.acceptingSteps).toEqual([3]);
    expect(r.summary).toMatch(/Match found/);
  });

  it("the scanner's failure link restarts the phrase: no no cap", () => {
    const r = run(scanner, "no no cap");
    expect(r.steps.map((s) => s.to)).toEqual(["q0", "q1", "q1", "q2"]);
    expect(r.steps[2]!.via).toBe("FAILURE");
    expect(r.status).toBe("ACCEPTED");
  });
});

describe("character-level execution", () => {
  const rizz = buildExactCharacterModel(expression("rizz"));
  it("spells the word", () => {
    expect(run(rizz, "rizz").status).toBe("ACCEPTED");
    expect(run(rizz, "RIZZ").status).toBe("ACCEPTED");
    expect(run(rizz, "riz").status).toBe("REJECTED");
    expect(run(rizz, "rizzz").status).toBe("REJECTED");
    expect(run(rizz, "rzzi").status).toBe("REJECTED");
    expect(run(rizz, "ris").status).toBe("INVALID_INPUT"); // s is not in Σ = {r, i, z}
  });
  it("tokenises letters, with a space as ␣", () => {
    expect(tokenizeInput({ level: "character" }, " Ab  c ").symbols).toEqual(["a", "b", "␣", "c"]);
    expect(tokenizeInput({ level: "token" }, "No, cap!").symbols).toEqual(["no", "cap"]);
    expect(tokenizeInput({ level: "token" }, 5 as unknown as string).symbols).toEqual([]);
  });
});

describe("trace correctness", () => {
  const inputs = ["no cap", "no", "cap no cap", "no no cap cap", "yo no cap bro no"];
  const models = [noCap, scanner];

  it("every step uses the real transition, chains from the previous destination and starts at q0", () => {
    for (const model of models) {
      const index = createTransitionIndex(model);
      for (const text of inputs) {
        const r = run(model, text);
        if (r.status === "INVALID_INPUT" || r.status === "EMPTY_INPUT") continue;
        expect(r.steps[0]).toMatchObject({ step: 0, kind: "START", from: null, to: model.initialStateId });
        r.steps.slice(1).forEach((s, i) => {
          const previous = r.steps[i]!;
          expect(s.step).toBe(i + 1); // no step skipped
          expect(s.from, `${model.id} ${text} step ${s.step}`).toBe(previous.to);
          const t = index.get(s.from!, s.symbol!)!;
          expect(s.to).toBe(t.to);
          expect(s.via).toBe(t.via);
          expect(s.toIsAccepting).toBe(model.acceptingStateIds.includes(s.to));
          expect(s.toIsDead).toBe(s.to === model.deadStateId);
          expect(s.isSelfLoop).toBe(s.from === s.to);
          expect(s.explanation.length).toBeGreaterThan(10);
        });
        expect(r.finalStateId).toBe(r.steps.at(-1)!.to);
        expect(r.finalAccepting).toBe(model.acceptingStateIds.includes(r.finalStateId));
        expect(r.steps).toHaveLength(r.symbols.length + 1);
      }
    }
  });

  it("is deterministic: replay gives the same trace", () => {
    for (const text of inputs) expect(JSON.stringify(run(noCap, text))).toBe(JSON.stringify(run(noCap, text)));
  });

  it("the final status depends only on membership in F (exact models)", () => {
    for (const text of inputs) {
      const r = run(noCap, text);
      if (r.status === "INVALID_INPUT") continue;
      expect(r.status === "ACCEPTED").toBe(noCap.acceptingStateIds.includes(r.finalStateId));
    }
  });

  it("does not modify the model it runs", () => {
    const before = JSON.stringify(noCap);
    run(noCap, "no cap no");
    expect(JSON.stringify(noCap)).toBe(before);
  });

  it("runModel and runModelOnText agree", () => {
    expect(runModel(noCap, ["no", "cap"])).toEqual(run(noCap, "no cap"));
  });
});

describe("playback reducer: Run, Step, Pause, Resume, Reset, Replay", () => {
  const apply = (state: PlaybackState, ...actions: PlaybackAction[]) => actions.reduce(playbackReducer, state);
  const typed = (text: string) => apply(initialPlayback, { type: "SET_INPUT", input: text });

  it("Step reveals exactly one transition at a time and finishes with the same result as Run", () => {
    const text = "cap no cap";
    let stepped = typed(text);
    const seen: string[] = [];
    for (let i = 0; i < 20 && stepped.status !== "done"; i++) {
      stepped = playbackReducer(stepped, { type: "STEP", model: noCap });
      seen.push(currentStateId(noCap, stepped));
    }
    expect(stepped.status).toBe("done");
    expect(seen).toEqual([DEAD_STATE_ID, DEAD_STATE_ID, DEAD_STATE_ID]); // one transition per Step: cap, no, cap

    let ran = apply(typed(text), { type: "RUN", model: noCap });
    expect(ran.status).toBe("running");
    while (ran.status === "running") ran = playbackReducer(ran, { type: "TICK" });
    expect(ran.status).toBe("done");
    expect(ran.result).toEqual(stepped.result);
    expect(revealedSteps(ran)).toEqual(revealedSteps(stepped));
  });

  it("Run → Pause → Resume continues from the same step without losing progress", () => {
    let s = apply(typed("no cap"), { type: "RUN", model: noCap }, { type: "TICK" });
    expect(s.revealed).toBe(2);
    s = playbackReducer(s, { type: "PAUSE" });
    expect(s.status).toBe("paused");
    expect(playbackReducer(s, { type: "TICK" })).toBe(s); // a stale timer does nothing while paused
    s = playbackReducer(s, { type: "RESUME" });
    expect(s.status).toBe("running");
    s = playbackReducer(s, { type: "TICK" });
    expect(s.status).toBe("done");
    expect(s.revealed).toBe(3);
    expect(isComplete(s)).toBe(true);
    expect(currentStateId(noCap, s)).toBe("q2");
  });

  it("Run → Reset returns to q0 and clears trace, result and highlights", () => {
    let s = apply(typed("no cap"), { type: "RUN", model: noCap }, { type: "TICK" }, { type: "RESET" });
    expect(s).toMatchObject({ status: "idle", result: null, revealed: 0, input: "no cap" });
    expect(revealedSteps(s)).toEqual([]);
    expect(currentStateId(noCap, s)).toBe("q0");
    s = playbackReducer(s, { type: "TICK" });
    expect(s.revealed).toBe(0); // a stale timer after Reset changes nothing
  });

  it("Step → Step → Reset", () => {
    const s = apply(typed("no cap"), { type: "STEP", model: noCap }, { type: "STEP", model: noCap }, { type: "RESET" });
    expect(s.status).toBe("idle");
    expect(s.revealed).toBe(0);
  });

  it("Replay after completion restarts from q0 and produces the same trace", () => {
    let first = apply(typed("no cap"), { type: "RUN", model: noCap });
    while (first.status === "running") first = playbackReducer(first, { type: "TICK" });
    const again = playbackReducer(first, { type: "REPLAY", model: noCap });
    expect(again.status).toBe("running");
    expect(again.revealed).toBe(1);
    expect(again.result).toEqual(first.result);
  });

  it("Run after completion starts over instead of staying finished", () => {
    let done = apply(typed("no cap"), { type: "RUN", model: noCap });
    while (done.status === "running") done = playbackReducer(done, { type: "TICK" });
    expect(playbackReducer(done, { type: "RUN", model: noCap })).toMatchObject({ status: "running", revealed: 1 });
  });

  it("empty input is never executed", () => {
    for (const action of [{ type: "RUN", model: noCap }, { type: "STEP", model: noCap }, { type: "REPLAY", model: noCap }] as PlaybackAction[]) {
      const s = apply(typed("   "), action);
      expect(s.status).toBe("idle");
      expect(s.result?.status).toBe("EMPTY_INPUT");
      expect(s.revealed).toBe(0);
    }
  });

  it("an invalid symbol finishes immediately with the explanation", () => {
    const s = apply(typed("hello"), { type: "RUN", model: noCap });
    expect(s.status).toBe("done");
    expect(s.result?.invalid?.symbol).toBe("hello");
  });

  it("editing the input invalidates the old run; speed changes never reorder or skip steps", () => {
    let s = apply(typed("no cap"), { type: "RUN", model: noCap }, { type: "TICK" });
    s = playbackReducer(s, { type: "SET_SPEED", speed: "fast" });
    expect(s.revealed).toBe(2);
    expect(s.status).toBe("running");
    s = playbackReducer(s, { type: "SET_INPUT", input: "no" });
    expect(s).toMatchObject({ status: "idle", result: null, revealed: 0 });
  });

  it("Clear empties the input and the run", () => {
    const s = apply(typed("no cap"), { type: "RUN", model: noCap }, { type: "CLEAR" });
    expect(s).toMatchObject({ input: "", status: "idle", result: null });
  });

  it("Step does not run past the end", () => {
    let s = apply(typed("no"), { type: "STEP", model: noCap }, { type: "STEP", model: noCap }, { type: "STEP", model: noCap });
    expect(s.revealed).toBe(2);
    expect(s.status).toBe("done");
    s = playbackReducer(s, { type: "STEP", model: noCap });
    expect(s.revealed).toBe(2);
  });
});
