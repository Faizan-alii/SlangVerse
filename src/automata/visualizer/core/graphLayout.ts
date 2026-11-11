/**
 * Deterministic layout and edge routing for a DFA model. Pure geometry, no React and no randomness: the same model
 * always gives the same picture, and the tests can check the geometry directly.
 *
 * Layout: the non-dead states sit in one row, left to right in q-order. The dead state, when there is one, sits
 * below the middle of the row, so every edge into it is a short, straight, readable line.
 *
 * Edge routing (one drawn edge per (source, destination); symbols that share both are grouped into one label,
 * transitions with different destinations are never merged):
 *   self-loop         a cubic loop above the state (below the dead state), leaving and re-entering the circle
 *   to the right      a straight line between neighbours; a quadratic arc ABOVE for longer jumps
 *   to the left       a quadratic arc BELOW, one lane per edge, so a reverse edge never lies on its forward edge
 *   into the dead     a straight line from the state down to the dead state
 * Every path ends exactly on the destination circle's boundary, so the arrowhead is never hidden behind a node, and
 * every label sits on a white plate beside its own edge.
 */
import type { DfaModel } from "../types.ts";

export const NODE_RADIUS = 30;
const LOOP_HEIGHT = 60;
const ARC_BASE = 40;
const ARC_LANE = 36;
const DEAD_DROP = 150;
const MARGIN_X = 110;
const LABEL_HEIGHT = 24;
const PAD = 28;

export interface LayoutNode {
  id: string;
  label: string;
  x: number;
  y: number;
  r: number;
  isInitial: boolean;
  isAccepting: boolean;
  isDead: boolean;
}

export type EdgeKind = "self" | "straight" | "arc";

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LayoutEdge {
  id: string;
  from: string;
  to: string;
  /** Symbols of every transition from `from` to `to`, in alphabet order. */
  symbols: string[];
  label: string;
  kind: EdgeKind;
  /** SVG path data. */
  path: string;
  /** Where the arrowhead's tip is: on the destination circle's boundary. */
  tip: { x: number; y: number };
  /** The label's plate (top-left origin). */
  labelBox: Box;
  labelX: number;
  labelY: number;
}

export interface GraphLayout {
  nodes: LayoutNode[];
  edges: LayoutEdge[];
  /** The arrow that marks the initial state; it comes from nowhere, not from another state. */
  startArrow: { x1: number; y1: number; x2: number; y2: number; labelBox: Box };
  viewBox: Box;
}

const labelWidth = (text: string) => Math.max(34, Math.round(text.length * 8.6 + 18));

function boxAt(cx: number, cy: number, text: string): Box {
  const width = labelWidth(text);
  return { x: cx - width / 2, y: cy - LABEL_HEIGHT / 2, width, height: LABEL_HEIGHT };
}

const unit = (dx: number, dy: number) => {
  const length = Math.hypot(dx, dy) || 1;
  return { x: dx / length, y: dy / length };
};

