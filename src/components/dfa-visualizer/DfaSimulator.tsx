import { useId, type FormEvent } from "react";
import { Eraser, Pause, Play, RotateCcw, Repeat, SkipForward, StepForward, TriangleAlert } from "lucide-react";
import type { DfaModel, ExecutionStep, PlaybackSpeed, PlaybackState } from "../../automata/visualizer";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Chip } from "../ui/Chip";
import { TRANSLATOR_MAX_CHARS } from "../../data/translatorSamples";

interface DfaSimulatorProps {
  model: DfaModel;
  state: PlaybackState;
  steps: ExecutionStep[];
  current: string;
  last: ExecutionStep | null;
  next: ExecutionStep | null;
  complete: boolean;
  examples: Array<{ text: string; label: string }>;
  actions: {
    setInput: (input: string) => void;
    step: () => void;
    run: () => void;
    pause: () => void;
    resume: () => void;
    reset: () => void;
    replay: () => void;
    clear: () => void;
    setSpeed: (speed: PlaybackSpeed) => void;
  };
}

const SPEEDS: Array<{ value: PlaybackSpeed; label: string }> = [
  { value: "slow", label: "Slow" },
  { value: "normal", label: "Normal" },
  { value: "fast", label: "Fast" },
];

export function DfaSimulator({ model, state, steps, current, last, next, complete, examples, actions }: DfaSimulatorProps) {
  const inputId = useId();
  const helpId = useId();
  const result = state.result;
  const running = state.status === "running";
  const loaded = result !== null && result.status !== "EMPTY_INPUT";
  const canResume = state.status === "paused" && loaded && !complete;
  const visited = steps.map((s) => s.to);
  const readStep = last;
  const isScanner = model.kind === "scanner";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    actions.run();
  }

  const outcomeLabel = result
    ? result.status === "ACCEPTED"
      ? isScanner
        ? "Match found"
        : "Accepted"
      : result.status === "REJECTED"
        ? isScanner
          ? "No match"
          : "Rejected"
        : result.status === "INVALID_INPUT"
          ? "Invalid input"
          : "Empty input"
    : null;
  const outcomeTone = result?.status === "ACCEPTED" ? "mint" : result?.status === "REJECTED" ? "coral" : "neutral";

  return (
    <div>
      <form onSubmit={submit} noValidate>
        <label htmlFor={inputId} className="font-display text-sm font-bold">
          Input {model.level === "token" ? "tokens (words)" : "letters"}
        </label>
        <input
          id={inputId}
          value={state.input}
          onChange={(event) => actions.setInput(event.target.value.slice(0, TRANSLATOR_MAX_CHARS))}
          maxLength={TRANSLATOR_MAX_CHARS}
          aria-describedby={helpId}
          spellCheck={false}
          autoComplete="off"
          placeholder={model.kind === "scanner" ? `e.g. yo ${model.expression.term} bro` : model.pattern.join(model.level === "token" ? " " : "").replaceAll("␣", " ")}
          className="mt-2 w-full rounded-2xl border-2 border-ink bg-white px-4 py-3 font-display text-lg font-bold focus:outline-none"
        />
        <p id={helpId} className="mt-2 text-sm text-muted">
          {model.kind === "scanner"
            ? "Type a whole sentence. Every token is fed to the Phase 04 automaton; words it does not know are read as ⊥."
            : model.level === "token"
              ? `Type words. This DFA is defined only over Σ = { ${model.alphabet.join(", ")} }; other words are reported as invalid.`
              : `Type letters. This DFA is defined only over Σ = { ${model.alphabet.join(", ")} }; other letters are reported as invalid.`}
        </p>

        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Example inputs">
          {examples.map((example) => (
            <Chip
              key={example.text}
              onClick={() => {
                actions.setInput(example.text);
              }}
              selected={state.input === example.text}
            >
              {example.label}
            </Chip>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Playback controls">
          <Button type="submit" variant="primary" size="sm" disabled={running} icon={<Play className="size-4" aria-hidden />}>
            Run
          </Button>
          <Button variant="outline" size="sm" onClick={actions.step} disabled={running || complete} icon={<StepForward className="size-4" aria-hidden />}>
            Step
          </Button>
          <Button variant="outline" size="sm" onClick={actions.pause} disabled={!running} icon={<Pause className="size-4" aria-hidden />}>
            Pause
          </Button>
          <Button variant="outline" size="sm" onClick={actions.resume} disabled={!canResume} icon={<SkipForward className="size-4" aria-hidden />}>
            Resume
          </Button>
          <Button variant="outline" size="sm" onClick={actions.reset} disabled={state.status === "idle" && !loaded} icon={<RotateCcw className="size-4" aria-hidden />}>
            Reset
          </Button>
          <Button variant="outline" size="sm" onClick={actions.replay} disabled={!state.input.trim()} icon={<Repeat className="size-4" aria-hidden />}>
            Replay
          </Button>
          <Button variant="ghost" size="sm" onClick={actions.clear} disabled={!state.input} icon={<Eraser className="size-4" aria-hidden />}>
            Clear
          </Button>
        </div>

        <fieldset className="mt-4">
          <legend className="font-display text-sm font-bold">Speed</legend>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Playback speed">
            {SPEEDS.map((s) => (
              <Chip key={s.value} selected={state.speed === s.value} onClick={() => actions.setSpeed(s.value)}>
                {s.label}
              </Chip>
            ))}
          </div>
        </fieldset>
      </form>

      <section aria-label="Execution status" aria-live="polite" className="mt-5 rounded-2xl bg-paper p-4" data-testid="execution-status">
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <Cell label="Current state" value={current} testId="current-state" />
          <Cell label="Status" value={state.status === "idle" ? "ready" : state.status} />
          <Cell label="Input just read" value={readStep ? (readStep.typedAs !== undefined ? `${readStep.typedAs} → ${readStep.symbol}` : (readStep.symbol ?? "")) : "none yet"} testId="current-symbol" />
          <Cell label="Steps" value={loaded ? `${Math.max(0, steps.length - 1)} of ${result!.steps.length - 1}` : "0"} />
        </dl>
        <p className="mt-3 text-sm">
          <span className="font-semibold text-muted">Visited: </span>
          <span className="font-display font-bold [overflow-wrap:anywhere]" data-testid="visited-states">
            {visited.length > 0 ? visited.join(" → ") : model.initialStateId}
          </span>
        </p>
        {loaded && next && !complete ? (
          <p className="mt-2 text-sm" data-testid="next-transition">
            <span className="font-semibold text-muted">Next: </span>
            <span className="font-mono font-bold">
              δ({next.from}, {next.symbol}) = {next.to}
            </span>
          </p>
        ) : null}
        {last ? <p className="mt-3 text-sm text-ink/85" data-testid="step-explanation">{last.explanation}</p> : null}
        {!last && loaded ? <p className="mt-3 text-sm text-ink/85">{steps[0]?.explanation}</p> : null}

        {result?.status === "EMPTY_INPUT" ? <p className="mt-3 text-sm text-ink/85">{result.summary}</p> : null}
        {result?.invalid ? (
          <p role="alert" className="mt-3 flex items-start gap-2 rounded-2xl bg-coral/15 px-3.5 py-2.5 text-sm text-coral-deep" data-testid="invalid-message">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{result.invalid.message}</span>
          </p>
        ) : null}

        {steps.some((s) => s.toIsDead) ? (
          <div className="mt-3 rounded-2xl border-2 border-coral-deep/50 bg-coral/10 px-3.5 py-2.5 text-sm" data-testid="dead-state-note">
            <p className="font-display font-bold text-coral-deep">Dead state</p>
            <p>The automaton has entered a trap state. All remaining valid input symbols keep the machine in this state, so the string cannot be accepted.</p>
          </div>
        ) : null}

        {complete && result && outcomeLabel ? (
          <div className="mt-3" data-testid="final-result">
            <Badge tone={outcomeTone}>{outcomeLabel}</Badge>
            <p className="mt-2 text-sm">{result.summary}</p>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function Cell({ label, value, testId }: { label: string; value: string; testId?: string }) {
  return (
    <div className="rounded-xl bg-white px-3 py-2">
      <dt className="text-muted">{label}</dt>
      <dd className="font-display text-base font-bold [overflow-wrap:anywhere]" data-testid={testId}>
        {value}
      </dd>
    </div>
  );
}
