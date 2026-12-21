import { useId, useMemo, useState, type FormEvent } from "react";
import { CircleDashed, ListTree, Play } from "lucide-react";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { Chip } from "../../components/ui/Chip";
import { PreviewNotice } from "../../components/ui/PreviewNotice";
import { RegexMatchList } from "../../components/regex/RegexMatchList";
import { RegexRawMatchTable } from "../../components/regex/RegexRawMatchTable";
import { HighlightedRegexMatches, REGEX_STATUS_LABEL, REGEX_STATUS_TONE } from "../../components/regex/RegexRecognition";
import { getRegexEngine, recognizeSlangRegex, summarizeRegistry, type OverlapPolicy, type RegexExecutionResult } from "../../regex";
import type { PreprocessingResult } from "../../preprocessing";
import { useDictionary } from "../../hooks/useDictionary";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { TRANSLATOR_MAX_CHARS } from "../../data/translatorSamples";

const EXAMPLES = ["No cap, bro! That outfit is fire.", "Main character energy, no cap.", "This is better than the alphabet, bet."];
/** Shown as a live example: looked up in the real registry, so the text on screen is the generated source. */
const SHOWCASE = ["no cap", "rizz"];

const POLICIES: Array<{ value: OverlapPolicy; label: string; help: string }> = [
  { value: "maximal", label: "Longest wins", help: "A match inside a longer match is hidden. Partly overlapping matches stay." },
  { value: "all", label: "All matches", help: "Every occurrence is listed, including those inside longer ones." },
  { value: "non-overlapping", label: "No overlap", help: "Greedy, left to right: a match that overlaps one already kept is dropped." },
];

