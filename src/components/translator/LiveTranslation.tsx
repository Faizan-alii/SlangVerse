import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { Link } from "react-router";
import { AlertTriangle, Check, Copy } from "lucide-react";
import { createTranslator, type RecognitionSource, type ResolvedSlangMatch, type TranslationResult } from "../../translation";
import type { PreprocessingResult } from "../../preprocessing";
import { useDictionary } from "../../hooks/useDictionary";
import { useCopyToClipboard } from "../../hooks/useCopyToClipboard";
import { useSearchHistory } from "../../hooks/useSearchHistory";
import type { HistoryStatus } from "../../history";
import { getCategory } from "../../data/slang/slang.categories";
import { Badge, type BadgeTone } from "../ui/Badge";
import { Button } from "../ui/Button";
import { categoryTone } from "../dictionary/dictionaryLabels";

const SOURCE_LABEL: Record<RecognitionSource, string> = { BOTH: "DFA + Regex", DFA_ONLY: "DFA only", REGEX_ONLY: "Regex only" };
const SOURCE_TONE: Record<RecognitionSource, BadgeTone> = { BOTH: "mint", DFA_ONLY: "violet", REGEX_ONLY: "violet" };

interface LiveTranslationProps {
  preprocessing: PreprocessingResult;
  /** Smaller card for the home preview: slang as short pills, no summary or notes. */
  compact?: boolean;
  /** Save this search in the history. False when the text was opened from the history itself. Default true. */
  recordHistory?: boolean;
}

const HISTORY_STATUS: Record<Exclude<TranslationResult["status"], "EMPTY_INPUT">, HistoryStatus> = { TRANSLATED: "translated", PARTIAL: "partial", NO_SLANG_FOUND: "no_slang_found", FAILED: "failed" };

/**
 * The real Phase 06 translation of the submitted text, shown in the Translator's result panel.
 * It runs the translation engine on the Phase 03 result the page already has (no second preprocessing).
 */
