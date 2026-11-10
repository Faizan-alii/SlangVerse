/**
 * SlangVerse DFA (Phase 04): a dictionary-driven multi-pattern automaton over Phase 03 tokens.
 *
 * Typical use:
 *   const automaton = getSlangDFA(dictionary);            // built once, cached
 *   const result = preprocessText(userInput);             // Phase 03
 *   const run = executeSlangDFA(result, automaton);       // run.matches[i].entryIds → dictionary.byId
 */
export { buildSlangDFA, getSlangDFA, rebuildSlangDFA, executeSlangDFA, recognizeSlang, validateSlangDFA } from "./services/slangDfaService.ts";
export { describeState, describeFormalDefinition, findStateByPath } from "./utils/stateInspector.ts";
export type { StateView, FormalDefinition } from "./utils/stateInspector.ts";
export type { DFAValidationReport, ValidationCheck, ValidationIssue, ValidateOptions } from "./core/dfaValidator.ts";
export type {
  AutomatonStats,
  BuildOptions,
  BuildReport,
  DFAExecutionResult,
  DFAStatus,
  DFATraceStep,
  DfaDictionaryEntry,
  DfaState,
  ExecutionOptions,
  MatchPolicy,
  PatternKind,
  PatternRef,
  SlangAutomaton,
  SlangMatch,
  TransitionType,
} from "./types.ts";
