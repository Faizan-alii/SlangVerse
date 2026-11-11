import { useMemo, useState } from "react";
import { buildExpressionModels, describeKind, type DfaModel, type ExpressionInfo, type ExpressionModels } from "../../automata/visualizer";
import { useDfaPlayback } from "../../hooks/useDfaPlayback";
import { SPEED_MILLISECONDS } from "../../automata/visualizer";
import { prefersReducedMotion } from "../../utils/motionPreference";
import { Badge } from "../ui/Badge";
import { DfaExecutionTrace } from "./DfaExecutionTrace";
import { DfaExplanationPanel } from "./DfaExplanationPanel";
import { DfaGraph, type Selection } from "./DfaGraph";
import { DfaInfoPanel } from "./DfaInfoPanel";
import { DfaInspector } from "./DfaInspector";
import { DfaLegend } from "./DfaLegend";
import { DfaSelector, type ModelChoice, type ModelChoiceOption } from "./DfaSelector";
import { DfaSimulator } from "./DfaSimulator";
import { DfaTransitionTable } from "./DfaTransitionTable";

/** The expressions offered, in order. Only those present in the dictionary are shown. */
export const VISUALIZER_EXPRESSION_IDS = ["rizz", "sus", "no-cap", "lowkey", "delulu", "let-him-cook", "main-character-energy"] as const;

interface DfaVisualizerProps {
  /** Looks an expression up in the dictionary (term and meaning come from there). */
  getExpression: (id: string) => ExpressionInfo | undefined;
}

function exampleInputs(model: DfaModel): Array<{ text: string; label: string }> {
  const join = (parts: string[]) => (model.level === "token" ? parts.join(" ") : parts.join("")).replaceAll("␣", " ");
  const whole = join(model.pattern);
  if (model.kind === "scanner") {
    const list = [
      { text: `lol ${whole} lol`, label: "inside a sentence" },
      { text: `${model.pattern[0]} ${whole}`, label: "restart (failure link)" },
      { text: "nothing to see here", label: "no match" },
    ];
    return list;
  }
  const list = [{ text: whole, label: "exact" }];
  if (model.pattern.length > 1) list.push({ text: join(model.pattern.slice(0, -1)), label: "incomplete" });
  list.push({ text: `${whole}${model.level === "token" ? " " : ""}${model.pattern[0]!.replaceAll("␣", " ")}`, label: "one extra" });
  list.push({ text: model.level === "token" ? "xyz" : "#", label: "not in Σ" });
  return list;
}

export function DfaVisualizer({ getExpression }: DfaVisualizerProps) {
  const expressions = useMemo(() => VISUALIZER_EXPRESSION_IDS.map(getExpression).filter((e): e is ExpressionInfo => e !== undefined), [getExpression]);
  const [expressionId, setExpressionId] = useState<string>(expressions[0]?.id ?? "");
  const [choice, setChoice] = useState<ModelChoice>("scanner");
  const [selection, setSelection] = useState<Selection>(null);

  const expression = expressions.find((e) => e.id === expressionId) ?? expressions[0];
  const built = useMemo<ExpressionModels | null>(() => (expression ? buildExpressionModels(expression) : null), [expression]);

  const options: ModelChoiceOption[] = built
    ? [
        { value: "scanner", label: "Sentence scanner", type: "Token-level · Phase 04 (real engine)", description: "The automaton the translator runs, built from this expression. It scans a whole sentence." },
        { value: "exact-token", label: "Exact tokens", type: "Token-level · educational", description: "Accepts only this exact word sequence. Anything else ends in the dead state." },
        { value: "exact-character", label: "Exact letters", type: "Character-level · educational", description: "Accepts only this exact spelling, letter by letter.", ...(built.exactCharacter ? {} : { disabledReason: built.characterUnavailableReason ?? "Not available for this expression." }) },
      ]
    : [];
  const effectiveChoice: ModelChoice = choice === "exact-character" && built && !built.exactCharacter ? "scanner" : choice;
  const model = built ? (effectiveChoice === "scanner" ? built.scanner : effectiveChoice === "exact-token" ? built.exactToken : built.exactCharacter!) : null;

  if (!expression || !model) return <p className="text-sm text-muted">None of the visualizer expressions are in the dictionary.</p>;
  return (
    <VisualizerBody
      model={model}
      expressions={expressions}
      expressionId={expression.id}
      options={options}
      choice={effectiveChoice}
      selection={selection}
      onExpression={(id) => {
        setExpressionId(id);
        setSelection(null);
      }}
      onChoice={(next) => {
        setChoice(next);
        setSelection(null);
      }}
      onSelect={setSelection}
    />
  );
}

