import { explainModel, type DfaModel } from "../../automata/visualizer";

/** "How this DFA works": every sentence is generated from the selected model, not typed per automaton. */
export function DfaExplanationPanel({ model }: { model: DfaModel }) {
  const sections = explainModel(model);
  return (
    <div>
      <p className="text-sm leading-relaxed text-ink/85">
        {model.level === "token" ? "This automaton reads whole words (tokens), not letters." : "This automaton reads single letters (a space is written ␣)."} In the formal definition M = (Q, Σ, δ, q0, F):
        Q is the set of states, Σ the alphabet, δ the transition function, q0 the start state and F the accepting states.
      </p>
      <dl className="mt-4 grid gap-3 md:grid-cols-2">
        {sections.map((section) => (
          <div key={section.title} className="rounded-2xl bg-paper px-4 py-3">
            <dt className="font-display text-sm font-bold">{section.title}</dt>
            <dd className="mt-1 text-sm leading-relaxed text-ink/85">{section.body}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
