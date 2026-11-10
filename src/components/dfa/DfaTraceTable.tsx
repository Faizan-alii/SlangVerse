import type { DFATraceStep, TransitionType } from "../../automata/dfa";
import { Badge, type BadgeTone } from "../ui/Badge";

const TYPE_TONE: Record<TransitionType, BadgeTone> = { DIRECT: "mint", FAILURE: "violet", ROOT_FALLBACK: "neutral" };
const TYPE_HELP: Record<TransitionType, string> = {
  DIRECT: "The current state has an edge for this token.",
  FAILURE: "No edge here, so failure links were followed to find one.",
  ROOT_FALLBACK: "No edge anywhere on the failure chain (or the token is not in the dictionary), so the automaton returns to q0.",
};

/** Display cap only: the engine always records every step. */
export const TRACE_ROWS_SHOWN = 200;

interface DfaTraceTableProps {
  trace: DFATraceStep[];
}

/** One row per token the automaton read: exactly the transitions it made, nothing added. */
export function DfaTraceTable({ trace }: DfaTraceTableProps) {
  if (trace.length === 0) return null;
  const rows = trace.slice(0, TRACE_ROWS_SHOWN);
  return (
    <div>
      <div className="overflow-x-auto rounded-2xl border-2 border-line">
        <table className="w-full min-w-[560px] text-left text-sm">
          <caption className="sr-only">DFA transitions, one row per token read</caption>
          <thead className="bg-paper text-muted">
            <tr>
              <th scope="col" className="px-3 py-2 font-semibold">#</th>
              <th scope="col" className="px-3 py-2 font-semibold">Token</th>
              <th scope="col" className="px-3 py-2 font-semibold">From</th>
              <th scope="col" className="px-3 py-2 font-semibold">To</th>
              <th scope="col" className="px-3 py-2 font-semibold">Transition</th>
              <th scope="col" className="px-3 py-2 font-semibold">Accepts</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.step} className="border-t border-line align-top">
                <td className="px-3 py-2 tabular-nums">{row.step}</td>
                <td className="px-3 py-2 font-semibold whitespace-nowrap">
                  {row.token}
                  {row.inAlphabet ? null : <span className="ml-1.5 font-normal text-muted" title="Not in any dictionary pattern: read as the symbol ⊥">(⊥)</span>}
                </td>
                <td className="px-3 py-2 tabular-nums">{row.currentStateId}</td>
                <td className="px-3 py-2 font-semibold tabular-nums">{row.nextStateId}</td>
                <td className="px-3 py-2">
                  <span title={TYPE_HELP[row.transitionType]}>
                    <Badge tone={TYPE_TONE[row.transitionType]}>{row.transitionType.replace("_", " ").toLowerCase()}</Badge>
                  </span>
                  {row.failurePath.length > 0 ? <span className="ml-1.5 text-xs text-muted tabular-nums">via {row.failurePath.join(" → ")}</span> : null}
                </td>
                <td className="px-3 py-2">{row.isAccepting ? row.acceptedEntryIds.join(", ") || "yes" : <span className="text-muted">—</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {trace.length > rows.length ? <p className="mt-2 text-xs text-muted">Showing the first {rows.length} of {trace.length} steps.</p> : null}
    </div>
  );
}
