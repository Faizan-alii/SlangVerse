import type { ExecutionStep } from "../../automata/visualizer";
import { Badge } from "../ui/Badge";
import { cn } from "../../utils/cn";

/** The steps revealed so far, exactly as the execution engine recorded them. */
export function DfaExecutionTrace({ steps }: { steps: ExecutionStep[] }) {
  if (steps.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-1 rounded-card border-2 border-dashed border-ink/25 px-6 py-8 text-center">
        <p className="font-display font-bold">No execution yet</p>
        <p className="max-w-md text-sm text-muted">Run or step an input. Each transition is listed here with the state it left, the state it entered and why.</p>
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-2xl border-2 border-line">
      <table className="w-full min-w-[640px] text-left text-sm" data-testid="trace-table">
        <caption className="sr-only">Execution trace, one row per step</caption>
        <thead className="bg-paper text-muted">
          <tr>
            <th scope="col" className="px-3 py-2 font-semibold">Step</th>
            <th scope="col" className="px-3 py-2 font-semibold">Input</th>
            <th scope="col" className="px-3 py-2 font-semibold">Previous</th>
            <th scope="col" className="px-3 py-2 font-semibold">Current</th>
            <th scope="col" className="px-3 py-2 font-semibold">Transition</th>
            <th scope="col" className="px-3 py-2 font-semibold">Why</th>
          </tr>
        </thead>
        <tbody>
          {steps.map((s, i) => (
            <tr key={s.step} data-step={s.step} className={cn("border-t border-line align-top", i === steps.length - 1 && "bg-lavender/60", s.toIsDead && "bg-coral/10")}>
              <td className="px-3 py-2 tabular-nums">{s.step}</td>
              <td className="px-3 py-2 font-display font-bold [overflow-wrap:anywhere]">{s.kind === "START" ? "Start" : s.typedAs !== undefined ? `${s.typedAs} (read as ${s.symbol})` : s.symbol}</td>
              <td className="px-3 py-2">{s.from ?? "—"}</td>
              <td className="px-3 py-2 font-display font-bold">
                <span className="flex flex-wrap items-center gap-1.5">
                  {s.to}
                  {s.toIsAccepting ? <Badge tone="mint">accepting</Badge> : null}
                  {s.toIsDead ? <Badge tone="coral">dead</Badge> : null}
                </span>
              </td>
              <td className="px-3 py-2 font-mono">{s.kind === "START" ? "—" : `δ(${s.from}, ${s.symbol}) = ${s.to}`}</td>
              <td className="px-3 py-2 text-ink/80">{s.explanation}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