export function LiveTranslation({ preprocessing, compact = false, recordHistory = true }: LiveTranslationProps) {
  const state = useDictionary();
  const dictionary = state.status === "ready" ? state.dictionary : null;
  const translator = useMemo(() => (dictionary ? createTranslator(dictionary) : null), [dictionary]);
  const result = useMemo(() => (translator ? translator.translatePreprocessed(preprocessing) : null), [translator, preprocessing]);
  const { status: copyStatus, copy } = useCopyToClipboard();
  const history = useSearchHistory();

  // Save each completed search once. The ref also keeps a repeated effect run (React StrictMode) from saving it twice.
  const saved = useRef<TranslationResult | null>(null);
  useEffect(() => {
    if (!recordHistory || !result || saved.current === result || result.status === "EMPTY_INPUT") return;
    saved.current = result;
    const terms = result.matches.filter((m) => m.meanings.length > 0).map((m) => m.selectedMeaning.term);
    history.add({
      originalText: result.originalText,
      translatedText: result.status === "FAILED" ? undefined : result.translatedText,
      detectedSlang: terms,
      status: HISTORY_STATUS[result.status],
    });
  }, [result, recordHistory, history.add]);

  if (state.status === "loading") {
    return (
      <p className="mt-3 font-display text-xl font-bold text-ink/50" aria-busy="true">
        Loading the dictionary…
      </p>
    );
  }
  if (state.status === "error") {
    return (
      <p role="alert" className="mt-3 flex items-start gap-2 rounded-2xl bg-coral/15 px-3.5 py-2.5 text-sm text-coral-deep">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
        The dictionary couldn't load: {state.message}
      </p>
    );
  }
  if (!result) return null;

  if (result.status === "EMPTY_INPUT") return <p className="mt-3 font-display text-2xl leading-snug font-bold text-ink/35 sm:text-3xl">Type something first.</p>;

  const failed = result.status === "FAILED";
  return (
    <div className="flex flex-1 flex-col">
      {failed ? (
        <div role="alert" className="mt-3 rounded-2xl bg-coral/15 px-3.5 py-2.5 text-sm text-coral-deep">
          <p className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="size-4 shrink-0" aria-hidden />
            The translation could not be completed.
          </p>
          {result.warnings.map((w) => (
            <p key={w} className="mt-1">{w}</p>
          ))}
        </div>
      ) : (
        <>
          <p className="mt-3 font-display text-2xl leading-snug font-bold whitespace-pre-wrap [overflow-wrap:anywhere] sm:text-3xl" data-testid="translated-text">
            <TranslatedText result={result} />
          </p>
          <p className="mt-2 text-sm text-ink/70">
            {result.status === "NO_SLANG_FOUND" ? "No slang from the dictionary was replaced in this text." : null}
            {result.status === "TRANSLATED" ? "Replaced slang is marked. Everything else is your original text." : null}
            {result.status === "PARTIAL" ? "Partial result: one recognition engine failed, so some slang may be missing." : null}
          </p>
        </>
      )}

      {compact && result.matches.length > 0 ? (
        <div className="mt-5">
          <p className="mb-2.5 text-sm font-medium text-ink/70">Slang spotted</p>
          <ul aria-label="Detected slang" className="flex flex-wrap gap-2">
            {result.matches.map((m) => (
              <li key={m.matchId} className="max-w-full rounded-full border-2 border-ink bg-white/70 px-3 py-1 text-sm font-semibold [overflow-wrap:anywhere]">
                {m.matchedText}
                {m.replacementText !== null ? ` → ${m.replacementText}` : ""}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {!compact && result.matches.length > 0 ? (
        <div className="mt-5">
          <p className="mb-2.5 text-sm font-medium text-ink/70">Slang spotted</p>
          <ol aria-label="Detected slang" className="grid gap-2 sm:grid-cols-2">
            {result.matches.map((match) => (
              <MatchCard key={match.matchId} match={match} />
            ))}
          </ol>
        </div>
      ) : null}

      {compact ? null : <Summary result={result} />}

      {!compact && !failed && result.warnings.length > 0 ? (
        <details className="mt-3 rounded-2xl bg-white/60 px-3.5 py-2.5 text-sm">
          <summary className="cursor-pointer font-semibold">
            {result.warnings.length} {result.warnings.length === 1 ? "note" : "notes"}
          </summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-ink/80">
            {result.warnings.map((w) => (
              <li key={w} className="[overflow-wrap:anywhere]">{w}</li>
            ))}
          </ul>
        </details>
      ) : null}

      {!failed ? (
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-6">
          <Badge tone={result.status === "PARTIAL" ? "coral" : "ink"}>{result.status === "TRANSLATED" ? "Translated" : result.status === "PARTIAL" ? "Partial" : "No slang replaced"}</Badge>
          <Button variant="outline" size="sm" onClick={() => copy(result.translatedText)} aria-label="Copy translation">
            {copyStatus === "copied" ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            {copyStatus === "copied" ? "Copied" : copyStatus === "error" ? "Copy failed" : "Copy"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** The translated text with each replacement marked, using the positions the engine reported. */
function TranslatedText({ result }: { result: TranslationResult }): ReactNode {
  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const m of result.matches) {
    if (m.translatedStart === undefined || m.translatedEnd === undefined || m.translatedStart < cursor) continue;
    if (m.translatedStart > cursor) parts.push(result.translatedText.slice(cursor, m.translatedStart));
    parts.push(
      <mark key={m.matchId} className="rounded-md bg-white px-0.5 text-ink">
        {result.translatedText.slice(m.translatedStart, m.translatedEnd)}
      </mark>,
    );
    cursor = m.translatedEnd;
  }
  if (cursor < result.translatedText.length) parts.push(result.translatedText.slice(cursor));
  return <>{parts}</>;
}

function MatchCard({ match }: { match: ResolvedSlangMatch }) {
  const category = match.category ? getCategory(match.category) : null;
  const alternatives = match.meanings.filter((m) => m !== match.selectedMeaning);
  return (
    <li className="min-w-0 rounded-2xl border-2 border-ink bg-white/70 px-4 py-3">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-poster text-2xl tracking-wide [overflow-wrap:anywhere]">{match.matchedText}</span>
        {match.replacementText !== null ? <span className="text-sm font-semibold text-ink/70 [overflow-wrap:anywhere]">→ {match.replacementText}</span> : null}
      </div>
      {match.meanings.length > 0 ? <span className="block text-sm text-ink/75">{match.selectedMeaning.meaning}</span> : null}
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <Badge tone={SOURCE_TONE[match.recognitionSource]}>{SOURCE_LABEL[match.recognitionSource]}</Badge>
        {category && match.category ? <Badge tone={categoryTone(match.category)}>{category.label}</Badge> : null}
        {match.isAmbiguous ? <Badge tone="coral">{match.meanings.length} meanings</Badge> : null}
        {match.replacementText === null && match.unchangedReason ? <Badge tone="neutral">left unchanged: {match.unchangedReason}</Badge> : null}
        {match.meanings.length > 0 ? (
          <Link to={`/dictionary/${match.primaryEntryId}`} className="text-xs font-semibold underline-offset-4 hover:underline">
            Dictionary entry
          </Link>
        ) : null}
      </div>
      {alternatives.length > 0 ? (
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer font-semibold">Other meanings</summary>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-ink/80">
            {alternatives.map((alt, i) => (
              <li key={`${alt.entryId}-${i}`}>
                {alt.entryId !== match.primaryEntryId ? <span className="font-semibold">{alt.term}: </span> : null}
                {alt.meaning}
                {alt.context ? ` (${alt.context})` : ""}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </li>
  );
}

function Summary({ result }: { result: TranslationResult }) {
  const s = result.processingSummary;
  if (result.status === "FAILED") return null;
  return (
    <p className="mt-4 text-xs text-ink/70" aria-label="Translation summary">
      {s.totalMatches} slang {s.totalMatches === 1 ? "occurrence" : "occurrences"} · {s.replacedMatches} replaced · DFA {s.dfaMatches} · Regex {s.regexMatches} · confirmed by both {s.confirmedByBoth}
      {s.suppressedMatches > 0 ? ` · ${s.suppressedMatches} hidden inside longer matches` : ""}
      {s.ambiguousMatches > 0 ? ` · ${s.ambiguousMatches} with several meanings` : ""}
    </p>
  );
}
