/**
 * Plain-English explanations, generated from the model's own data (never typed per automaton).
 */
import type { DfaModel, VizState, VizTransition } from "../types.ts";
import { OTHER_SYMBOL } from "../types.ts";

const quote = (symbol: string) => `‘${symbol}’`;

export function unitName(model: DfaModel, plural = false): string {
  const base = model.level === "token" ? "token" : "letter";
  return plural ? `${base}s` : base;
}

/** The part of the expression matched when the automaton is in this state, e.g. "no" for q1 of "no cap". */
export function matchedPrefix(model: DfaModel, state: VizState): string {
  const parts = model.pattern.slice(0, state.depth);
  return (model.level === "token" ? parts.join(" ") : parts.join("")).replaceAll("␣", " ");
}

export function expressionText(model: DfaModel): string {
  return model.expression.term;
}

export function describeState(model: DfaModel, state: VizState): string {
  const n = model.pattern.length;
  if (state.isDead) return "The trap state. The input can no longer match, and no input can ever leave it.";
  if (state.isInitial && state.isAccepting) return "The start state, and also accepting.";
  if (state.isInitial) return model.kind === "scanner" ? "The start state: nothing of the expression is matched yet, or the scanner has just restarted." : "The start state: nothing has been read yet.";
  if (state.isAccepting) return model.kind === "scanner" ? `The whole expression “${expressionText(model)}” has just been matched. The scanner reports a match here and keeps scanning.` : `The whole expression “${expressionText(model)}” has been read, and nothing more. The string is accepted if it ends here.`;
  return `The first ${state.depth} of ${n} ${unitName(model, n !== 1)} are matched: “${matchedPrefix(model, state)}”.`;
}

export function describeTransition(model: DfaModel, t: VizTransition): string {
  const from = model.states.find((s) => s.id === t.from);
  const to = model.states.find((s) => s.id === t.to);
  if (!from || !to) return `δ(${t.from}, ${t.symbol}) = ${t.to}`;
  const n = model.pattern.length;
  const unit = unitName(model);

  if (model.kind === "exact") {
    if (t.via === "IN_DEAD") return `The automaton is already in the dead state, so ${quote(t.symbol)} keeps it there. The input can no longer be accepted.`;
    if (t.via === "TO_DEAD") {
      if (from.depth >= n) return `${from.id} has already read the whole expression. Any further ${unit} (here ${quote(t.symbol)}) leaves the exact expression behind, so the automaton enters the dead state.`;
      return `In ${from.id} the automaton expects ${quote(model.pattern[from.depth]!)}, but it received ${quote(t.symbol)}. That does not continue the expression, so it enters the dead state.`;
    }
    return to.isAccepting
      ? `On receiving ${quote(t.symbol)} in ${from.id}, the automaton moves to ${to.id}: the whole expression has now been read, so ${to.id} is accepting.`
      : `On receiving ${quote(t.symbol)} in ${from.id}, the automaton moves to ${to.id} because ${to.depth} of ${n} ${unitName(model, true)} of the expression have now been matched.`;
  }

  // Phase 04 scanner
  if (t.via === "DIRECT") {
    return to.isAccepting
      ? `On receiving ${quote(t.symbol)} in ${from.id}, the scanner moves to ${to.id}: the whole expression is matched, so ${to.id} is accepting and a match is reported.`
      : `On receiving ${quote(t.symbol)} in ${from.id}, the scanner moves to ${to.id} because ${to.depth} of ${n} ${unitName(model, true)} are now matched.`;
  }
  if (t.symbol === OTHER_SYMBOL) return `${OTHER_SYMBOL} stands for any token that is not in this automaton's alphabet. It cannot be part of the expression, so the scanner returns to ${to.id} and starts looking again.`;
  if (to.isInitial) return `In ${from.id}, ${quote(t.symbol)} does not continue the expression and cannot start it, so the scanner returns to ${to.id}.`;
  return `In ${from.id}, ${quote(t.symbol)} does not continue the expression, but it can start it again. A failure link takes the scanner to ${to.id}, where ${to.depth} of ${n} ${unitName(model, true)} are matched.`;
}

