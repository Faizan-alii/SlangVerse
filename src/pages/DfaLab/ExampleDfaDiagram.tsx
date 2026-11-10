/**
 * Static ILLUSTRATION of how one dictionary pattern ("no cap") becomes states.
 *   q0 --no--> q1 --cap--> q2,  q2 accepting, any other token returns to q0.
 * The state numbers here are for the picture only; the real automaton is built from the whole dictionary
 * (its states are listed in the table and statistics on this page). The interactive graph of the real
 * automaton is not built yet.
 */
const states = [
  { id: "q0", x: 130 },
  { id: "q1", x: 340 },
  { id: "q2", x: 550, accepting: true },
] as const;

const transitions = [
  { from: 130, to: 340, label: "no" },
  { from: 340, to: 550, label: "cap" },
] as const;

const Y = 130;
const R = 34;

export function ExampleDfaDiagram() {
  return (
    <svg viewBox="0 0 680 240" className="h-auto w-full" role="img" aria-labelledby="dfa-title dfa-desc">
      <title id="dfa-title">Illustration: how the pattern “no cap” becomes states</title>
      <desc id="dfa-desc">Three states in a row. q0 is the start state. Reading the token “no” moves to q1, reading “cap” moves to q2, which is accepting.</desc>
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill="var(--color-ink)" />
        </marker>
      </defs>

      <line x1={30} y1={Y} x2={130 - R - 4} y2={Y} stroke="var(--color-ink)" strokeWidth={2.5} markerEnd="url(#arrow)" />
      <text x={30} y={Y - 12} className="fill-[var(--color-muted)] font-sans text-[13px]">start</text>

      {transitions.map((t) => (
        <g key={`${t.from}-${t.to}`}>
          <line x1={t.from + R} y1={Y} x2={t.to - R - 4} y2={Y} stroke="var(--color-ink)" strokeWidth={2.5} markerEnd="url(#arrow)" />
          <rect x={(t.from + t.to) / 2 - 26} y={Y - 44} width={52} height={28} rx={14} fill="var(--color-paper)" stroke="var(--color-ink)" strokeWidth={2} />
          <text x={(t.from + t.to) / 2} y={Y - 25} textAnchor="middle" className="font-display text-[15px] font-bold">
            {t.label}
          </text>
        </g>
      ))}

      {states.map((s) => {
        const accepting = "accepting" in s && s.accepting;
        return (
          <g key={s.id}>
            <circle cx={s.x} cy={Y} r={R} fill={accepting ? "var(--color-mint)" : "#fff"} stroke="var(--color-ink)" strokeWidth={2.5} />
            {accepting ? <circle cx={s.x} cy={Y} r={R - 7} fill="none" stroke="var(--color-ink)" strokeWidth={2} /> : null}
            <text x={s.x} y={Y + 6} textAnchor="middle" className="font-display text-[17px] font-bold">
              {s.id}
            </text>
          </g>
        );
      })}

      <text x={340} y={218} textAnchor="middle" className="fill-[var(--color-muted)] font-sans text-[13px]">
        Any other token → back to q0
      </text>
    </svg>
  );
}
