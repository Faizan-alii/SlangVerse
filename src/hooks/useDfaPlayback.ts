import { useEffect, useMemo, useReducer } from "react";
import { currentStateId, initialPlayback, isComplete, playbackReducer, revealedSteps, SPEED_MILLISECONDS, type DfaModel, type PlaybackSpeed } from "../automata/visualizer";

/**
 * Playback for one DFA model. All the logic is the pure `playbackReducer`; this hook only owns a timer that
 * dispatches TICK while the status is "running". There is exactly one timer at a time: every state change clears the
 * previous one, Reset, Replay, a new input and a different automaton all end the old run, and unmounting clears it.
 */
export function useDfaPlayback(model: DfaModel) {
  const [state, dispatch] = useReducer(playbackReducer, initialPlayback);

  // A different automaton ends whatever was running.
  useEffect(() => {
    dispatch({ type: "RESET" });
  }, [model.id]);

  useEffect(() => {
    if (state.status !== "running") return;
    const timer = window.setTimeout(() => dispatch({ type: "TICK" }), SPEED_MILLISECONDS[state.speed]);
    return () => window.clearTimeout(timer);
  }, [state.status, state.revealed, state.speed]);

  const actions = useMemo(
    () => ({
      setInput: (input: string) => dispatch({ type: "SET_INPUT", input }),
      step: () => dispatch({ type: "STEP", model }),
      run: () => dispatch({ type: "RUN", model }),
      pause: () => dispatch({ type: "PAUSE" }),
      resume: () => dispatch({ type: "RESUME" }),
      reset: () => dispatch({ type: "RESET" }),
      replay: () => dispatch({ type: "REPLAY", model }),
      clear: () => dispatch({ type: "CLEAR" }),
      setSpeed: (speed: PlaybackSpeed) => dispatch({ type: "SET_SPEED", speed }),
    }),
    [model],
  );

  const steps = revealedSteps(state);
  const current = currentStateId(model, state);
  const last = steps.length > 1 ? steps[steps.length - 1]! : null;
  const next = state.result && state.revealed < state.result.steps.length ? state.result.steps[state.revealed]! : null;
  const complete = isComplete(state);
  return { state, steps, current, last, next, complete, ...actions };
}
