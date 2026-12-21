import type { RegexExecutionResult } from "../../regex";
import { Badge } from "../ui/Badge";

/** Display cap only: the engine always returns every raw match. */
export const RAW_ROWS_SHOWN = 200;

/**
 * Every raw occurrence the regexes found, before overlap resolution, and whether the current policy kept it.
 * This is what the translation engine receives, so it is shown unfiltered.
 */
export function RegexRawMatchTable({ execution }: { execution: RegexExecutionResult }) {
  if (execution.rawMatches.length === 0) return null;
  const kept = new Set(execution.matches.map((m) => `${m.normalizedStart}:${m.patternId}`));
  const rows = execution.rawMatches.slice(0, RAW_ROWS_SHOWN);
  return (
    <div>
      <div className="overflow-x-auto rounded-2xl border-2 border-line">
        <table className="w-full min-w-[560px] text-left text-sm">
          <caption className="sr-only">Raw regex matches before overlap resolution</caption>
          <thead className="bg-paper text-muted">
            <tr>
              <th scope="col" className="px-3 py-2 font-semibold">#</th>
              <th scope="col" className="px-3 py-2 font-semibold">Pattern</th>
              <th scope="col" className="px-3 py-2 font-semibold">Matched text</th>
              <th scope="col" className="px-3 py-2 font-semibold">Tokens</th>
              <th scope="col" className="px-3 py-2 font-semibold">Chars</th>
              <th scope="col" className="px-3 py-2 font-semibold">Kept</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m, i) => (
              <tr key={`${m.normalizedStart}-${m.patternId}-${i}`} className="border-t border-line align-top">
                <td className="px-3 py-2 tabular-nums">{i + 1}</td>
                <td className="px-3 py-2 font-display font-bold [overflow-wrap:anywhere]">{m.normalizedPattern}</td>
                <td className="px-3 py-2 [overflow-wrap:anywhere]">{m.matchedText}</td>
                <td className="px-3 py-2 tabular-nums">{m.startTokenIndex < 0 ? "n/a" : m.startTokenIndex === m.endTokenIndex ? m.startTokenIndex : `${m.startTokenIndex}–${m.endTokenIndex}`}</td>
                <td className="px-3 py-2 tabular-nums">{m.originalStart === undefined ? "n/a" : `[${m.originalStart}, ${m.originalEnd})`}</td>
                <td className="px-3 py-2">{kept.has(`${m.normalizedStart}:${m.patternId}`) ? <Badge tone="mint">kept</Badge> : <Badge tone="neutral">inside a longer match</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {execution.rawMatches.length > rows.length ? (
        <p className="mt-2 text-xs text-muted">Showing the first {rows.length} of {execution.rawMatches.length.toLocaleString("en-US")} raw matches. The engine returned all of them.</p>
      ) : null}
    </div>
  );
}
