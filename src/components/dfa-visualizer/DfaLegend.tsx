import type { ReactNode } from "react";

/** A legend drawn with the same shapes, colours and stroke styles the diagram uses. */
export function DfaLegend({ hasDeadState }: { hasDeadState: boolean }) {
  return (
    <ul aria-label="Legend" className="mt-4 grid grid-cols-1 gap-x-4 gap-y-2.5 text-sm min-[440px]:grid-cols-2 sm:grid-cols-3">
      <Item label="Start state" note="arrow from nowhere">
        <svg viewBox="0 0 70 34" className="h-8 w-[70px]" aria-hidden>
          <defs>
            <marker id="lg-arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto">
              <path d="M0 0 L10 5 L0 10 z" fill="var(--color-ink)" />
            </marker>
          </defs>
          <line x1="2" y1="17" x2="26" y2="17" stroke="var(--color-ink)" strokeWidth="2.5" markerEnd="url(#lg-arrow)" />
          <circle cx="44" cy="17" r="14" fill="#fff" stroke="var(--color-ink)" strokeWidth="2.5" />
        </svg>
      </Item>
      <Item label="Normal state">
        <Circle fill="#fff" />
      </Item>
      <Item label="Accepting state" note="double circle">
        <Circle fill="var(--color-mint)" double />
      </Item>
      {hasDeadState ? (
        <Item label="Dead state" note="trap, dashed">
          <Circle fill="color-mix(in oklab, var(--color-coral) 28%, white)" dashed />
        </Item>
      ) : null}
      <Item label="Active state" note="current">
        <Circle fill="var(--color-violet)" />
      </Item>
      <Item label="Active transition" note="just taken">
        <Line color="var(--color-violet-deep)" width={4.5} id="lg-active" />
      </Item>
      {hasDeadState ? (
        <Item label="Transition to dead state" note="dashed">
          <Line color="var(--color-coral-deep)" width={2.5} dashed id="lg-dead" />
        </Item>
      ) : null}
    </ul>
  );
}

function Item({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <li className="flex min-w-0 items-center gap-2.5">
      {children}
      <span className="min-w-0">
        <span className="font-semibold">{label}</span>
        {note ? <span className="block text-xs text-muted">{note}</span> : null}
      </span>
    </li>
  );
}

function Circle({ fill, double = false, dashed = false }: { fill: string; double?: boolean; dashed?: boolean }) {
  return (
    <svg viewBox="0 0 34 34" className="size-8 shrink-0" aria-hidden>
      <circle cx="17" cy="17" r="14" fill={fill} stroke="var(--color-ink)" strokeWidth="2.5" strokeDasharray={dashed ? "5 3.5" : undefined} />
      {double ? <circle cx="17" cy="17" r="9.5" fill="none" stroke="var(--color-ink)" strokeWidth="2" /> : null}
    </svg>
  );
}

function Line({ color, width, dashed = false, id }: { color: string; width: number; dashed?: boolean; id: string }) {
  return (
    <svg viewBox="0 0 70 20" className="h-5 w-[70px] shrink-0" aria-hidden>
      <defs>
        <marker id={id} viewBox="0 0 10 10" refX="10" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto">
          <path d="M0 0 L10 5 L0 10 z" fill={color} />
        </marker>
      </defs>
      <line x1="2" y1="10" x2="66" y2="10" stroke={color} strokeWidth={width} strokeDasharray={dashed ? "7 5" : undefined} markerEnd={`url(#${id})`} />
    </svg>
  );
}
