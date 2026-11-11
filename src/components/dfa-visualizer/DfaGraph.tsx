import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { animate } from "motion";
import { Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import type { DfaModel } from "../../automata/visualizer";
import { layoutModel, type GraphLayout, type LayoutEdge, type LayoutNode } from "../../automata/visualizer";
import { cn } from "../../utils/cn";

export type Selection = { kind: "edge"; id: string } | { kind: "state"; id: string } | null;

interface DfaGraphProps {
  model: DfaModel;
  /** The state the automaton is in right now. */
  currentStateId: string;
  /** The edge taken by the latest step, as "from->to", or null. */
  activeEdgeId: string | null;
  /** The symbol read by the latest step, shown on the active edge. */
  activeSymbol: string | null;
  selection: Selection;
  onSelect: (selection: Selection) => void;
  reducedMotion: boolean;
  /** Milliseconds the token dot takes to travel along the active edge. */
  travelMs: number;
}

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4;
const clamp = (value: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));

/**
 * The DFA drawn as SVG from the model's data and the pure layout in `layoutModel`. Nothing here decides what the
 * automaton does: states, edges, labels and highlights are all read from the model and from the execution state.
 */
export function DfaGraph({ model, currentStateId, activeEdgeId, activeSymbol, selection, onSelect, reducedMotion, travelMs }: DfaGraphProps) {
  const layout = useMemo(() => layoutModel(model), [model]);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const { viewBox } = layout;

  // A different automaton gets a fresh view.
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [model.id]);

  const cx = viewBox.x + viewBox.width / 2;
  const cy = viewBox.y + viewBox.height / 2;

  function onPointerDown(event: PointerEvent<SVGSVGElement>) {
    // Touch uses the browser's own scrolling of the diagram box; dragging with a mouse or pen moves the diagram.
    if (event.pointerType === "touch" || (event.target as Element).closest("[data-interactive]")) return;
    drag.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }
  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    const d = drag.current;
    const svg = svgRef.current;
    if (!d || !svg) return;
    const scale = viewBox.width / (svg.clientWidth || viewBox.width) / zoom;
    setPan((p) => ({ x: p.x + (event.clientX - d.x) * scale, y: p.y + (event.clientY - d.y) * scale }));
    drag.current = { ...d, x: event.clientX, y: event.clientY };
  }
  function endDrag(event: PointerEvent<SVGSVGElement>) {
    if (drag.current) event.currentTarget.releasePointerCapture?.(drag.current.pointerId);
    drag.current = null;
  }

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <p className="text-sm text-muted">Click a state or an arrow to inspect it. Drag, scroll or zoom to move around.</p>
        <div className="flex items-center gap-1.5" role="group" aria-label="Diagram view">
          <ZoomButton label="Zoom out" onClick={() => setZoom((z) => clamp(z / 1.25))}>
            <ZoomOut className="size-4" aria-hidden />
          </ZoomButton>
          <span className="w-12 text-center text-sm font-semibold tabular-nums" aria-live="polite" data-testid="zoom-level">
            {Math.round(zoom * 100)}%
          </span>
          <ZoomButton label="Zoom in" onClick={() => setZoom((z) => clamp(z * 1.25))}>
            <ZoomIn className="size-4" aria-hidden />
          </ZoomButton>
          <ZoomButton
            label="Fit to screen"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
          >
            <Maximize2 className="size-4" aria-hidden />
          </ZoomButton>
        </div>
      </div>

      <div className="bg-dots overflow-x-auto overflow-y-hidden rounded-card border-2 border-line bg-paper" data-testid="dfa-scroll">
        <svg
          ref={svgRef}
          viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
          preserveAspectRatio="xMidYMid meet"
          className="block h-auto max-h-[560px] min-h-[240px] w-full cursor-grab select-none active:cursor-grabbing"
          style={{ minWidth: Math.min(Math.round(viewBox.width * 0.8), 780) }}
          role="group"
          aria-label={`DFA diagram for “${model.expression.term}”: ${model.states.length} states, ${model.alphabet.length} symbols, ${model.transitions.length} transitions`}
          data-testid="dfa-diagram"
          data-model={model.id}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onWheel={(event) => {
            if (event.ctrlKey || event.metaKey) setZoom((z) => clamp(z * (event.deltaY < 0 ? 1.1 : 1 / 1.1)));
          }}
          onClick={(event) => {
            if (!(event.target as Element).closest("[data-interactive]")) onSelect(null);
          }}
        >
          <defs>
            <Marker id="dfa-arrow" color="var(--color-ink)" />
            <Marker id="dfa-arrow-dead" color="var(--color-coral-deep)" />
            <Marker id="dfa-arrow-active" color="var(--color-violet-deep)" />
          </defs>
          <g transform={`translate(${cx + pan.x} ${cy + pan.y}) scale(${zoom}) translate(${-cx} ${-cy})`}>
            <StartArrow layout={layout} />
            {layout.edges.map((edge) => (
              <Edge
                key={edge.id}
                edge={edge}
                toDead={model.deadStateId !== null && edge.to === model.deadStateId}
                active={edge.id === activeEdgeId}
                activeSymbol={edge.id === activeEdgeId ? activeSymbol : null}
                selected={selection?.kind === "edge" && selection.id === edge.id}
                onSelect={() => onSelect({ kind: "edge", id: edge.id })}
              />
            ))}
            {layout.nodes.map((node) => (
              <StateNode key={node.id} node={node} current={node.id === currentStateId} selected={selection?.kind === "state" && selection.id === node.id} onSelect={() => onSelect({ kind: "state", id: node.id })} />
            ))}
            {!reducedMotion && activeEdgeId ? <TokenDot layout={layout} edgeId={activeEdgeId} travelMs={travelMs} /> : null}
          </g>
        </svg>
      </div>
    </div>
  );
}

function ZoomButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="inline-flex size-9 items-center justify-center rounded-full border-2 border-ink bg-white hover:bg-lavender">
      {children}
    </button>
  );
}

function Marker({ id, color }: { id: string; color: string }) {
  // The tip is at refX, which is the end of every path (the destination circle's boundary).
  return (
    <marker id={id} viewBox="0 0 10 10" refX="10" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto">
      <path d="M0 0 L10 5 L0 10 z" fill={color} />
    </marker>
  );
}

function StartArrow({ layout }: { layout: GraphLayout }) {
  const a = layout.startArrow;
  return (
    <g data-testid="start-arrow" aria-hidden>
      <line x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} stroke="var(--color-ink)" strokeWidth={2.5} markerEnd="url(#dfa-arrow)" />
      <text x={a.labelBox.x + a.labelBox.width / 2} y={a.labelBox.y + 17} textAnchor="middle" className="fill-[var(--color-muted)] font-sans text-[13px]">
        start
      </text>
    </g>
  );
}

function Edge({ edge, toDead, active, activeSymbol, selected, onSelect }: { edge: LayoutEdge; toDead: boolean; active: boolean; activeSymbol: string | null; selected: boolean; onSelect: () => void }) {
  const stroke = active ? "var(--color-violet-deep)" : toDead ? "var(--color-coral-deep)" : "var(--color-ink)";
  const marker = active ? "url(#dfa-arrow-active)" : toDead ? "url(#dfa-arrow-dead)" : "url(#dfa-arrow)";
  const onKey = (event: KeyboardEvent<SVGGElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect();
    }
  };
  return (
    <g
      data-interactive
      data-edge={edge.id}
      data-active={active}
      data-to-dead={toDead}
      role="button"
      tabIndex={0}
      aria-label={`Transition ${edge.from} to ${edge.to} on ${edge.symbols.join(", ")}`}
      aria-pressed={selected}
      onClick={onSelect}
      onKeyDown={onKey}
      className="cursor-pointer outline-none [&:focus-visible_.edge-path]:stroke-[var(--color-violet)]"
    >
      <path d={edge.path} fill="none" stroke="transparent" strokeWidth={18} />
      <path
        d={edge.path}
        className="edge-path"
        fill="none"
        stroke={stroke}
        strokeWidth={active ? 4.5 : selected ? 3.5 : 2.5}
        strokeDasharray={toDead && !active ? "7 5" : undefined}
        markerEnd={marker}
        data-testid={`edge-path-${edge.id}`}
      />
      <rect
        x={edge.labelBox.x}
        y={edge.labelBox.y}
        width={edge.labelBox.width}
        height={edge.labelBox.height}
        rx={12}
        fill={active ? "var(--color-lavender)" : "var(--color-paper)"}
        stroke={selected || active ? "var(--color-violet-deep)" : "var(--color-ink)"}
        strokeWidth={selected || active ? 2.5 : 1.5}
      />
      <text x={edge.labelX} y={edge.labelY + 5.5} textAnchor="middle" className={cn("font-display text-[15px] font-bold", toDead && !active ? "fill-[var(--color-coral-deep)]" : "fill-[var(--color-ink)]")} data-testid={`edge-label-${edge.id}`}>
        {edge.label}
      </text>
      {activeSymbol !== null ? <title>{`Read ${activeSymbol}`}</title> : null}
    </g>
  );
}

