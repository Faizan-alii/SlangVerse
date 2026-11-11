import { lazy, Suspense, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Eraser } from "lucide-react";
import { Button } from "../ui/Button";
import { Chip } from "../ui/Chip";
import { PreviewNotice } from "../ui/PreviewNotice";
import { translationSamples, TRANSLATOR_MAX_CHARS } from "../../data/translatorSamples";
import { preprocessText, type PreprocessingResult as PreprocessingOutput } from "../../preprocessing";
import { PreprocessingResult } from "../preprocessing/PreprocessingResult";
// Loaded on demand: the DFA engine is only needed once someone submits text on the full Translator page.
const DfaRecognition = lazy(() => import("../dfa/DfaRecognition").then((module) => ({ default: module.DfaRecognition })));
const LiveTranslation = lazy(() => import("./LiveTranslation").then((module) => ({ default: module.LiveTranslation })));
const RegexRecognition = lazy(() => import("../regex/RegexRecognition").then((module) => ({ default: module.RegexRecognition })));
import type { TranslationSample } from "../../types/slang";
import { cn } from "../../utils/cn";
import { fadeUp, fadeUpSmall, slideIn, stagger } from "../../animations/variants";

type ResultState =
  | { kind: "idle" }
  | { kind: "empty" }
  /** The real Translation Engine result for the submitted text (home preview and full page). */
  | { kind: "live" };

interface TranslatorPanelProps {
  /** Compact mode is used on the home page; full mode on /translator. */
  variant?: "compact" | "full";
}

