import { describeState, describeTransition, type DfaModel } from "../../automata/visualizer";
import { Badge } from "../ui/Badge";
import type { Selection } from "./DfaGraph";

/** Details of the clicked edge or state, read from the model (formal notation plus a plain-English reason). */
export function DfaInspector({ model, selection }: { model: DfaModel; selection: Selection }) {
  if (!selection) {
    return (
      <p className="rounded-2xl border-2 border-dashed border-ink/25 px-4 py-3 text-sm text-muted" data-testid="inspector-empty">
        Select a state or an arrow in the diagram (or a row in the table) to see its formal notation and what it means.
      </p>
    );
  }

  if (selection.kind === "edge") {
    const [from, to] = selection.id.split("->");
    const transitions = model.transitions.filter((t) => t.from === from && t.to === to);
    if (transitions.length === 0) return null;
    return (
      <div className="rounded-2xl border-2 border-ink bg-white p-4" aria-label="Selected transition" data-testid="inspector-edge">
        <p className="font-display text-sm font-bold text-muted">
          Transition {from} → {to}
        </p>
        <ul className="mt-2 flex flex-col gap-3">
          {transitions.map((t) => (
            <li key={t.symbol}>
              <p className="font-mono text-sm font-bold">
                δ({t.from}, {t.symbol}) = {t.to}
              </p>
              <p className="mt-0.5 text-sm text-ink/80">{describeTransition(model, t)}</p>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const state = model.states.find((s) => s.id === selection.id);
  if (!state) return null;
  const outgoing = model.transitions.filter((t) => t.from === state.id);
  return (
    <div className="rounded-2xl border-2 border-ink bg-white p-4" aria-label="Selected state" data-testid="inspector-state">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-display text-lg font-bold">{state.id}</p>
        {state.isInitial ? <Badge tone="violet">initial</Badge> : null}
        {state.isAccepting ? <Badge tone="mint">accepting</Badge> : null}
        {state.isDead ? <Badge tone="coral">dead</Badge> : null}
        {!state.isInitial && !state.isAccepting && !state.isDead ? <Badge tone="neutral">normal</Badge> : null}
      </div>
      <p className="mt-1 text-sm text-ink/80">{describeState(model, state)}</p>
      <p className="mt-3 font-display text-sm font-bold text-muted">Outgoing transitions ({outgoing.length})</p>
      <ul className="mt-1 grid gap-x-4 gap-y-0.5 font-mono text-sm sm:grid-cols-2">
        {outgoing.map((t) => (
          <li key={t.symbol}>
            δ({t.from}, {t.symbol}) = {t.to}
          </li>
        ))}
      </ul>
    </div>
  );
}