function StateNode({ node, current, selected, onSelect }: { node: LayoutNode; current: boolean; selected: boolean; onSelect: () => void }) {
  const fill = current ? "var(--color-violet)" : node.isDead ? "color-mix(in oklab, var(--color-coral) 28%, white)" : node.isAccepting ? "var(--color-mint)" : "#fff";
  const textClass = current ? "fill-white" : "fill-[var(--color-ink)]";
  const kind = node.isDead ? "dead state" : node.isAccepting ? "accepting state" : "state";
  return (
    <g
      data-interactive
      data-state={node.id}
      data-current={current}
      data-accepting={node.isAccepting}
      data-dead={node.isDead}
      data-initial={node.isInitial}
      role="button"
      tabIndex={0}
      aria-label={`${node.isInitial ? "Initial " : ""}${kind} ${node.label}${current ? ", current" : ""}`}
      aria-pressed={selected}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect();
        }
      }}
      className="cursor-pointer outline-none [&:focus-visible_.node-ring]:stroke-[var(--color-violet)]"
    >
      {selected ? <circle cx={node.x} cy={node.y} r={node.r + 8} fill="none" stroke="var(--color-violet-deep)" strokeWidth={2} strokeDasharray="4 4" /> : null}
      <circle className="node-ring" cx={node.x} cy={node.y} r={node.r} fill={fill} stroke="var(--color-ink)" strokeWidth={node.isDead ? 2.5 : 3} strokeDasharray={node.isDead ? "6 4" : undefined} style={{ transition: "fill 0.25s" }} data-testid={`node-${node.id}`} />
      {node.isAccepting ? <circle cx={node.x} cy={node.y} r={node.r - 6.5} fill="none" stroke="var(--color-ink)" strokeWidth={2.2} data-testid={`inner-ring-${node.id}`} /> : null}
      <text x={node.x} y={node.y + (node.isDead ? 5 : 6)} textAnchor="middle" className={cn("font-display font-bold", node.isDead ? "text-[13px]" : "text-[17px]", textClass)}>
        {node.label}
      </text>
    </g>
  );
}

/** A small dot that travels along the edge the latest step took. Decoration only: it never changes the result. */
function TokenDot({ layout, edgeId, travelMs }: { layout: GraphLayout; edgeId: string; travelMs: number }) {
  const edge = layout.edges.find((e) => e.id === edgeId);
  const dot = useRef<SVGCircleElement | null>(null);
  const pathRef = useRef<SVGPathElement | null>(null);

  useEffect(() => {
    const path = pathRef.current;
    const circle = dot.current;
    if (!edge || !path || !circle || typeof path.getTotalLength !== "function") return;
    const length = path.getTotalLength();
    const controls = animate(0, 1, {
      duration: Math.max(0.15, (travelMs * 0.8) / 1000),
      ease: "easeInOut",
      onUpdate: (t) => {
        const p = path.getPointAtLength(length * t);
        circle.setAttribute("cx", String(p.x));
        circle.setAttribute("cy", String(p.y));
        circle.setAttribute("opacity", "1");
      },
      onComplete: () => circle.setAttribute("opacity", "0"),
    });
    return () => controls.stop();
  }, [edge, travelMs, edgeId]);

  if (!edge) return null;
  return (
    <g aria-hidden pointerEvents="none" data-testid="token-dot">
      <path ref={pathRef} d={edge.path} fill="none" stroke="none" />
      <circle ref={dot} r={7} cx={edge.tip.x} cy={edge.tip.y} fill="var(--color-coral)" stroke="var(--color-ink)" strokeWidth={2} opacity={0} />
    </g>
  );
}
