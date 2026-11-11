import { describe, expect, it } from "vitest";
import { buildExactCharacterModel, buildExactTokenModel, buildExpressionModels, buildScannerModel, createTransitionIndex, expressionCharacters } from "./modelBuilder";
import { validateModel } from "./modelValidator";
import { buildSlangDFA, executeSlangDFA } from "../../dfa";
import { buildDenseTable } from "../../dfa/core/transitionResolver";
import { preprocessText } from "../../../preprocessing";
import { createDictionary } from "../../../services/slang/slangRepository";
import { realFiles, realVerification } from "../../../test/fixtures";
import { DEAD_STATE_ID, OTHER_SYMBOL, type DfaModel } from "../types";

const dictionary = createDictionary(realFiles, realVerification);
const IDS = ["rizz", "sus", "no-cap", "lowkey", "delulu", "let-him-cook", "main-character-energy"];
const expression = (id: string) => {
  const e = dictionary.byId.get(id)!;
  return { id: e.id, term: e.term, meaning: e.meaning };
};
const allModels = () =>
  IDS.flatMap((id) => {
    const m = buildExpressionModels(expression(id));
    return [m.scanner, m.exactToken, ...(m.exactCharacter ? [m.exactCharacter] : [])];
  });
const noCap = { id: "no-cap", term: "no cap", meaning: "No lie" };

describe("every supported expression exists in the real dictionary", () => {
  it.each(IDS)("%s", (id) => {
    expect(dictionary.byId.has(id)).toBe(true);
  });
});