export default function RegexLabPage() {
  useDocumentTitle("Regex Lab");
  const state = useDictionary();
  const dictionary = state.status === "ready" ? state.dictionary : null;
  const engine = useMemo(() => (dictionary ? getRegexEngine(dictionary) : null), [dictionary]);
  const summary = useMemo(() => (engine ? summarizeRegistry(engine) : null), [engine]);
  const showcase = useMemo(() => (engine ? SHOWCASE.map((expression) => engine.registry.patterns.find((p) => p.normalizedExpression === expression)).filter((p) => p !== undefined) : []), [engine]);

  const [input, setInput] = useState("");
  const [policy, setPolicy] = useState<OverlapPolicy>("maximal");
  const [run, setRun] = useState<{ preprocessing: PreprocessingResult; execution: RegexExecutionResult } | null>(null);
  const inputId = useId();
  const execution = run?.execution ?? null;

  function execute(text: string, nextPolicy: OverlapPolicy = policy) {
    if (!engine) return;
    setRun(recognizeSlangRegex(text, engine, { overlapPolicy: nextPolicy }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    execute(input);
  }

  return (
    <>
      <PageHeader
        surface="mint"
        title="Regex Lab"
        description="Run a sentence through the regular expressions generated from the dictionary. Every pattern is escaped, bounded by Unicode word edges, and reports where it matched."
      />

      <div className="container-page mt-6 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        {/* Real registry facts */}
        <section aria-labelledby="registry-title" className="flex min-w-0 flex-col rounded-panel border-2 border-ink bg-white p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="registry-title" className="text-xl font-bold">
              The pattern registry
            </h2>
            <Badge tone="mint">Built from the dictionary</Badge>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Each dictionary expression becomes one regular expression. Dictionary text is escaped, so it is only ever data. The patterns are compiled in groups, longest first, and kept for every sentence.
          </p>

          {showcase.length > 0 ? (
            <div className="mt-5 flex flex-col gap-3">
              <h3 className="font-display text-sm font-bold text-muted">Generated patterns (real)</h3>
              {showcase.map((p) => (
                <div key={p.patternId} className="min-w-0 rounded-card border-2 border-line bg-paper p-3 sm:p-4">
                  <p className="font-display text-sm font-bold">
                    “{p.normalizedExpression}” <span className="font-normal text-muted">· {p.patternId} · entry {p.dictionaryEntryIds.join(", ")}</span>
                  </p>
                  <pre className="mt-2 overflow-x-auto text-xs leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]"><code>{p.regexSource}</code></pre>
                </div>
              ))}
            </div>
          ) : null}

          <h3 className="mt-6 font-display text-sm font-bold text-muted">Registry statistics</h3>
          {summary ? (
            <dl className="mt-2 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3" aria-label="Registry statistics">
              <Stat label="Dictionary entries" value={engine!.report.entryCount} />
              <Stat label="Patterns" value={summary.totalPatterns} />
              <Stat label="Valid patterns" value={summary.validPatterns} />
              <Stat label="Invalid patterns" value={summary.invalidPatterns} />
              <Stat label="Compiled groups" value={summary.chunkCount} />
              <Stat label="Shared by entries" value={summary.duplicatePatterns} />
            </dl>
          ) : (
            <p className="mt-2 text-sm text-muted" aria-busy={state.status === "loading"}>
              {state.status === "error" ? `The dictionary couldn't load: ${state.message}` : "Compiling the dictionary patterns…"}
            </p>
          )}
        </section>

        {/* Controls + result */}
        <div className="flex min-w-0 flex-col gap-4">
          <form onSubmit={handleSubmit} noValidate className="rounded-panel border-2 border-ink bg-lavender p-5 sm:p-7">
            <label htmlFor={inputId} className="font-display text-sm font-bold">
              Input sentence
            </label>
            <textarea
              id={inputId}
              value={input}
              onChange={(event) => setInput(event.target.value.slice(0, TRANSLATOR_MAX_CHARS))}
              maxLength={TRANSLATOR_MAX_CHARS}
              rows={3}
              placeholder="No cap, bro! That outfit is fire."
              spellCheck={false}
              className="mt-2 w-full resize-none rounded-2xl border-2 border-ink bg-white px-4 py-3 font-display text-lg font-bold focus:outline-none"
            />
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Example sentences">
              {EXAMPLES.map((example) => (
                <Chip
                  key={example}
                  disabled={!engine}
                  onClick={() => {
                    setInput(example);
                    execute(example);
                  }}
                >
                  {example.length > 24 ? `${example.slice(0, 22)}…` : example}
                </Chip>
              ))}
            </div>

            <fieldset className="mt-4">
              <legend className="font-display text-sm font-bold">When matches overlap</legend>
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Overlap policy">
                {POLICIES.map((option) => (
                  <Chip
                    key={option.value}
                    selected={policy === option.value}
                    onClick={() => {
                      setPolicy(option.value);
                      if (run) execute(run.preprocessing.originalText, option.value);
                    }}
                  >
                    {option.label}
                  </Chip>
                ))}
              </div>
              <p className="mt-2 text-sm text-muted">{POLICIES.find((o) => o.value === policy)?.help}</p>
            </fieldset>

            <Button type="submit" variant="primary" className="mt-4 w-full" disabled={!engine} icon={<Play className="size-4" aria-hidden />}>
              Run Regex
            </Button>
            <PreviewNotice className="mt-4">The sentence is cleaned and split into tokens first. The regexes run on those tokens, so punctuation never blocks a match. This lab only recognises; the Translator turns the matches into a translation.</PreviewNotice>
          </form>

          <section aria-labelledby="regex-status-title" aria-live="polite" className="rounded-panel border-2 border-ink bg-white p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="regex-status-title" className="text-xl font-bold">
                Result
              </h2>
              {execution ? <Badge tone={REGEX_STATUS_TONE[execution.status]}>{REGEX_STATUS_LABEL[execution.status]}</Badge> : null}
            </div>

            {execution && run ? (
              <>
                {execution.warnings.length > 0 ? <p className="mt-3 text-sm text-muted">{execution.warnings[0]}</p> : null}
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <Stat label="Matches" value={execution.totalMatches} />
                  <Stat label="Tokens read" value={execution.totalTokensProcessed} />
                  <Stat label="Patterns checked" value={execution.totalPatternsChecked} />
                  <Stat label="Patterns matched" value={execution.totalPatternsMatched} />
                </dl>
                {execution.matches.length > 0 ? (
                  <div className="mt-4 rounded-2xl bg-paper px-4 py-3">
                    <p className="font-display text-sm font-bold text-muted">Original, with matched slang marked</p>
                    <HighlightedRegexMatches text={run.preprocessing.originalText} matches={execution.matches} />
                  </div>
                ) : null}
                {dictionary && execution.matches.length > 0 ? (
                  <div className="mt-4">
                    <RegexMatchList execution={execution} dictionary={dictionary} />
                  </div>
                ) : null}
              </>
            ) : (
              <div className="mt-4 flex items-center gap-3 rounded-2xl border-2 border-dashed border-ink/25 px-4 py-4">
                <CircleDashed className="size-5 shrink-0 text-muted" aria-hidden />
                <div>
                  <p className="font-display font-bold">Not run yet</p>
                  <p className="text-sm text-muted">Matched slang will show here.</p>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Raw matches */}
        <section aria-labelledby="raw-title" className="min-w-0 rounded-panel border-2 border-ink bg-white p-5 sm:p-7 lg:col-span-2">
          <div className="flex items-center gap-2">
            <ListTree className="size-5" aria-hidden />
            <h2 id="raw-title" className="text-xl font-bold">
              Raw matches
            </h2>
          </div>
          <p className="mt-1 text-sm text-muted">Every occurrence the regexes found, before the overlap policy hides any. The Translator receives these and combines them with the DFA's results.</p>
          <div className="mt-4">
            {execution && execution.rawMatches.length > 0 ? (
              <RegexRawMatchTable execution={execution} />
            ) : (
              <div className="flex flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-ink/25 px-6 py-10 text-center">
                <CircleDashed className="size-8 text-muted" aria-hidden />
                <p className="font-display font-bold">{execution ? "No matches" : "No matches yet"}</p>
                <p className="max-w-md text-sm text-muted">
                  {execution ? (execution.warnings[0] ?? "No dictionary pattern was found in this text.") : "Each raw match is listed here with its pattern, token range and character range."}
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl bg-paper px-3 py-2.5">
      <dt className="text-muted">{label}</dt>
      <dd className="font-display text-lg font-bold tabular-nums">{typeof value === "number" ? value.toLocaleString("en-US") : value}</dd>
    </div>
  );
}
