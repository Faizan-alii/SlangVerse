/**
 * Static diagram of a real, minimal DFA that accepts exactly "sus".
 *   Q = {q0, q1, q2, q3}, Σ = letters, q0 start, F = {q3}
 *   δ(q0,s)=q1, δ(q1,u)=q2, δ(q2,s)=q3; every other move goes to a trap state (not drawn).
 * It illustrates structure only; nothing here executes. The simulator arrives in Phase 02.
 */
const states = [
  { id: "q0", x: 110 },
  { id: "q1", x: 270 },
  { id: "q2", x: 430 },
  { id: "q3", x: 590, accepting: true },
] as const;

const transitions = [
  { from: 110, to: 270, label: "s" },
  { from: 270, to: 430, label: "u" },
  { from: 430, to: 590, label: "s" },
] as const;

const Y = 130;
const R = 34;

export function ExampleDfaDiagram() {
  return (
    <svg viewBox="0 0 680 240" className="h-auto w-full" role="img" aria-labelledby="dfa-title dfa-desc">
      <title id="dfa-title">Example DFA accepting the word “sus”</title>
      <desc id="dfa-desc">Four states q0 to q3 in a row. q0 is the start state. Reading s moves to q1, u moves to q2, s moves to q3, which is accepting.</desc>
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill="var(--color-ink)" />
        </marker>
      </defs>

      {/* Start arrow */}
      <line x1={20} y1={Y} x2={110 - R - 4} y2={Y} stroke="var(--color-ink)" strokeWidth={2.5} markerEnd="url(#arrow)" />
      <text x={20} y={Y - 12} className="fill-[var(--color-muted)] font-sans text-[13px]">start</text>

      {transitions.map((t) => (
        <g key={`${t.from}-${t.to}`}>
          <line x1={t.from + R} y1={Y} x2={t.to - R - 4} y2={Y} stroke="var(--color-ink)" strokeWidth={2.5} markerEnd="url(#arrow)" />
          <rect x={(t.from + t.to) / 2 - 15} y={Y - 44} width={30} height={28} rx={14} fill="var(--color-paper)" stroke="var(--color-ink)" strokeWidth={2} />
          <text x={(t.from + t.to) / 2} y={Y - 25} textAnchor="middle" className="font-display text-[15px] font-bold">
            {t.label}
          </text>
        </g>
      ))}

      {states.map((s) => {
        const accepting = "accepting" in s && s.accepting;
        return (
          <g key={s.id}>
            <circle cx={s.x} cy={Y} r={R} fill={accepting ? "var(--color-mint)" : "var(--color-white, #fff)"} stroke="var(--color-ink)" strokeWidth={2.5} />
            {accepting ? <circle cx={s.x} cy={Y} r={R - 7} fill="none" stroke="var(--color-ink)" strokeWidth={2} /> : null}
            <text x={s.x} y={Y + 6} textAnchor="middle" className="font-display text-[17px] font-bold">
              {s.id}
            </text>
          </g>
        );
      })}

      <text x={340} y={218} textAnchor="middle" className="fill-[var(--color-muted)] font-sans text-[13px]">
        Any other symbol → trap state (not drawn)
      </text>
    </svg>
  );
}