describe("model validation: formal DFA properties", () => {
  it("every generated model is a valid, complete, deterministic DFA", () => {
    const models = allModels();
    expect(models.length).toBe(18);
    for (const model of models) {
      const report = validateModel(model);
      expect(report.issues, model.id).toEqual([]);
      expect(report.valid, model.id).toBe(true);
      expect(model.transitions.length, model.id).toBe(model.states.length * model.alphabet.length);
    }
  });

  it("has exactly one initial state, unique ids and explicit accepting states", () => {
    for (const model of allModels()) {
      expect(model.states.filter((s) => s.isInitial)).toHaveLength(1);
      expect(new Set(model.states.map((s) => s.id)).size).toBe(model.states.length);
      expect(model.acceptingStateIds.length).toBeGreaterThan(0);
      for (const id of model.acceptingStateIds) expect(model.states.find((s) => s.id === id)?.isAccepting).toBe(true);
    }
  });

  it("every state-symbol pair has exactly one destination that exists", () => {
    for (const model of allModels()) {
      const index = createTransitionIndex(model);
      const ids = new Set(model.states.map((s) => s.id));
      for (const s of model.states) {
        for (const a of model.alphabet) {
          const t = index.get(s.id, a);
          expect(t, `${model.id} δ(${s.id}, ${a})`).toBeDefined();
          expect(ids.has(t!.to)).toBe(true);
          expect(model.transitions.filter((x) => x.from === s.id && x.symbol === a)).toHaveLength(1);
        }
      }
    }
  });

  it("the dead state is a non-accepting trap that loops on every symbol and reaches nothing else", () => {
    for (const model of allModels().filter((m) => m.kind === "exact")) {
      expect(model.deadStateId).toBe(DEAD_STATE_ID);
      const dead = model.states.find((s) => s.isDead)!;
      expect(dead.label).toBe("DEAD");
      expect(dead.isAccepting).toBe(false);
      for (const a of model.alphabet) expect(model.transitions.find((t) => t.from === DEAD_STATE_ID && t.symbol === a)!.to).toBe(DEAD_STATE_ID);
      expect(model.acceptingStateIds).not.toContain(DEAD_STATE_ID);
    }
  });

  it("the scanner has no dead state: it falls back instead of dying", () => {
    for (const model of allModels().filter((m) => m.kind === "scanner")) {
      expect(model.deadStateId).toBeNull();
      expect(model.states.some((s) => s.isDead)).toBe(false);
      expect(model.alphabet.at(-1)).toBe(OTHER_SYMBOL);
    }
  });

  it("an ordinary non-accepting state is not called dead", () => {
    const model = buildExactTokenModel(noCap);
    const q1 = model.states.find((s) => s.id === "q1")!;
    expect(q1.isDead).toBe(false);
    expect(q1.isAccepting).toBe(false);
  });

  describe("negative tests: the validator rejects broken DFAs", () => {
    const fresh = (): DfaModel => structuredClone(buildExactTokenModel(noCap));
    const failed = (model: DfaModel) => validateModel(model).checks.filter((c) => !c.passed).map((c) => c.name);

    it("duplicate state ids", () => {
      const m = fresh();
      m.states.push({ ...m.states[1]! });
      expect(failed(m)).toContain("unique state ids");
    });
    it("no initial state / two initial states", () => {
      const none = fresh();
      none.states.forEach((s) => (s.isInitial = false));
      expect(failed(none)).toContain("exactly one initial state");
      const two = fresh();
      two.states[1]!.isInitial = true;
      expect(failed(two)).toContain("exactly one initial state");
    });
    it("an accepting state that does not exist", () => {
      const m = fresh();
      m.acceptingStateIds.push("q99");
      expect(failed(m)).toContain("accepting states");
    });
    it("a transition to a missing state or on an unknown symbol", () => {
      const missing = fresh();
      missing.transitions[0]!.to = "q99";
      expect(failed(missing)).toContain("valid transitions");
      const unknown = fresh();
      unknown.transitions[0]!.symbol = "zzz";
      expect(failed(unknown)).toContain("valid transitions");
    });
    it("a missing transition (incomplete δ)", () => {
      const m = fresh();
      m.transitions.pop();
      expect(failed(m)).toContain("complete");
    });
    it("two destinations for one (state, symbol) (non-deterministic)", () => {
      const m = fresh();
      m.transitions.push({ ...m.transitions[0]!, to: "q2" });
      expect(failed(m)).toContain("deterministic");
    });
    it("an accepting dead state, or a dead state that can leave", () => {
      const accepting = fresh();
      accepting.states.find((s) => s.isDead)!.isAccepting = true;
      accepting.acceptingStateIds.push(DEAD_STATE_ID);
      expect(failed(accepting)).toContain("dead state");
      const leaky = fresh();
      leaky.transitions.find((t) => t.from === DEAD_STATE_ID)!.to = "q0";
      expect(failed(leaky)).toContain("dead state");
    });
    it("an unreachable state", () => {
      const m = fresh();
      m.states.push({ id: "q9", label: "q9", depth: 0, isInitial: false, isAccepting: false, isDead: false });
      m.transitions.push(...m.alphabet.map((a) => ({ from: "q9", symbol: a, to: "q9", via: "DIRECT" as const })));
      expect(failed(m)).toContain("all states reachable");
    });
    it("never throws on garbage", () => {
      for (const broken of [null, undefined, {}, { states: null }, { states: [{}], alphabet: [1], transitions: [null] }]) {
        expect(() => validateModel(broken as never)).not.toThrow();
        expect(validateModel(broken as never).valid).toBe(false);
      }
    });
  });
});

describe("the exact-sequence DFA for “no cap”", () => {
  const model = buildExactTokenModel(noCap);
  const table = (m: DfaModel) => m.transitions.map((t) => `${t.from} ${t.symbol} ${t.to}`).sort();

  it("matches the brief's transition table exactly", () => {
    expect(model.alphabet).toEqual(["no", "cap"]);
    expect(model.states.map((s) => [s.id, s.isInitial, s.isAccepting, s.isDead])).toEqual([
      ["q0", true, false, false],
      ["q1", false, false, false],
      ["q2", false, true, false],
      [DEAD_STATE_ID, false, false, true],
    ]);
    expect(table(model)).toEqual(
      [
        "q0 no q1",
        "q0 cap qdead",
        "q1 cap q2",
        "q1 no qdead",
        "q2 no qdead",
        "q2 cap qdead",
        "qdead no qdead",
        "qdead cap qdead",
      ].sort(),
    );
  });

  it("is generated from the real Phase 04 trie edges", () => {
    const automaton = buildSlangDFA([{ id: "no-cap", term: "no cap", alternativeSpellings: [], abbreviations: [] }]);
    const chain = model.states.filter((s) => !s.isDead).map((s) => s.id);
    expect(chain).toEqual(automaton.states.map((s) => s.id));
    for (const t of model.transitions.filter((x) => x.via === "DIRECT")) {
      const from = automaton.states.find((s) => s.id === t.from)!;
      const to = automaton.states.find((s) => s.id === t.to)!;
      expect(from.transitions?.get(automaton.alphabet.get(t.symbol)!)).toBe(to.index);
    }
  });
});

