/**
 * Automaton validation. Returns structured results; nothing is silently ignored.
 *
 * Structural checks always run. Checks that compare the automaton with the dictionary run when `entries` is given.
 * The strongest check (9) is differential: for every registered pattern, the automaton must report EXACTLY the
 * occurrences that a plain lookup of all registered token sequences finds: nothing missing, nothing invented.
 */
import { normalizeDictionaryTerm } from "../../../preprocessing/core/textTokenizer.ts";
import type { BuildOptions, DfaDictionaryEntry, DfaState, SlangAutomaton } from "../types.ts";
import { extractPatterns } from "../utils/patternExtractor.ts";
import { findHits } from "./dfaExecutor.ts";
import { buildDenseTable, nextState } from "./transitionResolver.ts";
import { pathTokens } from "./trieBuilder.ts";

export interface ValidationIssue {
  check: string;
  message: string;
  stateId?: string;
}

export interface ValidationCheck {
  name: string;
  passed: boolean;
  /** True when the check could not run (for example it needs dictionary entries that were not supplied). */
  skipped: boolean;
  detail?: string;
}

export interface DFAValidationReport {
  valid: boolean;
  errors: ValidationIssue[];
  checks: ValidationCheck[];
}

export interface ValidateOptions {
  /** The dictionary entries the automaton was built from. Enables checks 7 (valid references) and 9–10. */
  entries?: readonly DfaDictionaryEntry[];
  /** Must match the options used to build the automaton. */
  buildOptions?: BuildOptions;
  /** Largest |Q|×|Σ| for which the full transition table is compared; larger automata are sampled. Default 1,000,000. */
  denseLimit?: number;
  /** Maximum number of states whose failure link is recomputed by brute force. Default 3,000 (evenly spaced). */
  failureSampleSize?: number;
}

const MAX_REPORTED = 50;

