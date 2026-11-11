/**
 * SlangVerse DFA Visualizer (Phase 07): explicit, complete DFA models built from real dictionary expressions,
 * an execution engine that runs their δ, a pure playback reducer and a deterministic graph layout.
 * Framework-free: the React components in `components/dfa-visualizer` only draw what these modules compute.
 */
export * from "./types.ts";
export { buildScannerModel, buildExactTokenModel, buildExactCharacterModel, buildExpressionModels, createTransitionIndex, expressionCharacters, MAX_CHARACTER_LEVEL_LENGTH } from "./core/modelBuilder.ts";
export type { ExpressionModels, TransitionIndex } from "./core/modelBuilder.ts";
export { validateModel } from "./core/modelValidator.ts";
export { runModel, runModelOnText, stepModel, tokenizeInput } from "./core/executionEngine.ts";
export { playbackReducer, initialPlayback, revealedSteps, currentStateId, isComplete, SPEED_MILLISECONDS } from "./core/playback.ts";
export type { PlaybackAction } from "./core/playback.ts";
export { layoutModel, boxesOverlap, boxHitsCircle, NODE_RADIUS } from "./core/graphLayout.ts";
export type { GraphLayout, LayoutEdge, LayoutNode, Box } from "./core/graphLayout.ts";
export { describeState, describeTransition, describeLanguage, describeKind, explainModel, matchedPrefix } from "./utils/explanations.ts";
export type { ExplanationSection } from "./utils/explanations.ts";