interface BodyProps {
  model: DfaModel;
  expressions: ExpressionInfo[];
  expressionId: string;
  options: ModelChoiceOption[];
  choice: ModelChoice;
  selection: Selection;
  onExpression: (id: string) => void;
  onChoice: (choice: ModelChoice) => void;
  onSelect: (selection: Selection) => void;
}

function VisualizerBody({ model, expressions, expressionId, options, choice, selection, onExpression, onChoice, onSelect }: BodyProps) {
  const playback = useDfaPlayback(model);
  const reducedMotion = prefersReducedMotion();
  const activeEdgeId = playback.last ? `${playback.last.from}->${playback.last.to}` : null;
  const examples = useMemo(() => exampleInputs(model), [model]);

  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby="dfa-select-title" className="rounded-panel border-2 border-ink bg-white p-5 sm:p-7">
        <h2 id="dfa-select-title" className="sr-only">
          Choose a DFA
        </h2>
        <DfaSelector expressions={expressions} expressionId={expressionId} onExpression={onExpression} options={options} choice={choice} onChoice={onChoice} />
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.7fr_1fr]">
        <section aria-labelledby="dfa-diagram-title" className="min-w-0 rounded-panel border-2 border-ink bg-white p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="dfa-diagram-title" className="text-xl font-bold">
              DFA for “{model.expression.term}”
            </h2>
            <Badge tone={model.kind === "scanner" ? "mint" : "violet"}>{describeKind(model)}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted">
            {model.kind === "scanner"
              ? "Reads one token at a time and returns to q0 when the sentence stops matching. It never dies, because the expression may start later."
              : model.level === "token"
                ? "Defined only over the tokens of the expression. The dashed arrows lead to the dead state."
                : "Defined only over the letters of the expression. The dashed arrows lead to the dead state."}
          </p>
          <div className="mt-4">
            <DfaGraph
              model={model}
              currentStateId={playback.current}
              activeEdgeId={activeEdgeId}
              activeSymbol={playback.last?.symbol ?? null}
              selection={selection}
              onSelect={onSelect}
              reducedMotion={reducedMotion}
              travelMs={SPEED_MILLISECONDS[playback.state.speed]}
            />
          </div>
          <DfaLegend hasDeadState={model.deadStateId !== null} />
          <div className="mt-4" aria-live="polite">
            <DfaInspector model={model} selection={selection} />
          </div>
        </section>

        <section aria-labelledby="dfa-sim-title" className="min-w-0 rounded-panel border-2 border-ink bg-lavender p-5 sm:p-7">
          <h2 id="dfa-sim-title" className="text-xl font-bold">
            Input simulator
          </h2>
          <div className="mt-4">
            <DfaSimulator
              model={model}
              state={playback.state}
              steps={playback.steps}
              current={playback.current}
              last={playback.last}
              next={playback.next}
              complete={playback.complete}
              examples={examples}
              actions={playback}
            />
          </div>
        </section>
      </div>

      <section aria-labelledby="dfa-trace-title" className="min-w-0 rounded-panel border-2 border-ink bg-white p-5 sm:p-7">
        <h2 id="dfa-trace-title" className="text-xl font-bold">
          Execution trace
        </h2>
        <div className="mt-4">
          <DfaExecutionTrace steps={playback.steps} />
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-labelledby="dfa-table-title" className="min-w-0 rounded-panel border-2 border-ink bg-white p-5 sm:p-7">
          <h2 id="dfa-table-title" className="text-xl font-bold">
            Transition table
          </h2>
          <p className="mt-1 mb-4 text-sm text-muted">Generated from the same data as the diagram. Rows into the dead state are tinted.</p>
          <DfaTransitionTable model={model} currentStateId={playback.current} lastStep={playback.last} onSelectEdge={(id) => onSelect({ kind: "edge", id })} />
        </section>
        <section aria-labelledby="dfa-info-title" className="min-w-0 rounded-panel border-2 border-ink bg-white p-5 sm:p-7">
          <h2 id="dfa-info-title" className="text-xl font-bold">
            About this DFA
          </h2>
          <div className="mt-4">
            <DfaInfoPanel model={model} />
          </div>
        </section>
      </div>

      <section aria-labelledby="dfa-how-title" className="min-w-0 rounded-panel border-2 border-ink bg-white p-5 sm:p-7">
        <h2 id="dfa-how-title" className="text-xl font-bold">
          How This DFA Works
        </h2>
        <div className="mt-4">
          <DfaExplanationPanel model={model} />
        </div>
      </section>
    </div>
  );
}
