import { describe, expect, it } from "vitest";
import { boxHitsCircle, boxesOverlap, layoutModel, NODE_RADIUS, type GraphLayout } from "./graphLayout";
import { buildExpressionModels } from "./modelBuilder";
import { DEAD_STATE_ID, type DfaModel } from "../types";
import { createDictionary } from "../../../services/slang/slangRepository";
import { realFiles, realVerification } from "../../../test/fixtures";

const dictionary = createDictionary(realFiles, realVerification);
const IDS = ["rizz", "sus", "no-cap", "lowkey", "delulu", "let-him-cook", "main-character-energy"];
const models: DfaModel[] = IDS.flatMap((id) => {
  const e = dictionary.byId.get(id)!;
  const m = buildExpressionModels({ id, term: e.term, meaning: e.meaning });
  return [m.scanner, m.exactToken, ...(m.exactCharacter ? [m.exactCharacter] : [])];
});
const numbers = (path: string) => [...path.matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
const startOf = (path: string) => ({ x: numbers(path)[0]!, y: numbers(path)[1]! });
const endOf = (path: string) => {
  const n = numbers(path);
  return { x: n[n.length - 2]!, y: n[n.length - 1]! };
};
const centre = (layout: GraphLayout, id: string) => layout.nodes.find((n) => n.id === id)!;
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe("diagram consistency with the transition data", () => {
  it("is deterministic: the same model always gives the same layout", () => {
    for (const model of models) expect(JSON.stringify(layoutModel(model))).toBe(JSON.stringify(layoutModel(structuredClone(model))));
  });

  it("represents every transition exactly once, grouped only by (source, destination)", () => {
    for (const model of models) {
      const layout = layoutModel(model);
      const fromEdges = layout.edges.flatMap((e) => e.symbols.map((symbol) => `${e.from}|${symbol}|${e.to}`)).sort();
      const fromModel = model.transitions.map((t) => `${t.from}|${t.symbol}|${t.to}`).sort();
      expect(fromEdges, model.id).toEqual(fromModel);
      expect(new Set(layout.edges.map((e) => e.id)).size).toBe(layout.edges.length);
      const pairs = new Set(model.transitions.map((t) => `${t.from}->${t.to}`));
      expect(layout.edges.length, model.id).toBe(pairs.size);
      for (const e of layout.edges) expect(e.label).toBe(e.symbols.join(", "));
    }
  });

  it("never merges transitions with different destinations", () => {
    const layout = layoutModel(models.find((m) => m.id === "no-cap:token-scanner")!);
    const fromQ2 = layout.edges.filter((e) => e.from === "q2");
    expect(fromQ2.map((e) => [e.to, e.label]).sort()).toEqual([["q0", "cap, ⊥"], ["q1", "no"]]);
  });

  it("has one node per state, with the start arrow pointing at the initial state from nowhere", () => {
    for (const model of models) {
      const layout = layoutModel(model);
      expect(layout.nodes.map((n) => n.id).sort()).toEqual(model.states.map((s) => s.id).sort());
      const q0 = centre(layout, model.initialStateId);
      expect(layout.startArrow.x2).toBeCloseTo(q0.x - NODE_RADIUS);
      expect(layout.startArrow.y2).toBeCloseTo(q0.y);
      expect(layout.startArrow.x1).toBeLessThan(layout.startArrow.x2 - 30);
      // The start arrow is not an edge between states.
      expect(layout.edges.every((e) => model.states.some((s) => s.id === e.from) && model.states.some((s) => s.id === e.to))).toBe(true);
    }
  });
});

describe("edge geometry", () => {
  it("every arrowhead tip lies exactly on its destination circle, so it is never hidden behind a node", () => {
    for (const model of models) {
      const layout = layoutModel(model);
      for (const e of layout.edges) {
        const tip = endOf(e.path);
        expect(tip.x, `${model.id} ${e.id}`).toBeCloseTo(e.tip.x, 3);
        expect(tip.y).toBeCloseTo(e.tip.y, 3);
        expect(dist(tip, centre(layout, e.to)), `${model.id} ${e.id} tip`).toBeCloseTo(NODE_RADIUS, 0);
      }
    }
  });

  it("every edge starts on the boundary of its source circle", () => {
    for (const model of models) {
      const layout = layoutModel(model);
      for (const e of layout.edges) expect(dist(startOf(e.path), centre(layout, e.from)), `${model.id} ${e.id} start`).toBeCloseTo(NODE_RADIUS, 0);
    }
  });

  it("self-loops are curved loops above the state (below the dead state) that leave and re-enter the same circle", () => {
    for (const model of models) {
      const layout = layoutModel(model);
      for (const e of layout.edges.filter((x) => x.from === x.to)) {
        const n = centre(layout, e.from);
        expect(e.kind).toBe("self");
        expect(e.path).toMatch(/\bC\b/);
        expect(dist(startOf(e.path), n)).toBeCloseTo(NODE_RADIUS, 0);
        expect(dist(endOf(e.path), n)).toBeCloseTo(NODE_RADIUS, 0);
        expect(startOf(e.path).x).toBeLessThan(endOf(e.path).x); // arrow enters on the right
        const labelAbove = e.labelBox.y + e.labelBox.height / 2 < n.y;
        expect(labelAbove, `${model.id} ${e.id}`).toBe(!n.isDead);
      }
    }
  });

  it("a reverse edge never lies on its forward edge: it is an arc on the other side", () => {
    const layout = layoutModel(models.find((m) => m.id === "no-cap:token-scanner")!);
    const forward = layout.edges.find((e) => e.id === "q1->q2")!;
    const reverse = layout.edges.find((e) => e.id === "q2->q1")!;
    expect(forward.kind).toBe("straight");
    expect(reverse.kind).toBe("arc");
    expect(forward.path).not.toBe(reverse.path);
    expect(reverse.labelY).toBeGreaterThan(centre(layout, "q1").y); // below the row
    expect(forward.labelY).toBeLessThan(centre(layout, "q1").y); // above the line
  });

  it("longer backward edges use separate lanes, so parallel arcs never coincide", () => {
    for (const model of models.filter((m) => m.kind === "scanner")) {
      const arcs = layoutModel(model).edges.filter((e) => e.kind === "arc");
      expect(new Set(arcs.map((e) => e.path)).size).toBe(arcs.length);
      expect(new Set(arcs.map((e) => Math.round(e.labelY))).size, model.id).toBe(arcs.length);
    }
  });

  it("the dead state sits below the row with one straight edge from each state that can reach it", () => {
    for (const model of models.filter((m) => m.kind === "exact")) {
      const layout = layoutModel(model);
      const dead = centre(layout, DEAD_STATE_ID);
      const row = layout.nodes.filter((n) => !n.isDead);
      expect(dead.isDead).toBe(true);
      expect(dead.y).toBeGreaterThan(row[0]!.y + NODE_RADIUS * 2);
      for (const e of layout.edges.filter((x) => x.to === DEAD_STATE_ID && x.from !== DEAD_STATE_ID)) expect(e.kind).toBe("straight");
      expect(layout.edges.some((e) => e.from === DEAD_STATE_ID && e.to === DEAD_STATE_ID)).toBe(true);
    }
  });
});

describe("layout quality", () => {
  it("states never overlap", () => {
    for (const model of models) {
      const { nodes } = layoutModel(model);
      for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) expect(dist(nodes[i]!, nodes[j]!), model.id).toBeGreaterThan(NODE_RADIUS * 2 + 20);
    }
  });

  it("no edge label overlaps another label, the start label, or any state circle", () => {
    for (const model of models) {
      const layout = layoutModel(model);
      const boxes = [...layout.edges.map((e) => ({ name: e.id, box: e.labelBox })), { name: "start", box: layout.startArrow.labelBox }];
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) expect(boxesOverlap(boxes[i]!.box, boxes[j]!.box), `${model.id}: ${boxes[i]!.name} overlaps ${boxes[j]!.name}`).toBe(false);
        for (const n of layout.nodes) expect(boxHitsCircle(boxes[i]!.box, n.x, n.y, n.r), `${model.id}: label ${boxes[i]!.name} hits ${n.id}`).toBe(false);
      }
    }
  });

  it("everything fits inside the view box", () => {
    for (const model of models) {
      const { viewBox: v, nodes, edges } = layoutModel(model);
      const inside = (x: number, y: number) => x >= v.x && x <= v.x + v.width && y >= v.y && y <= v.y + v.height;
      for (const n of nodes) expect(inside(n.x - n.r, n.y - n.r) && inside(n.x + n.r, n.y + n.r), `${model.id} ${n.id}`).toBe(true);
      for (const e of edges) expect(inside(e.labelBox.x, e.labelBox.y) && inside(e.labelBox.x + e.labelBox.width, e.labelBox.y + e.labelBox.height), `${model.id} ${e.id}`).toBe(true);
    }
  });

  it("marks accepting and initial nodes from the model", () => {
    for (const model of models) {
      for (const n of layoutModel(model).nodes) {
        const s = model.states.find((x) => x.id === n.id)!;
        expect([n.isAccepting, n.isInitial, n.isDead]).toEqual([s.isAccepting, s.isInitial, s.isDead]);
      }
    }
  });
});
