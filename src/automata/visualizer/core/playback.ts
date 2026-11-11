/**
 * Playback as a pure reducer, so Step, Run, Pause, Resume, Reset and Replay can be tested without a browser.
 *
 * The whole execution is computed once (`runModel`) when the input is submitted; playback only decides how many
 * of its steps are revealed. That is why Step and Run always end with the same trace, and why changing the speed
 * can never skip or reorder a transition. A timer in the UI only dispatches TICK while the status is "running".
 *
 * `revealed` counts steps shown: 1 means only the start (step 0).
 */
import type { DfaModel, PlaybackSpeed, PlaybackState } from "../types.ts";
import { runModelOnText } from "./executionEngine.ts";

export const SPEED_MILLISECONDS: Record<PlaybackSpeed, number> = { slow: 1500, normal: 900, fast: 400 };

export type PlaybackAction =
  | { type: "SET_INPUT"; input: string }
  /** Compute the execution for the current input (start of Run, Step or Replay when nothing is loaded). */
  | { type: "LOAD"; model: DfaModel }
  | { type: "STEP"; model: DfaModel }
  | { type: "RUN"; model: DfaModel }
  | { type: "TICK" }
  | { type: "PAUSE" }
  | { type: "RESUME" }
  | { type: "RESET" }
  | { type: "REPLAY"; model: DfaModel }
  | { type: "SET_SPEED"; speed: PlaybackSpeed }
  | { type: "CLEAR" };

export const initialPlayback: PlaybackState = { status: "idle", input: "", result: null, revealed: 0, speed: "normal" };

const total = (state: PlaybackState) => state.result?.steps.length ?? 0;
const finished = (state: PlaybackState) => state.result !== null && state.revealed >= total(state);

function load(state: PlaybackState, model: DfaModel): PlaybackState {
  const result = runModelOnText(model, state.input);
  // Empty input is never executed: nothing is revealed and the result is only a message.
  if (result.status === "EMPTY_INPUT") return { ...state, status: "idle", result, revealed: 0 };
  return settle({ ...state, result, revealed: 1, status: "paused" });
}

function settle(state: PlaybackState): PlaybackState {
  return finished(state) ? { ...state, status: "done" } : state;
}

export function playbackReducer(state: PlaybackState, action: PlaybackAction): PlaybackState {
  switch (action.type) {
    case "SET_INPUT":
      // Editing the input invalidates any execution of the old input.
      return { ...state, input: action.input, status: "idle", result: null, revealed: 0 };

    case "LOAD":
      return load(state, action.model);

    case "STEP": {
      const base = state.result && state.status !== "idle" ? state : load(state, action.model);
      if (!base.result || base.result.status === "EMPTY_INPUT") return base;
      if (finished(base)) return { ...base, status: "done" };
      return settle({ ...base, revealed: base.revealed + 1, status: "paused" });
    }

    case "RUN": {
      let base = state.result && state.status !== "idle" ? state : load(state, action.model);
      if (!base.result || base.result.status === "EMPTY_INPUT") return base;
      if (base.status === "done") base = { ...base, revealed: 1 };
      return finished(base) ? { ...base, status: "done" } : { ...base, status: "running" };
    }

    case "TICK": {
      if (state.status !== "running" || !state.result) return state;
      return settle({ ...state, revealed: state.revealed + 1, status: "running" });
    }

    case "PAUSE":
      return state.status === "running" ? { ...state, status: "paused" } : state;

    case "RESUME":
      return state.status === "paused" && state.result && !finished(state) ? { ...state, status: "running" } : state;

    case "RESET":
      // Back to q0 with no trace and no result; the typed input stays so it can be run again.
      return { ...state, status: "idle", result: null, revealed: 0 };

    case "REPLAY": {
      const loaded = load({ ...state, result: null, revealed: 0 }, action.model);
      if (!loaded.result || loaded.result.status === "EMPTY_INPUT") return loaded;
      return finished(loaded) ? { ...loaded, status: "done" } : { ...loaded, status: "running" };
    }

    case "SET_SPEED":
      return { ...state, speed: action.speed };

    case "CLEAR":
      return { ...state, input: "", status: "idle", result: null, revealed: 0 };
  }
}

/** The steps currently shown. */
export function revealedSteps(state: PlaybackState) {
  return state.result ? state.result.steps.slice(0, state.revealed) : [];
}

/** The state the automaton is in right now (q0 before anything runs). */
export function currentStateId(model: DfaModel, state: PlaybackState): string {
  const steps = revealedSteps(state);
  return steps.length > 0 ? steps[steps.length - 1]!.to : model.initialStateId;
}

/** True once the whole execution is revealed, so the final result may be shown. */
export function isComplete(state: PlaybackState): boolean {
  return state.result !== null && state.result.status !== "EMPTY_INPUT" && finished(state);
}
