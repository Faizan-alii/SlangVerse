import { useId, useMemo, useState, type FormEvent } from "react";
import { CircleDashed, History, Play } from "lucide-react";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { Chip } from "../../components/ui/Chip";
import { PreviewNotice } from "../../components/ui/PreviewNotice";
import { DfaMatchList } from "../../components/dfa/DfaMatchList";
import { DfaTraceTable } from "../../components/dfa/DfaTraceTable";
import { DFA_STATUS_LABEL, DFA_STATUS_TONE } from "../../components/dfa/DfaRecognition";
import { ExampleDfaDiagram } from "./ExampleDfaDiagram";
import { describeFormalDefinition, getSlangDFA, recognizeSlang, type DFAExecutionResult } from "../../automata/dfa";
import { useDictionary } from "../../hooks/useDictionary";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { TRANSLATOR_MAX_CHARS } from "../../data/translatorSamples";

const EXAMPLES = ["No cap, bro! That outfit is fire.", "Main character energy, no cap.", "I am going to university."];

export default function DfaLabPage() {
  useDocumentTitle("DFA Lab");
  const state = useDictionary();
  const dictionary = state.status === "ready" ? state.dictionary : null;
  const automaton = useMemo(() => (dictionary ? getSlangDFA(dictionary) : null), [dictionary]);
  const formal = useMemo(() => (automaton ? describeFormalDefinition(automaton) : null), [automaton]);

  const [input, setInput] = useState("");
  const [execution, setExecution] = useState<DFAExecutionResult | null>(null);
  const inputId = useId();

  function run(text: string) {
    if (!automaton) return;
    setExecution(recognizeSlang(text, automaton).execution);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run(input);
  }

  return (
    <>
      <PageHeader
        surface="violet"
        title="DFA Lab"
        description="Run a sentence through the real automaton built from the dictionary. It reads one token at a time, and every state change is listed below."
      />

      <div className="container-page mt-6 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        {/* Illustration + real automaton facts */}
        <section aria-labelledby="canvas-title" className="flex min-w-0 flex-col rounded-panel border-2 border-ink bg-white p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="canvas-title" className="text-xl font-bold">
              The automaton
            </h2>
            <Badge tone="violet">Illustration · static</Badge>
          </div>
          <div className="bg-dots mt-5 flex flex-1 items-center rounded-card border-2 border-line bg-paper p-3 sm:p-6">
            <div className="w-full overflow-x-auto">
              <div className="min-w-[460px]">
                <ExampleDfaDiagram />
              </div>
            </div>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            One pattern, “no cap”, drawn as states. Double circle = accepting state. The real automaton is built the same way from every dictionary expression and reads tokens, not letters. The interactive graph comes later.
          </p>

          <h3 className="mt-6 font-display text-sm font-bold text-muted">Built from the dictionary</h3>
          {automaton && formal ? (
            <dl className="mt-2 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3" aria-label="Automaton statistics">
              <Stat label="Dictionary entries" value={automaton.report.entryCount} />
              <Stat label="Patterns" value={automaton.stats.patternCount} />
              <Stat label="States (Q)" value={formal.stateCount} />
              <Stat label="Transitions (edges)" value={formal.explicitTransitions} />
              <Stat label="Accepting states (F)" value={formal.acceptingStateCount} />
              <Stat label="Alphabet (Σ)" value={`${formal.dictionaryAlphabetSize.toLocaleString("en-US")} + ⊥`} />
            </dl>
          ) : (
            <p className="mt-2 text-sm text-muted" aria-busy={state.status === "loading"}>
              {state.status === "error" ? `The dictionary couldn't load: ${state.message}` : "Loading the dictionary automaton…"}
            </p>
          )}
        </section>

        {/* Controls + result */}
        <div className="flex min-w-0 flex-col gap-4">
          <form onSubmit={handleSubmit} noValidate className="rounded-panel border-2 border-ink bg-lavender p-5 sm:p-7">
            <label htmlFor={inputId} className="font-display text-sm font-bold">
              Input sentence
            </label>
            <textarea
              id={inputId}
              value={input}
              onChange={(event) => setInput(event.target.value.slice(0, TRANSLATOR_MAX_CHARS))}
              maxLength={TRANSLATOR_MAX_CHARS}
              rows={3}
              placeholder="No cap, bro! That outfit is fire."
              spellCheck={false}
              className="mt-2 w-full resize-none rounded-2xl border-2 border-ink bg-white px-4 py-3 font-display text-lg font-bold focus:outline-none"
            />
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Example sentences">
              {EXAMPLES.map((example) => (
                <Chip
                  key={example}
                  disabled={!automaton}
                  onClick={() => {
                    setInput(example);
                    run(example);
                  }}
                >
                  {example.length > 24 ? `${example.slice(0, 22)}…` : example}
                </Chip>
              ))}
            </div>
            <Button type="submit" variant="primary" className="mt-4 w-full" disabled={!automaton} icon={<Play className="size-4" aria-hidden />}>
              Run DFA
            </Button>
            <PreviewNotice className="mt-4">The sentence is cleaned and split into tokens first, then every token is fed to the automaton. Step-by-step playback and the graph view are coming later.</PreviewNotice>
          </form>

          <section aria-labelledby="status-title" aria-live="polite" className="rounded-panel border-2 border-ink bg-white p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="status-title" className="text-xl font-bold">
                Result
              </h2>
              {execution ? <Badge tone={DFA_STATUS_TONE[execution.status]}>{DFA_STATUS_LABEL[execution.status]}</Badge> : null}
            </div>

            {execution ? (
              <>
                {execution.warnings.length > 0 ? <p className="mt-3 text-sm text-muted">{execution.warnings[0]}</p> : null}
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <Stat label="Matches" value={execution.totalMatches} />
                  <Stat label="Tokens read" value={execution.totalTokensProcessed} />
                  <Stat label="Start state" value={execution.initialStateId} />
                  <Stat label="Final state" value={execution.finalStateId} />
                </dl>
                {dictionary && execution.matches.length > 0 ? (
                  <div className="mt-4">
                    <DfaMatchList execution={execution} dictionary={dictionary} />
                  </div>
                ) : null}
              </>
            ) : (
              <div className="mt-4 flex items-center gap-3 rounded-2xl border-2 border-dashed border-ink/25 px-4 py-4">
                <CircleDashed className="size-5 shrink-0 text-muted" aria-hidden />
                <div>
                  <p className="font-display font-bold">Not run yet</p>
                  <p className="text-sm text-muted">Recognised slang will show here.</p>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Transition history */}
        <section aria-labelledby="history-title" className="min-w-0 rounded-panel border-2 border-ink bg-white p-5 sm:p-7 lg:col-span-2">
          <div className="flex items-center gap-2">
            <History className="size-5" aria-hidden />
            <h2 id="history-title" className="text-xl font-bold">
              Transition history
            </h2>
          </div>
          <div className="mt-4">
            {execution && execution.trace.length > 0 ? (
              <DfaTraceTable trace={execution.trace} />
            ) : (
              <div className="flex flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-ink/25 px-6 py-10 text-center">
                <CircleDashed className="size-8 text-muted" aria-hidden />
                <p className="font-display font-bold">{execution ? "No transitions" : "No transitions yet"}</p>
                <p className="max-w-md text-sm text-muted">
                  {execution ? "The input had no tokens, so the automaton stayed in its start state." : "Each token the automaton reads is logged here with its from-state, to-state and how the transition was found."}
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl bg-paper px-3 py-2.5">
      <dt className="text-muted">{label}</dt>
      <dd className="font-display text-lg font-bold tabular-nums">{typeof value === "number" ? value.toLocaleString("en-US") : value}</dd>
    </div>
  );
}
