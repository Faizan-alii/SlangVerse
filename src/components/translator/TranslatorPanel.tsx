import { lazy, Suspense, useId, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, Copy, Eraser, Sparkles } from "lucide-react";
import { Button } from "../ui/Button";
import { Chip } from "../ui/Chip";
import { PreviewNotice } from "../ui/PreviewNotice";
import { translationSamples, TRANSLATOR_MAX_CHARS } from "../../data/translatorSamples";
import { getSlangById } from "../../data/mockSlangData";
import { findSample } from "../../utils/slangFilters";
import { preprocessText, type PreprocessingResult as PreprocessingOutput } from "../../preprocessing";
import { PreprocessingResult } from "../preprocessing/PreprocessingResult";
// Loaded on demand: the DFA engine is only needed once someone submits text on the full Translator page.
const DfaRecognition = lazy(() => import("../dfa/DfaRecognition").then((module) => ({ default: module.DfaRecognition })));
const RegexRecognition = lazy(() => import("../regex/RegexRecognition").then((module) => ({ default: module.RegexRecognition })));
import { useCopyToClipboard } from "../../hooks/useCopyToClipboard";
import type { SlangEntry, TranslationSample } from "../../types/slang";
import { cn } from "../../utils/cn";
import { fadeUp, fadeUpSmall, slideIn, stagger } from "../../animations/variants";

type ResultState =
  | { kind: "idle" }
  | { kind: "empty" }
  | { kind: "unmatched"; input: string }
  | { kind: "sample"; sample: TranslationSample; slang: SlangEntry[] };

interface TranslatorPanelProps {
  /** Compact mode is used on the home page; full mode on /translator. */
  variant?: "compact" | "full";
}

export function TranslatorPanel({ variant = "full" }: TranslatorPanelProps) {
  const [text, setText] = useState("");
  const [result, setResult] = useState<ResultState>({ kind: "idle" });
  // Real output of the Phase 03 preprocessing engine for the last submitted text.
  const [preprocessing, setPreprocessing] = useState<PreprocessingOutput | null>(null);
  const { status: copyStatus, copy } = useCopyToClipboard();
  const inputId = useId();
  const counterId = useId();

  const remaining = TRANSLATOR_MAX_CHARS - text.length;
  const isFull = variant === "full";

  function runPreview(value: string) {
    setPreprocessing(preprocessText(value));
    if (!value.trim()) {
      setResult({ kind: "empty" });
      return;
    }
    const sample = findSample(translationSamples, value);
    if (!sample) {
      setResult({ kind: "unmatched", input: value });
      return;
    }
    const slang = sample.slangIds.map(getSlangById).filter((entry): entry is SlangEntry => Boolean(entry));
    setResult({ kind: "sample", sample, slang });
  }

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
              <Chip selected={result.kind === "sample" && result.sample.id === sample.id} onClick={() => applyExample(sample)}>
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
          result.kind === "sample" ? "bg-mint" : "bg-lavender",
        )}
      >
        <p className="font-display text-sm font-bold">Plain English out</p>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={result.kind === "sample" ? result.sample.id : result.kind}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-1 flex-col"
          >
            {result.kind === "sample" ? (
              <SampleResult result={result} isFull={isFull} copyStatus={copyStatus} onCopy={() => copy(result.sample.output)} />
            ) : (
              <EmptyResult state={result} />
            )}
          </motion.div>
        </AnimatePresence>
      </motion.section>
    </div>
  );

  // The compact home preview is unchanged; the full Translator page adds the preprocessing, DFA and Regex recognition panels below (two separate engines, not combined).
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

function SampleResult({
  result,
  isFull,
  copyStatus,
  onCopy,
}: {
  result: Extract<ResultState, { kind: "sample" }>;
  isFull: boolean;
  copyStatus: "idle" | "copied" | "error";
  onCopy: () => void;
}) {
  return (
    <>
      <p className="mt-3 font-display text-2xl leading-snug font-bold sm:text-3xl">{result.sample.output}</p>

      <div className="mt-6">
        <p className="mb-2.5 text-sm font-medium text-ink/70">Slang spotted</p>
        <ul className={cn(isFull ? "grid gap-2 sm:grid-cols-2" : "flex flex-wrap gap-2")}>
          {result.slang.map((entry) =>
            isFull ? (
              <li key={entry.id} className="rounded-2xl border-2 border-ink bg-white/70 px-4 py-3">
                <span className="font-poster text-2xl tracking-wide">{entry.term}</span>
                <span className="block text-sm text-ink/75">{entry.meaning}</span>
              </li>
            ) : (
              <li key={entry.id} className="rounded-full border-2 border-ink bg-white/70 px-3 py-1 text-sm font-semibold">
                {entry.term} → {entry.meaning.split(/[;,]/)[0]}
              </li>
            ),
          )}
        </ul>
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-ink/10 px-3 py-1 text-xs font-semibold">
          <Sparkles className="size-3.5" aria-hidden /> Hand-written sample · Phase 01
        </span>
        <Button variant="outline" size="sm" onClick={onCopy} aria-label="Copy translation">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={copyStatus}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="inline-flex items-center gap-1.5"
            >
              {copyStatus === "copied" ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
              {copyStatus === "copied" ? "Copied" : copyStatus === "error" ? "Copy failed" : "Copy"}
            </motion.span>
          </AnimatePresence>
        </Button>
      </div>
    </>
  );
}

function EmptyResult({ state }: { state: Exclude<ResultState, { kind: "sample" }> }) {
  return (
    <div className="flex flex-1 flex-col">
      <p className="mt-3 font-display text-2xl leading-snug font-bold text-ink/35 sm:text-3xl">
        {state.kind === "empty" ? "Type something first." : state.kind === "unmatched" ? "No sample for that one yet." : "Your translation lands here."}
      </p>
      <div className="mt-auto pt-6">
        {state.kind === "unmatched" ? (
          <PreviewNotice>
            The real translation engine (DFA + regex) arrives in a later phase. For now, only the sample phrases on the left have prepared answers.
          </PreviewNotice>
        ) : (
          <PreviewNotice>Phase 01 preview: results come from hand-written samples, not a live engine.</PreviewNotice>
        )}
      </div>
    </div>
  );
}