export function validateAutomaton(automaton: SlangAutomaton, options: ValidateOptions = {}): DFAValidationReport {
  const { states, alphabetTokens } = automaton;
  const errors: ValidationIssue[] = [];
  const checks: ValidationCheck[] = [];

  const run = (name: string, body: (fail: (message: string, stateId?: string) => void) => string | void, skip?: string) => {
    if (skip) {
      checks.push({ name, passed: true, skipped: true, detail: skip });
      return;
    }
    const before = errors.length;
    let reported = 0;
    const fail = (message: string, stateId?: string) => {
      if (reported++ < MAX_REPORTED) errors.push({ check: name, message, stateId });
    };
    let detail: string | void = undefined;
    try {
      detail = body(fail);
    } catch (error) {
      // A corrupted automaton must produce a report, never an exception.
      fail(`Check could not complete on this automaton: ${error instanceof Error ? error.message : String(error)}`);
    }
    checks.push({ name, passed: errors.length === before && reported === 0, skipped: false, detail: detail || (reported > MAX_REPORTED ? `${reported} problems (first ${MAX_REPORTED} listed)` : undefined) });
  };

  // 1. Exactly one initial state.
  run("exactly one initial state", (fail) => {
    const root = states[0];
    if (!root || root.index !== 0 || root.depth !== 0 || root.parent !== -1) fail("State 0 is not a valid initial state.");
    for (const s of states) if (s.index !== 0 && (s.parent < 0 || s.depth === 0)) fail("A second state looks like an initial state.", s.id);
  });

  // 2. Unique state ids.
  run("unique state ids", (fail) => {
    const seen = new Set<string>();
    states.forEach((s, i) => {
      if (s.index !== i) fail(`State at position ${i} has index ${s.index}.`, s.id);
      if (s.id !== `q${i}`) fail(`State at position ${i} has id "${s.id}", expected "q${i}".`, s.id);
      if (seen.has(s.id)) fail("Duplicate state id.", s.id);
      seen.add(s.id);
    });
  });

  // 3. Every transition references a valid state, consistently with the trie structure.
  run("transitions reference valid states", (fail) => {
    let edges = 0;
    for (const s of states) {
      if (!s.transitions) continue;
      const targets = new Set<number>();
      for (const [tokenId, target] of s.transitions) {
        edges++;
        const t = states[target];
        if (!t) {
          fail(`Edge on token #${tokenId} points to missing state ${target}.`, s.id);
          continue;
        }
        if (tokenId < 0 || tokenId >= alphabetTokens.length) fail(`Edge uses unknown alphabet id ${tokenId}.`, s.id);
        if (t.parent !== s.index || t.viaToken !== tokenId || t.depth !== s.depth + 1) fail(`Edge to ${t.id} disagrees with that state's parent/depth/token.`, s.id);
        if (targets.has(target)) fail(`Two different tokens lead to the same state ${t.id}.`, s.id);
        targets.add(target);
      }
    }
    if (edges !== states.length - 1) fail(`Expected ${states.length - 1} edges for a trie of ${states.length} states, found ${edges}.`);
  });

  // 4. Failure links are valid, and each is the LONGEST proper suffix that is a pattern prefix.
  run("failure links are valid and longest-suffix", (fail) => {
    const sample = options.failureSampleSize ?? 3000;
    const step = Math.max(1, Math.floor(states.length / sample));
    for (const s of states) {
      if (s.failure < 0 || s.failure >= states.length) {
        fail(`Failure link points to missing state ${s.failure}.`, s.id);
        continue;
      }
      if (s.index === 0 ? s.failure !== 0 : states[s.failure]!.depth >= s.depth) fail("Failure link must go to a strictly shallower state (q0 fails to itself).", s.id);
    }
    for (let i = 1; i < states.length; i += step) {
      const s = states[i]!;
      const path = pathTokens(states, alphabetTokens, i);
      let expected = 0;
      for (let k = path.length - 1; k >= 1 && expected === 0; k--) expected = walk(states, alphabetTokens, automaton.alphabet, path.slice(path.length - k));
      if (s.failure !== expected) fail(`Failure link is ${states[s.failure]?.id}, but the longest proper suffix that is a pattern prefix is ${states[expected]!.id}.`, s.id);
    }
    return step > 1 ? `longest-suffix property recomputed for ${Math.ceil((states.length - 1) / step)} of ${states.length - 1} states (evenly spaced)` : undefined;
  });

  // 5. Every state is reachable from the initial state (no invalid state is reachable, none is orphaned).
  run("every state reachable from q0", (fail) => {
    const seen = new Uint8Array(states.length);
    const queue = [0];
    seen[0] = 1;
    for (let head = 0; head < queue.length; head++) for (const target of states[queue[head]!]!.transitions?.values() ?? []) if (target >= 0 && target < states.length && !seen[target]) (seen[target] = 1), queue.push(target);
    states.forEach((s, i) => seen[i] || fail("State is unreachable from q0.", s.id));
  });

  // Checks 6, 9 and 10 walk transitions and failure links, so they only make sense on a structurally valid automaton.
  const structureBroken = checks.some((c) => !c.passed && ["exactly one initial state", "unique state ids", "transitions reference valid states", "failure links are valid and longest-suffix", "every state reachable from q0"].includes(c.name));
  const brokenNote = "skipped: an earlier structural check failed";

  // 6. Transitions are deterministic and total: the resolver equals the independently built full table.
  run("transitions are deterministic and total", (fail) => {
    const width = alphabetTokens.length;
    const limit = options.denseLimit ?? 1_000_000;
    let compared = 0;
    if (states.length * width <= limit) {
      const dense = buildDenseTable(automaton);
      for (const s of states) {
        for (let a = 0; a < width; a++) {
          compared++;
          if (nextState(states, s.index, a) !== dense.get(s.index, a)) fail(`δ(${s.id}, "${alphabetTokens[a]}") differs from the full table.`, s.id);
        }
        if (nextState(states, s.index, -1) !== 0) fail("δ(q, ⊥) must be q0.", s.id);
      }
      return `compared all ${compared.toLocaleString("en-US")} (state, token) pairs`;
    }
    // Too large to materialise: compare a deterministic sample against the textbook recursion.
    const memo = new Map<number, number>();
    const delta = (state: number, a: number): number => {
      const key = state * width + a;
      const cached = memo.get(key);
      if (cached !== undefined) return cached;
      const explicit = states[state]!.transitions?.get(a);
      const value = explicit !== undefined ? explicit : state === 0 ? 0 : delta(states[state]!.failure, a);
      memo.set(key, value);
      return value;
    };
    const step = Math.max(1, Math.floor((states.length * width) / 50_000));
    for (let n = 0; n < states.length * width; n += step) {
      const state = Math.floor(n / width);
      const a = n % width;
      compared++;
      if (nextState(states, state, a) !== delta(state, a)) fail(`δ(${states[state]!.id}, "${alphabetTokens[a]}") differs from the textbook definition.`, states[state]!.id);
    }
    return `automaton too large for a full table; sampled ${compared.toLocaleString("en-US")} of ${(states.length * width).toLocaleString("en-US")} pairs`;
  }, structureBroken ? brokenNote : undefined);

  // 7. Accepting states have valid dictionary references, and the `accepting` flag is consistent.
  const entryIds = options.entries ? new Set(options.entries.map((e) => e.id)) : null;
  run("accepting states reference real dictionary entries", (fail) => {
    for (const s of states) {
      const chain = s.outputs.length > 0 || s.dictionaryLink >= 0;
      if (s.accepting !== chain) fail("`accepting` flag disagrees with the state's outputs and dictionary link.", s.id);
      if (s.dictionaryLink >= states.length) fail("Dictionary link points to a missing state.", s.id);
      if (s.dictionaryLink >= 0 && states[s.dictionaryLink]!.outputs.length === 0) fail("Dictionary link points to a state with no patterns.", s.id);
      for (const ref of s.outputs) {
        if (!ref.entryId) fail("Pattern reference has no entry id.", s.id);
        else if (entryIds && !entryIds.has(ref.entryId)) fail(`Pattern reference "${ref.entryId}" is not in the dictionary.`, s.id);
      }
    }
  }, undefined);
  if (!entryIds) checks[checks.length - 1]!.detail = "entry ids checked for presence only (no dictionary supplied)";

  // 8. Every pattern stored on a state really is the path to that state: no fabricated accepting states.
  run("accepting patterns equal their state's path", (fail) => {
    for (const s of states) {
      if (s.outputs.length === 0) continue;
      const path = pathTokens(states, alphabetTokens, s.index).join(" ");
      for (const ref of s.outputs) if (normalizeDictionaryTerm(ref.text).join(" ") !== path) fail(`Pattern "${ref.text}" is stored on a state whose path is "${path}".`, s.id);
    }
  });

  // 9 + 10. Differential check against the dictionary, and repeatability.
  const entries = options.entries;
  run(
    "registered patterns recognised exactly (no misses, no false accepts)",
    (fail) => {
      const { patterns } = extractPatterns(entries!, options.buildOptions);
      const registry = new Map<string, Set<string>>();
      let longest = 1;
      for (const p of patterns) {
        const key = p.tokens.join("\u0000");
        (registry.get(key) ?? registry.set(key, new Set()).get(key)!).add(p.entryId);
        if (p.tokens.length > longest) longest = p.tokens.length;
      }
      const UNKNOWN = "\u0001unknown-token\u0001";
      const expectedFor = (tokens: readonly string[]): string[] => {
        const out: string[] = [];
        for (let start = 0; start < tokens.length; start++) for (let len = 1; len <= longest && start + len <= tokens.length; len++) {
          const ids = registry.get(tokens.slice(start, start + len).join("\u0000"));
          if (ids) out.push(`${start}-${start + len - 1}:${[...ids].sort().join(",")}`);
        }
        return out.sort();
      };
      const actualFor = (tokens: readonly string[]): string[] =>
        findHits(automaton, tokens)
          .map((h) => `${h.startTokenIndex}-${h.endTokenIndex}:${states[h.stateIndex]!.outputs.map((o) => o.entryId).sort().join(",")}`)
          .sort();
      // Reverse direction: every pattern stored on a state must be registered for exactly that token sequence,
      // with exactly the same set of entries. An accepting state the dictionary does not justify is a false accept.
      for (const state of states) {
        if (state.outputs.length === 0) continue;
        const key = pathTokens(states, alphabetTokens, state.index).join(" ");
        const registered = registry.get(key);
        const stored = new Set(state.outputs.map((o) => o.entryId));
        if (!registered || registered.size !== stored.size || [...stored].some((id) => !registered.has(id))) {
          fail(`State accepts [${[...stored].join(", ")}] but the dictionary registers [${[...(registered ?? [])].join(", ")}] for this token sequence.`, state.id);
        }
      }
      let tested = 0;
      for (const p of patterns) {
        // The pattern alone, with an unknown token on each side, and doubled: each must report exactly what the registry predicts.
        for (const tokens of [p.tokens, [UNKNOWN, ...p.tokens, UNKNOWN], [...p.tokens, ...p.tokens]]) {
          tested++;
          const expected = expectedFor(tokens);
          const actual = actualFor(tokens);
          if (expected.join("|") !== actual.join("|")) {
            fail(`Pattern "${p.text}" (${p.entryId}): expected occurrences [${expected.join(" ")}] but the automaton reported [${actual.join(" ")}].`);
            break;
          }
        }
      }
      return `${patterns.length.toLocaleString("en-US")} patterns, ${tested.toLocaleString("en-US")} runs compared with a plain lookup`;
    },
    entries ? (structureBroken ? brokenNote : undefined) : "needs the dictionary entries",
  );
  run(
    "identical inputs give identical results",
    (fail) => {
      const { patterns } = extractPatterns(entries!, options.buildOptions);
      for (const p of patterns.slice(0, 500)) {
        const a = JSON.stringify(findHits(automaton, p.tokens));
        const b = JSON.stringify(findHits(automaton, p.tokens));
        if (a !== b) fail(`Pattern "${p.text}" produced different results on two runs.`);
      }
    },
    entries ? (structureBroken ? brokenNote : undefined) : "needs the dictionary entries",
  );

  return { valid: errors.length === 0, errors, checks };
}

/** State reached from q0 by following goto edges for `tokens`, or 0 if the path does not exist. */
function walk(states: readonly DfaState[], _alphabetTokens: readonly string[], alphabet: ReadonlyMap<string, number>, tokens: readonly string[]): number {
  let s = 0;
  for (const token of tokens) {
    const id = alphabet.get(token);
    const next = id === undefined ? undefined : states[s]!.transitions?.get(id);
    if (next === undefined) return 0;
    s = next;
  }
  return s;
}