export function layoutModel(model: DfaModel): GraphLayout {
  const main = model.states.filter((s) => !s.isDead);
  const dead = model.states.find((s) => s.isDead) ?? null;
  const index = new Map(main.map((s, i) => [s.id, i]));
  const order = (id: string) => model.states.findIndex((s) => s.id === id);

  // Group transitions by (from, to), keeping alphabet order for the symbols.
  const groups = new Map<string, { from: string; to: string; symbols: string[] }>();
  const alphabetRank = new Map(model.alphabet.map((a, i) => [a, i]));
  for (const t of model.transitions) {
    const key = `${t.from}->${t.to}`;
    const g = groups.get(key) ?? { from: t.from, to: t.to, symbols: [] };
    g.symbols.push(t.symbol);
    groups.set(key, g);
  }
  const grouped = [...groups.values()]
    .map((g) => ({ ...g, symbols: g.symbols.sort((a, b) => alphabetRank.get(a)! - alphabetRank.get(b)!) }))
    .sort((a, b) => order(a.from) - order(b.from) || order(a.to) - order(b.to));

  // Spacing: wide enough that the labels of the fan of edges into the dead state do not collide.
  const deadLabels = grouped.filter((g) => dead && g.to === dead.id && g.from !== dead.id).map((g) => labelWidth(g.symbols.join(", ")));
  const rowLabels = grouped.filter((g) => index.has(g.from) && index.has(g.to) && g.from !== g.to && index.get(g.to)! === index.get(g.from)! + 1).map((g) => labelWidth(g.symbols.join(", ")) + 64);
  const loopLabels = grouped.filter((g) => g.from === g.to).map((g) => labelWidth(g.symbols.join(", ")) + 14);
  const spacing = Math.min(320, Math.max(120, deadLabels.length > 0 ? Math.round(Math.max(...deadLabels) * 1.05) + 28 : 120, ...rowLabels, ...loopLabels));

  const hasLoopAbove = grouped.some((g) => g.from === g.to && !(dead && g.from === dead.id));
  const hasArcAbove = grouped.some((g) => index.has(g.from) && index.has(g.to) && index.get(g.to)! > index.get(g.from)! + 1);
  const rowY = hasLoopAbove || hasArcAbove ? 150 : 90;

  const nodes: LayoutNode[] = main.map((s, i) => ({ id: s.id, label: s.label, x: MARGIN_X + i * spacing, y: rowY, r: NODE_RADIUS, isInitial: s.isInitial, isAccepting: s.isAccepting, isDead: false }));
  const rowMid = (nodes[0]!.x + nodes[nodes.length - 1]!.x) / 2;
  if (dead) nodes.push({ id: dead.id, label: dead.label, x: rowMid, y: rowY + DEAD_DROP, r: NODE_RADIUS, isInitial: false, isAccepting: false, isDead: true });
  const at = new Map(nodes.map((n) => [n.id, n]));

  // Lanes for arcs below / above: one per edge, ordered by span so wider arcs sit further out.
  const lanes = (predicate: (i: number, j: number) => boolean) =>
    grouped
      .filter((g) => index.has(g.from) && index.has(g.to) && g.from !== g.to && predicate(index.get(g.from)!, index.get(g.to)!))
      .sort((a, b) => Math.abs(index.get(a.to)! - index.get(a.from)!) - Math.abs(index.get(b.to)! - index.get(b.from)!) || index.get(a.from)! - index.get(b.from)!)
      .map((g) => `${g.from}->${g.to}`);
  const belowLane = new Map(lanes((i, j) => j < i).map((id, rank) => [id, rank]));
  const aboveLane = new Map(lanes((i, j) => j > i + 1).map((id, rank) => [id, rank]));

  const edges: LayoutEdge[] = [];
  for (const g of grouped) {
    const a = at.get(g.from)!;
    const b = at.get(g.to)!;
    const id = `${g.from}->${g.to}`;
    const text = g.symbols.join(", ");

    if (g.from === g.to) {
      const sign = a.isDead ? 1 : -1;
      const dx = a.r * Math.cos((55 * Math.PI) / 180);
      const dy = a.r * Math.sin((55 * Math.PI) / 180) * sign;
      const p1 = { x: a.x - dx, y: a.y + dy };
      const p2 = { x: a.x + dx, y: a.y + dy };
      const c1 = { x: p1.x - 20, y: p1.y + sign * LOOP_HEIGHT };
      const c2 = { x: p2.x + 20, y: p2.y + sign * LOOP_HEIGHT };
      const apexY = (p1.y + 3 * c1.y + 3 * c2.y + p2.y) / 8;
      const labelY = apexY + sign * (LABEL_HEIGHT / 2 + 4);
      edges.push({ id, from: g.from, to: g.to, symbols: g.symbols, label: text, kind: "self", path: `M ${p1.x} ${p1.y} C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${p2.x} ${p2.y}`, tip: p2, labelBox: boxAt(a.x, labelY, text), labelX: a.x, labelY });
      continue;
    }

    const lane = belowLane.get(id);
    const upLane = aboveLane.get(id);
    if (lane !== undefined || upLane !== undefined) {
      const down = lane !== undefined;
      const depth = ARC_BASE + ARC_LANE * (down ? lane! : upLane!);
      const sign = down ? 1 : -1;
      const control = { x: (a.x + b.x) / 2, y: rowY + sign * 2 * depth };
      const su = unit(control.x - a.x, control.y - a.y);
      const eu = unit(control.x - b.x, control.y - b.y);
      const start = { x: a.x + a.r * su.x, y: a.y + a.r * su.y };
      const end = { x: b.x + b.r * eu.x, y: b.y + b.r * eu.y };
      const labelY = rowY + sign * (depth + LABEL_HEIGHT / 2 + 4);
      edges.push({ id, from: g.from, to: g.to, symbols: g.symbols, label: text, kind: "arc", path: `M ${start.x} ${start.y} Q ${control.x} ${control.y} ${end.x} ${end.y}`, tip: end, labelBox: boxAt(control.x, labelY, text), labelX: control.x, labelY });
      continue;
    }

    // Straight edge: neighbours in the row, or any edge into the dead state.
    const u = unit(b.x - a.x, b.y - a.y);
    const start = { x: a.x + a.r * u.x, y: a.y + a.r * u.y };
    const end = { x: b.x - b.r * u.x, y: b.y - b.r * u.y };
    let labelX: number;
    let labelY: number;
    if (b.isDead) {
      // Beside the line, on the side away from the middle, near its upper part.
      const side = a.x < rowMid ? -1 : 1;
      const t = 0.26 + 0.34 * ((index.get(g.from) ?? 0) % 2); // alternate heights so neighbouring labels never share a row
      labelX = start.x + (end.x - start.x) * t + side * (labelWidth(text) / 2 + 8);
      labelY = start.y + (end.y - start.y) * t;
    } else {
      labelX = (start.x + end.x) / 2;
      labelY = (start.y + end.y) / 2 - LABEL_HEIGHT / 2 - 5; // just above its own arrow, between the two circles
    }
    edges.push({ id, from: g.from, to: g.to, symbols: g.symbols, label: text, kind: "straight", path: `M ${start.x} ${start.y} L ${end.x} ${end.y}`, tip: end, labelBox: boxAt(labelX, labelY, text), labelX, labelY });
  }

  const first = nodes[0]!;
  const startArrow = {
    x1: first.x - first.r - 58,
    y1: first.y,
    x2: first.x - first.r,
    y2: first.y,
    labelBox: boxAt(first.x - first.r - 58 + 22, first.y - 24, "start"),
  };

  // Bounds: every node, label plate and the start arrow, plus the extreme points of the paths.
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const grow = (x: number, y: number) => {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  };
  for (const n of nodes) (grow(n.x - n.r, n.y - n.r), grow(n.x + n.r, n.y + n.r));
  for (const e of edges) (grow(e.labelBox.x, e.labelBox.y), grow(e.labelBox.x + e.labelBox.width, e.labelBox.y + e.labelBox.height));
  grow(startArrow.x1, startArrow.y1);
  grow(startArrow.labelBox.x, startArrow.labelBox.y);
  for (const e of edges) {
    for (const m of e.path.matchAll(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g)) grow(Number(m[1]), Number(m[2]));
  }
  const viewBox: Box = { x: Math.floor(minX - PAD), y: Math.floor(minY - PAD), width: Math.ceil(maxX - minX + 2 * PAD), height: Math.ceil(maxY - minY + 2 * PAD) };
  return { nodes, edges, startArrow, viewBox };
}

/** True when two boxes overlap (touching edges do not count). */
export function boxesOverlap(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** True when a box overlaps a circle. */
export function boxHitsCircle(box: Box, cx: number, cy: number, r: number): boolean {
  const nearestX = Math.max(box.x, Math.min(cx, box.x + box.width));
  const nearestY = Math.max(box.y, Math.min(cy, box.y + box.height));
  return Math.hypot(cx - nearestX, cy - nearestY) < r;
}
