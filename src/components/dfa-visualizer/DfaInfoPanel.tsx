import { useMemo } from "react";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { describeKind, describeLanguage, validateModel, type DfaModel } from "../../automata/visualizer";
import { Badge } from "../ui/Badge";

/** M = (Q, Σ, δ, q0, F) for the selected automaton, read from the same model the diagram uses. */
export function DfaInfoPanel({ model }: { model: DfaModel }) {
  const validation = useMemo(() => validateModel(model), [model]);
  const q = model.states.map((s) => s.id).join(", ");
  const f = model.acceptingStateIds.join(", ");
  const passed = validation.checks.filter((c) => c.passed).length;

  return (
    <div>
      <p className="font-mono text-sm font-bold sm:text-base" aria-label="Formal definition">
        M = (Q, Σ, δ, q0, F)
      </p>
      <dl className="mt-3 grid gap-2.5 text-sm" aria-label="DFA definition">
        <Row term="Q: states" value={`{ ${q} }`} note={`${model.states.length} states${model.deadStateId ? ", including the dead state" : ""}`} />
        <Row term="Σ: alphabet" value={`{ ${model.alphabet.join(", ")} }`} note={`${model.alphabet.length} symbols (${model.level === "token" ? "tokens" : "letters"}${model.kind === "scanner" ? ", ⊥ = any other token" : ""})`} />
        <Row term="δ: transition function" value={`Q × Σ → Q`} note={`${model.transitions.length} transitions = ${model.states.length} states × ${model.alphabet.length} symbols; see the table`} />
        <Row term="q0: initial state" value={model.initialStateId} />
        <Row term="F: accepting states" value={`{ ${f} }`} />
        <Row term="Dead state" value={model.deadStateId ? "DEAD (qdead)" : "none"} note={model.deadStateId ? "non-accepting; every symbol loops back to it" : "the scanner falls back to q0 instead of dying"} />
        <Row term="Language" value={describeLanguage(model)} />
        <Row term="Type" value={describeKind(model)} />
      </dl>
      <p className="mt-3 text-xs leading-relaxed text-muted">{model.origin}</p>
      <p className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        {validation.valid ? (
          <Badge tone="mint">
            <CircleCheck className="size-3.5" aria-hidden /> Valid DFA
          </Badge>
        ) : (
          <Badge tone="coral">
            <TriangleAlert className="size-3.5" aria-hidden /> Invalid DFA
          </Badge>
        )}
        <span className="text-muted" data-testid="validation-summary">
          {passed} of {validation.checks.length} formal checks pass: unique states, one initial state, deterministic, complete, valid dead state
        </span>
      </p>
      {validation.issues.length > 0 ? (
        <ul className="mt-2 list-disc pl-5 text-sm text-coral-deep">
          {validation.issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function Row({ term, value, note }: { term: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl bg-paper px-3 py-2">
      <dt className="text-muted">{term}</dt>
      <dd className="font-display font-bold [overflow-wrap:anywhere]">{value}</dd>
      {note ? <dd className="text-xs text-muted">{note}</dd> : null}
    </div>
  );
}
