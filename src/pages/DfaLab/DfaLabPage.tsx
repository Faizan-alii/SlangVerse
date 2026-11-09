import { useId, useState, type FormEvent } from "react";
import { CircleDashed, History, Lock, Play } from "lucide-react";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { PreviewNotice } from "../../components/ui/PreviewNotice";
import { ExampleDfaDiagram } from "./ExampleDfaDiagram";
import { AUTOMATON_MAX_CHARS, validateAutomatonInput } from "../../utils/automatonInput";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { cn } from "../../utils/cn";

export default function DfaLabPage() {
  useDocumentTitle("DFA Lab");
  const [input, setInput] = useState("");
  const [touched, setTouched] = useState(false);
  const inputId = useId();
  const errorId = useId();

  const error = touched ? validateAutomatonInput(input) : null;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    // No simulation yet: the DFA engine is Phase 02. Validation is real.
  }

  return (
    <>
      <PageHeader
        surface="violet"
        title="DFA Lab"
        description="See how a deterministic finite automaton reads slang one character at a time. The simulator switches on in Phase 02."
      />

      <div className="container-page mt-6 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        {/* Canvas */}
        <section aria-labelledby="canvas-title" className="flex min-w-0 flex-col rounded-panel border-2 border-ink bg-white p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="canvas-title" className="text-xl font-bold">
              Automaton canvas
            </h2>
            <Badge tone="violet">Example structure · static</Badge>
          </div>
          <div className="bg-dots mt-5 flex flex-1 items-center rounded-card border-2 border-line bg-paper p-3 sm:p-6">
            <div className="w-full overflow-x-auto">
              <div className="min-w-[460px]">
                <ExampleDfaDiagram />
              </div>
            </div>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            A four-state DFA for “sus”. Double circle = accepting state. In Phase 02 this canvas renders the real automaton and animates each transition.
          </p>
        </section>

        {/* Controls + status */}
        <div className="flex min-w-0 flex-col gap-4">
          <form onSubmit={handleSubmit} noValidate className="rounded-panel border-2 border-ink bg-lavender p-5 sm:p-7">
            <label htmlFor={inputId} className="font-display text-sm font-bold">
              Input string
            </label>
            <input
              id={inputId}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onBlur={() => input && setTouched(true)}
              maxLength={AUTOMATON_MAX_CHARS + 10}
              placeholder="sus"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? errorId : undefined}
              className={cn(
                "mt-2 h-14 w-full rounded-2xl border-2 bg-white px-4 font-display text-xl font-bold focus:outline-none",
                error ? "border-coral-deep" : "border-ink",
              )}
            />
            {error ? (
              <p id={errorId} className="mt-2 text-sm font-medium text-coral-deep">
                {error}
              </p>
            ) : null}
            <Button type="submit" variant="primary" className="mt-4 w-full" icon={<Play className="size-4" aria-hidden />}>
              Run simulation
            </Button>
            <PreviewNotice className="mt-4">
              {touched && !error ? "Input is valid. " : ""}The simulator isn't wired up yet, so nothing runs. It arrives in Phase 02.
            </PreviewNotice>
          </form>

          <section aria-labelledby="status-title" className="rounded-panel border-2 border-ink bg-white p-5 sm:p-7">
            <h2 id="status-title" className="text-xl font-bold">
              Result
            </h2>
            <div className="mt-4 flex items-center gap-3 rounded-2xl border-2 border-dashed border-ink/25 px-4 py-4">
              <Lock className="size-5 text-muted" aria-hidden />
              <div>
                <p className="font-display font-bold">Not run</p>
                <p className="text-sm text-muted">Accepted / Rejected will show here.</p>
              </div>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              {[
                ["Current state", "—"],
                ["Symbols read", "—"],
                ["Start state", "q0"],
                ["Accepting", "{ q3 }"],
              ].map(([term, value]) => (
                <div key={term} className="rounded-2xl bg-paper px-3 py-2.5">
                  <dt className="text-muted">{term}</dt>
                  <dd className="font-display text-lg font-bold">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        {/* Transition history */}
        <section aria-labelledby="history-title" className="rounded-panel border-2 border-ink bg-white p-5 sm:p-7 lg:col-span-2">
          <div className="flex items-center gap-2">
            <History className="size-5" aria-hidden />
            <h2 id="history-title" className="text-xl font-bold">
              Transition history
            </h2>
          </div>
          <div className="mt-4 flex flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-ink/25 px-6 py-10 text-center">
            <CircleDashed className="size-8 text-muted" aria-hidden />
            <p className="font-display font-bold">No transitions yet</p>
            <p className="max-w-md text-sm text-muted">Each step, like δ(q0, s) = q1, is logged here once the simulator runs.</p>
          </div>
        </section>
      </div>
    </>
  );
}