export function describeLanguage(model: DfaModel): string {
  const text = expressionText(model);
  if (model.kind === "exact") {
    return model.level === "token"
      ? `L = { “${model.pattern.join(" ")}” }: exactly the token sequence “${model.pattern.join(" ")}”, and nothing else.`
      : `L = { “${model.pattern.join("").replaceAll("␣", " ")}” }: exactly these letters in this order, and nothing else.`;
  }
  return `The scanner has no single accepted language. It reads a whole sentence token by token and enters an accepting state each time the tokens “${text}” have just been read, anywhere in the sentence. A sentence contains the expression exactly when an accepting state is entered at least once.`;
}

export function describeKind(model: DfaModel): string {
  if (model.kind === "scanner") return "Token-level · Phase 04 scanner (the real engine)";
  return model.level === "token" ? "Token-level · exact match (educational)" : "Character-level · exact match (educational)";
}

export interface ExplanationSection {
  title: string;
  body: string;
}

/** The "How this DFA works" sections, in the order of the brief. */
export function explainModel(model: DfaModel): ExplanationSection[] {
  const text = expressionText(model);
  const n = model.pattern.length;
  const unit = unitName(model, true);
  const sigma = `Σ = { ${model.alphabet.join(", ")} }`;
  const accepting = model.states.filter((s) => s.isAccepting).map((s) => s.id).join(", ");
  const sections: ExplanationSection[] = [
    { title: "What language is recognised?", body: describeLanguage(model) },
    {
      title: "What is the alphabet?",
      body:
        model.kind === "scanner"
          ? `${sigma}. The ${model.alphabet.length - 1} ${model.level === "token" ? "token" : "letter"}${model.alphabet.length - 1 === 1 ? "" : "s"} of the expression, plus ${OTHER_SYMBOL}, which stands for any other token in a sentence. Reading ${OTHER_SYMBOL} is how the real engine treats words it has never heard of.`
          : `${sigma}. Only the ${unit} that occur in “${text}”. This DFA is defined over Σ only; a symbol outside Σ is reported as invalid input instead of being guessed.`,
    },
    {
      title: "What does each state mean?",
      body: model.states.map((s) => `${s.id}: ${describeState(model, s)}`).join(" "),
    },
    {
      title: "What happens on a valid transition?",
      body: `Each symbol that continues the expression moves the automaton one step forward along the chain q0 → … → ${model.states.find((s) => s.depth === n && !s.isDead)?.id ?? "the last state"}. After ${n} correct ${unit} the whole expression has been read.`,
    },
  ];
  if (model.deadStateId !== null) {
    sections.push(
      { title: "What happens on an invalid sequence?", body: `The first symbol that is not the expected one sends the automaton to the dead state. For example, in q0 the only symbol that does not lead there is ${quote(model.pattern[0]!)}.` },
      { title: "Why does the machine enter the dead state?", body: "The dead state is a trap: it is not accepting, and every symbol of Σ loops back to it, so once the machine is there no input can reach an accepting state. Making it explicit is what makes the transition function total (a transition for every state and every symbol)." },
    );
  } else {
    sections.push(
      { title: "What happens on an invalid sequence?", body: `Nothing is ever “invalid” for the scanner. A symbol that does not continue the expression sends it back to q0 or, through a failure link, to a state that still matches the end of what was read. There is no dead state, because the scanner has to keep looking for the expression later in the sentence.` },
      { title: "Why is there no dead state?", body: "A dead state would stop the scanner for good after the first wrong token, and it would miss an expression that starts later in the sentence. The Phase 04 transition function therefore sends every non-continuing symbol back towards q0 instead." },
    );
  }
  sections.push({
    title: "When is a string accepted?",
    body:
      model.kind === "exact"
        ? `The string is accepted when, after the last symbol, the automaton is in an accepting state (F = { ${accepting} }). That happens only for exactly “${model.pattern.join(model.level === "token" ? " " : "").replaceAll("␣", " ")}”.`
        : `The scanner reports a match every time it enters an accepting state (F = { ${accepting} }). The sentence contains “${text}” exactly when that happens at least once.`,
  });
  return sections;
}
