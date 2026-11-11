/**
 * The execution engine for visualizer models. It executes the model's own δ, one symbol at a time:
 *
 *   currentState = q0
 *   for each symbol: nextState = δ(currentState, symbol); record (from, symbol, to); currentState = nextState
 *   accepted  ⇔  currentState ∈ F
 *
 * For scanner models δ is the Phase 04 transition function (copied into the model by modelBuilder), so this loop
 * and `executeDFA` visit the same states; the tests compare them on random sentences. Nothing here animates anything:
 * the animation only reveals the steps this module already computed.
 */
import { preprocessText } from "../../../preprocessing/services/preprocessingService.ts";
import { OTHER_SYMBOL, SPACE_SYMBOL, type DfaModel, type ExecutionResult, type ExecutionStep, type InvalidSymbol } from "../types.ts";
import { createTransitionIndex, type TransitionIndex } from "./modelBuilder.ts";
import { describeTransition } from "../utils/explanations.ts";

export interface InputSymbols {
  /** The input split into symbols of the model's level. */
  symbols: string[];
}

/**
 * Splits typed text into symbols. Token-level models use the Phase 03 tokens (so case and punctuation are handled
 * exactly as in the translator). Character-level models use the NFC lowercase letters, with runs of whitespace as one ␣.
 */
export function tokenizeInput(model: Pick<DfaModel, "level">, text: string): InputSymbols {
  if (typeof text !== "string") return { symbols: [] };
  if (model.level === "token") return { symbols: preprocessText(text).tokens };
  const cleaned = text.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
  return { symbols: [...cleaned].map((c) => (c === " " ? SPACE_SYMBOL : c)) };
}

function startStep(model: DfaModel): ExecutionStep {
  const q0 = model.states.find((s) => s.id === model.initialStateId)!;
  return {
    step: 0,
    kind: "START",
    symbol: null,
    from: null,
    to: q0.id,
    toIsAccepting: q0.isAccepting,
    toIsDead: q0.isDead,
    isSelfLoop: false,
    explanation: `The automaton starts in ${q0.id}, the initial state, before reading any input.`,
  };
}

export type StepOutcome = { kind: "step"; step: ExecutionStep } | { kind: "invalid"; invalid: InvalidSymbol };

/**
 * One transition. A symbol outside Σ is mapped to ⊥ when the model has ⊥ (the scanner), and otherwise reported as
 * invalid: the DFA is not defined for it, so nothing is guessed.
 */
export function stepModel(model: DfaModel, index: TransitionIndex, current: string, typed: string, stepNumber: number, position: number): StepOutcome {
  let symbol = typed;
  let typedAs: string | undefined;
  if (!model.alphabet.includes(symbol)) {
    if (model.alphabet.includes(OTHER_SYMBOL)) {
      typedAs = typed;
      symbol = OTHER_SYMBOL;
    } else {
      return {
        kind: "invalid",
        invalid: {
          index: position,
          symbol: typed,
          message: `${JSON.stringify(typed)} is not in Σ = { ${model.alphabet.join(", ")} }. This DFA is only defined over Σ, so it has no transition for it. (The Phase 04 scanner would read it as ${OTHER_SYMBOL}.)`,
        },
      };
    }
  }
  const t = index.get(current, symbol);
  if (!t) {
    return { kind: "invalid", invalid: { index: position, symbol: typed, message: `δ(${current}, ${symbol}) is not defined, so the automaton is incomplete.` } };
  }
  const to = model.states.find((s) => s.id === t.to)!;
  const base = describeTransition(model, t);
  return {
    kind: "step",
    step: {
      step: stepNumber,
      kind: "TRANSITION",
      symbol,
      ...(typedAs !== undefined ? { typedAs } : {}),
      from: current,
      to: to.id,
      toIsAccepting: to.isAccepting,
      toIsDead: to.isDead,
      isSelfLoop: current === to.id,
      via: t.via,
      explanation: typedAs !== undefined ? `${JSON.stringify(typedAs)} is not in the alphabet, so it is read as ${OTHER_SYMBOL}. ${base}` : base,
    },
  };
}

/** Runs the whole input and returns every step. Pure and deterministic. */
export function runModel(model: DfaModel, symbols: readonly string[]): ExecutionResult {
  const index = createTransitionIndex(model);
  const steps: ExecutionStep[] = [startStep(model)];
  const accepting = new Set(model.acceptingStateIds);
  const acceptingSteps: number[] = accepting.has(model.initialStateId) ? [0] : [];
  let deadAtStep: number | undefined;
  let current = model.initialStateId;
  let invalid: InvalidSymbol | undefined;

  if (symbols.length === 0) {
    return { status: "EMPTY_INPUT", symbols: [], steps, finalStateId: current, finalAccepting: accepting.has(current), acceptingSteps, summary: "There is no input to run. Type some text first." };
  }

  for (let i = 0; i < symbols.length; i++) {
    const outcome = stepModel(model, index, current, symbols[i]!, steps.length, i);
    if (outcome.kind === "invalid") {
      invalid = outcome.invalid;
      break;
    }
    steps.push(outcome.step);
    current = outcome.step.to;
    if (outcome.step.toIsAccepting) acceptingSteps.push(outcome.step.step);
    if (outcome.step.toIsDead && deadAtStep === undefined) deadAtStep = outcome.step.step;
  }

  const finalAccepting = accepting.has(current);
  if (invalid) {
    return { status: "INVALID_INPUT", symbols: [...symbols], steps, finalStateId: current, finalAccepting, acceptingSteps, ...(deadAtStep !== undefined ? { deadAtStep } : {}), invalid, summary: `Stopped at symbol ${invalid.index + 1}: ${invalid.message}` };
  }

  const dead = model.deadStateId;
  const summary =
    model.kind === "scanner"
      ? acceptingSteps.length > 0
        ? `Match found: the scanner entered an accepting state ${acceptingSteps.length === 1 ? "once" : `${acceptingSteps.length} times`} (step ${acceptingSteps.join(", ")}), so the sentence contains “${model.expression.term}”. It ends in ${current}${finalAccepting ? ", which is accepting" : ", which is not accepting"}.`
        : `No match: the scanner never entered an accepting state, so the sentence does not contain “${model.expression.term}”. It ends in ${current}.`
      : finalAccepting
        ? `Accepted: after reading all ${symbols.length} symbols the automaton is in ${current}, which is in F.`
        : dead !== null && current === dead
          ? `Rejected: the automaton entered the dead state at step ${deadAtStep} and cannot leave it, so the string can never be accepted.`
          : `Rejected: the input ended in ${current}, which is not accepting. The expression is incomplete.`;

  const status = model.kind === "scanner" ? (acceptingSteps.length > 0 ? "ACCEPTED" : "REJECTED") : finalAccepting ? "ACCEPTED" : "REJECTED";
  return { status, symbols: [...symbols], steps, finalStateId: current, finalAccepting, acceptingSteps, ...(deadAtStep !== undefined ? { deadAtStep } : {}), summary };
}

/** Types text and runs it: the tokenising step and the execution step together. */
export function runModelOnText(model: DfaModel, text: string): ExecutionResult {
  return runModel(model, tokenizeInput(model, text).symbols);
}
