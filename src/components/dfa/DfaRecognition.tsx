import { useId, useMemo, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { executeSlangDFA, getSlangDFA, type DFAExecutionResult, type DFAStatus, type SlangMatch } from "../../automata/dfa";
import type { PreprocessingResult } from "../../preprocessing";
import { useDictionary } from "../../hooks/useDictionary";
import { Badge, type BadgeTone } from "../ui/Badge";
import { DfaMatchList } from "./DfaMatchList";

export const DFA_STATUS_TONE: Record<DFAStatus, BadgeTone> = { MATCH_FOUND: "mint", NO_MATCH: "neutral", EMPTY_INPUT: "neutral", INVALID_INPUT: "coral" };
export const DFA_STATUS_LABEL: Record<DFAStatus, string> = { MATCH_FOUND: "Match found", NO_MATCH: "No match", EMPTY_INPUT: "Empty input", INVALID_INPUT: "Invalid input" };

interface DfaRecognitionProps {
  preprocessing: PreprocessingResult;
}

/**
 * Translator page panel: runs the real DFA on the Phase 03 result and lists what it recognised.
 * It shows recognition only. It does not translate the sentence.
 */
export function DfaRecognition({ preprocessing }: DfaRecognitionProps) {
  const headingId = useId();
  const state = useDictionary();
  const dictionary = state.status === "ready" ? state.dictionary : null;
  const automaton = useMemo(() => (dictionary ? getSlangDFA(dictionary) : null), [dictionary]);
  const execution = useMemo(() => (automaton ? executeSlangDFA(preprocessing, automaton, { trace: false }) : null), [automaton, preprocessing]);

  return (
    <section aria-labelledby={headingId} className="rounded-panel border-2 border-ink bg-white p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={headingId} className="text-xl font-bold">
          Slang recognised by the DFA
        </h2>
        {execution ? <Badge tone={DFA_STATUS_TONE[execution.status]}>{DFA_STATUS_LABEL[execution.status]}</Badge> : null}
      </div>
      <p className="mt-1 text-sm text-muted">The automaton reads the tokens above and reports dictionary expressions. It does not translate the sentence yet.</p>

      {state.status === "loading" ? <p className="mt-4 text-sm text-muted" aria-busy="true">Loading the dictionary automaton…</p> : null}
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
                <p className="font-display text-sm font-bold text-muted">Original, with recognised slang marked</p>
                <HighlightedMatches text={preprocessing.originalText} matches={execution.matches} />
              </div>
              <p className="mt-4 mb-3 font-display text-sm font-bold text-muted">
                {execution.totalMatches} {execution.totalMatches === 1 ? "expression" : "expressions"} recognised
              </p>
              <DfaMatchList execution={execution} dictionary={state.dictionary} />
            </>
          ) : (
            <p className="mt-4 text-sm text-muted">{noMatchMessage(execution)}</p>
          )}
          <p className="mt-4 text-xs text-muted">
            Final state {execution.finalStateId} after {execution.totalTokensProcessed} {execution.totalTokensProcessed === 1 ? "token" : "tokens"}. Longer expressions hide the shorter ones inside them.
          </p>
        </>
      ) : null}
    </section>
  );
}

function noMatchMessage(execution: DFAExecutionResult): string {
  if (execution.status === "NO_MATCH") return "No dictionary expression was found in these tokens.";
  return execution.warnings[0] ?? "Nothing to recognise.";
}

/** The original text with each match's exact character range marked. Overlapping matches are merged into one mark. */
function HighlightedMatches({ text, matches }: { text: string; matches: SlangMatch[] }): ReactNode {
  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const match of matches) {
    const start = Math.max(match.originalStart, cursor);
    if (match.originalEnd <= cursor) continue;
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
