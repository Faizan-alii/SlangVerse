import type { ExpressionInfo } from "../../automata/visualizer";
import { cn } from "../../utils/cn";

export type ModelChoice = "scanner" | "exact-token" | "exact-character";

export interface ModelChoiceOption {
  value: ModelChoice;
  label: string;
  type: string;
  description: string;
  disabledReason?: string;
}

interface DfaSelectorProps {
  expressions: ExpressionInfo[];
  expressionId: string;
  onExpression: (id: string) => void;
  options: ModelChoiceOption[];
  choice: ModelChoice;
  onChoice: (choice: ModelChoice) => void;
}

/** Pick an expression, then which automaton for it to show. Both lists come from real data. */
export function DfaSelector({ expressions, expressionId, onExpression, options, choice, onChoice }: DfaSelectorProps) {
  return (
    <div>
      <h3 className="font-display text-sm font-bold text-muted" id="dfa-expression-label">
        1. Choose a slang expression
      </h3>
      <div role="radiogroup" aria-labelledby="dfa-expression-label" className="mt-2 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {expressions.map((e) => {
          const selected = e.id === expressionId;
          return (
            <button
              key={e.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onExpression(e.id)}
              className={cn(
                "min-w-0 rounded-2xl border-2 border-ink px-4 py-3 text-left transition-colors duration-200",
                selected ? "bg-ink text-paper" : "bg-white hover:bg-lavender",
              )}
            >
              <span className="block font-poster text-2xl leading-none tracking-wide [overflow-wrap:anywhere]">{e.term}</span>
              <span className={cn("mt-1 block text-sm leading-snug", selected ? "text-paper/80" : "text-muted")}>{shortMeaning(e.meaning)}</span>
            </button>
          );
        })}
      </div>

      <h3 className="mt-5 font-display text-sm font-bold text-muted" id="dfa-model-label">
        2. Choose the automaton
      </h3>
      <div role="radiogroup" aria-labelledby="dfa-model-label" className="mt-2 grid gap-2.5 md:grid-cols-3">
        {options.map((o) => {
          const selected = o.value === choice;
          const disabled = o.disabledReason !== undefined;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              onClick={() => onChoice(o.value)}
              className={cn(
                "min-w-0 rounded-2xl border-2 px-4 py-3 text-left transition-colors duration-200",
                disabled ? "border-ink/25 bg-paper text-muted" : "border-ink",
                !disabled && (selected ? "bg-violet text-ink" : "bg-white hover:bg-lavender"),
              )}
            >
              <span className="block font-display font-bold">{o.label}</span>
              <span className="mt-0.5 block text-xs font-semibold uppercase tracking-wide opacity-70">{o.type}</span>
              <span className="mt-1 block text-sm leading-snug">{disabled ? o.disabledReason : o.description}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function shortMeaning(meaning: string): string {
  const first = meaning.split(";")[0]!.trim().replace(/\.$/, "");
  return first.length > 70 ? `${first.slice(0, 68)}…` : first;
}
