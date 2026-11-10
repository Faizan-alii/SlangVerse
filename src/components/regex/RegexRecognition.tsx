import { useId, useMemo, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { executeSlangRegex, getRegexEngine, type RegexExecutionResult, type RegexMatch, type RegexStatus } from "../../regex";
import type { PreprocessingResult } from "../../preprocessing";
import { useDictionary } from "../../hooks/useDictionary";
import { Badge, type BadgeTone } from "../ui/Badge";
import { RegexMatchList } from "./RegexMatchList";

export const REGEX_STATUS_TONE: Record<RegexStatus, BadgeTone> = { MATCH_FOUND: "mint", NO_MATCH: "neutral", EMPTY_INPUT: "neutral", INVALID_INPUT: "coral" };
export const REGEX_STATUS_LABEL: Record<RegexStatus, string> = { MATCH_FOUND: "Match found", NO_MATCH: "No match", EMPTY_INPUT: "Empty input", INVALID_INPUT: "Invalid input" };

interface RegexRecognitionProps {
  preprocessing: PreprocessingResult;
}

/**
 * Translator page panel: runs the regex engine on the Phase 03 result and lists what it recognised.
 * It shows recognition only. It does not translate the sentence, and it is separate from the DFA panel.
 */
export function RegexRecognition({ preprocessing }: RegexRecognitionProps) {
  const headingId = useId();
  const state = useDictionary();
  const dictionary = state.status === "ready" ? state.dictionary : null;
  const engine = useMemo(() => (dictionary ? getRegexEngine(dictionary) : null), [dictionary]);
  const execution = useMemo(() => (engine ? executeSlangRegex(preprocessing, engine) : null), [engine, preprocessing]);

  return (
    <section aria-labelledby={headingId} className="rounded-panel border-2 border-ink bg-white p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={headingId} className="text-xl font-bold">
          Slang found by the Regex engine
        </h2>
        {execution ? <Badge tone={REGEX_STATUS_TONE[execution.status]}>{REGEX_STATUS_LABEL[execution.status]}</Badge> : null}
      </div>
      <p className="mt-1 text-sm text-muted">One regular expression per dictionary expression, run over the same tokens. This is a separate engine from the DFA and it does not translate the sentence.</p>

      {state.status === "loading" ? <p className="mt-4 text-sm text-muted" aria-busy="true">Compiling the dictionary patterns…</p> : null}
      {state.status === "error" ? (
        <p role="alert" className="mt-4 flex items-start gap-2 rounded-2xl bg-coral/15 px-3.5 py-2.5 text-sm text-coral-deep">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          The dictionary couldn't load: {state.message}
        </p>
      ) : null}

      {execution && state.status === "ready" ? (
        <>
          {execution.matches.length > 0 ? (
            <>
              <div className="mt-4 rounded-2xl bg-paper px-4 py-3">
                <p className="font-display text-sm font-bold text-muted">Original, with matched slang marked</p>
                <HighlightedRegexMatches text={preprocessing.originalText} matches={execution.matches} />
              </div>
              <p className="mt-4 mb-3 font-display text-sm font-bold text-muted">
                {execution.totalMatches} {execution.totalMatches === 1 ? "expression" : "expressions"} matched
              </p>
              <RegexMatchList execution={execution} dictionary={state.dictionary} />
            </>
          ) : (
            <p className="mt-4 text-sm text-muted">{noMatchMessage(execution)}</p>
          )}
          <p className="mt-4 text-xs text-muted">
            {execution.totalPatternsChecked.toLocaleString("en-US")} patterns checked, {execution.totalPatternsMatched} matched. Longer expressions hide the shorter ones inside them.
          </p>
        </>
      ) : null}
    </section>
  );
}

function noMatchMessage(execution: RegexExecutionResult): string {
  if (execution.status === "NO_MATCH") return "No dictionary pattern was found in this text.";
  return execution.warnings[0] ?? "Nothing to match.";
}

/** The original text with each match's exact character range marked. Matches without original offsets are skipped. */
export function HighlightedRegexMatches({ text, matches }: { text: string; matches: RegexMatch[] }): ReactNode {
  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const match of matches) {
    if (match.originalStart === undefined || match.originalEnd === undefined) continue;
    if (match.originalEnd <= cursor) continue;
    const start = Math.max(match.originalStart, cursor);
    if (start > cursor) parts.push(text.slice(cursor, start));
    parts.push(
      <mark key={`${match.originalStart}-${match.originalEnd}`} className="rounded-md bg-mint px-0.5 text-ink">
        {text.slice(start, match.originalEnd)}
      </mark>,
    );
    cursor = match.originalEnd;
  }
  if (cursor < text.length) parts.push(text.slice(cursor));
  return <p className="mt-1 font-display text-lg leading-snug font-semibold whitespace-pre-wrap [overflow-wrap:anywhere]">{parts}</p>;
}
