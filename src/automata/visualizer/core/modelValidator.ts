/**
 * Validates a DFA model against the formal definition M = (Q, Σ, δ, q0, F). Never throws: each check is isolated,
 * and a damaged structure becomes a failed check.
 *
 * Checks: unique state ids; exactly one initial state; valid accepting states; a non-empty alphabet without
 * duplicates; every transition uses a known state and a symbol of Σ; δ is deterministic (no (state, symbol) twice);
 * δ is complete (every (state, symbol) defined); the dead state, if any, is non-accepting, loops to itself on every
 * symbol and cannot reach an accepting state; every state is reachable from q0.
 */
import type { DfaModel, ModelValidationReport, ValidationCheck } from "../types.ts";

export function validateModel(model: DfaModel): ModelValidationReport {
  const checks: ValidationCheck[] = [];
  const issues: string[] = [];

  const run = (name: string, body: () => string[]) => {
    try {
      const problems = body();
      checks.push({ name, passed: problems.length === 0, detail: problems.length === 0 ? "ok" : `${problems.length} problem(s)` });
      issues.push(...problems.slice(0, 20).map((p) => `${name}: ${p}`));
    } catch (error) {
      const message = `check crashed: ${error instanceof Error ? error.message : String(error)}`;
      checks.push({ name, passed: false, detail: message });
      issues.push(`${name}: ${message}`);
    }
  };

  const states = Array.isArray(model?.states) ? model.states : [];
  const alphabet = Array.isArray(model?.alphabet) ? model.alphabet : [];
  const transitions = Array.isArray(model?.transitions) ? model.transitions : [];
  const ids = new Set(states.map((s) => s.id));
  const symbols = new Set(alphabet);

  run("unique state ids", () => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const s of states) {
      if (typeof s.id !== "string" || s.id === "") out.push("a state has no id");
      else if (seen.has(s.id)) out.push(`duplicate state id ${s.id}`);
      seen.add(s.id);
    }
    if (states.length === 0) out.push("there are no states");
    return out;
  });

  run("exactly one initial state", () => {
    const flagged = states.filter((s) => s.isInitial).map((s) => s.id);
    const out: string[] = [];
    if (flagged.length !== 1) out.push(`${flagged.length} states are flagged initial`);
    if (!ids.has(model.initialStateId)) out.push(`initial state ${model.initialStateId} does not exist`);
    else if (flagged.length === 1 && flagged[0] !== model.initialStateId) out.push("the initial flag and initialStateId disagree");
    return out;
  });

  run("accepting states", () => {
    const out: string[] = [];
    for (const id of model.acceptingStateIds ?? []) if (!ids.has(id)) out.push(`accepting state ${id} does not exist`);
    const flagged = new Set(states.filter((s) => s.isAccepting).map((s) => s.id));
    const listed = new Set(model.acceptingStateIds ?? []);
    if (flagged.size !== listed.size || [...flagged].some((id) => !listed.has(id))) out.push("the accepting flags and acceptingStateIds disagree");
    return out;
  });

  run("alphabet", () => {
    const out: string[] = [];
    if (alphabet.length === 0) out.push("the alphabet is empty");
    if (symbols.size !== alphabet.length) out.push("the alphabet has duplicate symbols");
    if (alphabet.some((a) => typeof a !== "string" || a === "")) out.push("the alphabet has an empty symbol");
    return out;
  });

  run("valid transitions", () => {
    const out: string[] = [];
    for (const t of transitions) {
      if (!ids.has(t.from)) out.push(`transition from unknown state ${t.from}`);
      if (!ids.has(t.to)) out.push(`transition to unknown state ${t.to}`);
      if (!symbols.has(t.symbol)) out.push(`transition on ${JSON.stringify(t.symbol)}, which is not in Σ`);
    }
    return out;
  });

  run("deterministic", () => {
    const seen = new Map<string, string>();
    const out: string[] = [];
    for (const t of transitions) {
      const key = `${t.from}\u0000${t.symbol}`;
      const previous = seen.get(key);
      if (previous !== undefined) out.push(previous === t.to ? `δ(${t.from}, ${t.symbol}) is listed twice` : `δ(${t.from}, ${t.symbol}) has two destinations: ${previous} and ${t.to}`);
      else seen.set(key, t.to);
    }
    return out;
  });

  run("complete", () => {
    const have = new Set(transitions.map((t) => `${t.from}\u0000${t.symbol}`));
    const out: string[] = [];
    for (const s of states) for (const a of alphabet) if (!have.has(`${s.id}\u0000${a}`)) out.push(`δ(${s.id}, ${a}) is not defined`);
    return out;
  });

  run("dead state", () => {
    const flagged = states.filter((s) => s.isDead).map((s) => s.id);
    const out: string[] = [];
    if (model.deadStateId === null) {
      if (flagged.length > 0) out.push("a state is flagged dead but deadStateId is null");
      return out;
    }
    if (flagged.length !== 1 || flagged[0] !== model.deadStateId) out.push("the dead flag and deadStateId disagree");
    const dead = states.find((s) => s.id === model.deadStateId);
    if (!dead) return [...out, `dead state ${model.deadStateId} does not exist`];
    if (dead.isAccepting) out.push("the dead state is accepting");
    if (dead.isInitial) out.push("the dead state is the initial state");
    for (const a of alphabet) {
      const t = transitions.find((x) => x.from === dead.id && x.symbol === a);
      if (!t || t.to !== dead.id) out.push(`δ(${dead.id}, ${a}) does not return to the dead state`);
    }
    // A trap state cannot reach F: nothing reachable from it is accepting.
    const accepting = new Set(model.acceptingStateIds);
    const seen = new Set<string>([dead.id]);
    const queue = [dead.id];
    while (queue.length) {
      const id = queue.shift()!;
      for (const t of transitions) if (t.from === id && !seen.has(t.to)) (seen.add(t.to), queue.push(t.to));
    }
    if ([...seen].some((id) => accepting.has(id))) out.push("an accepting state is reachable from the dead state");
    return out;
  });

  run("all states reachable", () => {
    const seen = new Set<string>([model.initialStateId]);
    const queue = [model.initialStateId];
    while (queue.length) {
      const id = queue.shift()!;
      for (const t of transitions) if (t.from === id && !seen.has(t.to)) (seen.add(t.to), queue.push(t.to));
    }
    return states.filter((s) => !seen.has(s.id)).map((s) => `${s.id} cannot be reached from the initial state`);
  });

  return { valid: checks.every((c) => c.passed), checks, issues };
}