export function TranslatorPanel({ variant = "full" }: TranslatorPanelProps) {
  const [text, setText] = useState("");
  const [result, setResult] = useState<ResultState>({ kind: "idle" });
  // Real output of the Phase 03 preprocessing engine for the last submitted text.
  /** True while the shown translation was opened from the history (so it is not saved again). */
  const [fromHistory, setFromHistory] = useState(false);
  const [preprocessing, setPreprocessing] = useState<PreprocessingOutput | null>(null);
  const inputId = useId();
  const counterId = useId();

  const remaining = TRANSLATOR_MAX_CHARS - text.length;
  const isFull = variant === "full";

  function runPreview(value: string, fromHistoryLink = false) {
    setFromHistory(fromHistoryLink);
    setPreprocessing(preprocessText(value));
    setResult(value.trim() ? { kind: "live" } : { kind: "empty" });
  }

  // "Open" in the search history links here with ?q=…: fill the box and translate it once, without saving it again.
  const [params] = useSearchParams();
  const queryText = isFull ? params.get("q") : null;
  const openedFor = useRef<string | null>(null);
  useEffect(() => {
    if (queryText === null || openedFor.current === queryText) return;
    openedFor.current = queryText;
    const value = queryText.slice(0, TRANSLATOR_MAX_CHARS);
    setText(value);
    runPreview(value, params.get("from") === "history");
    // runPreview only sets state; the effect is keyed on the query text.
  }, [queryText]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    runPreview(text);
  }

  function applyExample(sample: TranslationSample) {
    setText(sample.input);
    runPreview(sample.input);
  }

  function clear() {
    setText("");
    setFromHistory(false);
    setResult({ kind: "idle" });
    setPreprocessing(null);
  }

  const grid = (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Input side */}
      <motion.form variants={fadeUp} onSubmit={handleSubmit} className="flex flex-col rounded-panel border-2 border-ink bg-white p-5 sm:p-7">
        <div className="flex items-center justify-between">
          <label htmlFor={inputId} className="font-display text-sm font-bold">
            Slang in
          </label>
          <motion.span
            id={counterId}
            key={remaining < 20 ? "warn" : "ok"}
            initial={{ scale: 0.9, opacity: 0.6 }}
            animate={{ scale: 1, opacity: 1 }}
            className={cn("text-sm tabular-nums", remaining < 20 ? "font-semibold text-coral-deep" : "text-muted")}
            aria-live="polite"
          >
            {text.length}/{TRANSLATOR_MAX_CHARS}
          </motion.span>
        </div>

        <textarea
          id={inputId}
          value={text}
          onChange={(event) => {
            setText(event.target.value.slice(0, TRANSLATOR_MAX_CHARS));
            // A result only describes the text it was produced from.
            if (result.kind !== "idle") setResult({ kind: "idle" });
            if (preprocessing) setPreprocessing(null);
          }}
          maxLength={TRANSLATOR_MAX_CHARS}
          aria-describedby={counterId}
          rows={isFull ? 6 : 4}
          placeholder="No cap, that outfit is fire!"
          className="mt-3 w-full flex-1 resize-none bg-transparent font-display text-2xl leading-snug font-semibold placeholder:text-ink/25 focus:outline-none sm:text-3xl"
        />

        <div className="mt-5">
          <p className="mb-2.5 text-sm text-muted">Try a sample</p>
          {/* Variants only play when a parent drives them (the home-page scroll reveal); elsewhere they're inert. */}
          <motion.div variants={stagger(0.06, 0.25)} className="flex flex-wrap gap-2">
            {translationSamples.slice(0, isFull ? translationSamples.length : 3).map((sample) => (
              <motion.span key={sample.id} variants={fadeUpSmall} className="inline-flex">
              <Chip selected={result.kind === "live" && text === sample.input} onClick={() => applyExample(sample)}>
                {sample.input.length > 26 ? `${sample.input.slice(0, 24)}…` : sample.input}
              </Chip>
              </motion.span>
            ))}
          </motion.div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3 border-t border-line pt-5">
          <Button type="submit" variant="primary" icon={<ArrowRight className="size-4" aria-hidden />}>
            Translate
          </Button>
          {isFull || text ? (
            <Button variant="ghost" onClick={clear} disabled={!text && result.kind === "idle"} icon={<Eraser className="size-4" aria-hidden />}>
              Clear
            </Button>
          ) : null}
        </div>
      </motion.form>

      {/* Result side */}
      <motion.section
        variants={slideIn}
        aria-label="Translation result"
        aria-live="polite"
        className={cn(
          "relative flex min-h-[320px] flex-col rounded-panel border-2 border-ink p-5 transition-colors duration-500 sm:p-7",
          result.kind === "live" ? "bg-mint" : "bg-lavender",
        )}
      >
        <p className="font-display text-sm font-bold">Plain English out</p>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={result.kind === "live" ? `live-${text}` : result.kind}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-1 flex-col"
          >
            {result.kind === "live" && preprocessing ? (
              <Suspense fallback={<p className="mt-3 font-display text-xl font-bold text-ink/50" aria-busy="true">Translating…</p>}>
                <LiveTranslation preprocessing={preprocessing} compact={!isFull} recordHistory={!fromHistory} />
              </Suspense>
            ) : (
              <EmptyResult state={result as Exclude<ResultState, { kind: "live" }>} />
            )}
          </motion.div>
        </AnimatePresence>
      </motion.section>
    </div>
  );

  // The compact home preview shows the same real translation in a smaller card; the full Translator page adds the preprocessing, DFA and Regex recognition panels below (two separate engines, not combined).
  if (!isFull) return grid;
  return (
    <div className="flex flex-col gap-4">
      {grid}
      {preprocessing ? <PreprocessingResult result={preprocessing} /> : null}
      {preprocessing?.status === "SUCCESS" ? (
        <Suspense fallback={null}>
          <DfaRecognition preprocessing={preprocessing} />
        </Suspense>
      ) : null}
      {preprocessing?.status === "SUCCESS" ? (
        <Suspense fallback={null}>
          <RegexRecognition preprocessing={preprocessing} />
        </Suspense>
      ) : null}
    </div>
  );
}

function EmptyResult({ state }: { state: Exclude<ResultState, { kind: "live" }> }) {
  return (
    <div className="flex flex-1 flex-col">
      <p className="mt-3 font-display text-2xl leading-snug font-bold text-ink/35 sm:text-3xl">{state.kind === "empty" ? "Type something first." : "Your translation lands here."}</p>
      <div className="mt-auto pt-6">
        <PreviewNotice>Translations use the real dictionary and both recognition engines (DFA and Regex). They replace slang with the dictionary's own wording and cannot judge context.</PreviewNotice>
      </div>
    </div>
  );
}
