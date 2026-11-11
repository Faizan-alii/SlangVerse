import { useCallback } from "react";
import { PageHeader } from "../../components/layout/PageHeader";
import { Badge } from "../../components/ui/Badge";
import { DfaVisualizer } from "../../components/dfa-visualizer/DfaVisualizer";
import { FullDictionaryAutomaton } from "./FullDictionaryAutomaton";
import { useDictionary } from "../../hooks/useDictionary";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";

export default function DfaLabPage() {
  useDocumentTitle("DFA Lab");
  const state = useDictionary();
  const dictionary = state.status === "ready" ? state.dictionary : null;
  const getExpression = useCallback(
    (id: string) => {
      const entry = dictionary?.byId.get(id);
      return entry ? { id: entry.id, term: entry.term, meaning: entry.meaning } : undefined;
    },
    [dictionary],
  );

  return (
    <>
      <PageHeader surface="violet" title="Interactive DFA Visualizer" description="Explore how a Deterministic Finite Automaton processes slang expressions. Pick one, read its transition table, then run an input and watch every state change.">
        <Badge tone="ink" className="mt-5">
          Theory of Automata
        </Badge>
      </PageHeader>

      <div className="container-page mt-6 flex flex-col gap-4">
        {dictionary ? (
          <DfaVisualizer getExpression={getExpression} />
        ) : (
          <p className="rounded-panel border-2 border-ink bg-white p-6 text-sm text-muted" aria-busy={state.status === "loading"}>
            {state.status === "error" ? `The dictionary couldn't load: ${state.message}` : "Loading the dictionary…"}
          </p>
        )}
        <FullDictionaryAutomaton state={state} />
      </div>
    </>
  );
}
