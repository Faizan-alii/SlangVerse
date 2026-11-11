import type { DfaModel, ExecutionStep } from "../../automata/visualizer";
import { Badge } from "../ui/Badge";
import { cn } from "../../utils/cn";

interface DfaTransitionTableProps {
  model: DfaModel;
  currentStateId: string;
  /** The latest executed step, or null. */
  lastStep: ExecutionStep | null;
  onSelectEdge: (edgeId: string) => void;
}

/** Every δ(state, symbol) of the model, generated from `model.transitions`, the same list the diagram is drawn from. */
export function DfaTransitionTable({ model, currentStateId, lastStep, onSelectEdge }: DfaTransitionTableProps) {
  const byId = new Map(model.states.map((s) => [s.id, s]));
  const order = new Map(model.states.map((s, i) => [s.id, i]));
  const rank = new Map(model.alphabet.map((a, i) => [a, i]));
  const rows = [...model.transitions].sort((a, b) => order.get(a.from)! - order.get(b.from)! || rank.get(a.symbol)! - rank.get(b.symbol)!);

  return (
    <div className="max-h-[420px] overflow-auto rounded-2xl border-2 border-line">
      <table className="w-full min-w-[360px] text-left text-sm" data-testid="transition-table">
        <caption className="sr-only">
          Transition function δ of this DFA: {rows.length} rows, one for each of the {model.states.length} states and {model.alphabet.length} symbols
        </caption>
        <thead className="sticky top-0 bg-paper text-muted">
          <tr>
            <th scope="col" className="px-3 py-2 font-semibold">Current state</th>
            <th scope="col" className="px-3 py-2 font-semibold">Input</th>
            <th scope="col" className="px-3 py-2 font-semibold">Next state</th>
            <th scope="col" className="px-3 py-2 font-semibold">State type</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => {
            const from = byId.get(t.from)!;
            const to = byId.get(t.to)!;
            const executed = lastStep?.kind === "TRANSITION" && lastStep.from === t.from && lastStep.symbol === t.symbol && lastStep.to === t.to;
            return (
              <tr
                key={`${t.from}|${t.symbol}`}
                data-from={t.from}
                data-symbol={t.symbol}
                data-to={t.to}
                data-executed={executed}
                data-current-state={t.from === currentStateId}
                data-to-dead={to.isDead}
                onClick={() => onSelectEdge(`${t.from}->${t.to}`)}
                className={cn("cursor-pointer border-t border-line align-top", to.isDead && "bg-coral/10", t.from === currentStateId && "bg-lavender/60", executed && "!bg-violet/25 font-semibold")}
              >
                <td className="px-3 py-1.5 font-display font-bold">
                  {from.isDead ? "DEAD" : from.id}
                </td>
                <td className="px-3 py-1.5 font-display font-bold [overflow-wrap:anywhere]">{t.symbol}</td>
                <td className={cn("px-3 py-1.5 font-display font-bold", to.isDead && "text-coral-deep")}>{to.isDead ? "DEAD" : to.id}</td>
                <td className="px-3 py-1.5">
                  <span className="flex flex-wrap gap-1">
                    {from.isInitial ? <Badge tone="violet">start</Badge> : null}
                    {from.isAccepting ? <Badge tone="mint">accepting</Badge> : null}
                    {from.isDead ? <Badge tone="coral">dead</Badge> : null}
                    {!from.isInitial && !from.isAccepting && !from.isDead ? <Badge tone="neutral">normal</Badge> : null}
                    {executed ? <Badge tone="ink">just taken</Badge> : null}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
