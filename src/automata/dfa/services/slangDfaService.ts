/**
 * The public DFA service. Free of React and of Vite-only code, so scripts and tests can use it directly.
 *
 *   buildSlangDFA(entries)            build an automaton from dictionary entries (pure)
 *   getSlangDFA(dictionary)           build once per dictionary and reuse it for every sentence
 *   rebuildSlangDFA(dictionary)       discard the cached automaton and build a new one (dictionary data changed)
 *   executeSlangDFA(result, dfa)      run the automaton on a Phase 03 preprocessing result
 *   recognizeSlang(text, dfa)         preprocess + execute in one call
 *   validateSlangDFA(dfa, entries)    structured validation report
 *
 * The automaton returns dictionary ENTRY IDS and positions only. Definitions stay in the dictionary
 * (`dictionary.byId.get(id)`), so nothing is duplicated here.
 */
import { preprocessText } from "../../../preprocessing/services/preprocessingService.ts";
import type { PreprocessingResult } from "../../../preprocessing/types.ts";
import { buildAutomaton } from "../core/dfaBuilder.ts";
import { executeDFA } from "../core/dfaExecutor.ts";
import { validateAutomaton, type DFAValidationReport, type ValidateOptions } from "../core/dfaValidator.ts";
import type { BuildOptions, DFAExecutionResult, DfaDictionaryEntry, ExecutionOptions, SlangAutomaton } from "../types.ts";

export function buildSlangDFA(entries: readonly DfaDictionaryEntry[], options?: BuildOptions): SlangAutomaton {
  return buildAutomaton(entries, options);
}

/** Cached per dictionary: keyed by the identity of its `entries` array, which changes whenever a new Dictionary is built. */
const cache = new WeakMap<readonly DfaDictionaryEntry[], SlangAutomaton>();

export function getSlangDFA(dictionary: { entries: readonly DfaDictionaryEntry[] }, options?: BuildOptions): SlangAutomaton {
  let automaton = cache.get(dictionary.entries);
  if (!automaton) {
    automaton = buildAutomaton(dictionary.entries, options);
    cache.set(dictionary.entries, automaton);
  }
  return automaton;
}

export function rebuildSlangDFA(dictionary: { entries: readonly DfaDictionaryEntry[] }, options?: BuildOptions): SlangAutomaton {
  cache.delete(dictionary.entries);
  return getSlangDFA(dictionary, options);
}

export function executeSlangDFA(result: PreprocessingResult, automaton: SlangAutomaton, options?: ExecutionOptions): DFAExecutionResult {
  return executeDFA(result, automaton, options);
}

export function recognizeSlang(
  text: string,
  automaton: SlangAutomaton,
  options?: ExecutionOptions,
): { preprocessing: PreprocessingResult; execution: DFAExecutionResult } {
  const preprocessing = preprocessText(text);
  return { preprocessing, execution: executeDFA(preprocessing, automaton, options) };
}

export function validateSlangDFA(automaton: SlangAutomaton, options?: ValidateOptions): DFAValidationReport {
  return validateAutomaton(automaton, options);
}