describe("the exact character-level DFA", () => {
  it("spells the word with one state per letter and a repeated letter handled by position", () => {
    const rizz = buildExactCharacterModel(expression("rizz"));
    expect(rizz.level).toBe("character");
    expect(rizz.alphabet).toEqual(["r", "i", "z"]);
    expect(rizz.states.map((s) => s.id)).toEqual(["q0", "q1", "q2", "q3", "q4", DEAD_STATE_ID]);
    expect(rizz.acceptingStateIds).toEqual(["q4"]);
    const index = createTransitionIndex(rizz);
    expect(index.get("q2", "z")!.to).toBe("q3");
    expect(index.get("q3", "z")!.to).toBe("q4");
    expect(index.get("q3", "i")!.to).toBe(DEAD_STATE_ID);
  });

  it("is only offered for single short words", () => {
    expect(buildExpressionModels(expression("no-cap")).exactCharacter).toBeNull();
    expect(buildExpressionModels(expression("no-cap")).characterUnavailableReason).toMatch(/single words/);
    expect(buildExpressionModels(expression("lowkey")).exactCharacter).not.toBeNull();
    expect(expressionCharacters(["no", "cap"])).toEqual(["n", "o", "␣", "c", "a", "p"]);
  });
});

describe("the scanner model IS the Phase 04 transition function", () => {
  it("copies δ for every state and symbol, equal to the independent dense table", () => {
    for (const id of IDS) {
      const model = buildScannerModel(expression(id));
      const automaton = buildSlangDFA([{ id, term: expression(id).term, alternativeSpellings: [], abbreviations: [] }]);
      const dense = buildDenseTable(automaton);
      expect(model.states).toHaveLength(automaton.states.length);
      for (const s of automaton.states) {
        automaton.alphabetTokens.forEach((token, a) => {
          expect(createTransitionIndex(model).get(s.id, token)!.to, `${id} ${s.id} ${token}`).toBe(automaton.states[dense.get(s.index, a)]!.id);
        });
        expect(createTransitionIndex(model).get(s.id, OTHER_SYMBOL)!.to).toBe("q0");
      }
    }
  });

  it("accepting states are the Phase 04 accepting states", () => {
    const model = buildScannerModel(noCap);
    const automaton = buildSlangDFA([{ id: "no-cap", term: "no cap", alternativeSpellings: [], abbreviations: [] }]);
    expect(model.acceptingStateIds).toEqual(automaton.states.filter((s) => s.accepting).map((s) => s.id));
  });

  it("the no cap scanner has the expected failure-link transitions", () => {
    const model = buildScannerModel(noCap);
    const t = createTransitionIndex(model);
    expect(t.get("q1", "no")).toMatchObject({ to: "q1", via: "FAILURE" }); // a second "no" restarts the phrase
    expect(t.get("q2", "no")).toMatchObject({ to: "q1", via: "FAILURE" });
    expect(t.get("q0", "cap")).toMatchObject({ to: "q0", via: "ROOT_FALLBACK" });
    expect(t.get("q0", "no")).toMatchObject({ to: "q1", via: "DIRECT" });
  });

  it("agrees with executeDFA on random sentences: the same states are visited", async () => {
    const { runModel, tokenizeInput } = await import("./executionEngine");
    const model = buildScannerModel(noCap);
    const automaton = buildSlangDFA([{ id: "no-cap", term: "no cap", alternativeSpellings: [], abbreviations: [] }]);
    const words = ["no", "cap", "no", "cap", "yo", "bro", "Cap", "NO", "no cap", "fire"];
    let seed = 11;
    const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (let i = 0; i < 300; i++) {
      const text = Array.from({ length: 1 + Math.floor(rand() * 9) }, () => words[Math.floor(rand() * words.length)]!).join(" ");
      const real = executeSlangDFA(preprocessText(text), automaton, { trace: true });
      const mine = runModel(model, tokenizeInput(model, text).symbols);
      expect(mine.steps.slice(1).map((s) => s.to), text).toEqual(real.trace.map((s) => s.nextStateId));
      expect(mine.acceptingSteps.length > 0, text).toBe(real.totalMatches > 0 || real.candidateMatches > 0);
    }
  });
});
